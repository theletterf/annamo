/* Puts a translated shader (wgsl/bridge.js) into one of three.js's WebGPU materials, each part in its place. */
import {Node,NodeMaterial} from 'three/webgpu';
import {positionLocal,normalLocal,diffuseColor,specularColor,specularColorBlended,roughness,metalness,vec4,Fn,referenceAttribute} from 'three/tsl';
import {Bridge,Run,Value,Give,PART,patched,definesOf,libraryOf} from './wgsl/bridge.js';

export {patched};

/** three.js lets materials that look alike share what it has worked out, and then they share their pictures as well. Ours bring their own. */
export function keepApart(renderer){
  const nodes=renderer._nodes, own=nodes.getCustomProgramCacheKey;
  nodes.getCustomProgramCacheKey=function(material,scene){ return own.call(this,material,scene)+(material.isShaderMaterial || patched(material) ? material.uuid : ''); };
}

/** The GLSL of a material once its patch has been through it. */
function shaderOf(material,renderer){
  const {vertexShader,fragmentShader}=libraryOf(material), shader={uniforms:{},defines:material.defines,vertexShader,fragmentShader};
  material.onBeforeCompile(shader,renderer);
  return shader;
}
const bridgeOf=(builder,material,renderer,whole)=>new Bridge(builder,material,shaderOf(material,renderer),{defines:definesOf(material,builder.object,builder.geometry),whole});
const add=(builder,...nodes)=>{ for(const n of nodes) builder.stack.addToStack(n); };

// A shape moves in its shadow as its own depth material has it, if it has one.
class Cast extends Node{
  static get type(){ return 'AnnamoCast'; }
  constructor(renderer,of){ super('vec3'); this.renderer=renderer; this.of=of; }
  customCacheKey(){ return this.of.id; }
  setup(builder){
    const {object}=builder, dark=object.customDepthMaterial;
    if(!dark || !patched(dark)) return positionLocal;
    const bridge=bridgeOf(builder,dark,this.renderer,true);
    return Fn(inner=>{
      add(inner,new Run(bridge,'vertex'));
      const at=new Value(bridge,'vertex','transformed','vec3');
      return object.isInstancedMesh ? referenceAttribute('instanceMatrix','mat4').mul(vec4(at,1)).xyz : at;
    })();
  }
}

function place(m,bridge){
  const was=m.setupPosition;
  m.setupPosition=function(builder){
    const v=(name,type)=>new Value(bridge(),'vertex',name,type);
    add(builder,new Run(bridge(),'vertex'));
    positionLocal.assign(v('transformed','vec3'));
    if(bridge().stages.vertex.shared.has('objectNormal')) normalLocal.assign(v('objectNormal','vec3'));
    add(builder,...bridge().packs.map(p=>p.node));
    return was.call(this,builder);
  };
}

const LIGHTS=['directDiffuse','directSpecular','indirectDiffuse','indirectSpecular'];
// three.js lights the surface; the shader says what it is, and has its word about the light and the finished color.
function surface(m,bridge){
  const value=(name,type,field)=>new Value(bridge(),'fragment',name,type,field), run=part=>new Run(bridge(),'fragment',part), has=part=>bridge().stages.fragment.parts[part];
  const give=(name,field,from,type)=>new Give(bridge(),name,field,from,type);
  const {setupVariants,setupLightingModel,setupOutput}=m;
  m.setupDiffuseColor=builder=>{ add(builder,run(PART.surface)); diffuseColor.assign(value('diffuseColor','vec4')); };
  m.setupVariants=function(builder){
    setupVariants.call(this,builder);
    if(!has(PART.shine)) return;
    add(builder,give('material','.specularColor',specularColor,'vec3'),give('material','.specularColorBlended',specularColorBlended,'vec3'),
      give('material','.roughness',roughness,'float'),give('material','.metalness',metalness,'float'),run(PART.shine));
    specularColor.assign(value('material','vec3','.specularColor'));
    specularColorBlended.assign(value('material','vec3','.specularColorBlended'));
    roughness.assign(value('material','float','.roughness'));
  };
  m.setupLightingModel=function(builder){
    const model=setupLightingModel.call(this,builder), start=model?.start;
    if(!start || !has(PART.lit)) return model;
    model.start=function(b){
      start.call(this,b);
      const light=b.context.reflectedLight;
      add(b,...LIGHTS.map(k=>give('reflectedLight',`.${k}`,light[k],'vec3')),run(PART.lit));
      for(const k of LIGHTS) light[k].assign(value('reflectedLight','vec3',`.${k}`));
    };
    return model;
  };
  m.setupOutput=function(builder,lit){
    add(builder,give('outgoingLight','',lit.rgb,'vec3'),run(PART.colour));
    const out=setupOutput.call(this,builder,value('gl_FragColor','vec4').toVar());
    if(!has(PART.last)) return out;
    add(builder,give('gl_FragColor','',out,'vec4'),run(PART.last));
    return value('gl_FragColor','vec4').toVar();
  };
  return ready=>{
    const known=(name,type)=>ready.stages.fragment.shared.has(name) ? new Value(ready,'fragment',name,type) : null;
    m.normalNode=known('normal','vec3');
    m.roughnessNode=known('roughnessFactor','float');
    m.metalnessNode=known('metalnessFactor','float');
    m.emissiveNode=known('totalEmissiveRadiance','vec3');
  };
}

// The whole fragment shader in one go, for a material without light. It runs before anything else, since it may have a say in the depth.
function flat(m,bridge){
  const {setupClipping}=m;
  m.setupClipping=function(builder){
    add(builder,new Run(bridge(),'fragment'));
    return setupClipping.call(this,builder);
  };
  return ready=>{
    m.fragmentNode=new Value(ready,'fragment',ready.stages.fragment.output,'vec4');
    m.depthNode=ready.stages.fragment.shared.has('gl_FragDepth') ? new Value(ready,'fragment','gl_FragDepth','float') : null;
  };
}

/** \`m\` is three.js's WebGPU material for \`material\`, whose own shader it gets here. */
function fitOut(m,lit,make){
  let now=null;
  const setup=m.setup, observer=m.setupObserver, bridge=()=>now;
  m.setupObserver=function(builder){
    const monitor=observer.call(this,builder);
    // Render passes and car glass can change which texture is bound while
    // the material and geometry stay fixed. Refresh bindings on those draws.
    if(lit ? Object.values(now.shader.uniforms).some(u=>u?.drawn) : builder.material.isShaderMaterial)
      monitor.hasNode=true;
    return monitor;
  };
  place(m,bridge);
  const ready=lit ? surface(m,bridge) : flat(m,bridge);
  m.setup=function(builder){
    now=make(builder);
    const {vertexShader}=now.shader;
    this.vertexNode=vertexShader.includes('#include <project_vertex>') && !/gl_Position/.test(vertexShader) ? null : new Value(now,'vertex','gl_Position','vec4');
    ready(now);
    setup.call(this,builder);
  };
  return m;
}
export function patchedMaterial(m,material,renderer){
  const lit=!!(material.isMeshStandardMaterial || material.isMeshLambertMaterial);
  m.castShadowPositionNode=new Cast(renderer,material);
  return fitOut(m,lit,builder=>bridgeOf(builder,material,renderer,!lit));
}

const LOOKS=['side','transparent','opacity','blending','blendSrc','blendDst','blendEquation','blendSrcAlpha','blendDstAlpha','blendEquationAlpha','premultipliedAlpha','depthTest','depthWrite','depthFunc','colorWrite',
  'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','stencilWrite','stencilFunc','stencilRef','stencilFuncMask','stencilWriteMask','stencilFail','stencilZFail','stencilZPass','alphaTest','visible','forceSinglePass','toneMapped'];
/** A ShaderMaterial, all of whose shader is the game's. */
export function wholeMaterial(material){
  const m=new NodeMaterial();
  for(const k of LOOKS) m[k]=material[k];
  m.fog=false; m.lights=false;
  return fitOut(m,false,builder=>new Bridge(builder,material,material,{defines:{...definesOf(material,builder.object,builder.geometry),...material.defines},whole:true}));
}

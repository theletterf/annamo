/* Draws the game's WebGL shaders with WebGPU. three.js never calls onBeforeCompile there; this does, on three.js's own GLSL, has the
   outcome translated (preprocess, parse, emit) and runs it in the places where its WebGPU materials work out the same things. Lights,
   shadows, reflections and fog stay three.js's own. So a patch is written once, in GLSL, and both modes show it. */
import {ShaderChunk,ShaderLib} from 'three';
import {Node,NodeUpdateType,Material,DataTexture,Vector2,Vector3,Matrix4,Matrix3,Color} from 'three/webgpu';
import * as T from 'three/tsl';
import {PARS,COVER} from '../../shared/snowCover.js';
import {preprocess} from './preprocess.js';
import {outline} from './parse.js';
import {Emitter} from './emit.js';
import {isSampler,isArray,element,scalar,isMatrix,width,shape,wgsl} from './types.js';

// What three.js does its own way in WebGPU is left out of the GLSL.
const THEIRS=/^(envmap|lights|shadowmap|transmission|iridescence|clearcoat|logdepth|clipping|fog|dithering|tonemapping|colorspace|aomap|lightmap|morph|skin|skinning|batching|displacement)/;
const chunks=()=>({...Object.fromEntries(Object.entries(ShaderChunk).filter(([k])=>!THEIRS.test(k))),lights_physical_pars_fragment:PARS});
const KIND=[['isMeshPhysicalMaterial','physical'],['isMeshStandardMaterial','standard'],['isMeshLambertMaterial','lambert'],['isMeshBasicMaterial','basic'],['isMeshDepthMaterial','depth'],['isPointsMaterial','points'],['isSpriteMaterial','sprite'],['isLineBasicMaterial','basic']];
const libraryOf=m=>ShaderLib[KIND.find(([k])=>m[k])?.[1]];

/** Whether a material has a shader of its own to bring over, or the snow's, which every ordinary surface has. */
export const patched=m=>!!libraryOf(m) && (m.onBeforeCompile!==Material.prototype.onBeforeCompile || !!m.isMeshStandardMaterial && !('NO_SNOW' in (m.defines ?? {})));

const MAPS={map:'MAP',alphaMap:'ALPHAMAP',normalMap:'NORMALMAP',bumpMap:'BUMPMAP',roughnessMap:'ROUGHNESSMAP',metalnessMap:'METALNESSMAP',emissiveMap:'EMISSIVEMAP'};
/** DEPTH_FROM_ZERO tells our own shaders that a projected depth runs from 0 to 1 here, and not from -1. */
function definesOf(m,object,geometry){
  const out={DEPTH_FROM_ZERO:true,NUM_DIR_LIGHTS:'1',NUM_DIR_LIGHT_SHADOWS:'0',...m.defines}, color=geometry.attributes.color;
  for(const [k,name] of Object.entries(MAPS)) if(m[k]){ out[`USE_${name}`]=true; out[`${name}_UV`]=m[k].channel?`uv${m[k].channel}`:'uv'; }
  Object.assign(out,Object.fromEntries([
    ['USE_NORMALMAP_TANGENTSPACE',m.normalMap],['USE_COLOR',m.vertexColors && color],['USE_COLOR_ALPHA',m.vertexColors && color?.itemSize===4],
    ['USE_INSTANCING',object.isInstancedMesh],['USE_INSTANCING_COLOR',object.isInstancedMesh && object.instanceColor],['USE_ALPHATEST',m.alphaTest>0],
    ['DOUBLE_SIDED',m.side===2],['FLIP_SIDED',m.side===1],['FLAT_SHADED',m.flatShading],['OPAQUE',!m.transparent && !m.alphaToCoverage],['USE_POINTS',object.isPoints],
    ['USE_SIZEATTENUATION',m.sizeAttenuation],
  ].filter(([,on])=>on).map(([k])=>[k,true])));
  return out;
}

// The uniforms three.js would fill in itself. Each is asked for anew with every picture.
const glow=new Color();
const STANDARD={
  diffuse:m=>m.color,opacity:m=>m.opacity,roughness:m=>m.roughness,metalness:m=>m.metalness,alphaTest:m=>m.alphaTest,
  emissive:m=>m.emissive ? glow.copy(m.emissive).multiplyScalar(m.emissiveIntensity) : 0,
  normalScale:m=>m.normalScale,bumpScale:m=>m.bumpScale,size:m=>m.size,scale:()=>innerHeight/2,
  specularIntensity:m=>m.specularIntensity,specularColor:m=>m.specularColor,ior:m=>m.ior,
};
function transform(name,m){
  const t=m[`${name[0]}${name.slice(1).replace(/Transform$/,'')}`];
  if(t?.matrixAutoUpdate) t.updateMatrix();
  return t?.matrix;
}
const SPOT=new DataTexture(new Uint8Array(4),1,1);
SPOT.needsUpdate=true;

const VERTEX={position:()=>T.positionGeometry,normal:()=>T.normalGeometry,
  modelMatrix:()=>T.modelWorldMatrix,modelViewMatrix:()=>T.modelViewMatrix,projectionMatrix:()=>T.cameraProjectionMatrix,viewMatrix:()=>T.cameraViewMatrix,
  normalMatrix:()=>T.mat3(T.cameraViewMatrix).mul(T.modelNormalMatrix),cameraPosition:()=>T.cameraPosition,isOrthographic:()=>T.bool(false),
  gl_VertexID:()=>T.int(T.vertexIndex),gl_InstanceID:()=>T.int(T.instanceIndex)};
const FRAGMENT={viewMatrix:VERTEX.viewMatrix,cameraPosition:VERTEX.cameraPosition,isOrthographic:VERTEX.isOrthographic,
  gl_FrontFacing:()=>T.frontFacing,gl_FragCoord:()=>T.vec4(T.screenCoordinate.x,T.screenSize.y.sub(T.screenCoordinate.y),.5,1),
  projectionMatrix:VERTEX.projectionMatrix,modelViewMatrix:VERTEX.modelViewMatrix,modelMatrix:VERTEX.modelMatrix,
  geometryNormal:()=>T.normalView,geometryPosition:()=>T.positionView,geometryViewDir:()=>T.positionViewDirection};
const OWN=new Set(['uv','uv1']);
const TYPES={position:'vec3',normal:'vec3',uv:'vec2',uv1:'vec2',modelMatrix:'mat4',modelViewMatrix:'mat4',projectionMatrix:'mat4',viewMatrix:'mat4',normalMatrix:'mat3',
  cameraPosition:'vec3',isOrthographic:'bool',instanceMatrix:'mat4',instanceColor:'vec3',geometryNormal:'vec3',geometryPosition:'vec3',geometryViewDir:'vec3',gl_FragDepth:'float',annamoSun:'vec3',annamoSunlight:'vec3'};
const WRITTEN=new Set(['gl_FragColor','gl_Position','gl_PointSize','gl_FragDepth']);

function sunOf(scene){
  let sun=null;
  scene?.traverseVisible(o=>{ if(!sun && o.isDirectionalLight) sun=o; });
  return sun;
}

const PICTURES={samplerCube:T.cubeTexture,sampler3D:T.texture3D};
function picture(type,source){
  const node=(PICTURES[type] ?? T.texture)(source() ?? SPOT);
  return {node,renew(){ const t=source() ?? SPOT; if(node.value!==t) node.value=t; }};
}
/** One uniform of the shader as a node. */
function input(name,type,source){
  if(isSampler(type)) return picture(type,source);
  if(isArray(type)) return list(type,source);
  const made=first(type,source());
  // The clock, wind and lighting change even on an otherwise static mesh.
  const node=T.uniform(made,made?.isColor ? 'color' : type==='bool' ? 'uint' : type).setGroup(T.renderGroup);
  return {node,renew(){ const v=source(); if(v===undefined || v===null) return; if(made?.copy && v.copy) node.value.copy(v); else node.value=type==='bool'?Number(!!v):v; }};
}
function first(type,v){
  if(v?.clone) return v.clone();
  if(v!==undefined && v!==null) return Number(v);
  return type==='mat4' ? new Matrix4() : type==='mat3' ? new Matrix3() : type==='vec3' ? new Vector3() : type==='vec2' ? new Vector2() : 0;
}
// Each entry takes up four numbers in a buffer of uniforms.
function list(type,source){
  // One that nobody has set is full of noughts, as in WebGL.
  const size=+/\[(\d+)\]$/.exec(type)[1], flat=new Float32Array(size*4);
  const fill=()=>{ const now=source() ?? []; for(let i=0;i<Math.min(size,now.length);i++){ const x=now[i]; if(x.toArray) x.toArray(flat,i*4); else flat[i*4]=x; } };
  fill();
  return {node:T.buffer(flat,'vec4',size).setGroup(T.renderGroup),renew:fill};
}

// Words of the GLSL that mean something else here.
const reword=s=>s.replace(/directionalLights\s*\[\s*0\s*\]\s*\.\s*direction/g,'annamoSun').replace(/directionalLights\s*\[\s*0\s*\]\s*\.\s*color/g,'annamoSunlight');
const CUTS=[['#include <lights_physical_fragment>',`${COVER}\nannamo_cut();\n`],['#include <lights_fragment_begin>','annamo_cut();\n'],['vec3 totalDiffuse','annamo_cut();\nvec3 totalDiffuse'],
  ['#include <fog_fragment>','annamo_cut();\n']];
const LIT='struct PhysicalMaterial{ vec3 diffuseColor; vec3 specularColor; vec3 specularColorBlended; float roughness; float metalness; float specularF90; };\nPhysicalMaterial material;\nvoid annamo_cut();\n';
/** main() falls into parts round what three.js does in between: what the surface is, its shine, the lights, and the finished colour. */
function cut(source){
  // What a patch puts between the sum of the light and the last step belongs to the last step.
  let s=source.replace(/vec3 outgoingLight\s*=[^;]*;/,m=>`${m}\nannamo_cut();`);
  for(const [mark,put] of CUTS) s=s.replace(mark,()=>put);
  return LIT+s;
}
export const PART={surface:0,shine:1,lit:2,sum:3,colour:4,last:5};

// What goes from corner to dot. There are only sixteen ways through, each for four numbers, so several share one.
class Pack{
  constructor(bridge,kind,flat){ Object.assign(this,{bridge,kind,flat,held:[],full:0}); }
  get type(){ return `${{float:'',int:'i',uint:'u'}[this.kind]}vec4`; }
  get node(){
    return this.made ??= (()=>{ const v=T.varying(new Corner(this)); return this.flat ? v.setInterpolation('flat','either') : v; })();
  }
  unpack(from){
    const letters=(at,n)=>'xyzw'.slice(at,at+n);
    return [`let v_${this.id}=${from};`,...this.held.map(({name,column,at,n})=>`g_${name}${column}=v_${this.id}.${letters(at,n)};`)];
  }
}
/** What the corners put in. */
class Corner extends Node{
  static get type(){ return 'AnnamoCorner'; }
  constructor(pack){ super(pack.type); this.pack=pack; }
  isCacheable(){ return false; }
  generate(){
    const {held,full,kind,bridge,type}=this.pack, {shared}=bridge.stages.vertex;
    const parts=held.map(({name,column,n})=>shared.has(name) ? `${ends(bridge,name)}${column}` : `${wgsl(n===1?kind:`${type.slice(0,-1)}${n}`)}()`);
    return `${wgsl(type)}(${[...parts,...Array(4-full).fill('0')].join()})`;
  }
}
function pack(bridge,varyings){
  const packs=[], put=(name,column,n,kind,flat)=>{
    let p=packs.find(x=>x.kind===kind && x.flat===flat && x.full+n<=4);
    if(!p){ p=new Pack(bridge,kind,flat); p.id=packs.length; packs.push(p); }
    p.held.push({name,column,at:p.full,n}); p.full+=n;
  };
  const all=[...varyings].flatMap(([name,{type,flat}])=>{
    if(!isMatrix(type)) return [[name,'',width(type),scalar(type),!!flat || scalar(type)!=='float']];
    const [columns,rows]=shape(type);
    return Array.from({length:columns},(_,i)=>[name,`[${i}]`,rows,'float',!!flat]);
  });
  for(const one of all.sort((a,b)=>b[2]-a[2])) put(...one);
  return packs;
}

// The same shader gets the same names, so that the graphics chip need not learn it twice.
const hash=s=>{ let h=5381; for(let i=0;i<s.length;i++) h=Math.imul(h,33)^s.charCodeAt(i); return (h>>>0).toString(36); };

// Many materials differ only in their pictures, and need one translation.
const known=new Map();

function textureLook(uniform){
  if(uniform?.drawn) return 'drawn';
  const value=uniform?.value;
  if(!value?.isTexture || value.isCubeTexture || !value.renderTarget && !value.isRenderTargetTexture) return;
  if(!value.isDepthTexture) return 'drawn';
  return value.renderTarget?.samples>=4 ? 'spots' : 'depth';
}

/** One material's shader, for one kind of object. */
export class Bridge{
  constructor(builder,material,shader,{defines,whole=false}){
    const bytes=builder.geometry.attributes.color?.itemSize===4;
    this.types={...TYPES,color:bytes?'vec4':'vec3'};
    this.object=builder.object; this.material=material; this.shader=shader; this.inputs=new Map(); this.sun=new Vector3(0,1,0); this.sunlight=new Color();
    const held=chunks();
    const fragment=reword(shader.fragmentShader);
    this.stages={
      vertex:this.#translate(reword(shader.vertexShader),held,defines,'vertex'),
      fragment:shader.fragmentShader && this.#translate(whole?fragment:cut(fragment),held,defines,'fragment'),
    };
    this.tag=`b${hash(this.stages.vertex.code+(this.stages.fragment?.code ?? ''))}`;
    this.packs=pack(this,this.stages.fragment?.varyings ?? []);
  }
  #translate(source,held,defines,stage){
    const looks=this.#looks();
    const key=[stage,this.types.color,JSON.stringify(looks),...Object.entries(defines).flat(),source].join('\n');
    if(known.has(key)) return known.get(key);
    try{
      const made={...new Emitter(outline(preprocess(source,held,defines)),{stage,given:this.types,looks}).main(),stage};
      known.set(key,made);
      return made;
    } catch(e){ e.message+=` (${stage} shader of ${this.material.name||this.material.type})`; throw e; }
  }
  // What the game has drawn itself lies the other way up than a picture from a file, and depths are read in a way of their own.
  #looks(){
    const out={};
    for(const [name,uniform] of Object.entries(this.shader.uniforms)){
      const look=textureLook(uniform);
      if(look) out[name]=look;
    }
    return out;
  }
  value(name){
    const own=this.shader.uniforms[name];
    if(own) return own.value;
    if(STANDARD[name]) return STANDARD[name](this.material);
    if(name.endsWith('Transform')) return transform(name,this.material);
    return this.material[name] ?? libraryOf(this.material)?.uniforms[name]?.value;
  }
  uniform(name,type){
    if(FRAGMENT[name]) return this.given(name,type,'fragment'); // some shaders name what three.js knows, as projectionMatrix
    if(!this.inputs.has(name)) this.inputs.set(name,input(name,type,()=>this.value(name)));
    return this.inputs.get(name).node;
  }
  given(name,type,stage){
    const key=`${stage} ${name}`;
    if(!this.inputs.has(key)) this.inputs.set(key,{node:this.#given(name,type,stage)});
    return this.inputs.get(key).node;
  }
  #given(name,type,stage){
    if(name==='annamoSun') return T.uniform(this.sun).transformDirection(T.cameraViewMatrix);
    if(name==='annamoSunlight') return T.uniform(this.sunlight);
    if(name==='instanceMatrix' || name==='instanceColor') return T.referenceAttribute(name,type);
    const known=(stage==='vertex'?VERTEX:FRAGMENT)[name];
    if(known && !(stage==='vertex' && OWN.has(name))) return known();
    // A shape may lack what the shader reads; WebGL gives it noughts then.
    return this.object.geometry.attributes[name] ? T.attribute(name,type) : T.vec4(0,0,0,name==='color'?1:0)[`${'xyzw'.slice(0,width(type)||1)}`];
  }
  /** Every node a stage asks for, so that three.js gets to know them before it writes the shader. */
  needs(stage){
    const {uniforms,inputs,varyings}=this.stages[stage];
    return [...[...uniforms].map(([n,t])=>this.uniform(n,t)),
      ...[...inputs].filter(([n])=>!WRITTEN.has(n)).map(([n,t])=>this.given(n,t,stage)),
      ...(stage==='fragment' ? this.packs.map(p=>p.node) : [])];
  }
  renew(frame){
    if(this.at===frame.renderId) return;
    this.at=frame.renderId;
    for(const i of this.inputs.values()) i.renew?.();
    const s=this.light ??= sunOf(frame.scene);
    if(!s) return;
    this.sun.copy(s.position).sub(s.target.position).normalize();
    this.sunlight.copy(s.color).multiplyScalar(s.intensity);
  }
}

// Writes a stage's functions into the shader, with three.js's names for what they ask for, and the lines that hand it its values.
function begin(builder,bridge,stage){
  const made=bridge.stages[stage];
  let code=made.code;
  const fill=(mark,name,by)=>{ code=code.replaceAll(`@${mark}{${name}}`,by); };
  for(const [name,type] of made.uniforms){
    const node=bridge.uniform(name,type);
    if(isSampler(type)){ fill('S',name,node.build(builder,'sampler')); fill('T',name,node.build(builder,'texture')); }
    else fill('U',name,type==='bool' ? `bool(${node.build(builder,'uint')})` : node.build(builder,isArray(type)?undefined:type));
  }
  const lines=[];
  for(const [name,type] of made.inputs) if(!WRITTEN.has(name)) lines.push(`g_${name}=${fit(bridge.given(name,type,stage),type,builder)};`);
  if(stage==='fragment') for(const p of bridge.packs) lines.push(...p.unpack(p.node.build(builder,p.type)));
  return {code,lines};
}
const fit=(node,type,builder)=>isMatrix(type) ? node.build(builder) : node.build(builder,type);

/** Runs a part of main(). The first also brings in the code. */
export class Run extends Node{
  static get type(){ return 'AnnamoRun'; }
  constructor(bridge,stage,part=0){ super('void'); Object.assign(this,{bridge,stage,part}); if(!part) this.updateType=NodeUpdateType.RENDER; }
  update(frame){ this.bridge.renew(frame); }
  isCacheable(){ return false; }
  setup(builder){
    if(this.part) return null;
    const known=builder.getNodeProperties(this);
    this.bridge.needs(this.stage).forEach((n,i)=>{ known[`need${i}`]=n; });
    return null;
  }
  generate(builder){
    const {bridge,stage,part}=this, name=bridge.stages[stage].parts[part];
    if(!part) start(builder,bridge,stage).forEach(l=>builder.addLineFlowCode(l,this));
    if(name) builder.addLineFlowCode(`${name}_${bridge.tag}();`,this);
    return '';
  }
}
// Two bridges may meet in one shader, the one of the surface and the one of its shadow.
function start(builder,bridge,stage){
  const held=builder.annamo ??= new Map(), key=`${stage} ${bridge.tag}`;
  if(!held.has(key)){
    const {code,lines}=begin(builder,bridge,stage), own=`_${bridge.tag}`;
    const named=s=>s.replace(/(?<![.\w])([gfpSv]_\w+|main_\d)\b/g,(w)=>w+own);
    (builder.codes[builder.shaderStage]??=[]).push({name:`annamo${own}`,type:'wgsl',code:named(code)});
    held.set(key,lines.map(named));
  }
  return held.get(key);
}
const ends=(bridge,name)=>`g_${name}_${bridge.tag}`;

/** A value the shader has worked out. What it reads must have run before. */
export class Value extends Node{
  static get type(){ return 'AnnamoValue'; }
  constructor(bridge,stage,name,type,field=''){ super(type); Object.assign(this,{bridge,stage,name,field}); }
  isCacheable(){ return false; }
  generate(){ return this.bridge.stages[this.stage].shared.has(this.name) ? ends(this.bridge,this.name)+this.field : `${wgsl(KINDS[this.nodeType] ?? this.nodeType)}()`; }
}
const KINDS={color:'vec3'};
/** Hands a value of three.js's back to the shader. */
export class Give extends Node{
  static get type(){ return 'AnnamoGive'; }
  constructor(bridge,name,field,from,type){ super('void'); Object.assign(this,{bridge,name,field,from,kind:type}); }
  isCacheable(){ return false; }
  generate(builder){
    if(this.bridge.stages.fragment.shared.has(this.name)) builder.addLineFlowCode(`${ends(this.bridge,this.name)}${this.field}=${this.from.build(builder,this.kind)};`,this);
    return '';
  }
}
export {definesOf,libraryOf};

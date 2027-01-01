import {DETAIL} from '../shared/detail.js';
import {tram} from './gpuCabin.js';
import {creature} from './gpuAnimals.js';
import {paint} from './gpuFleet.js';
import {StreetProbe} from './gpuProbe.js';
import {rearView,finish} from './gpuPost.js';
import {lamps,signage} from './gpuWindows.js';
import {facades,sunward} from './gpuWalls.js';
import {weaveShapes} from './gpuWeave.js';
import {keepApart,patched,patchedMaterial,wholeMaterial} from './gpuPatched.js';
import {foliage} from './gpuFoliage.js';
import {particles} from './gpuWeather.js';
import {sea} from './gpuSea.js';
// Loaded only on request. Never let Three fall back to its WebGL backend:
// our WebGL path has its own materials, reflection probes and post stack.
import {WebGPURenderer,MeshBasicNodeMaterial,BackSide} from 'three/webgpu';
import {uv,attribute,vec2,vec3,vec4,float,positionWorld,positionLocal,positionGeometry,normalLocal,normalWorld,uniform,texture,textureLoad,mix,smoothstep,atan,asin,normalMap} from 'three/tsl';

function skyMaterial(U){
  const m=new MeshBasicNodeMaterial({side:BackSide,depthWrite:false,fog:false});
  const read=k=>uniform(U[k].value).onRenderUpdate(()=>U[k].value);
  sunward.value=U.sun.value;
  const dir=positionGeometry.normalize(), wrap=read('wrap');
  const elevation=asin(dir.y.saturate()).mul(.63662).clamp(.002,.998);
  const u=atan(dir.x,dir.z.negate()).sub(wrap.x).mul(.159155).add(.5).add(read('t').mul(.00002));
  function sky(k,g){
    const c=texture(U[k].value,vec2(u,elevation.pow(g))).rgb.pow(2.2);
    return c.div(c.oneMinus().max(.02));
  }
  const haze=read('haze'), day=read('day'), sun=dir.dot(read('sun'));
  const clouds=mix(sky('tDay',wrap.y),sky('tEve',wrap.z),read('eve')).mul(wrap.w);
  const night=vec3(.004,.007,.017).add(haze.mul(.55).mul(dir.y.max(0).mul(-5).exp()));
  const base=mix(night,clouds,day).add(vec3(50,46,40).mul(smoothstep(.99985,.99994,sun)).mul(day).mul(read('disc')));
  m.colorNode=mix(haze,base,smoothstep(-.02,.09,dir.y).mul(read('cloud').mul(.86).oneMinus()));
  return m;
}

// The original rig packs three transform rows per bone into a float texture.
// Skin in model space before Three applies the per-person instance matrix.
function animate(m,{bones,frames}){
  const setup=m.setupPosition;
  m.setupPosition=function(builder){
    const idx=attribute('skinIndex','vec4'), w=attribute('skinWeight','vec4');
    const pose=attribute('iW','vec3'), f=pose.x.fract().mul(frames), offset=pose.y.round().mul(frames);
    const row=(t,k)=>{
      const sample=j=>textureLoad(bones,vec2(t.mod(2).mul(66).add(idx[j].round().mul(3)).add(k),t.div(2).floor())).mul(w[j]);
      return sample('x').add(sample('y')).add(sample('z')).add(sample('w'));
    };
    const rows=[0,1,2].map(k=>mix(row(offset.add(f.floor()),k),row(offset.add(f.floor().add(1).mod(frames)),k),f.fract()).toVar());
    const apply=p=>vec3(...rows.map(r=>r.dot(p)));
    positionLocal.assign(apply(vec4(positionGeometry,1)));
    normalLocal.assign(apply(vec4(normalLocal,0)).normalize());
    return setup.call(this,builder);
  };
  const tone=attribute('iW','vec3').z;
  m.colorNode=texture(m.map).mul(vec4(mix(vec3(.55,.78,.61),vec3(1),tone.greaterThan(0).select(float(1),float(0))).mul(tone.abs()),1));
}

function materials(renderer){
  const library=renderer.library, standard=library.fromMaterial.bind(library);
  library.fromMaterial=material=>{
    if(material.isShaderMaterial){
      if(material.uniforms.tDay) return skyMaterial(material.uniforms);
      if(material.uniforms.street){
        const mirror=new MeshBasicNodeMaterial({fog:false});
        mirror.colorNode=texture(material.uniforms.street.value,vec2(uv().x.oneMinus(),uv().y)).rgb.mul(vec3(.79,.84,.86)).add(.018);
        return mirror;
      }
      return particles(material);
    }
    const m=standard(material);
    if(!m) return m;
    if(patched(material)) return patchedMaterial(m,material,renderer);
    if(material.userData.uPaint && material.userData.uOn) paint(m,material);
    if(material.sea) sea(m,material.sea);
    if(material.walkRig) animate(m,material.walkRig);
    if(material.tramSection) tram(m,material.tramSection);
    if(material.creature) creature(m,material.creature,material.wag);
    if(material.fronts) facades(m,material.fronts);
    if(material.plate){
      const {night,lightbox}=material.plate, cell=attribute('cell','vec4');
      const face=texture(m.map,mix(cell.xy,cell.zw,uv()));
      const power=uniform(night.value).onRenderUpdate(()=>night.value);
      m.colorNode=face;
      m.emissiveNode=face.rgb.mul(power.mul(lightbox ? .68 : .2).add(.02));
    }
    if(material.sway) foliage(m,material.sway);
    if(material.signLight) signage(m,material.signLight);
    if(material.userData.paving){
      const [c,s]=material.userData.paving, p=positionWorld.xz;
      const uv=vec2(p.x.mul(c).add(p.y.mul(s)),p.y.mul(c).sub(p.x.mul(s)));
      m.colorNode=texture(m.map,uv).mul(uniform(m.color));
      if(m.normalMap) m.normalNode=normalMap(texture(m.normalMap,uv));
    }
    if(material.lamps) lamps(m,material.lamps);
    if(material.aerialMap){
      const {O,R}=material.aerialMap;
      const uv=positionWorld.xz.sub(vec2(R.x,R.y)).div(vec2(R.z-R.x,R.w-R.y));
      const photo=texture(O,vec2(uv.x,uv.y.oneMinus())).rgb;
      m.colorNode=m.vertexColors?mix(vec3(.68,.53,.42),photo,smoothstep(.2,.8,normalWorld.y)):photo.mul(.8);
    }
    return m;
  };
}

export async function nativeRenderer(view){
  weaveShapes();
  const canvas=view.cloneNode(false);
  // Full already runs FXAA. Avoid a 4x multisampled output for the final quad.
  const renderer=new WebGPURenderer({canvas,antialias:DETAIL==='low',powerPreference:'high-performance',getFallback:null});
  await renderer.init();
  keepApart(renderer);
  if(!renderer.backend.isWebGPUBackend){
    renderer.dispose();
    throw Error('Native WebGPU unavailable');
  }
  materials(renderer);
  renderer.rearView=(...of)=>{ const probe=new StreetProbe(...of); return Object.assign(probe,rearView(probe,...of)); };
  renderer.finish=finish;
  view.replaceWith(canvas);
  return renderer;
}

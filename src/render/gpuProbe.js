/* The light of the street for WebGPU, as Probe in post.js takes it for WebGL: the surroundings are photographed all round, one side
   at a time, and what they give back lights the shade and shows in glass and paint. */
import {CubeRenderTarget,CubeCamera,PMREMGenerator,NodeMaterial,Mesh,BoxGeometry,Scene,BackSide,HalfFloatType,LinearMipmapLinearFilter,LinearSRGBColorSpace} from 'three/webgpu';
import {cubeTexture,positionWorldDirection,uniform,vec4,float} from 'three/tsl';
import {MOBILE} from '../shared/detail.js';
import {reflecting} from '../shared/visibility.js';
import {H} from '../shared/land.js';
import {behind} from './behind.js';
import {gpuQuality,probeBlend} from './gpuQuality.js';
import {OWN} from './gpuCrowd.js';

function softened(n){
  const c=new CubeRenderTarget(n,{type:HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:LinearMipmapLinearFilter,colorSpace:LinearSRGBColorSpace});
  for(let s=n;s>=8;s/=2) c.texture.mipmaps.push({width:s,height:s});
  c.texture.name='PMREM'; c.texture.isPMREMTexture=true;
  return c;
}

/** Draws without taking the shadows of `suns` anew: every look out of another eye would otherwise do so. */
export function quietly(suns,draw){
  const was=suns.map(({shadow})=>[shadow,shadow.autoUpdate,shadow.needsUpdate]);
  for(const [shadow] of was) shadow.autoUpdate=shadow.needsUpdate=false;
  try{ draw(); }
  finally{ for(const [shadow,auto,needs] of was){ shadow.autoUpdate=auto; shadow.needsUpdate=needs; } }
}

export class StreetProbe{
  suns=[]; side=0; wait=0; left=0; live=null; fresh=null; seen=null; shadows=false;
  every=MOBILE?10:3;
  stride=MOBILE?27:9;
  constructor(renderer,scene,hi){
    this.r=renderer; this.scene=scene; this.n=hi?128:64;
    this.improved=gpuQuality(renderer);
    if(!hi && !MOBILE) this.every=6;
    this.rt=new CubeRenderTarget(this.n,{type:HalfFloatType,generateMipmaps:false});
    this.cc=this.#camera(5200,this.rt);
    for(const eye of this.cc.children) eye.layers.enable(OWN);
    this.pm=new PMREMGenerator(renderer);
  }
  #camera(far,target){
    const cc=new CubeCamera(.4,far,target);
    cc.coordinateSystem=this.r.coordinateSystem;
    cc.updateCoordinateSystem();
    return cc;
  }
  #face(i){
    const {r,cc}=this, eye=cc.children[i], p=cc.position;
    r.setRenderTarget(this.rt,i);
    r.clear();
    if(behind.mirrors) behind.begin(eye,H(p.x,p.z));
    reflecting.from=p;
    try{ r.render(this.scene,eye); }
    finally{ reflecting.from=null; behind.end(); }
  }
  one(i){
    const {r,scene}=this, before=r.getRenderTarget(), strength=scene.environmentIntensity;
    // The local environment contributes a secondary bounce in its own
    // capture. Limit the feedback so another lap cannot wash out shade.
    scene.environmentIntensity=Math.min(strength,this.improved ? .45 : .85);
    this.hide?.(true);
    try{
      if(this.shadows) quietly(this.suns,()=>this.#face(i)); else this.#face(i);
      this.shadows=true;
    } finally{
      this.hide?.(false);
      r.setRenderTarget(before);
      scene.environmentIntensity=strength;
    }
  }
  bake(){
    const first=!this.live;
    if(first){ this.fresh=softened(this.n); this.live=softened(this.n); this.#stage(); }
    this.pm.fromCubemap(this.rt.texture,this.fresh);
    if(first) this.blend(1); else this.left=40;
  }
  // A box round the eye that shows one level of the fresh picture, laid thinly over the one in use.
  #stage(){
    const m=new NodeMaterial();
    Object.assign(m,{side:BackSide,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false});
    this.level=uniform(0); this.share=uniform(1);
    m.fragmentNode=vec4(cubeTexture(this.fresh.texture,positionWorldDirection).level(this.level).rgb,float(this.share));
    this.stage=new Scene();
    this.stage.add(new Mesh(new BoxGeometry(5,5,5),m));
    this.eyes=this.#camera(10,this.live);
    this.eyes.updateMatrixWorld(true);
  }
  /** Brings the picture in use nearer to the fresh one, on every level of softness or on each second one. */
  blend(k,turn=-1,level=-1){
    const {r,live}=this, before=r.getRenderTarget(), clears=r.autoClear;
    this.share.value=k;
    r.autoClear=false;
    live.texture.mipmaps.forEach((_,lod)=>{
      if(lod%2===turn || level>=0 && lod!==level) return;
      this.level.value=lod;
      for(let i=0;i<6;i++){ r.setRenderTarget(live,i,lod); r.render(this.stage,this.eyes.children[i]); }
    });
    r.setRenderTarget(before);
    r.autoClear=clears;
    this.scene.environment=live.texture;
  }
  #stand(x,y,z){ this.cc.position.set(x,y,z); this.cc.updateMatrixWorld(true); }
  /** The sky alone, once: materials must know of a light all round when their programs are made. */
  prime(x,y,z){
    if(this.live) return;
    const was=this.scene.children.filter(o=>o.visible && o!==this.dome);
    for(const o of was) o.visible=false;
    try{
      this.#stand(x,y,z);
      for(let i=0;i<6;i++) this.one(i);
      this.bake();
    } finally{ for(const o of was) o.visible=true; }
  }
  *capture(x,y,z){
    this.shadows=false;
    this.#stand(x,y,z);
    for(let i=0;i<6;i++){ this.one(i); yield i+1; }
    this.bake();
    this.blend(1);
    this.left=this.side=0;
    this.seen=[x,z];
  }
  now(x,y,z){ this.prime(x,y,z); for(const _ of this.capture(x,y,z)){} }
  refresh(){
    this.shadows=false;
    this.side=this.wait=0;
    this.seen=null;
  }
  #fade(){
    const frame=40-this.left--;
    if(!this.improved) return this.blend(.17,this.left%2);
    const { level, share }=probeBlend(this.live.texture.mipmaps.length,frame);
    this.blend(share,-1,level);
  }
  step(x,y,z){
    if(Math.abs(this.cc.position.y-y)>35){
      if(!this.improved) return this.now(x,y,z);
      this.refresh();
      this.#stand(x,y,z);
    }
    if(this.left>0) this.#fade();
    const near=!this.side && this.seen && Math.hypot(x-this.seen[0],z-this.seen[1])<this.stride;
    if(near || ++this.wait<this.every) return;
    this.wait=0;
    if(!this.side){ this.seen=[x,z]; this.#stand(x,y,z); }
    this.one(this.side++);
    if(this.side===6){ this.side=0; this.bake(); }
  }
}

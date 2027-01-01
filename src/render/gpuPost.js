import {MOBILE} from '../shared/detail.js';
import {fxaa} from 'three/addons/tsl/display/FXAANode.js';
import {RenderPipeline,RenderTarget,PerspectiveCamera,HalfFloatType} from 'three/webgpu';
import {pass,screenUV,vec2,vec4,textureSize,mix,smoothstep,positionWorld,lightShadowMatrix,shadow} from 'three/tsl';
import {bloom} from 'three/addons/tsl/display/BloomNode.js';
import {ao} from 'three/addons/tsl/display/GTAONode.js';
import {makeCrowd,OWN} from './gpuCrowd.js';
import {quietly} from './gpuProbe.js';
import {makeFilm} from './gpuFilm.js';

// One rear view shared by the two mirrors. Keep it out of its own pass.
export function rearView(probe,renderer,scene,hi){
  const w=hi?256:128, rt=new RenderTarget(w,w,{type:HalfFloatType});
  const eye=new PerspectiveCamera(88,1,.4,500);
  eye.layers.enable(OWN); // what the card gathers for the main view stands here in its own squares
  let next=0;
  return {rt,update(me,cam){
    const now=performance.now();
    if(now<next || !['scooter','car'].includes(me.travel)) return;
    next=now+(MOBILE?220:hi?80:150);
    eye.position.copy(cam.position);
    eye.rotation.set(-.04,Math.PI-me.yaw,0,'YXZ');
    const before=renderer.getRenderTarget();
    this.hide(true);
    try{
      renderer.setRenderTarget(rt);
      quietly(probe.suns,()=>renderer.render(scene,eye));
    } finally {
      renderer.setRenderTarget(before);
      this.hide(false);
    }
  }};
}

// The sun's two maps of sun.js, the close one fading into the wide one over its outer fifth as in the WebGL shader there.
function twoMaps(scene){
  scene.traverse(o=>{
    const {inset}=o.userData;
    if(!o.isDirectionalLight || !inset || o.shadow.shadowNode) return;
    const at=lightShadowMatrix(inset).mul(vec4(positionWorld,1)), edge=at.xy.div(at.w).sub(.5).abs();
    const near=smoothstep(.4,.49,edge.x.max(edge.y)).oneMinus();
    o.shadow.shadowNode=mix(shadow(o,o.shadow),shadow(inset,inset.shadow),near);
  });
}

export function finish(renderer,scene,cam,hi){
  if(!hi && !MOBILE) return null;
  const pipeline=new RenderPipeline(renderer);
  const crowd=new URLSearchParams(location.search).get('cull')==='card' ? makeCrowd(renderer,scene,cam) : null;
  renderer.crowd=crowd;
  const render=()=>{ crowd?.update(); pipeline.render(); };
  if(!MOBILE) twoMaps(scene);
  const city=pass(scene,cam,{samples:0}); // GTAO gathers single-sample depth.
  const color=city.getTextureNode(), depth=city.getTextureNode('depth');
  if(MOBILE){
    const pixel=vec2(1).div(textureSize(color));
    const x=vec2(pixel.x,0), y=vec2(0,pixel.y);
    const pair=d=>color.sample(screenUV.add(d)).rgb.add(color.sample(screenUV.sub(d)).rgb);
    const c=color.rgb, avg=pair(x).add(pair(y)).mul(.25);
    pipeline.outputNode=vec4(c.add(c.sub(avg).mul(.32).clamp(c.mul(-.14),c.mul(.14))),1);
    return {warm:()=>renderer.compileAsync(scene,cam),draw:render,
      resize:scale=>city.setResolutionScale(scale),cut(){}};
  }
  const shade=ao(depth,null,cam);
  shade.resolutionScale=.5;
  shade.samples.value=6;
  shade.radius.value=1.6;
  const glow=bloom(color,.12,.32,1.3);
  const edge=screenUV.sub(.5);
  const vignette=edge.dot(edge).mul(.31).oneMinus();
  const light=shade.getTextureNode().r.mul(.45).add(.55);
  const film=makeFilm(color);
  pipeline.outputColorTransform=false; // the film does its own
  pipeline.outputNode=vec4(film.tone(fxaa(color).rgb.mul(light).add(glow.rgb).mul(vignette)),1);
  return {warm:()=>renderer.compileAsync(scene,cam),cut:()=>film.cut(),
    draw(me,dt,night=0){ render(); film.look(renderer,night); }};
}

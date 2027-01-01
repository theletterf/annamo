/* The game drawn with WebGPU. Every shader is the one of WebGL, translated (wgsl/bridge.js), so an effect is written once. Loaded
   only on request. three.js must never fall back to its own WebGL: there the game has a renderer of its own. */
import {WebGPURenderer,Camera} from 'three/webgpu';
import {positionWorld,lightShadowMatrix,shadow,mix,smoothstep,vec4} from 'three/tsl';
import {DETAIL,MOBILE} from '../shared/detail.js';
import {StreetProbe} from './gpuProbe.js';
import {weaveShapes} from './gpuWeave.js';
import {makeCrowd} from './gpuCrowd.js';
import {keepApart,patched,patchedMaterial,wholeMaterial} from './gpuPatched.js';

function materials(renderer){
  const library=renderer.library, standard=library.fromMaterial.bind(library);
  library.fromMaterial=material=>{
    if(material.isShaderMaterial) return wholeMaterial(material);
    const m=standard(material);
    return m && patched(material) ? patchedMaterial(m,material,renderer) : m;
  };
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

export async function nativeRenderer(view){
  weaveShapes();
  // An eye that only looks at a flat picture has nothing to work out.
  Camera.prototype.updateProjectionMatrix??=()=>{};
  const canvas=view.cloneNode(false);
  // Full smooths its own edges. Avoid a 4x multisampled output for the final quad.
  const renderer=new WebGPURenderer({canvas,antialias:DETAIL==='low',powerPreference:'high-performance',getFallback:null});
  await renderer.init();
  if(!renderer.backend.isWebGPUBackend){
    renderer.dispose();
    throw Error('Native WebGPU unavailable');
  }
  keepApart(renderer);
  materials(renderer);
  renderer.streetProbe=(scene,hi)=>new StreetProbe(renderer,scene,hi);
  /** Once the scene has its lights. */
  renderer.settle=(scene,cam)=>{
    if(!MOBILE) twoMaps(scene);
    if(new URLSearchParams(location.search).get('cull')==='card') renderer.crowd=makeCrowd(renderer,scene,cam);
  };
  view.replaceWith(canvas);
  return renderer;
}

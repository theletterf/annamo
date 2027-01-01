/* Lying snow. Whatever faces the sky turns white, decided dot by dot in the one standard shader nearly everything in the
   city is drawn with, so it needs no new shapes and no textures. With no snow lying, the shader skips it all. */
import * as THREE from 'three';

/** How much snow lies, 0 to 1. An array, so that every material shares the very same number: three copies plain ones. */
export const snow = new Float32Array(1);

/** Both halves of the shader, which WebGPU lays into its own (render/wgsl/bridge.js). */
export const PARS = `uniform float uSnow[1];
/* Set by a surface before it is lit: snowLess under a shelter, snowThin where wheels run. */
float snowLess=0., snowThin=0.;
float snowHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float snowNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+vec2(1,1)),f.x),f.y); }
`;
/* The surface's own slope, not that of its relief map, or every joint and pebble would show bare. */
export const COVER = `#if !defined(NO_SNOW) && !defined(USE_SKINNING)
if(uSnow[0]>0.){
  vec3 at=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
  vec2 q=mod(at.xz,512.);
  float broad=snowNoise(q*.45), fine=snowNoise(q*3.7), mid=snowNoise(q*1.3+7.), up=dot(nonPerturbedNormal,viewMatrix[1].xyz);
  // the first flakes lie in patches, which grow together
  float lies=smoothstep(.0,.35,uSnow[0]*1.5-broad*.7-fine*.2-snowLess*.9);
  float k=lies*smoothstep(.38,.8,up+(fine-.5)*.22)*(1.-.55*snowThin);
  #ifdef USE_ALPHATEST
  k*=.55; // leaves and grass only catch a dusting
  #endif
  // thin: a shade of what lies under it shows through, more where it is shallow
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.85)*(.84+.1*mid+.08*fine)*(1.-.3*snowThin),k*(.74+.2*broad));
  roughnessFactor=mix(roughnessFactor,.82,k); metalnessFactor*=1.-k;
}
#endif
`;

let installed = false;
/** Before any shader is compiled. */
export function installSnow() {
  if (installed) return;
  installed = true;
  const chunks = THREE.ShaderChunk;
  chunks.lights_physical_pars_fragment = PARS + chunks.lights_physical_pars_fragment;
  chunks.lights_physical_fragment = COVER + chunks.lights_physical_fragment;
  THREE.ShaderLib.standard.uniforms.uSnow = THREE.ShaderLib.physical.uniforms.uSnow = { value: snow };
}

/** For what snow does not settle on: people and animals, water, the insides of vehicles and stations. */
export function noSnow(material) {
  for (const m of [material].flat()) m.defines = { ...m.defines, NO_SNOW: '' };
  return material;
}

/* From the scene below ground to the screen: smooth edges, a little glow round the tubes, film tones. */
import { THREE } from '../shared/util.js';
export function screen(renderer) {
  const gl = renderer.isWebGPURenderer ? null : renderer.getContext(), half = !gl || gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); if (!half) return (scene, cam) => { renderer.setRenderTarget(null); renderer.render(scene, cam); };
  const size = new THREE.Vector2(), o = { type: THREE.HalfFloatType, generateMipmaps: false }, full = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 }), small = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false }));
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const quad = new THREE.Mesh(tri), stage = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; stage.add(quad);
  const pass = (fs, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D tA; ' + fs, uniforms: { tA: { value: null }, ...uniforms }, depthTest: false, depthWrite: false, ...more });
  const blur = pass('uniform vec2 uD; uniform float uCut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.09); s+=max(min(texture2D(tA,vUv+uD*float(i)).rgb,vec3(6.))-uCut,0.)*k; w+=k; } gl_FragColor=vec4(s/w,1.); }', { uD: { value: new THREE.Vector2() }, uCut: { value: 0 } }, { toneMapped: false });
  const last = pass('uniform sampler2D tB; void main(){ vec2 q=vUv-.5; gl_FragColor=vec4((texture2D(tA,vUv).rgb+texture2D(tB,vUv).rgb*.3)*(1.-.35*dot(q,q)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', { tB: { value: null } });
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, eye); };
  return (scene, cam) => {
    renderer.getDrawingBufferSize(size); const w = size.x, h = size.y; if (full.width !== w || full.height !== h) { full.setSize(w, h); for (const s of small) s.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); }
    renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, cam);
    blur.uniforms.tA.value = full.texture; blur.uniforms.uCut.value = 1.1; blur.uniforms.uD.value.set(4 / w, 0); run(blur, small[0]); blur.uniforms.tA.value = small[0].texture; blur.uniforms.uCut.value = 0; blur.uniforms.uD.value.set(0, 4 / h); run(blur, small[1]);
    last.uniforms.tA.value = full.texture; last.uniforms.tB.value = small[1].texture; run(last, null);
  };
}

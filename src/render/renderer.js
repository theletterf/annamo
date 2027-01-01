import { installSnow } from '../shared/snowCover.js';
import { FAULT, MOBILE } from '../shared/detail.js';
import { REACH, THREE } from '../shared/util.js';
import { guardDevice, tryWebGPU } from './graphics.js';
import { RETRO, facets } from './retro.js';
import { nearFirst } from './shroud.js';
import { keepVariants } from './variants.js';
import { PHONE } from '../shared/spent.js';

async function webgpu(view, log) {
  if (!new URLSearchParams(location.search).has('webgpu') || !navigator.gpu || RETRO || !tryWebGPU(window)) return null;
  try {
    log.begin('WebGPU', () => ({ mode: 'initializing' }));
    const { nativeRenderer } = await import('./gpu.js');
    return await nativeRenderer(view);
  } catch (e) {
    log.fail('Initialization failed', e);
    console.warn('Using WebGL', e);
    return null;
  }
}
function webgl(canvas, refused) {
  canvas.addEventListener('webglcontextcreationerror', e => refused(e.statusMessage), { once: true });
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setOpaqueSort(nearFirst);
    keepVariants(renderer);
    // three.js shrinks whatever is larger than this on its way to the card.
    if (FAULT) renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, 2048);
    return renderer;
  } catch {
    return null;
  }
}
/** What draws the city: WebGPU where it is asked for and works, WebGL 2 otherwise, and `renderer` null where there is neither.
    `lost(reason)` is called when WebGPU gives up; `recover` does so for any other reason. */
export async function makeRenderer(canvas, hi, lost, log) {
  const gpu = await webgpu(canvas, log), native = !!gpu;
  if (RETRO) facets();
  installSnow();
  let blocked = false;
  const recover = native ? guardDevice(gpu, lost) : undefined, renderer = gpu ?? webgl(canvas, why => { blocked = /block/i.test(why); });
  if (!renderer) return { renderer, blocked };
  REACH.fullWebGL = hi && !native;
  REACH.hide = !!MOBILE && !native;
  PHONE.spare = !!MOBILE && !native && !RETRO;
  REACH.k = MOBILE?.reach ?? (hi ? 1 : .7);
  REACH.light = !hi;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = hi;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .9; // only where the finishing touches of post.js cannot run
  return { renderer, native, recover, view: native ? renderer.domElement : canvas };
}

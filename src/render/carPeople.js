import * as THREE from 'three';

// Only moving car glass reads this picture. The alpha byte identifies the car
// by distance to its origin, so one car cannot borrow the driver behind it.
export const carPeople = { value: null };
let target;
const size = new THREE.Vector2();
export function drawCarPeople(renderer, scene, camera) {
  carPeople.value = null;
  const people = scene.carPeople;
  if (!renderer.isWebGLRenderer || !people?.visible) return;
  const previous = renderer.getRenderTarget();
  if (previous) size.set(previous.width, previous.height);
  else renderer.getDrawingBufferSize(size);
  target ??= new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  target.setSize(size.x, size.y);
  const alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap;
  const enabled = shadows.enabled;
  try {
    shadows.enabled = false;
    renderer.setRenderTarget(target);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(people, camera);
    carPeople.value = target.texture;
  } finally {
    renderer.setClearAlpha(alpha);
    renderer.setRenderTarget(previous);
    shadows.enabled = enabled;
  }
}

import * as THREE from 'three';

// Only moving car glass reads this picture. The alpha byte identifies the car
// by distance to its origin, so one car cannot borrow the driver behind it.
// Mark the texture as rendered even if a car compiles before any riders
// are visible. The WebGPU shader then uses the correct origin for texelFetch.
export const carPeople = { value: null, drawn: true };
const targets = new WeakMap();
const size = new THREE.Vector2();
export function drawCarPeople(renderer, scene, camera) {
  carPeople.value = null;
  const people = scene.carPeople;
  if (!people?.visible) return;
  const previous = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
  if (previous) size.set(previous.width, previous.height);
  else renderer.getDrawingBufferSize(size);
  const target = peopleTarget(renderer, size.x, size.y);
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
    renderer.setRenderTarget(previous, face, mip);
    shadows.enabled = enabled;
  }
}

function peopleTarget(renderer, width, height) {
  let target = targets.get(renderer);
  if (target?.width === width && target.height === height) return target;
  target?.dispose();
  target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter
  });
  targets.set(renderer, target);
  return target;
}

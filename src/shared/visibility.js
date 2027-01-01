import { Matrix4, Sphere } from 'three';

const matrix = new Matrix4(), sphere = new Sphere();

// Three asks separately for the eye, each side of the reflection and each shadow.
// A cell's single sphere frequently spans the whole close shadow map even when
// none of the things in it do. Stop at the first possible hit. No buffer edits.
function anyInstance(frustum) {
  const { geometry, instanceMatrix, count, matrixWorld } = this;
  const bound = geometry.boundingSphere;
  for (let i = 0; i < count; i++) {
    matrix.fromArray(instanceMatrix.array, i * 16);
    sphere.copy(bound);
    sphere.radius += this.motionMargin;
    sphere.applyMatrix4(matrix).applyMatrix4(matrixWorld);
    if (frustum.intersectsSphere(sphere)) return true;
  }
  return false;
}

/** While a side of the street's reflections is drawn, where it is taken from. */
export const reflecting = { from: null };
// A side has 128 dots across a right angle, and is blurred before anything shows it. A thing whose radius is under this share
// of how far off it stands fills two of them at most, so its square of the city stays out.
const TINY = .012;

function tooSmall(mesh) {
  const { from } = reflecting;
  if (!from) return false;
  const { center, radius } = mesh.boundingSphere;
  sphere.center.copy(center).applyMatrix4(mesh.matrixWorld);
  return mesh.largest < (sphere.center.distanceTo(from) - radius) * TINY;
}

/** The radius of the largest copy: some are stretched far beyond their shape. */
function largest({ geometry, instanceMatrix, count }) {
  let most = 0;
  for (let i = 0; i < count; i++) most = Math.max(most, matrix.fromArray(instanceMatrix.array, i * 16).getMaxScaleOnAxis());
  return geometry.boundingSphere.radius * most;
}

function inCell(frustum) {
  return frustum.intersectsObject(this) && !tooSmall(this) && anyInstance.call(this, frustum);
}

// The old cell sphere continues to govern switching to the far model. Moving
// batches have no fixed cell and must use the current transforms and count.
export function cullInstances(mesh, margin, fixed = false) {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  mesh.motionMargin = margin;
  if (fixed) {
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    mesh.largest = largest(mesh);
  }
  mesh.intersectsFrustum = fixed ? inCell : anyInstance;
  mesh.frustumCulled = true;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cullInstances, reflecting } from '../src/shared/visibility.js';
import { indexProp } from '../src/shared/propGeometry.js';

function view(x) {
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 50);
  camera.position.set(x, 0, 10);
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

test('a shadow between two rows can skip the cell while the eye and another shadow still see it', () => {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  batch.position.x = 100;
  batch.updateMatrixWorld();
  batch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-20, 0, 0));
  batch.setMatrixAt(1, new THREE.Matrix4().makeTranslation(20, 0, 0));
  batch.computeBoundingSphere();
  const original = batch.boundingSphere.clone();
  assert.ok(batch.intersectsFrustum(view(100)));
  cullInstances(batch, 1, true);
  assert.ok(!batch.intersectsFrustum(view(100)));
  assert.ok(batch.intersectsFrustum(view(120)));
  assert.ok(batch.intersectsFrustum(view(80)));
  assert.deepEqual(batch.boundingSphere, original);
  assert.equal(batch.count, 2);
});

test('moving batches respect the current count, transforms, nonuniform scale and motion beyond the rest pose', () => {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2);
  batch.frustumCulled = false;
  batch.count = 1;
  batch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(15, 0, 0));
  batch.computeBoundingSphere();
  cullInstances(batch, 2);
  assert.ok(batch.frustumCulled);
  assert.ok(!batch.intersectsFrustum(view(0))); // Unused identity transform at the origin.
  batch.setMatrixAt(0, new THREE.Matrix4().makeScale(3, 1, 1).setPosition(9, 0, 0));
  assert.ok(batch.intersectsFrustum(view(0)));
  batch.setMatrixAt(0, new THREE.Matrix4().makeTranslation(-3, 0, 0));
  assert.ok(batch.intersectsFrustum(view(0)));
  batch.count = 0;
  assert.ok(!batch.intersectsFrustum(view(0)));
});

test('indexed props expand to the identical ordered bits, including normals, seams and near matches', () => {
  const geometry = new THREE.BoxGeometry().toNonIndexed();
  const uv = geometry.attributes.uv;
  uv.setX(0, 1e-10);
  const original = geometry.attributes;
  const before = {...original};
  indexProp(geometry);
  assert.ok(geometry.attributes.position.count < before.position.count);
  const index = geometry.index;
  indexProp(geometry);
  assert.equal(geometry.index, index);
  const expanded = geometry.toNonIndexed();
  for (const [name, a] of Object.entries(before)) {
    assert.deepEqual(expanded.attributes[name].array, a.array);
  }
});

test('a square whose things are specks in a reflection stays out of it, and stretched ones do not', () => {
  const row = scale => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
    m.setMatrixAt(0, new THREE.Matrix4().makeScale(scale, scale, scale));
    m.computeBoundingSphere();
    cullInstances(m, 1, true);
    return m;
  };
  const small = row(1), stretched = row(20), seen = view(0);
  reflecting.from = new THREE.Vector3(0, 0, 200);
  try {
    assert.ok(!small.intersectsFrustum(seen));
    assert.ok(stretched.intersectsFrustum(seen));
    reflecting.from.z = 10;
    assert.ok(small.intersectsFrustum(seen));
  } finally { reflecting.from = null; }
  assert.ok(small.intersectsFrustum(seen));
});

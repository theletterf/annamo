import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadSimplifier, shadowOnly, standing, thinned } from '../src/traffic/parkedShapes.js';

const ball = (w, h) => {
  const g = new THREE.SphereGeometry(1, w, h), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setAttribute('mt', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true));
  return g;
};
const sun = () => {
  const c = new THREE.OrthographicCamera(-45, 45, 45, -45, 10, 620); c.position.set(0, 300, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
};
const eye = () => {
  const c = new THREE.PerspectiveCamera(60, .5, .1, 900); c.position.set(0, 0, 9); c.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
};

test('a thinned car shares its corners, keeps its size and loses most triangles', async () => {
  await loadSimplifier();
  const g = ball(40, 30), few = thinned(g), box = f => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of f.index.array) b.expandByPoint(v.fromBufferAttribute(f.attributes.position, i)); return b.getSize(new THREE.Vector3()); };
  assert.equal(few.attributes.position, g.attributes.position);
  assert.ok(few.index.count < g.index.count * .45 && few.index.count > 60);
  for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs(box(few)[axis] - 2) < .15);
});
test('a parked car has one shape more, and its silhouette throws the shadow unseen', async () => {
  await loadSimplifier();
  const geos = [ball(30, 20), ball(20, 14), ball(16, 10), ball(6, 4)], K = { car: { mat: new THREE.MeshBasicMaterial(), geos } };
  standing(K);
  assert.equal(K.car.standing.geos.length, 5);
  const size = g => { g.computeBoundingBox(); return g.boundingBox.max.y; };
  assert.ok(size(K.car.standing.shade.geos[0]) < size(geos[3]));
  const dark = shadowOnly(new THREE.Mesh(K.car.standing.shade.geos[0], K.car.mat));
  assert.equal(dark.castShadow, true);
  assert.equal(dark.intersectsFrustum(sun()), true); assert.equal(dark.intersectsFrustum(eye()), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Shelf, Sights, still } from '../src/shared/shelf.js';

const seen = shelf => { const list = []; shelf.traverseVisible(o => list.push(o)); return list.slice(1); };
const mesh = (x, visible = false) => { const m = new THREE.Mesh(); m.position.x = x; m.updateMatrix(); m.visible = visible; return m; };

test('only what shows is gone through for a picture, and all of it for loading or freeing', () => {
  const square = new THREE.Group(), shelf = new Shelf(), [a, b, c] = [mesh(1), mesh(2), mesh(3, true)];
  square.add(shelf); shelf.add(a).add(b).add(c);
  assert.deepEqual(shelf.children, [c]);
  shelf.show(a, true); shelf.show(c, false); shelf.settle();
  assert.deepEqual(shelf.children, [a]); assert.deepEqual(seen(shelf), [a]);
  shelf.show(b, true); shelf.show(c, true); shelf.settle();
  assert.deepEqual(shelf.children, [a, b, c]);
  shelf.show(a, false); shelf.show(b, false); shelf.show(c, false); shelf.settle();
  const all = []; square.traverse(o => all.push(o));
  assert.deepEqual(shelf.children, []); assert.deepEqual(all, [square, shelf, a, b, c]);
});
test('what lies on a shelf stands in its place from the start', () => {
  const square = new THREE.Group(), shelf = new Shelf(), a = mesh(5);
  square.position.x = 100; square.add(shelf); square.updateMatrixWorld(true); shelf.add(a);
  assert.equal(a.matrixWorld.elements[12], 105);
});
test('a still group is worked out once, and again only when asked for', () => {
  const group = new THREE.Group(), a = mesh(5); group.add(a); still(group);
  assert.equal(a.matrixWorld.elements[12], 5);
  a.position.x = 6; group.updateMatrixWorld(); assert.equal(a.matrixWorld.elements[12], 5);
  group.updateMatrixWorld(true); assert.equal(a.matrixWorld.elements[12], 6);
});

test('sights show only within their own reach, and whoever goes through all of them finds the hidden ones too', () => {
  const s = new Sights(), box = x => new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2).translate(x, 0, 0)), near = box(0), far = box(1000), eye = new THREE.Object3D();
  s.take(near, 100); s.take(far, 300); assert.equal(s.children.length, 2);
  const look = x => { eye.position.x = x; eye.updateMatrixWorld(true); s.update(eye); return [...s.children]; };
  assert.deepEqual(look(0), [near]); assert.deepEqual(look(500), []); assert.deepEqual(look(800), [far]);
  assert.equal(far.position.x, 1000); assert.equal(far.matrixWorld.elements[12], 1000);
  const all = []; s.traverse(o => all.push(o)); assert.deepEqual(all, [s, near, far]);
});

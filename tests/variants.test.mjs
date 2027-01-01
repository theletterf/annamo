import test from 'node:test';
import assert from 'node:assert/strict';
import { keepVariants } from '../src/render/variants.js';

/** Stands in for three.js: keeps one state for each material and works it out anew when the kind of thing changes. */
function fake() {
  const kept = new Map(), renderer = { worked: 0, drawn: [] };
  renderer.properties = { get: m => kept.get(m) ?? kept.set(m, {}).get(m) };
  renderer.renderBufferDirect = (camera, scene, geometry, material, object) => {
    const p = renderer.properties.get(material), many = !!object.isInstancedMesh;
    if (p.__version !== material.version || p.many !== many) { renderer.worked++; Object.assign(p, { __version: material.version, many, program: `${many} ${material.version}` }); }
    renderer.drawn.push(p.program);
  };
  keepVariants(renderer);
  return renderer;
}

test('a material shared by single things and copies is worked out once for each, and again after it changes', () => {
  const r = fake(), material = { version: 0 }, one = {}, many = { isInstancedMesh: true, instanceColor: null };
  const draw = o => r.renderBufferDirect(null, null, null, material, o, null);
  for (let i = 0; i < 5; i++) { draw(one); draw(many); }
  assert.equal(r.worked, 2);
  assert.deepEqual(r.drawn.slice(-2), ['false 0', 'true 0']);
  material.version = 1;
  draw(one); draw(many); draw(one);
  assert.equal(r.worked, 4);
  assert.deepEqual(r.drawn.slice(-3), ['false 1', 'true 1', 'false 1']);
});

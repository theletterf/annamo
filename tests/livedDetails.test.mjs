import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { STREET_DETAIL } from '../cities/barcelona/facts.js';
import * as other from '../cities/roma/facts.js';
import { balconyObjects, shopObjects, streetKit, stripedAwning, washing } from '../src/buildings/livedDetails.js';
import { roadRepairs, wearRepairs } from '../src/street/repairs.js';

test('balcony objects fit their depth, floor and width and are repeatable', () => {
  const keys = Array.from({ length: 60 }, (_, i) => i), colors = STREET_DETAIL.balcony;
  const furniture = (key, width, depth = .68, floor = 1) => balconyObjects(key, width, depth, floor, colors);
  const roomy = keys.map(key => furniture(key, 2.4));
  assert.ok(roomy.some(Boolean) && roomy.some(o => o === null));
  assert.deepEqual(roomy, keys.map(key => furniture(key, 2.4)));
  for (const o of roomy.filter(Boolean)) assert.ok(Math.abs(o.along) < .7 && o.out < .4 && colors.includes(o.color));
  assert.ok(keys.every(key => !furniture(key, 1.45) && !furniture(key, 2.4, .45) && !furniture(key, 2.4, .9, 6)));
  assert.equal(other.STREET_DETAIL, undefined);
});

test('street furniture needs an entrance and a clear pedestrian strip', () => {
  const keys = Array.from({ length: 60 }, (_, i) => i);
  const mount = (key, door, free = () => true) => shopObjects('crates', key, 3.8, door, free);
  const accepted = keys.map(key => mount(key, -.26)).filter(Boolean);
  assert.ok(accepted.length > 10);
  assert.ok(accepted.every(o => o.along > 0 && o.out > 0 && o.out < .6));
  assert.ok(keys.every(key => !mount(key, null) && !mount(key, .3, (x,z) => z < 1.5)));
});

test('washing, awnings and frontage props are finite and small enough for street batches', () => {
  const k = {};
  streetKit(k, o => new MeshStandardMaterial(o));
  for (const geometry of [washing(), stripedAwning(), ...Object.values(k).map(([g]) => g)]) {
    assert.ok(geometry.attributes.position.count < 1500);
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
    assert.equal(geometry.attributes.position.count, geometry.attributes.color.count);
  }
  const clothes = washing();
  clothes.computeBoundingBox();
  assert.ok(clothes.boundingBox.max.x < .9 && clothes.boundingBox.min.x > -.9);
  assert.ok(clothes.boundingBox.min.y > .6);
});

test('road repairs obey quality limit, pavement mask and vertical level', () => {
  const edge = (x,z,top = false) => [null,null,1,7,null,[x,z,x+43,z],[],null,top];
  const edges = Array.from({length:56}, (_,i) => edge(10+(i%7)*50,10+Math.floor(i/7)*40));
  const open = (_,z) => z < 250;
  const rows = roadRepairs(edges,17,8,open);
  assert.equal(rows.length, 8);
  assert.deepEqual(rows, roadRepairs(edges,17,8,open));
  assert.ok(rows.every(o => o.ring.every(([x,z]) => x > 0 && z < 250)));
  assert.deepEqual(roadRepairs(edges.map(e => [...e.slice(0,8),true]),17,8,open), []);
  let mesh;
  wearRepairs({ seed:17,W:{ edges },paved:(_,z) => !open(_,z),bridged:() => false,street:() => 5,own:o => { mesh = o; } },8);
  assert.ok(mesh);
  const { position, normal } = mesh.geometry.attributes;
  for (let i=0; i<position.count; i++) {
    assert.ok(Math.abs(position.getY(i)-5.009) < 1e-5);
    assert.ok(normal.getY(i) > .99);
  }
});

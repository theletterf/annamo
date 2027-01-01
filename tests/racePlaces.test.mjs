import test from 'node:test';
import assert from 'node:assert/strict';
import { Marathon } from '../src/player/marathon.js';
import { land } from '../src/shared/land.js';
import { TABLE, around, beside, dropped, from, helpers, offWalls, open, racePlaces, turned } from '../src/street/racePlaces.js';
import { Walls } from '../src/street/walls.js';
import { world } from './support.mjs';

land.load({ nx: 2, nz: 2, x0: 0, z0: 0, d: [0, 0, 0, 0] }); // flat ground
const plan = world('marathon.json', new URL('../cities/roma/public/world/', import.meta.url)), places = racePlaces(plan), race = new Marathon(plan);
const NORTH = { x: 0, z: 0, ux: 0, uz: -1 }; // the course runs north, so that x is to the right of it
const walls = list => { const w = new Walls(); for (const s of list) w.push(s); return w; };
const near = (a, b, d = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) < d);

test('an arch at every end of a stage, a sign at every kilometre, and water where strength comes back', () => {
  const { arches, signs, tables } = places;
  assert.deepEqual([arches.length, signs.length, tables.length], [race.stages.length + 1, 42, race.tables.length]);
  const along = (list, at, what) => list.forEach((p, i) => {
    const q = race.place(at(i)), d = Math.hypot(p.x - q.x, p.z - q.z);
    assert.ok(d < 26, `${what} ${i}: ${d} m`);
  });
  along(arches, i => i ? race.stages[i - 1].to : 0, 'arch');
  along(signs, i => (i + 1) * 1000, 'sign');
  along(tables, i => race.tables[i], 'table');
  for (const p of [...signs, ...tables]) assert.ok(Math.abs(p.off) >= 4.4 && Math.abs(p.off) < 10, `${p.off}`);
  assert.deepEqual(racePlaces({}), { arches: [], signs: [], tables: [] }, 'an older file has none');
});
test('right of the course is right, and an arch faces those who come', () => {
  assert.ok(near(from(NORTH, 3, 0), [3, 0]) && near(from(NORTH, 0, 10), [0, -10]));
  assert.ok(Math.abs(turned(NORTH)) < 1e-9);
});
test('a wall on the way is found, but not what the race puts up', () => {
  const w = walls([[4, -9, 4, 9]]);
  w.push([2, -9, 2, 9], 'closures');
  assert.ok(Math.abs(open(w, [0, 0], [8, 0]) - .5) < 1e-9);
  assert.equal(open(w, [0, 0], [-8, 0]), 1);
});
test('things at the side of the road keep off houses, and leave the street free', () => {
  const p = { ...NORTH, off: 6 };
  assert.ok(near([beside(p, walls([]), .5).x], [6]));
  assert.ok(near([beside(p, walls([[5, -99, 5, 99]]), .5).x], [4.5]), 'nearer to the line');
  const other = beside(p, walls([[3, -99, 3, 99]]), .5);
  assert.ok(near([other.x, other.side], [-6, -1]), 'on the other side');
  const lamp = beside(p, walls([[3, -1, 3, 1], [-3, -1, -3, 1]]), .5, TABLE.long / 2);
  assert.ok(lamp && Math.abs(lamp.z) >= 4, 'a few steps on');
  assert.equal(beside(p, walls([[3, -99, 3, 99], [-3, -99, -3, 99]]), .5), null, 'an alley has no room');
});
test('the legs of an arch stand before the houses', () => {
  const { left, right } = offWalls({ ...NORTH, left: 7, right: 7 }, walls([[5, -9, 5, 9]]));
  assert.ok(near([left, right], [7, 4.45]));
});
test('nobody walks through a table, and the volunteers look at the runners over it', () => {
  for (const side of [1, -1]) {
    const p = { ...NORTH, x: 6 * side, side }, w = walls(around(p, 0, TABLE.deep, TABLE.long));
    assert.ok(w.out({ x: 6 * side - side * .5, z: 1 }, .3, 0));
    assert.equal(w.ray(0, 0, 9 * side, 0, 0), 1);
    for (const q of helpers(p)) {
      assert.ok(Math.abs(q.x) > 6.5 && Math.abs(q.z) < TABLE.long / 2);
      assert.ok(-Math.sin(q.home) * side < -.99, 'towards the line');
    }
    for (const [right, on] of dropped(p, 30, Math.random)) assert.ok(right * side < 0 && on > 0, 'cups lie further on, on the road');
  }
});

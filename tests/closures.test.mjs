import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDE, fences, patrols, walls } from '../src/traffic/closed.js';
import { Marathon } from '../src/player/marathon.js';
import { land } from '../src/shared/land.js';
import { limitOf } from '../src/shared/limit.js';
import { WIDE as OFF } from '../src/player/marathon.js';
import { Walls } from '../src/street/walls.js';
import { world } from './support.mjs';

land.load({ nx: 2, nz: 2, x0: 0, z0: 0, d: [0, 0, 0, 0] }); // flat ground
const plan = world('marathon.json', new URL('../cities/roma/public/world/', import.meta.url)), CAR = { l: 4.1, w: 1.8 };
const rows = fences(plan), cars = patrols(plan), shut = walls(rows, cars, CAR);
/** The points of the course, a metre apart. */
const course = (() => { const m = new Marathon(plan), o = []; for (let s = 0; s < m.length; s++) o.push(m.place(s)); return o; })();
function solid() {
  const w = new Walls();
  for (const s of shut) w.push(Object.assign([...s], { low: s.low, open: s.open }), 'closures');
  return w;
}

test('streets are closed all along the course, with a police car at many of them', () => {
  assert.ok(rows.length > 500 && cars.length > 200, `${rows.length} rows, ${cars.length} cars`);
  for (let km = 0; km < 42; km += 3) {
    const part = course.slice(km * 1000, km * 1000 + 3000), near = rows.filter(r => part.some(p => Math.hypot(p.x - r.x, p.z - r.z) < 30));
    assert.ok(near.length > 10, `km ${km}: ${near.length} rows`);
  }
});
test('nothing stands in the way of the runners', () => {
  const w = solid();
  for (const [i, { x, z }] of course.entries()) {
    const p = { x, z };
    assert.equal(w.out(p, 2, 0), null, `km ${i / 1000}`);
  }
});
test('nobody walks through a row or a police car, but one sees over them', () => {
  const w = solid();
  for (const { x, z, ux, uz } of rows.slice(0, 40)) {
    const p = { x: x - uz * .1, z: z + ux * .1 };
    assert.ok(w.out(p, .3, 0));
    assert.equal(w.ray(x - uz * 3, z + ux * 3, x + uz * 3, z - ux * 3, 0), 1);
  }
  assert.ok(w.out({ x: cars[0].x + CAR.w / 2, z: cars[0].z }, 1.5, 0));
  w.drop('closures');
  assert.equal(w.m.size, 0, 'all gone with the mode');
});
test('a row is as long as its barriers, and a car looks where it is said to', () => {
  const [row] = fences({ fences: [10, 20, 90, 3] }), [a] = walls([row], [], CAR);
  assert.ok(Math.abs(Math.hypot(a[2] - a[0], a[3] - a[1]) - 3 * WIDE) < 1e-9);
  assert.ok(Math.abs(a[0] - 10) < 1e-9 && a[1] < 20 && a[3] > 20);
  const [{ yaw }] = patrols({ cars: [0, 0, 0] });
  assert.ok(Math.abs(-Math.sin(yaw) - 1) < 1e-9, 'heading 0 is east');
  assert.deepEqual(fences({}), []);
});
test('the curtain of light lets one run the whole course, and nobody gets off it', () => {
  const ring = limitOf(plan.shield), { line } = new Marathon(plan);
  for (const [i, { x, z }] of course.entries()) if (i) assert.ok(!ring.leaves(course[i - 1].x, course[i - 1].z, x, z), `km ${i / 1000}`);
  const off = (x, z) => Math.min(...line.slice(1).map(([bx, bz], i) => {
    const [ax, az] = line[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }));
  for (let i = 0; i < course.length; i += 250) for (let a = 0; a < 6; a += Math.PI / 3) { // straight away from the course, in six directions
    let { x, z } = course[i], held = false;
    for (let k = 0; k < 400 && !held && off(x, z) < 60; k++) {
      const X = x + Math.cos(a) * .25, Z = z + Math.sin(a) * .25;
      if (ring.leaves(x, z, X, Z)) held = true; else { x = X; z = Z; }
    }
    assert.ok(off(x, z) <= OFF + .5 || !held && off(x, z) < 60, `km ${i / 1000}: ${off(x, z)} m`);
  }
});
test('inside stays inside at a sharp corner of the curtain', () => {
  const ring = limitOf([[0, 0, 100, 0, 0, 20, 0, 0]]); // a wedge, with the inside on the left
  assert.ok(ring.past(50, 5) < 0);
  for (const [x, z] of [[110, 1], [110, -1], [110, 4]]) assert.ok(ring.past(x, z) > 0, `${x}, ${z}`);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { H, land, lower } from '../src/shared/land.js';
import { inBed, levelAt, river, setRiver, wading } from '../src/shared/river.js';
import { Decks } from '../src/street/decks.js';
import { ramps, walls } from '../cities/barcelona/drawings/riverPlan.js';
import { steps, taken } from '../cities/barcelona/drawings/steps.js';
import { world } from './support.mjs';

land.load(world('heights.json')); const before = Float32Array.from({ length: land.nx * land.nz }, (_, k) => land.at(k)); land.split(world('seafront.json')); const both = land.rings.length; land.split(world('river.json')); setRiver(world('river.json'));
const middle = river.axis.filter((_, i) => i > 8 && i < river.axis.length - 8);

test('the river has a ground of its own beside that of the waterfront', () => {
  assert.equal(both, 1); assert.equal(land.rings.length, 2); assert.ok(lower(2900, -150)); assert.ok(inBed(...middle[40])); assert.ok(!inBed(2900, -150));
  assert.ok(Math.abs(H(0, 0) - before[-land.z0 * land.nx - land.x0] / 10) < .01, 'far away nothing has moved');
});
test('its walls stand three to five metres over the meadows, as surveyed', () => {
  const fall = []; for (const { a, b, nx, nz } of walls()) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [x, z] = [m[0] + nx, m[1] + nz]; assert.ok(lower(x, z) && !lower(m[0] - nx, m[1] - nz), `sides at ${m}`); fall.push(H(m[0] - nx, m[1] - nz) - H(x, z)); }
  fall.sort((p, q) => p - q); const half = fall[fall.length >> 1]; assert.ok(half > 3 && half < 4.8, `${half}`);
});
test('the water falls all the way to the sea, lies below the meadows and can be waded', () => {
  for (let i = 1; i < river.axis.length; i++) assert.ok(river.axis[i][2] <= river.axis[i - 1][2]);
  assert.ok(river.axis.at(-1)[2] < .5);
  for (const [x, z, y] of middle) { const d = y - H(x, z); assert.ok(d > .5 && d < 1.5, `${d} deep at ${x}, ${z}`); assert.ok(Math.abs(wading(x, z, H(x, z)) - d) < .1); assert.equal(wading(x, z, y + 5), 0, 'not on a bridge'); assert.ok(taken(x, z)); }
});
test('every ramp leads from the top of the wall evenly down to the meadow', () => {
  assert.ok(ramps().length >= 9);
  for (const r of ramps()) {
    const [a, b] = [r[0], r.at(-1)], way = r.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0);
    assert.ok(a[2] > b[2]); assert.ok((a[2] - b[2]) / way < .2, `${((a[2] - b[2]) / way).toFixed(2)} at ${a}`);
    assert.ok(Math.abs(b[2] - H(b[0], b[1])) < .3); assert.ok(Math.abs(steps(a[0], a[1]) - a[2]) < .2); assert.ok(levelAt(b[0], b[1]) < b[2]);
  }
});
test('the footbridge at Passeig d\'Antonio Machado runs level from one wall to the other', () => {
  const d = new Decks(world('6_-6.json')['13_-12'].road), at = t => [5407 + 81 * t - 5200, -4495 - 122 * t + 4800];
  for (let t = .02; t < .99; t += .02) { const [x, z] = at(t), ground = H(x + 5200, z - 4800), y = d.height(x, z, ground, 7.9); assert.ok(y > 7.3 && y < 8.3, `${y} at ${t.toFixed(2)}`); }
});

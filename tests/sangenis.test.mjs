import test from 'node:test';
import assert from 'node:assert/strict';
import { land, H, lower } from '../src/shared/land.js';
import { STAIRS, at, ends, rise, steps, taken, way } from '../cities/barcelona/drawings/sangenisPlan.js';
import { world } from './support.mjs';

land.load(world('heights.json')); const streets = world('harbor.json'); for (const b of Object.values(streets)) land.split(b);

test('Carrer de Josep Sangenís lies on two levels where its wall stands', () => {
  assert.equal(streets.sangenis.look, 'brick');
  for (const [low, high] of [[[-1016.6, -4653.7], [-1009.2, -4650.4]], [[-1044.6, -4626.6], [-1034, -4624]]]) { assert.ok(lower(...low)); assert.ok(!lower(...high)); assert.ok(H(...high) - H(...low) > 2.5); }
  assert.ok(Math.abs(H(-1090, -4599, true) - H(-1090, -4599, false)) < 1.2); // and its ends meet
});
test('the stairs climb evenly from one pavement to the other, and only they are open', () => {
  const [top, low] = ends(); assert.ok(top - low > 2); assert.ok(Math.abs(rise(0) - top) < 1e-9 && Math.abs(rise(STAIRS.l) - low) < 1e-9);
  for (let d = .25; d <= STAIRS.l; d += .25) { const fell = rise(d - .25) - rise(d); assert.ok(fell >= -1e-9 && fell < .25, `${fell} at ${d}`); }
  assert.ok(Math.abs(steps(...at(0, 5)) - rise(5)) < 1e-9); assert.equal(steps(...at(3, 5)), -Infinity); assert.ok(taken(...at(0, 5)));
  assert.ok(way(at(0, 0))); assert.ok(!way(at(STAIRS.w / 2, 5)));
});

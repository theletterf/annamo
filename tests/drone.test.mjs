import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDrone } from '../src/player/drone.js';

/** Flat ground with one house, 10 m high, from z = -30 to -20. */
function fly(tile = () => true) {
  const house = { rings: [[-5, -30, 5, -30, 5, -20, -5, -20]], lo: -6, hi: 10, open: false };
  const me = { x: 0, y: 0, z: 0, yaw: 0, gy: 0, v: 0, vy: 0, h: 0, lean: 0, pitch: 0 };
  const drone = makeDrone({ me, say() {}, sound: { thud() {} }, limit: { leaves: () => false },
    tiles: { height: () => 0, tile, aloft() {} }, solid: { out: () => null },
    blocks: { near: (x, z, r, f) => f(house) } });
  const run = (seconds, sticks = {}) => { for (let i = 0; i < seconds * 60; i++) drone.step(1 / 60, sticks); };
  return { me, drone, run };
}

test('the drone takes off, hovers, and is put away where the pilot stood', () => {
  const { me, drone, run } = fly();
  drone.launch();
  run(4);
  const height = me.h;
  assert.ok(height > 1.5 && height < 4, 'hovers over the pilot’s head');
  run(3);
  assert.ok(Math.abs(me.h - height) < .05);
  drone.leave();
  assert.deepEqual([me.x, me.z, me.h, drone.home], [0, 0, 0, null]);
});

test('a wall stops the drone, and it can climb over the house and land on its roof', () => {
  const { me, drone, run } = fly();
  drone.launch();
  run(8, { ahead: 1 });
  assert.ok(me.z > -20, 'stopped in front of the house');
  run(3, { up: 1 });
  assert.ok(me.y > 11);
  run(1.3, { ahead: 1 });
  assert.ok(me.z < -20 && me.z > -30, 'over the roof: ' + me.z);
  run(2);
  run(6, { up: -1 });
  assert.ok(Math.abs(me.y - 10.12) < .05, 'on the roof: ' + me.y);
});

test('Vortex climbs, boosts to 250 km/h, brakes to hover and returns', () => {
  const { me, drone, run } = fly();
  me.travel = 'vortex';
  drone.launch();
  run(2, { up: 1 });
  run(3, { ahead: 1 });
  assert.ok(Math.abs(me.v * 3.6 - 150) < .001);
  run(6, { ahead: 1, fast: true });
  assert.ok(Math.abs(me.v - 250 / 3.6) < .001);
  assert.ok(me.z < -270);
  run(4);
  assert.equal(me.v, 0);
  drone.leave();
  assert.equal(me.z, 0);
});

test('Vortex stops at the house and can land on its roof', () => {
  const { me, drone, run } = fly();
  me.travel = 'vortex';
  drone.launch();
  run(1.5, { ahead: 1, fast: true, up: -1 });
  assert.ok(me.z > -17 && me.z < -14);
  run(1.4, { up: 1 });
  run(.8, { ahead: 1 });
  run(3, { up: -1 });
  assert.equal(me.y, 11.2);
});

test('Vortex waits at an unloaded square and resumes when it arrives', () => {
  let loaded = false;
  const { me, drone, run } = fly((x,z) => loaded || z > -450);
  me.travel = 'vortex';
  drone.launch();
  run(2, { up: 1 });
  const boost = { ahead: 1, fast: true };
  run(11, boost);
  assert.ok(me.z > -450 && me.z < -445);
  assert.equal(me.v, 0);
  loaded = true;
  run(1, boost);
  assert.ok(me.z < -450);
});

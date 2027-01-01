import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDrone } from '../src/player/drone.js';

/** Flat ground with one house, 10 m high, from z = -30 to -20. */
function fly(tile = () => ({ready:true}), flightRoof, open = () => true) {
  const house = { rings: [[-5, -30, 5, -30, 5, -20, -5, -20]], lo: -6, hi: 10, open: false };
  const me = { x: 0, y: 0, z: 0, yaw: 0, gy: 0, v: 0, vy: 0, h: 0, lean: 0, pitch: 0 };
  const drone = makeDrone({ me, flightRoof, say() {}, sound: { thud() {} }, limit: { leaves: () => false },
    tiles: { height: () => 0, open, tile, aloft() {} }, solid: { out: () => null },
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

test('Vortex crosses missing streets at full boost and waits for collision data to land', () => {
  let tile = null;
  const { me, drone, run } = fly((x,z) => z > -450 ? {ready:true} : tile);
  me.travel = 'vortex';
  drone.launch();
  run(7.5, { up: 1 });
  run(16, { ahead: 1, fast: true });
  assert.ok(me.z < -900);
  assert.ok(Math.abs(me.v * 3.6 - 250) < .001);
  assert.ok(me.h > 100 && me.h < 110);
  run(6, { up: -1, fast: true });
  assert.equal(me.h, 40);
  tile = { ready: false };
  run(1, { up: -1 });
  assert.equal(me.h, 40);
  tile.ready = true;
  run(4, { up: -1 });
  assert.equal(me.h, 1.2);
});

test('Vortex stays above simplified towers and respects the city edge', () => {
  const { me, drone, run } = fly((x,z) => z > -100 ? {ready:true} : null, () => 95, (x,z) => z > -240);
  me.travel = 'vortex';
  drone.launch();
  run(9, { up: 1 });
  run(7, { ahead: 1, fast: true });
  run(4, { up: -1 });
  assert.ok(me.z > -240 && me.z < -239);
  assert.equal(me.h, 100);
  assert.equal(me.v, 0);
});

test('Camera drone still waits for the street tile', () => {
  const { me, drone, run } = fly((x,z) => z > -9 ? {ready:true} : null);
  me.travel = 'drone';
  drone.launch();
  run(4, { ahead: 1 });
  assert.ok(me.z > -9 && me.z < -8);
});

test('A low approach gains clearance before the missing tile instead of stopping', () => {
  const { me, drone, run } = fly((x,z) => z > -300 ? {ready:true} : null);
  me.travel = 'vortex';
  drone.launch();
  run(1.25, { up: 1 });
  run(7.7, { ahead: 1 });
  assert.ok(me.z > -300 && me.z < -250);
  assert.ok(me.h > 20 && me.h < 40);
  run(2, { ahead: 1 });
  assert.ok(me.z < -300 && me.h >= 40);
});

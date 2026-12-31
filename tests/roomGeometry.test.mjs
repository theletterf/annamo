import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_INTERIORS } from '../cities/barcelona/roomInteriors.js';
import { BAR_INTERIOR } from '../cities/barcelona/barInterior.js';
import { ROOMS, shopGLSL } from '../src/buildings/shopRooms.js';
import { HOMES, OFFICES, homeGLSL } from '../src/buildings/homeRooms.js';
import { roomGeometryData, paneDetailGLSL } from '../src/buildings/roomGeometry.js';

test('Barcelona has a distinct reconstruction for every tile in both atlases', () => {
  const {shops, upper} = ROOM_INTERIORS;
  assert.equal(shops.length, ROOMS.length);
  assert.equal(upper.length, HOMES + OFFICES);
  assert.equal(shops[BAR_INTERIOR.tile].objects.length, 0, 'the measured bar uses its own shader');
  const rooms = [...shops, ...upper];
  assert.equal(new Set(rooms.map(room => JSON.stringify(room))).size, rooms.length);
  for (const [index, room] of rooms.entries()) {
    if (index === BAR_INTERIOR.tile) continue;
    assert.ok(room.objects.length >= 20, `tile ${index} is furnished`);
    for (const [low, high] of room.objects) {
      assert.ok(low[2] >= 0, 'furniture is behind the entrance');
      for (let axis = 0; axis < 3; axis++)
        assert.ok(high[axis] > low[axis], 'every object has positive dimensions');
    }
  }
});

test('the geometry texture contains each primitive and bounds its group', () => {
  const {data, width, height} = roomGeometryData(ROOM_INTERIORS);
  const rooms = [...ROOM_INTERIORS.shops, ...ROOM_INTERIORS.upper];
  assert.equal(height, rooms.length);
  assert.equal(data.length, width * height * 4);
  assert.ok(width <= 2048);
  assert.ok(data.every(Number.isFinite));
  for (const [row, room] of rooms.entries()) {
    const read = column => data.subarray((row * width + column) * 4, (row * width + column + 1) * 4);
    let at = 7;
    const groups = read(3)[0], geometry = [];
    for (let group = 0; group < groups; group++) {
      const boundLow = read(at++), boundHigh = read(at++);
      assert.ok(boundLow[3] > 0 && boundLow[3] <= 8);
      for (let i = 0; i < boundLow[3]; i++) {
        const low = read(at++), high = read(at++);
        for (let axis = 0; axis < 3; axis++) {
          assert.ok(low[axis] >= boundLow[axis]);
          assert.ok(high[axis] <= boundHigh[axis]);
        }
        geometry.push([...low.slice(0, 3), ...high.slice(0, 3), low[3]].join(','));
        at++; // finish
      }
    }
    const original = room.objects.map(([low, high, , oval]) => [...low, ...high, Number(oval)].map(Math.fround).join(','));
    assert.deepEqual(geometry.sort(), original.sort());
  }
});

test('shops, the measured bar and upper floors keep full geometry through 80 metres', () => {
  const fade = '1. - smoothstep(80., 88., dist)';
  assert.equal(shopGLSL.split(fade).length - 1, 2);
  assert.ok(homeGLSL.includes(fade));
  for (const ray of ['vV', 'ray']) {
    const pane = paneDetailGLSL(ray);
    assert.ok(pane.includes(`smoothstep(mix(55.,88.,uRoomGeometry),120.,length(${ray}))`));
    assert.ok(pane.includes(`smoothstep(55.,120.,length(${ray}))`));
  }
});

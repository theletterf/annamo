import test from 'node:test';
import assert from 'node:assert/strict';
import { gaps } from '../src/buildings/gaps.js';

// A house 10 m wide and 20 m high; the edge looked at runs along z = 0.
const edge = [0, 0, 10, 0], flat = () => 0;
const house = walls => ({ base: 0, h: 20, walls, rings: [[0, 0, 10, 0, 10, 10, 0, 10]] });

test('a wall from the floor up needs nothing more', () => {
  const u = house([[0, 0, 10, 0, 0, 0]]);
  assert.deepEqual(gaps(u, [u], edge, 20, flat), []);
});
test('an edge without a wall gets one from under the ground to the roof', () => {
  const u = house([]);
  assert.deepEqual(gaps(u, [u], edge, 20, flat), [[0, 10, -.3, 20]]);
});
test('a wall that begins high up is closed below', () => {
  const u = house([[0, 0, 10, 0, 12, 2]]);
  assert.deepEqual(gaps(u, [u], edge, 20, flat), [[0, 10, -.3, 12]]);
});
test('a neighbour that stands there closes it as far as it is high', () => {
  const u = house([[0, 0, 10, 0, 12, 2]]), next = { base: 0, h: 12, walls: [], rings: [[0, -10, 10, -10, 10, 0, 0, 0]] };
  assert.deepEqual(gaps(u, [u, next], edge, 20, flat), []);
});
test('a house drawn by hand is only closed where the street lies under its floor', () => {
  const u = house([[0, 0, 10, 0, 0, 0]]);
  assert.deepEqual(gaps(u, [u], edge, 0, flat, [], .45), []);
  assert.deepEqual(gaps(u, [u], edge, 0, () => -2, [], .45), [[0, 10, -2.3, 0]]);
});

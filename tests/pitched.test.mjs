import test from 'node:test';
import assert from 'node:assert/strict';
import { faces, planesOf, profile, rise, widen } from '../src/buildings/pitched.js';

const house = [0, 0, 10, 0, 10, 6, 0, 6]; // ten metres by six
const area = c => Math.abs(c.reduce((s, [x, , z], i) => { const [X, , Z] = c[(i + 1) % c.length]; return s + x * Z - X * z; }, 0)) / 2;

test('a gable is two slopes that meet on a ridge and cover the whole house', () => {
  const planes = planesOf(house, ['g', 0, 40]), roof = faces(house, planes);
  assert.equal(roof.length, 2);
  assert.ok(Math.abs(rise(planes, 5, 3) - 1.2) < 1e-9);
  assert.ok(Math.abs(rise(planes, 5, 0)) < 1e-9);
  assert.ok(Math.abs(roof.reduce((s, f) => s + area(f.corners), 0) - 60) < 1e-9);
});

test('a hipped roof comes down on all four sides', () => {
  const planes = planesOf(house, ['h', 0, 40]);
  assert.equal(faces(house, planes).length, 4);
  for (const [x, z] of [[0, 3], [10, 3], [5, 0], [5, 6]]) assert.ok(Math.abs(rise(planes, x, z)) < 1e-9);
});

test('the gable wall reaches the ridge, and the eaves stand out', () => {
  const top = profile(planesOf(house, ['g', 0, 40]), 10, 0, 10, 6);
  assert.deepEqual(top.map(p => Math.round(p[1] * 10) / 10), [0, 1.2, 0]);
  assert.deepEqual(widen(house, .5).map(v => Math.round(v * 10) / 10), [-.5, -.5, 10.5, -.5, 10.5, 6.5, -.5, 6.5]);
});

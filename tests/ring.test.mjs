import test from 'node:test';
import assert from 'node:assert/strict';
import { area, crossings, inside, insidePoints, lengthwise, within } from '../src/shared/ring.js';

const yard = [0, 0, 20, 0, 20, 10, 0, 10], well = [8, 3, 12, 3, 12, 7, 8, 7];
test('a hole in an outline is not inside it', () => {
  assert.ok(inside(yard, 10, 5)); assert.ok(!inside(yard, 21, 5));
  assert.ok(!within([yard, well], 10, 5)); assert.ok(within([yard, well], 4, 5));
});
test('an outline kept as points answers like the same one kept as a flat list', () => {
  const points = [[0, 0], [20, 0], [20, 10], [0, 10]];
  for (let x = -3; x < 24; x += 1.7) for (let z = -3; z < 14; z += 1.3) assert.equal(insidePoints(points, x, z), inside(yard, x, z));
});
test('a turned outline is measured along its longest side', () => {
  const c = Math.cos(.6), s = Math.sin(.6), turned = []; for (let i = 0; i < yard.length; i += 2) turned.push(yard[i] * c - yard[i + 1] * s, yard[i] * s + yard[i + 1] * c);
  const { angle, a, b } = lengthwise(turned), span = v => Math.max(...v) - Math.min(...v);
  assert.ok(Math.abs(angle - .6) < 1e-9); assert.ok(Math.abs(span(a) - 20) < 1e-9); assert.ok(Math.abs(span(b) - 10) < 1e-9);
  assert.ok(Math.abs(Math.abs(area(turned)) - 200) < 1e-9);
});
test('a place is inside when an odd number of crossings lies past it', () => {
  const bend = [0, 0, 30, 0, 30, 20, 20, 20, 20, 8, 10, 8, 10, 20, 0, 20];
  for (let z = -3; z < 24; z += 1.3) { const at = crossings(bend, z); for (let x = -3; x < 34; x += 1.7) assert.equal(at.filter(v => v > x).length % 2 === 1, inside(bend, x, z)); }
});

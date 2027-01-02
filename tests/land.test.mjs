import assert from 'node:assert/strict';
import test from 'node:test';
import { H, land, lower } from '../src/shared/land.js';
import { reader, unroll } from '../src/shared/steps.js';

// 60 x 60 points, a slope with a step in it, as a list; and the same as tools/lib/relief.py packs it
const N = 60, height = (i, j) => i + 2 * j + (i > 30 ? 500 : 0), list = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) list.push(height(i, j) - (i ? height(i - 1, j) : j ? height(0, j - 1) : 0));
const sign = v => { const c = v + 35; return String.fromCharCode(c >= 92 ? c + 1 : c); }, pair = v => sign(Math.floor(v / 91)) + sign(v % 91);
const string = list.map((v, k) => v - (list[k - N] ?? 0)).map(v => Math.abs(v) > 45 ? '!' + pair(v + 4140) : sign(v + 45)).join('');

test('a string holds the same numbers as a list', () => {
  const a = reader(string, N); for (const v of list) assert.equal(a(), v);
  const zeros = reader(' ' + pair(300) + sign(45 - 7), 301); for (let k = 0; k < 300; k++) assert.equal(zeros(), 0);
  assert.equal(zeros(), -7); assert.equal(unroll(string, N, N)[61 * 20], height(20, 20));
});
test('only the ground near the squares is kept, and past it the country goes on', () => {
  land.load({ nx: N, nz: N, x0: 0, z0: 0, d: list }); const whole = land.h.length, at = []; for (let k = 0; k < 400; k++) at.push([k * 7 % 400, k * 13 % 400]);
  const was = at.map(p => H(...p));
  land.load({ nx: N, nz: N, x0: 0, z0: 0, d: string }, [[0, 0]]); land.past = () => -3;
  assert.ok(land.h.length < whole); at.forEach((p, k) => assert.equal(H(...p), was[k])); assert.equal(H(900, 900), -3); land.past = null;
});
test('the worker sees the same ground round its square, on both levels', () => {
  land.load({ nx: N, nz: N, x0: 0, z0: 0, d: list });
  land.split({ line: [[200, 100], [200, 300]], ring: [200, 100, 300, 100, 300, 300, 200, 300], up: [], low: Array.from({ length: 2400 }, (_, k) => [k, -40]) });
  const at = []; for (let k = 0; k < 900; k++) at.push([-5 + k * 7 % 410, -5 + k * 13 % 410]);
  const was = at.map(([x, z]) => [H(Math.max(0, x), Math.max(0, z)), lower(x, z)]), piece = structuredClone(land.piece(0, 0));
  assert.ok(was.some(w => w[1]) && was.some(w => !w[1]));
  land.take(piece); at.forEach(([x, z], k) => { assert.ok(Math.abs(H(Math.max(0, x), Math.max(0, z)) - was[k][0]) < 1e-9, `${x}, ${z}`); assert.equal(lower(x, z), was[k][1]); });
});

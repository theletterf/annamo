import test from 'node:test';
import assert from 'node:assert/strict';
import { busy, guests, on, round, serve, waiters } from '../src/people/terraceLife.js';
import { HALF, customers, spot, walls } from '../src/street/kioskPlaces.js';
import { SIGHTS } from '../cities/barcelona/facts.js';
import { shot, visitors } from '../src/people/sights.js';
import { meeting, round as aside } from '../src/people/company.js';
import { chance, corners, squares } from './support.mjs';
import { insidePoints } from '../src/shared/ring.js';

const tiles = squares();
const tables = t => (t.things?.table ?? []).map(r => [r[0] / 10, 0, r[1] / 10, r[2], 1, r[3], r[4]]);

test('café tables stand where the city allows them, none in another', () => {
  let all = 0, named = 0;
  for (const [name, t] of tiles) {
    const l = tables(t), cells = new Map(); all += l.length; named += l.filter(q => q[5] !== undefined).length;
    for (const q of l) { const k = Math.floor(q[0] / 2) * 1000 + Math.floor(q[2] / 2); for (const a of [-1000, 0, 1000]) for (const b of [-1, 0, 1]) for (const o of cells.get(k + a + b) ?? []) assert.ok(Math.hypot(o[0] - q[0], o[2] - q[2]) > 1.3, `${name}: two tables at ${q[0]}, ${q[2]}`); cells.get(k)?.push(q) ?? cells.set(k, [q]); }
  }
  assert.ok(all > 24000, `${all} tables`); assert.ok(named > all * .6);   // the rest are the towns outside Barcelona, which publish no permits: Sant Adrià, L'Hospitalet, Santa Coloma, Badalona, Cornellà, Esplugues, Sant Just Desvern, Sant Joan Despí and El Prat
});
test('the ramblas have walks down their middle, clear of tables and kiosks', () => {
  let n = 0;
  for (const [, t] of tiles) for (const [half, ...r] of t.walks ?? []) {
    n++; assert.ok(half > 0); const p = corners(r); assert.ok(p.length > 2);
    for (const [a, , b] of [...tables(t), ...(t.things?.kiosk ?? []).map(k => [k[0] / 10, 0, k[1] / 10])]) assert.ok(!insidePoints(p, a, b), `something stands in the way at ${a}, ${b}`);
  }
  assert.ok(n > 200, `${n} walks`);
});
test('the Rambla has its kiosks, and nobody stands inside one', () => {
  const all = tiles.flatMap(([, t]) => t.things?.kiosk ?? []); assert.ok(all.length > 50); assert.ok(all.filter(k => k[3] === 1).length >= 8);
  for (const [x, z, a, kind] of all) {
    const row = [x / 10, z / 10, a, kind], l = customers(row); assert.ok(l.length >= 2 && l[0].role === 'seller');
    for (const p of l.slice(1)) { const c = Math.cos(-a), s = Math.sin(-a), dx = p.x - row[0], dz = p.z - row[1], u = dx * c - dz * s, w = dx * s + dz * c; assert.ok(Math.abs(u) > HALF[0] || w > HALF[1] + .3); }
    assert.equal(walls(row, 0, 0).length, 4); const [u, v] = spot(row, 0, 1); assert.ok(Math.abs(Math.hypot(u - row[0], v - row[1]) - 1) < 1e-9);
  }
});
test('terraces fill up for lunch and in the evening, and empty in the rain', () => {
  assert.ok(busy(14) > busy(16.5) && busy(20) > busy(16.5) && busy(4) < .15 && busy(24) < busy(22));
  const l = tiles.flatMap(([, t]) => tables(t)).slice(0, 4000), count = (h, r) => l.reduce((n, q) => n + guests(q, 0, 0, h, r).length, 0);
  assert.ok(count(20, 0) > count(10, 0)); assert.ok(count(20, 0) > l.length * 1.2); assert.ok(count(4, 0) < l.length * .4); assert.equal(count(20, .9), 0);
  for (const q of l.slice(0, 300)) { const g = guests(q, 0, 0, 20); g.forEach((p, i) => { assert.ok(Math.abs(Math.hypot(p.x - q[0], p.z - q[2]) - .72) < 1e-6); for (const o of g.slice(0, i)) assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > .8); }); }
});
test('a waiter goes round the terrace, never over a table, and stops at them', () => {
  const l = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) l.push([i * 2.15, 0, j * 2.05, 0, 1, 7, 0]);
  const ring = round(l); assert.ok(ring.L > 20 && ring.L < 40); assert.deepEqual(on(ring, 0).map(v => Math.round(v * 1e6)), on(ring, ring.L).map(v => Math.round(v * 1e6)));
  const rnd = chance(), [w] = waiters(l, () => true); let stood = 0, far = 0;
  for (let t = 0; t < 120; t += .05) { const x = w.x, z = w.z; if (serve(w, .05, 1.4, rnd)) stood += .05; far += Math.hypot(w.x - x, w.z - z); for (const q of l) assert.ok(Math.hypot(w.x - q[0], w.z - q[2]) > .95); }
  assert.ok(stood > 30 && stood < 100, `${stood} s`); assert.ok(far > 20);
  const half = waiters(l, (x, z) => z < 3)[0]; for (let t = 0; t < 120; t += .05) { serve(half, .05, 1.4, rnd); assert.ok(half.z < 3.3); }
  assert.equal(waiters(l, () => false).length, 0);
});
test('visitors look at the sight, from open ground with nothing in between', () => {
  for (const s of SIGHTS) {
    const l = visitors(s, (x, z) => x < s[1] + 40, () => 1); assert.ok(l.length > 3, s[0]); assert.ok(l.some(p => p.role === 'takes'));
    for (const p of l) if (p.role !== 'poses') { const a = s[1] - p.x, b = s[2] - p.z, d = Math.hypot(a, b); assert.ok((-Math.sin(p.yaw) * a - Math.cos(p.yaw) * b) / d > .9); assert.ok(d > s[3]); }
    assert.equal(visitors(s, () => true, () => 0).length, 0);
  }
  const p = { role: 'takes', seed: .2 }, seen = new Set(); for (let t = 0; t < 20; t++) seen.add(shot(p, t)); assert.deepEqual([...seen].sort(), ['checks', 'takes']);
});
test('two who meet head on step to different sides', () => {
  const a = { x: 0, z: 0, yaw: 0 }, b = { x: .1, z: -1.8, yaw: Math.PI }, open = () => true;
  const s = aside(a.x, a.z, 0, -1, meeting(a, [a, b]), open, .5), t = aside(b.x, b.z, 0, 1, meeting(b, [a, b]), open, .5);
  const xa = a.x + s, xb = b.x - t; assert.ok(Math.abs(xa - xb) > .7, `${xa} ${xb}`); assert.ok(Math.abs(s) <= .5 && Math.abs(t) <= .5);
  assert.equal(meeting(a, [{ x: 0, z: -1, yaw: .2 }]).length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Decks, stop } from '../src/street/decks.js';
import { land, H } from '../src/shared/land.js';
import { inside as within } from '../src/shared/ring.js';
import { origin, squares, world } from './support.mjs';

land.load(world('heights.json'));
const tiles = new Map(); for (const [k, t] of squares()) if (t.road) tiles.set(k, { t, ox: origin(k)[0], oz: origin(k)[1], deck: new Decks(t.road) });
const at = (x, z) => tiles.get(Math.floor(x / 400) + '_' + Math.floor(z / 400));
const height = (x, z, y) => { const t = at(x, z), g = H(x, z); return t ? t.deck.height(x - t.ox, z - t.oz, g, y) : g; };
const roads = []; for (const { t, ox, oz } of tiles.values()) for (const e of t.edges ?? []) if (e[8]) { let x = 0, z = 0; const p = []; for (let i = 0; i < e[5].length; i += 2) { x += e[5][i]; z += e[5][i + 1]; p.push([ox + x / 10, oz + z / 10, e[8][i / 2] / 100]); } roads.push({ name: e[4], lanes: e[6].map(v => v / 10), one: e[2], p }); }
/** Every two metres along each lane: calls f(x, z, height the road should have, step number). */
function drive(r, o, f) { for (let i = 1, n = 0; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .1) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; for (let s = 0; s < l; s += 2, n++) f(a[0] + dx * s - dz * o, a[1] + dz * s + dx * o, a[2] + (b[2] - a[2]) * s / l, n, dx, dz); } }

test('the Rondas and the tunnels are all there', () => {
  const km = n => roads.filter(r => n.test(r.name)).reduce((s, r) => s + r.p.reduce((q, p, i) => q + (i ? Math.hypot(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1]) : 0), 0), 0) / 1000;
  assert.ok(km(/Ronda de Dalt/) > 20); assert.ok(km(/Ronda Litoral/) > 20); assert.ok(km(/Ronda del Mig/) > 4); assert.ok(km(/Rovira/) > 2.4); assert.ok(km(/Glòries/) > 1.5);
  assert.ok(roads.some(r => r.p.some(p => Math.hypot(p[0] + 3167, p[1] + 2061) < 12)), 'the underpass of Via Augusta');
});
test('a wheel finds the road under it all the way along, with no steps', () => {
  let n = 0, off = 0, steps = 0; const worst = [];
  for (const r of roads) { let was = null; drive(r, r.lanes[0], (x, z, y, k) => { if (!at(x, z)) { was = null; return; } const h = height(x, z, (was ?? y) + .2); n++; if (Math.abs(h - y) > 1.2) { off++; worst.push(['off', r.name, x | 0, z | 0, +(h - y).toFixed(1)]); } if (k && was !== null && Math.abs(h - was) > .45) { steps++; worst.push(['step', r.name, x | 0, z | 0, +(h - was).toFixed(1)]); } was = Math.abs(h - y) > 1.2 ? y : h; }); }
  if (process.env.SHOW) console.log(n, off, steps, worst.filter((_, i) => i % Math.ceil(worst.length / 40) === 0));
  assert.ok(n > 40000); assert.ok(off / n < .002, `${off} of ${n} off the road`); assert.ok(steps / n < .0015, `${steps} steps`);
});
test('no wall stands across a lane', () => {
  const grid = new Map(), C = 8; for (const { t, ox, oz } of tiles.values()) for (const [kind, x0, z0, x1, z1, l0, l1, h0, h1] of t.road.w ?? []) { const q = stop(kind, [ox + x0 / 100, oz + z0 / 100], [ox + x1 / 100, oz + z1 / 100], l0 / 100, l1 / 100, h0 / 100, h1 / 100); if (!q) continue; q.kind = kind; for (let i = Math.floor(Math.min(q[0], q[2]) / C); i <= Math.floor(Math.max(q[0], q[2]) / C); i++) for (let j = Math.floor(Math.min(q[1], q[3]) / C); j <= Math.floor(Math.max(q[1], q[3]) / C); j++) { const k = i + ',' + j; (grid.get(k) ?? grid.set(k, []).get(k)).push(q); } }
  const bad = new Map(); let lanes = 0;
  for (const r of roads) for (const o of r.lanes) { lanes++; let was = null; drive(r, o, (x, z, y) => { if (!at(x, z)) { was = null; return; } if (was) for (const s of grid.get(Math.floor(x / C) + ',' + Math.floor(z / C)) ?? []) { if (!(y > s.lo - .8 && y < s.hi)) continue; const [a, b, c, d] = s, side = (px, pz) => (c - a) * (pz - b) - (d - b) * (px - a), cross = (px, pz) => (x - was[0]) * (pz - was[1]) - (z - was[1]) * (px - was[0]); if (side(...was) * side(x, z) < 0 && cross(a, b) * cross(c, d) < 0) bad.set(s, [r.name, s.kind, x | 0, z | 0, +(y - s.lo).toFixed(1)]); } was = [x, z]; }); }
  if (process.env.SHOW) console.log(lanes, bad.size, [...bad.values()].filter((_, i) => i % Math.ceil(bad.size / 60) === 0).map(String));
  assert.ok(bad.size < 12, `${bad.size} walls across ${lanes} lanes`);
});

test('the ground stays open over the ramps that dip below it', () => {
  const abs = r => { let x = 0, z = 0; const o = []; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; o.push(x / 10, z / 10); } return o; };
  // Vall d'Hebron, and the Ronda de Dalt in Santa Coloma
  for (const [x, z] of [[-719, -6319], [-713, -6313], [2287, -7347], [2307, -7419]]) {
    const i = Math.floor(x / 400), j = Math.floor(z / 400), t = tiles.get(i + '_' + j).t, lx = x - i * 400, lz = z - j * 400;
    assert.ok(height(x, z, H(x, z) - 2) < H(x, z) - 1, `${[x, z]}: the road no longer dips here`);
    assert.ok(!t.cut[0].some(([ring, ...holes]) => within(abs(ring), lx, lz) && !holes.some(h => within(abs(h), lx, lz))), `${[x, z]}: ground over the road`);
  }
});

test('the motorways north of Santa Coloma are built as roads, not painted on the ground', () => {
  const have = new Map([...squares()]);
  for (const k of ['3_-23', '4_-23', '4_-22', '4_-21']) assert.ok(have.get(k).road?.v.length > 300, k);
});

test('the port ramps in the Zona Franca meet the streets without a step', () => {
  land.load(world('heights.json')); land.split(world('seafront.json')); land.split(world('river.json')); for (const b of Object.values(world('harbor.json'))) land.split(b);
  const flat = new Set(), ends = [];
  for (const [k, t] of squares()) { const [ox, oz] = origin(k);
    for (const e of t.edges ?? []) { let x = ox, z = oz; const p = [];
      for (let i = 0; i < e[5].length; i += 2) { x += e[5][i] / 10; z += e[5][i + 1] / 10; p.push([x, z]); }
      for (const [n, q, i] of [[e[0], p[0], 0], [e[1], p.at(-1), p.length - 1]]) {
        if (!e[8]?.length) flat.add(n.join()); else if (k === '-3_9' || k === '-4_9') ends.push([n.join(), e[8][i] / 100 - H(...q), q]); } } }
  for (const [n, d, q] of ends) assert.ok(!flat.has(n) || Math.abs(d) < .6, `${d.toFixed(1)} m at ${q.map(Math.round)}`);
});

test('a street goes on under its bridge, with no wall across it and a soffit overhead', () => {
  const [x, z] = [4311, -5331], { t, ox, oz, deck } = at(x, z), low = height(x, z, 7); assert.ok(low < 7, `the road is at ${low}`);
  const across = (t.road.w ?? []).filter(([, x0, z0, x1, z1, l0, , h0]) => Math.hypot(ox + (x0 + x1) / 200 - x, oz + (z0 + z1) / 200 - z) < 4 && l0 / 100 < low + .5 && h0 / 100 > low + 2);
  assert.equal(across.length, 0); assert.ok(deck.overhead(x - ox, z - oz, low) < 15);
});
test('the middle of the Ronda Litoral lies as high as its lanes and has its palms', () => {
  const [x, z] = [3854, -6681], { t, ox, oz } = at(x, z), y = height(x, z, 10);
  for (const d of [-9, 9]) assert.ok(Math.abs(height(x + d, z, 10) - y) < 1.2, `${d} m aside: ${height(x + d, z, 10)} against ${y}`);
  assert.ok(t.trees.filter(([a, b]) => Math.hypot(ox + a / 10 - x, oz + b / 10 - z) < 30).length > 4);
  for (const { t, ox, oz, deck } of tiles.values()) for (const [X, Z, Y] of t.road.columns ?? []) assert.ok([[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => deck.overhead(X / 100 + a, Z / 100 + b, Y / 100) < Y / 100 + 12), `nothing rests on the column at ${[ox + X / 100, oz + Z / 100].map(Math.round)}`);
});

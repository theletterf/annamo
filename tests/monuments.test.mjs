import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';

// textures need a browser; here only shapes and places matter
registerHooks({ resolve: (s, c, next) => /\/(kit|textures|weathering)\.js$/.test(s) ? { url: 'data:text/javascript,export const ' + ['Sheet', 'drum', 'cap', 'box', 'ball', 'rod', 'tint', 'flat', 'patch', 'grain', 'weathered', 'GLASS', 'Work', 'front', 'solidMat', 'largest'].map(n => n + '=0').join() + ';export * as THREE from "' + import.meta.resolve('three') + '"', shortCircuit: true } : s.endsWith('.json') ? { ...next(s, { ...c, importAttributes: { type: 'json' } }), importAttributes: { type: 'json' } } : next(s, c) });
const { unpack } = await import('../src/landmarks/models.js'), { BARRIERS, HOUSES, MONUMENTS, SIDES, replaced, spot, steps, taken } = await import('../cities/roma/monuments.js');
const root = new URL('../cities/roma/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, root), 'utf8')), names = Object.keys(MONUMENTS).sort(), files = names.map(n => n + '.json');

test('Every monument has a rough and a fine shape that fit each other', () => {
  assert.deepEqual(readdirSync(new URL('public/monuments/far/', root)).sort(), files); assert.deepEqual(readdirSync(new URL('public/monuments/', root)).sort(), [...files, 'far'].sort());
  for (const n of names) {
    const [far, fine] = [read(`public/monuments/far/${n}.json`), read(`public/monuments/${n}.json`)].map(unpack), box = g => { g.computeBoundingBox(); return g.boundingBox; }, a = box(far), b = box(fine);
    for (const g of [far, fine]) { const { position: p, normal: m } = g.attributes; assert.ok(g.index.array.every(i => i < p.count), n); assert.ok(p.array.every(Number.isFinite), n); for (let i = 0; i < m.count; i += 97) assert.ok(Math.abs(Math.hypot(m.getX(i), m.getY(i), m.getZ(i)) - 1) < .01, n); }
    assert.ok(far.index.count < fine.index.count / 2, `${n}: the rough one is no lighter`); assert.ok(b.clone().expandByScalar(4).containsBox(a), `${n}: the rough one is larger`); assert.ok(Math.abs(a.max.y - b.max.y) < 6, `${n}: the rough one is lower`);
  }
});

test('Their houses are on the map, and no far block stands inside one', () => {
  const dir = new URL('public/world/', root), known = new Set(); for (const f of readdirSync(dir).filter(f => /^-?\d+_-?\d+\.json$/.test(f))) for (const t of Object.values(read('public/world/' + f))) for (const u of t.units ?? []) known.add(u[2]);
  for (const b of Object.keys(HOUSES)) assert.ok(known.has(+b), `no house ${b}`);
  for (const m of Object.values(MONUMENTS)) if (m.plot) { assert.ok(replaced(m.x, m.z)); assert.ok(!replaced(...spot(m, [0, m.plot[2] + 5]))); }
});

test('What stops a wheel round them leaves the streets open', () => {
  const dir = new URL('public/world/', root), hit = []; assert.ok(BARRIERS.every(l => l.length === 4 && l.every(Number.isFinite)));
  const off = (x, z, [a, b, c, d]) => { const p = c - a, q = d - b, t = Math.max(0, Math.min(1, ((x - a) * p + (z - b) * q) / (p * p + q * q))); return Math.hypot(x - a - p * t, z - b - q * t); };
  for (const f of readdirSync(dir).filter(f => /^-?\d+_-?\d+\.json$/.test(f))) for (const [k, t] of Object.entries(read('public/world/' + f))) {
    const [i, j] = k.split('_').map(Number); for (const e of t.edges ?? []) { let x = i * 400, z = j * 400; for (let n = 0; n < e[5].length; n += 2) { x += e[5][n] / 10; z += e[5][n + 1] / 10; if ([...BARRIERS, ...SIDES].some(l => off(x, z, l) < 1.2)) hit.push([Math.round(x), Math.round(z)]); } }
  }
  assert.deepEqual(hit, []);
});

test('Small ones stop a wheel, and trees and lamps keep clear of them', () => {
  const small = Object.entries(MONUMENTS).filter(([, m]) => m.stop); assert.ok(small.length > 5);
  for (const [name, m] of small) {
    const [u, a, b] = m.stop, wall = [...spot(m, [-u, b]), ...spot(m, [u, b])]; assert.ok(taken(...spot(m, [0, (a + b) / 2])), name); assert.ok(!taken(...spot(m, [0, b + 4])), name);
    assert.ok(BARRIERS.some(l => l.every((v, i) => Math.abs(v - wall[(i + 2) % 4]) < 1e-6) || l.every((v, i) => Math.abs(v - wall[i]) < 1e-6)), `${name}: nothing before it`); assert.ok(m.gone > m.reach, name);
    const g = unpack(read(`public/monuments/${name}.json`)); g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 2 && g.boundingBox.max.y < 6 && g.boundingBox.min.y > -.5, `${name}: not on its feet`);
  }
});

test('The great flights rise evenly from the street to the top', () => {
  for (const [name, from, to, rise] of [['basilica', 220, 140, 2.5], ['vittoriano', 89, 40, 5]]) {
    const m = MONUMENTS[name], at = v => steps(...spot(m, [5, v])); let last = at(from); assert.ok(taken(...spot(m, [5, from])));
    for (let v = from; v >= to; v--) { const y = at(v); assert.ok(y >= last - 1e-6 && y - last < .5, `${name}: ${v}`); last = y; }
    assert.ok(Math.abs(last - at(from) - rise) < .2, name); assert.equal(steps(...spot(m, [60, to])), -Infinity);
  }
});

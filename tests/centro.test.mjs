import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { FINDS, PLAQUES } from '../cities/roma/facts.js';

// what the drawings are made with needs a browser; here only their list matters
registerHooks({ resolve: (s, c, next) => s.endsWith('/kit.js') ? { url: 'data:text/javascript,export const ' + ['THREE', 'Sheet', 'drum', 'cap', 'box', 'ball', 'rod', 'tint', 'flat', 'largest'].map(n => n + '=0').join(), shortCircuit: true } : s.endsWith('.json') ? { ...next(s, { ...c, importAttributes: { type: 'json' } }), importAttributes: { type: 'json' } } : next(s, c) });
const { CENTRO, DOMES } = await import('../cities/roma/centro.js'), { BARRIERS: SOUTHERN, SOUTH } = await import('../cities/roma/south.js'), { BARRIERS: EASTERN, EAST } = await import('../cities/roma/east.js'), { BARRIERS: FURTHER, APPIA } = await import('../cities/roma/appia.js'), { BARRIERS: NORTHERN, NORTH } = await import('../cities/roma/north.js'), { BARRIERS: EASTERNMOST, PIGNETO } = await import('../cities/roma/pigneto.js'), { BARRIERS: SOUTHERNMOST, EUR } = await import('../cities/roma/eur.js'), { BARRIERS: FILMS, TUSCOLANA } = await import('../cities/roma/tuscolana.js'), BARRIERS = [...SOUTHERN, ...EASTERN, ...FURTHER, ...NORTHERN, ...EASTERNMOST, ...SOUTHERNMOST, ...FILMS];

const dir = new URL('../cities/roma/public/world/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const tiles = Object.assign({}, ...readdirSync(dir).filter(f => /^-?\d+_-?\d+\.json$/.test(f)).map(read)), city = read('city.json');
const houses = new Map(); for (const [k, t] of Object.entries(tiles)) { const [i, j] = k.split('_').map(Number); for (const u of t.units ?? []) { const l = houses.get(u[2]) ?? houses.set(u[2], []).get(u[2]); l.push({ h: u[0] / 10, x: i * 400 + u[6][0][0] / 10, z: j * 400 + u[6][0][1] / 10 }); } }

test('Every house drawn by hand stands on the map', () => {
  for (const b of Object.keys({ ...CENTRO, ...SOUTH, ...EAST, ...APPIA, ...NORTH, ...PIGNETO, ...EUR, ...TUSCOLANA })) assert.ok(houses.has(+b), `no house ${b}`);
});

test('Every dome rises from its own church', () => {
  for (const [b, x, z, r, top, base] of DOMES) {
    assert.ok(top > base, `${b}: under its roof`); assert.ok(b in CENTRO || b in SOUTH || b in APPIA || b in NORTH || b in PIGNETO || b in EUR || b in TUSCOLANA || b === 2549673, `${b}: nobody draws the church below`);
    assert.ok(houses.get(b)?.some(u => Math.abs(u.h - top) < .3 && Math.hypot(u.x - x, u.z - z) < r * 2), `${b}: no such part on the map`);
  }
});

test('The map has every tile once, and every find lies on it', () => {
  assert.deepEqual(city.tiles.map(t => t.join('_')).sort(), Object.keys(tiles).sort()); assert.equal(city.finds.length, FINDS.length);
  for (const t of read('tours.json')) assert.equal(t.legs.length, t.stops.length - 1);
});

test('Marble plates know the districts of the old city', () => {
  for (const [name] of city.hoods) if (name !== 'Città del Vaticano') assert.match(PLAQUES.hoods[name] ?? '', /^[RQZ]\. [IVXL]+$/, name);
});

test('City walls leave the streets open', () => {
  const near = new Map(), key = (x, z) => `${Math.floor(x / 20)}_${Math.floor(z / 20)}`;
  for (const [a, b, c, d] of BARRIERS) { const n = Math.ceil(Math.hypot(c - a, d - b)) || 1; for (let i = 0; i <= n; i++) { const p = [a + (c - a) * i / n, b + (d - b) * i / n], k = key(...p); (near.get(k) ?? near.set(k, []).get(k)).push(p); } }
  assert.ok(BARRIERS.every(l => l.length === 4 && l.every(Number.isFinite))); const hit = [];
  for (const [k, t] of Object.entries(tiles)) { const [i, j] = k.split('_').map(Number); for (const e of t.edges ?? []) { let x = i * 400, z = j * 400; for (let n = 0; n < e[5].length; n += 2) { x += e[5][n] / 10; z += e[5][n + 1] / 10; if ((near.get(key(x, z)) ?? []).some(p => Math.hypot(p[0] - x, p[1] - z) < 1.2)) hit.push([Math.round(x), Math.round(z)]); } } }
  assert.deepEqual(hit, []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { land, H } from '../src/shared/land.js';
import { corners, origin } from './support.mjs';
import { insidePoints } from '../src/shared/ring.js';

// Rome's map reaches the sea: the excavations of Ostia Antica stand as walls, and the beaches of Ostia run down into the water.
const world = new URL('../cities/roma/public/world/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, world)));
land.load(read('heights.json'));
const tiles = {}; for (const f of readdirSync(world)) if (/^-?\d+_-?\d+\.json$/.test(f)) Object.assign(tiles, read(f));
const rings = (k, p) => p.map(r => corners(r, ...origin(k))), within = (p, x, z) => p.filter(r => insidePoints(r, x, z)).length % 2 > 0;
const sand = Object.entries(tiles).flatMap(([k, t]) => (t.green ?? []).filter(([c]) => c === 'beach').map(([, p]) => rings(k, p)));
const walls = Object.entries(tiles).flatMap(([k, t]) => (t.ruins ?? []).map(([h, ...p]) => ({ h, p: rings(k, p) })));

test('one can ride from the centre to the sea without leaving the map', () => {
  const todo = ['0_0'], seen = new Set(todo);
  for (const k of todo) { const [i, j] = k.split('_').map(Number); for (const n of [`${i + 1}_${j}`, `${i - 1}_${j}`, `${i}_${j + 1}`, `${i}_${j - 1}`]) if (tiles[n] && !seen.has(n)) { seen.add(n); todo.push(n); } }
  for (const [name, x, z] of [['Acilia', -9000, 15800], ['Ostia Antica', -13605, 16878], ['the pier', -15760, 19880]]) assert.ok(seen.has(`${Math.floor(x / 400)}_${Math.floor(z / 400)}`), name);
});

test('the beaches of Ostia run down into the sea and stay dry behind', () => {
  let low = 0, high = 0; for (const p of sand) for (const [x, z] of p[0]) { const y = H(x, z) + .17; if (y < .3) low++; else if (y > 1) high++; }
  assert.ok(sand.length > 20, `${sand.length} beaches`); assert.ok(low > 100, `${low} corners under water`); assert.ok(high > 100, `${high} corners up on the dry sand`);
});

test('the walls of Ostia Antica stand where they were dug out, and the streets between them are free', () => {
  assert.ok(walls.length > 1500, `${walls.length} walls`);
  const near = (x, z, r) => walls.filter(({ p }) => p[0].some(([a, b]) => Math.hypot(a - x, b - z) < r));
  for (const [name, x, z] of [['the theatre', -14485, 16941], ['the Capitolium', -14774, 17089], ['the baths of Neptune', -14383, 16882], ['the synagogue', -14730, 17712]]) assert.ok(near(x, z, 25).length, name);
  assert.ok(near(-14774, 17089, 14).some(w => w.h >= 100), 'the Capitolium still stands high');
  let trees = 0; for (const [k, t] of Object.entries(tiles)) if (t.ruins) { const [ox, oz] = origin(k), mine = t.ruins.map(([, ...p]) => rings(k, p)); for (const [x, z] of t.trees ?? []) if (mine.some(p => within(p, x / 10 + ox, z / 10 + oz))) trees++; }
  assert.equal(trees, 0, 'no tree grows out of a wall');
});

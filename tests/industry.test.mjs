import test from 'node:test';
import assert from 'node:assert/strict';
import { metres, world, squares } from './support.mjs';
const port = world('port.json'), data = world('industry.json');
globalThis.matchMedia ??= () => ({ matches: false });
const { loadIndustry, industrial, works } = await import('../src/buildings/factories.js');

test('every yard of port.json has a height for each of its cells', () => {
  for (const y of port.yards) assert.equal(y[8].length, y[6] * y[7]);
  assert.ok(port.tanks.length && port.cranes.length && port.ships.length);
});

test('every factory is drawn from finite points', async () => {
  globalThis.fetch = async () => ({ ok: true, json: async () => data });
  await loadIndustry();
  let houses = 0;
  for (const [key, raw] of squares()) {
    if (!data.tiles[key] && !data.tanks[key]) continue;
    const [i, j] = key.split('_').map(Number), made = [];
    const t = { i, j, ox: i * 400, oz: j * 400, solid: [], W: { units: [] }, street: () => 0, lit: m => m, own: m => made.push(m) };
    const w = works(t);
    for (const [h, n, b, , base, , rings, chain] of raw.units ?? []) {
      const P = rings.map(metres);
      const walls = []; let x = chain[0], z = chain[1];
      for (let k = 2; k < chain.length;) { if (chain[k] === 9999) { x = chain[k + 1]; z = chain[k + 2]; k += 3; continue; } const X = x + chain[k], Z = z + chain[k + 1]; walls.push([x * .1, z * .1, X * .1, Z * .1, chain[k + 2] * .1, chain[k + 3]]); x = X; z = Z; k += 4; }
      const u = { n, b, rings: P, base: (base ?? 0) * .1, h: h * .1, walls };
      if (w.take(u)) houses++;
    }
    for (const _ of w.put()) ;
    for (const m of made) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), key);
  }
  assert.ok(houses > 3000, `${houses} factories`);
  assert.ok(industrial(-2400, 5690) || industrial(-2420, 5650), 'the Zona Franca is industrial');
});

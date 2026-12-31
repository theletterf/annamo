import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { land, H } from '../src/shared/land.js';
import { Decks } from '../src/street/decks.js';

// Rome's bridges and tunnels have a road surface of their own (tools/world/rondas/ways_map.py): the ground goes on above a tunnel and below a bridge.
const world = new URL('../cities/roma/public/world/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, world)));
land.load(read('heights.json')); land.split(read('seafront.json'));
const tiles = {}; for (const f of readdirSync(world)) if (/^-?\d+_-?\d+\.json$/.test(f)) Object.assign(tiles, read(f));
const decks = Object.fromEntries(Object.entries(tiles).filter(([, t]) => t.road).map(([k, t]) => [k, new Decks(t.road)]));
const height = (x, z, y) => { const i = Math.floor(x / 400), j = Math.floor(z / 400), g = H(x, z), d = decks[i + '_' + j]; return d ? d.height(x - i * 400, z - j * 400, g, y) : g; };
/** The middle of the longest stretch of a street that has heights of its own: x, z, height. */
function middle(name) {
  let best = null;
  for (const [k, t] of Object.entries(tiles)) for (const e of t.edges ?? []) {
    if (e[4] !== name || !e[8]) continue; const [i, j] = k.split('_').map(Number); let x = i * 4000, z = j * 4000;
    const p = e[8].map((h, n) => [(x += e[5][n * 2]) / 10, (z += e[5][n * 2 + 1]) / 10, h / 100]), off = Math.max(...p.map(q => Math.abs(q[2] - H(q[0], q[1]))));
    if (!best || off > best.off) best = { off, at: p.reduce((a, b) => Math.abs(a[2] - H(a[0], a[1])) > Math.abs(b[2] - H(b[0], b[1])) ? a : b) };
  }
  return best.at;
}

test('the tunnel under the Quirinal leads through the hill, not over it', () => {
  const [x, z, y] = middle('Traforo Umberto Primo');
  assert.ok(H(x, z) - y > 10, 'the hill lies high above the road');
  assert.ok(Math.abs(height(x, z, y) - y) < .5, 'who drives in it stays in it'); assert.ok(Math.abs(height(x, z, H(x, z)) - H(x, z)) < .5, 'and who walks on the hill stays there');
});
test('there is a way below the viaduct of the Magliana, and one over it', () => {
  const [x, z, y] = middle('Viadotto della Magliana'), g = H(x, z);
  assert.ok(y - g > 4.5, 'a bus fits below'); assert.ok(Math.abs(height(x, z, g) - g) < .5); assert.ok(Math.abs(height(x, z, y) - y) < .5);
});
test('cars stay on the surface of nearly every bridge and tunnel in Rome', () => {
  let all = 0, off = 0;
  for (const [k, t] of Object.entries(tiles)) for (const e of t.edges ?? []) {
    if (!e[8]) continue; const [i, j] = k.split('_').map(Number); let x = i * 4000, z = j * 4000;
    e[8].forEach((h, n) => { x += e[5][n * 2]; z += e[5][n * 2 + 1]; if (!tiles[Math.floor(x / 4000) + '_' + Math.floor(z / 4000)]) return; all++; if (Math.abs(height(x / 10, z / 10, h / 100) - h / 100) > .9) off++; });
  }
  assert.ok(all > 5000, `${all} corners of road`); assert.ok(off / all < .01, `${off} of ${all} off the road`);
});
test('each tree in Rome still has its own kind', () => {
  for (const [k, kinds] of Object.entries(read('botany.json'))) assert.equal(kinds.length, tiles[k].trees?.length, k);
});

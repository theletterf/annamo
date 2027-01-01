import assert from 'node:assert/strict';
import test from 'node:test';
import { H, land, lower } from '../src/shared/land.js';
import { walls } from '../cities/barcelona/drawings/riverPlan.js';
import { BOATS, LINES, ROCKS, jetty } from '../cities/barcelona/drawings/marinaPlan.js';
import { LANDING, MONKEY, pier, PIER, PIER_WALLS } from '../cities/barcelona/drawings/petroliPlan.js';
import { at, FROM, place, ROUND, STOPS, TO, trainAt } from '../cities/barcelona/drawings/coastRailPlan.js';
import { Decks } from '../src/street/decks.js';
import { origin, squares, world } from './support.mjs';

const harbor = world('harbor.json'); land.load(world('heights.json')); for (const b of Object.values(harbor)) land.split(b);

test('the quays of the canal and the marina lie some three metres under the streets', () => {
  for (const [name, b] of Object.entries(harbor).filter(([, b]) => !b.look)) {
    const fall = []; for (const { a, b: c, nx, nz } of walls(4, b.line)) { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; assert.ok(lower(m[0] + nx * .5, m[1] + nz * .5) && !lower(m[0] - nx * .5, m[1] - nz * .5), `${name}: sides at ${m}`); fall.push(H(...m, false) - H(...m, true)); }
    fall.sort((p, q) => p - q); const half = fall[fall.length >> 1]; assert.ok(half > 1.8 && half < 5, `${name} ${half}`); assert.ok(fall[0] > -.6, `${name} ${fall[0]}`);
  }
  assert.ok(H(6500, -6240) < 2 && H(6790, -6112) < 2.2);
});
test('every jetty can be walked, and no boat lies across one', () => {
  for (const J of LINES) for (let s = .5; s < J.l; s += 5) assert.ok(jetty(J.a[0] + J.ux * s, J.a[1] + J.uz * s) > 1);
  assert.ok(BOATS.length > 300); for (const b of BOATS) assert.equal(jetty(b.x, b.z), -Infinity);
  assert.ok(ROCKS.length > 500);
});
test('the pier runs level from the promenade out over the sea', () => {
  assert.equal(pier(7250, -6522.5), PIER.y); assert.equal(pier(7250, -6500), -Infinity);
});
test('one walks up to the pier over the landing, and round the bench of the monkey', () => {
  const ux = .8434, uz = .5373, h = (s, d = 0) => pier(PIER.a[0] + ux * s - uz * d, PIER.a[1] + uz * s + ux * d);
  for (let s = LANDING.s0 + .2; s < 20; s += .2) { assert.ok(h(s) > 3.8 && h(s) <= PIER.y, `${s}`); assert.ok(Math.abs(h(s) - h(s + .2)) < .05, `${s}`); }
  assert.ok(pier(MONKEY.x, MONKEY.z) > -Infinity);
  assert.equal(PIER_WALLS.filter(([a, b, c, d]) => Math.hypot((a + c) / 2 - MONKEY.x, (b + d) / 2 - MONKEY.z) < 1.7).length, 4);
});
test('a house in Badalona is built like its time and its height', async () => {
  const { styleOf } = await import('../src/buildings/quarters.js'), { LOOKS, QUARTERS } = await import('../cities/barcelona/facts.js');
  for (const [, , eras] of QUARTERS) if (eras) { assert.equal(eras.length, 7); for (const k of eras.flat()) assert.ok(LOOKS[k], k); }
  const share = (hood, x, n, year, on) => { let c = 0; for (let b = 1; b <= 400; b++) if (on(styleOf(b, x, -7400, n, hood, year)[0])) c++; return c / 400; }, brick = s => s[0][1] === 'b';
  assert.ok(share('Centre', 7200, 6, 1968, brick) > .95); assert.ok(share('Gorg', 6300, 6, 1968, brick) < .05);
  assert.ok(share('el Raval', 6700, 6, 1968, brick) > .95 && share('el Raval', 100, 6, 1968, brick) < .9);
  assert.ok(share('Centre', 7200, 2, 1880, s => s[1] < 2.8) > .9);
  assert.ok(share('Sant Antoni de Llefià', 4700, 6, 1968, brick) > .95 && share('Sant Antoni', 0, 6, 1968, brick) < .9);
});
test('nobody sits in the sea, under a shower or on a court', async () => {
  const { CAMPS, COURTS, SHOWERS, near } = await import('../cities/barcelona/drawings/sandPlan.js'); assert.ok(CAMPS.length > 200);
  const dry = CAMPS.filter(c => H(c.x, c.z) > 1.1 && !near(c.x, c.z, SHOWERS, 5) && !near(c.x, c.z, COURTS, 11)); assert.ok(dry.length > 60, `${dry.length}`); assert.ok(CAMPS.some(c => c.cool));
});
test('the trains by the sea call at both stations, never faster than 90 km/h, on rails that lie on the ground', () => {
  for (const way of [1, -1]) {
    let last = null, top = 0; const waits = STOPS.map(() => 0);
    for (let t = 0; t < ROUND; t += .5) { const s = trainAt(t, way); if (s !== null && last !== null) top = Math.max(top, (s - last) * way / .5); STOPS.forEach((c, i) => { waits[i] += s === c ? .5 : 0; }); last = s; }
    assert.ok(top > 24 && top < 25.1, `${top}`); assert.ok(waits.every(w => w > 20), `${waits}`);
  }
  for (let s = 1650; s < TO - 5; s += 25) { const p = place(s), over = at(s)[0] - H(p.x, p.z); assert.ok(over > .1 && over < 1.6, `${s} ${over}`); }
  assert.ok(FROM < STOPS[0]);
});

test('traffic stays on top of the road down from the Pont de la Cros, not under it', () => {
  let n = 0;
  for (const [key, t] of squares()) {
    if (!t.road) continue; const [ox, oz] = origin(key), deck = new Decks(t.road);
    for (const e of t.edges ?? []) { if (!e[8]) continue; let x = 0, z = 0; for (let i = 0; i < e[8].length; i++) {
      x += e[5][2 * i]; z += e[5][2 * i + 1]; const X = ox + x / 10, Z = oz + z / 10, y = e[8][i] / 100;
      if (X < 6498 || X > 6575 || Z < -5662 || Z > -5500) continue;
      let top = H(X, Z); deck.each(X - ox, Z - oz, h => { if (Math.abs(h - y) < Math.abs(top - y)) top = h; }); n++;
      assert.ok(Math.abs(top - y) < .6, `${[X, Z]}: road ${top.toFixed(1)}, car ${y}`);
    } }
  }
  assert.ok(n > 30, `${n}`);
});

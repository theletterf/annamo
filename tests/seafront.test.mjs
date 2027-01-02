import assert from 'node:assert/strict';
import test from 'node:test';
import { Drape, H, drops, land, lower } from '../src/shared/land.js';
import { EATS, FRONT, along, by, cleared, fronts, guards, plan, seafront, setSeafront, sofas, tubs } from '../cities/barcelona/drawings/seafrontPlan.js';
import { steps, taken } from '../cities/barcelona/drawings/steps.js';
import { crosses, world } from './support.mjs';

land.load(world('heights.json')); const flat = Float32Array.from({ length: land.nx * land.nz }, (_, k) => land.at(k)), data = world('seafront.json'); land.split(data); setSeafront(data);
const G = guards(), first = plan.at[1], last = plan.at[14];
/** Does a straight way run into a railing? */
const stopped = (x, z, X, Z) => G.some(g => crosses([x, z, X, Z], g));

test('from Carrer de Pepe Rubianes to the Hotel Arts the promenade stands about three metres over the beach', () => {
  for (let s = first + 30; s < last; s += 5) { const a = by(s, -.4), b = by(s, .4), fall = H(a.x, a.z) - H(b.x, b.z); assert.ok(!lower(a.x, a.z) && lower(b.x, b.z), `sides at ${s}`); assert.ok(fall > 2 && fall < 4.2, `${fall.toFixed(1)} m at ${s | 0}`); }
});
test('at both ends the two grounds run together, and far from the wall nothing has moved', () => {
  for (const s of [.5, plan.length - .5]) { const a = by(s, -.3), b = by(s, .3); assert.ok(Math.abs(H(a.x, a.z) - H(b.x, b.z)) < .3, `${s}`); }
  let n = 0; for (let k = 0; k < flat.length; k++) if (Math.abs(land.at(k) - flat[k]) > .5) n++; assert.ok(n > 100 && n < 400, `${n}`);
  for (let i = 0, r = plan && data.ring; i < r.length; i += 2) { const [, d] = along(r[i], r[i + 1]); if (d > 40) assert.ok(Math.abs(H(r[i], r[i + 1], true) - H(r[i], r[i + 1], false)) < .12, `${r[i]}, ${r[i + 1]}`); }
});
test('surfaces fall apart along the wall and none slopes across it', () => {
  const d = new Drape(2800, -400); d.poly([[0, 0, 200, 0, 200, 399, 0, 399]], 0); let area = 0;
  for (let i = 0; i < d.i.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => d.i[i + k] * 3), P = d.p, X = (P[a] + P[b] + P[c]) / 3, Z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; const A = Math.abs((P[b] - P[a]) * (P[c + 2] - P[a + 2]) - (P[b + 2] - P[a + 2]) * (P[c] - P[a])) / 2; area += A; if (A > .01) assert.ok(Math.abs((P[a + 1] + P[b + 1] + P[c + 1]) / 3 - H(X + 2800, Z - 400)) < .02, `${X} ${Z}`); }
  assert.ok(Math.abs(area - 200 * 399) < 1, `${area}`);
  const a = by(500, -10), b = by(500, 10); assert.ok(drops(a.x, a.z, b.x, b.z).length >= 4);
});
test('nobody falls off the promenade, but the stairs, the ramp and the footbridge are open', () => {
  for (let s = first + 5; s < last - 4; s += 3) { const a = by(s, -1), b = by(s, .5), near = [-.25, .25].map(e => by(s + e, .5)); if (near.every(q => seafront(q.x, q.z) === -Infinity)) assert.ok(stopped(a.x, a.z, b.x, b.z), `open at ${s}`); }
  for (const [s] of data.stairs) { const top = by(s, -1), head = by(s, 1.2), foot = p => [p.x + p.ux * (p.l + .6), p.z + p.uz * (p.l + .6)], p = plan.pieces.find(q => q.kind === 'steps' && Math.hypot(q.x - head.x, q.z - head.z) < 2); assert.ok(!stopped(top.x, top.z, head.x, head.z), `head at ${s}`); assert.ok(!stopped(p.x, p.z, ...foot(p)), `foot at ${s}`); }
  const B = data.bridge; for (let i = 0; i + 1 < B.length; i++) assert.ok(!stopped(...B[i], ...B[i + 1]), `bridge ${i}`);
  for (const [x, z, X, Z] of data.flights) assert.ok(!stopped(x, z, X, Z));
});
test('stairs and ramps begin on the promenade and end on the lower level', () => {
  for (const p of plan.pieces.filter(p => !EATS.some(e => e.steps === p))) if (p.kind === 'steps' || p.kind === 'ramp') { assert.ok(Math.abs(steps(p.x + p.ux * .01, p.z + p.uz * .01) - p.y0) < .01); const x = p.x + p.ux * p.l, z = p.z + p.uz * p.l; assert.ok(lower(x, z)); assert.ok(Math.abs(H(x, z) + .15 - p.y1) < .01); assert.ok(p.y0 - p.y1 > 1.8); }
  const bridge = plan.pieces.filter(p => p.kind === 'bridge'), run = bridge.slice(1).reduce((a, p) => a + p.l, 0); assert.ok((bridge[0].y0 - bridge.at(-1).y1) / run < .08, 'gentle enough for a wheelchair');
});
test('trees and lamps make room for the stairs, not for the beach', () => { const p = plan.pieces[1]; assert.ok(cleared(p.x, p.z) && taken(p.x, p.z)); assert.ok(!cleared(2900, -150)); });
test('the restaurants stand along the lower promenade in their order, clear of the stairs and of each other', () => {
  const spans = EATS.map(e => [e.s + fronts(e)[0] - FRONT / 2, e.s + fronts(e).at(-1) + FRONT / 2]);
  spans.forEach(([a, b], i) => { assert.ok(a > first && b < plan.length, EATS[i].name); if (i) assert.ok(a > spans[i - 1][1], `${EATS[i].name} after ${EATS[i - 1].name}`); for (const [s, way, l] of data.stairs) assert.ok(Math.min(s - way * 1.1, s + way * (1.1 + l)) > b || Math.max(s - way * 1.1, s + way * (1.1 + l)) < a, `${EATS[i].name} and the stairs at ${s}`); });
});
test('every restaurant has tables on the lower level, off the long bench, with parasols of its own color', () => {
  assert.ok(plan.tables.length > 150);
  for (const e of EATS) { const own = plan.tables.filter(t => t[3] === 90001 + EATS.indexOf(e)); assert.ok(own.length >= 12 && own.every(t => t[4] && t[5] === e.shade), e.name); }
  for (const [x, z] of plan.tables) { assert.ok(lower(x, z), `${x} ${z}`); assert.ok(taken(x, z)); assert.ok(along(x, z)[1] < 8.6); assert.ok(!plan.bench.some(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b), t = ((x - a) * (c - a) + (z - b) * (d - b)) / l; return t > 0 && t < l && Math.abs((x - a) * (d - b) - (z - b) * (c - a)) / l < 1.6; })); }
  const spots = plan.tables.map(t => [t[0], t[1]]); spots.forEach((p, i) => spots.slice(i + 1).forEach(q => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 2)));
  for (const e of EATS) for (const [s, d] of [...sofas(e), ...tubs(e)]) { const q = by(s, d); assert.ok(spots.every(p => Math.hypot(p[0] - q.x, p[1] - q.z) > 1.1), e.name); }
});
test('a terrace on the sand is level and reached by steps', () => {
  for (const e of EATS.filter(e => e.deck)) { for (const d of [.5, 4, 8]) { const q = by(e.s + 2, d); assert.equal(steps(q.x, q.z), e.floor.y0); assert.ok(H(q.x, q.z) + .15 <= e.floor.y0 + .01, e.name); } const p = e.steps; if (p) assert.ok(!stopped(p.x, p.z, p.x + p.ux * (p.l + .5), p.z + p.uz * (p.l + .5)), e.name); }
});

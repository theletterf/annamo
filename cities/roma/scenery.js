/* What is drawn by hand for Rome this side of the river, and all together (the other side is in centro.js): the river's walls, quays and bridges, St Peter's Square. The great monuments are open models, see monuments.js. Outlines and
   most heights come from the regional map (river.json, and the houses' own volumes); everything above them is by eye. */
import { THREE, Sheet, Work, drum, cap, box, ball, rod, tint, flat } from '../../src/landmarks/kit.js';
import { H } from '../../src/shared/land.js';
import { BUSES, SQUARE, WORDS } from './facts.js';
import { PIECE as centro } from './centro.js';
import { PIECE as south } from './south.js';
import { PIECE as east, grouped } from './east.js';
import { PIECE as appia } from './appia.js';
import { PIECE as north } from './north.js';
import { PIECE as pigneto } from './pigneto.js';
import { PIECE as eur } from './eur.js';
import { PIECE as tuscolana } from './tuscolana.js';
import { PIECE as ostia } from './ostia.js';
import { PIECE as borghese } from './borghese.js';
import { PIECE as monuments } from './monuments.js';
import { SIDES } from './monuments.js';
import RIVER from './river.json';
import { ovalBadge } from '../../src/landmarks/busBadge.js';
import { once } from '../../src/landmarks/once.js';
import { insidePoints as inRing, areaOf, middleOf, sidesOf } from '../../src/shared/ring.js';
import { nearestAlong, pieces } from '../../src/shared/line.js';
import { assemble } from '../../src/landmarks/pieces.js';
export * from '../../src/landmarks/plainScenery.js';
export { PROPS } from './props.js';
export { SWINGER } from './ragno.js';
/** The Lucertolone is charcoal with a shade of the ruin lizard's green, rough as old basalt, with plates the color of old travertine. */
export const LIZARD = { back: '#3d4a3c', belly: '#77776a', crest: '#8e8979', eye: '#f0951c', spots: '#555a55', cells: 56, rough: .85 };
export { DOORS, WINDOWS } from './windows.js';
export { falls } from './water.js';
/** Only the city's own buses have a badge; those of private operators are bare. */
export const BUS_BADGES = { [BUSES.operators.atac.color]: ovalBadge(WORDS.buses) };

const TRAVERTINE = '#d8ccb2', PALE = '#e4dac4', BRONZE = '#4f5a4c';
const street = (x, z) => H(x, z, 0); // the ground above the walls
const standing = l => l.flatMap(({ lo, hi, ...s }) => pieces(Object.values(s)).map(p => Object.assign(p, { lo, hi })));
const round = (x, z, r, n = 8) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.2832), z + r * Math.sin(i / n * 6.2832)]);
const BASIN = 59.8; // from the obelisk to the middle of each fountain, as mapped
// ---- the river
const embankment = once(() => { const s = new Sheet(12, 14, 40); s.stone('#d2c7ae', 1.3, .6).r(0, 12.7, 12, .5, '#e0d6be').stains(40, .12); s.r(0, 0, 12, 2.2, 'rgba(60,62,42,.38)'); return s; });
const away = (r, x, z) => Math.min(...r.map(([a, b], i) => { const [c, d] = r[(i + 1) % r.length], dx = c - a, dz = d - b, t = nearestAlong(x, z, a, b, dx, dz); return Math.hypot(x - a - dx * t, z - b - dz * t); }));
/** South of the Marconi bridge, above Tor di Quinto and along the Aniene no walls hold the river: the ground falls to it, overgrown. */
const wild = (x, z) => z > 6000 || z < -4000 || x > 2900 && z < -1000, overgrown = once(() => { const s = new Sheet(12, 12, 24); s.r(0, 0, 12, 12, '#6d7440'); s.stains(60, .2); return s.r(0, 0, 12, 1.4, '#5a5236'); });
/** Whether an edge of the river runs along a bridge: there it has arches instead of a bank. */
const spanned = (a, b, c, d) => RIVER.bridges.some(q => away(q, (a + c) / 2, (b + d) / 2) < 3.2);
/** Whether an edge of the river is only a line across its water: an island is cut through by one, and the river ends in the sea along another. No bank stands there. */
const seam = (a, b, c, d) => RIVER.seams.some(([e, f, g, h]) => { const x = (a + c) / 2, z = (b + d) / 2, t = nearestAlong(x, z, e, f, g - e, h - f); return Math.hypot(x - e - (g - e) * t, z - f - (h - f) * t) < 1; });
const wilds = () => {
  const l = [];
  for (const ring of RIVER.walls) {
    const s = areaOf(ring) > 0 ? 1 : -1, P = sidesOf(ring).flatMap(q => pieces(q)).filter(([a, b, c, d]) => Math.hypot(c - a, d - b) > .05), out = P.map(([a, b, c, d]) => { const L = Math.hypot(c - a, d - b); return [-(d - b) / L * s, (c - a) / L * s]; });
    const foot = i => { const p = out[(i + P.length - 1) % P.length], q = out[i % P.length], x = p[0] + q[0], z = p[1] + q[1], L = Math.max(.6, Math.hypot(x, z)), [a, b] = P[i % P.length]; return [a + x / L * 6, -1, b + z / L * 6]; };
    P.forEach(([a, b, c, d], i) => { if (!wild(a, b) || spanned(a, b, c, d) || seam(a, b, c, d)) return; const n = [out[i][0] * .5, .85, out[i][1] * .5], L = Math.hypot(c - a, d - b) / 12; l.push([[a, b], [foot(i), foot(i + 1), [c, street(c, d) + .05, d], [a, street(a, b) + .05, b]], [[0, 0], [L, 0], [L, 1], [0, 1]], n]); });
  }
  return l;
};
function banks(w) {
  for (const r of RIVER.walls) {
    const A = areaOf(r);
    for (let [a, b, c, d] of sidesOf(r).flatMap(s => pieces(s))) {
      const L = Math.hypot(c - a, d - b); if (L < .05) continue; const s = A > 0 ? 1 : -1, n = [-(d - b) / L * s, 0, (c - a) / L * s], ex = (c - a) / L * .3, ez = (d - b) / L * .3; if (wild(a, b)) continue;
      a += n[0] * .4 - ex; b += n[2] * .4 - ez; c += n[0] * .4 + ex; d += n[2] * .4 + ez; // it stands a little into the river, before the cut edge of the ground
      const y0 = street(a, b), y1 = street(c, d), top = .95, t = .7, X = -n[0] * t, Z = -n[2] * t;
      const span = spanned(a, b, c, d), foot = span ? -.9 : 0;
      if (!span) w.tri(embankment(), [[a, -1, b], [c, -1, d], [c, y1, d], [a, y0, b]], [[0, 0], [L / 12, 0], [L / 12, 1], [0, 1]], n); // down to the water; under a bridge there is an arch instead
      const P = [[a, y0 + foot, b], [c, y1 + foot, d], [c, y1 + top, d], [a, y0 + top, b]], Q = P.map(([x, y, z], i) => [x + X, i < 2 ? y - (span ? 0 : .5) : y, z + Z]);
      w.add(flat(P, n, TRAVERTINE), flat([Q[1], Q[0], Q[3], Q[2]], [-n[0], 0, -n[2]], TRAVERTINE), flat([P[3], P[2], Q[2], Q[3]], [0, 1, 0], PALE));
    }
  }
}
function quays(w, l) { for (const [y, [ring, ...holes]] of l) { const green = wild(...ring[0]); w.cap(ring, y, green ? '#747e3f' : '#a39b88', holes); w.block(ring, -1, y - .05, green ? '#6d7440' : '#93897a'); } }
/** A bridge is a slab as wide as the map has it, with round arches cut through from side to side. */
function bridge(w, ring) {
  let best = null; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > .5) { const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], A = ring.map(v => v[0] * u[0] + v[1] * u[1]), B = ring.map(v => -v[0] * u[1] + v[1] * u[0]), a = [Math.min(...A), Math.max(...A), Math.min(...B), Math.max(...B)], s = (a[1] - a[0]) * (a[3] - a[2]); if (!best || s < best.s) best = { s, u, a }; } });
  let { u, a: [a0, a1, b0, b1] } = best; if (b1 - b0 > a1 - a0) { [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; u = [-u[1], u[0]]; }
  const L = a1 - a0, W = b1 - b0, mid = (b0 + b1) / 2, at = a => street(a * u[0] - mid * u[1], a * u[1] + mid * u[0]) - .55, n = Math.max(3, Math.round(L / 26)) | 1, bay = L / n, S = new THREE.Shape(), low = -2;
  S.moveTo(0, low); S.lineTo(L, low); for (let i = 16; i >= 0; i--) S.lineTo(L * i / 16, at(a0 + L * i / 16)); S.closePath();
  for (let i = 0; i < n; i++) { const c = (i + .5) * bay, r = bay / 2 - 1.7, crown = Math.min(at(a0 + c), at(a0 + c - r * .7), at(a0 + c + r * .7)) - 1.3, rise = Math.min(r, crown - 1.6), spring = crown - rise, h = new THREE.Path(); h.moveTo(c - r, low + .1); h.lineTo(c - r, spring); h.absellipse(c, spring, r, rise, Math.PI, 0, true); h.lineTo(c + r, low + .1); h.closePath(); S.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(S, { depth: W, bevelEnabled: false, curveSegments: 14 }); // its own x runs along the bridge, z across
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(u[0], 0, u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-u[1], 0, u[0]))).translate(a0 * u[0] - b0 * u[1], 0, a0 * u[1] + b0 * u[0]); w.add(tint(g, '#cdbfa3'));
  for (let i = 1; i < n; i++) for (const b of [b0 - 1.2, b1 + 1.2]) { const a = a0 + i * bay, x = a * u[0] - b * u[1], z = a * u[1] + b * u[0]; w.add(drum(1.6, 1.6, 5.4, x, -1, z, '#b8ab91', 10), cap(1.6, 1.2, x, 4.4, z, '#b8ab91', 10)); }
  return { u, a0, a1, b0, b1, at };
}
const statue = (x, y, z, s, c, yaw = 0) => [box(1.1 * s, 1.2 * s, 1.1 * s, x, y + .6 * s, z, PALE), tint(new THREE.CapsuleGeometry(.34 * s, 1.25 * s, 3, 7).translate(x, y + 2.15 * s, z), c), ball(.21 * s, x, y + 3.28 * s, z, c, 1, 1.15, 1, 7), rod([x, y + 2.7 * s, z], [x + .75 * s * Math.cos(yaw), y + 2.5 * s, z + .75 * s * Math.sin(yaw)], .1 * s, c, .07 * s, 5)];
const angel = (x, y, z, s, c, yaw) => [...statue(x, y, z, s, c, yaw), ...[-1, 1].map(k => tint(new THREE.ConeGeometry(.42 * s, 2 * s, 4).scale(1, 1, .25).rotateZ(k * .62).translate(k * .72 * s, 2.9 * s, -.3 * s).rotateY(-yaw + Math.PI / 2).translate(x, y, z), c))];

// ---- St Peter's
/** Bernini's arms: a roof on Tuscan columns, four deep in the oval, and saints along the edge. */
function colonnade(w, units) {
  const s = arcade(), top = 16.6;
  for (const u of units) {
    w.clad([u], s, () => top, { from: () => 13.2 }); w.cap(u.ring, top, '#b7ab93', u.holes); w.cap(u.ring, 13.2, '#a79b84', u.holes); const S = Math.sign(areaOf(u.ring));
    for (const [deep, step] of [[1.5, 4.5], [6, 4.7]]) { let left = 1.5; u.ring.forEach(([a, b], i) => { const [c, d] = u.ring[(i + 1) % u.ring.length], L = Math.hypot(c - a, d - b); if (L < .1) return; const dx = (c - a) / L, dz = (d - b) / L, nx = -dz * S, nz = dx * S; for (; left < L; left += step) { const x = a + dx * left + nx * deep, z = b + dz * left + nz * deep; if (!inRing(u.ring, x, z) || away(u.ring, x, z) < deep - .3) continue; const g = H(x, z) - u.base; w.add(drum(.82, .7, 13.2 - g, x, g, z, PALE, 9), box(1.9, .5, 1.9, x, g + .3, z, PALE), box(1.75, .45, 1.75, x, 12.9, z, PALE)); if (deep < 2 && Math.round(left / step) % 2) w.add(...statue(x, top, z, .95, PALE, i)); } left -= L; }); }
  }
}
const arcade = once(() => { const s = new Sheet(9, 17, 40); s.r(0, 0, 9, 17, PALE); return s.band(13.2, 1, TRAVERTINE).band(15.4, 1.2, TRAVERTINE, .7); });
/** The Vatican palaces climb a hill, but the map measures each part from its own foot. Their eaves run level, by eye 68 m above the sea. */
function palace(w, units) { const top = u => Math.max(8, Math.min(u.h, 68 - u.base)); w.clad(units, papal(), top); w.roofs(units, top, '#b0745a'); }
function square(w) {
  const [x, z] = SQUARE, y = street(x, z); w.add(box(7, 1, 7, x, y + .5, z, PALE), box(4.6, 7, 4.6, x, y + 4.4, z, PALE), box(5.4, .7, 5.4, x, y + 8.2, z, PALE)); // the obelisk
  w.add(tint(new THREE.CylinderGeometry(1, 1.95, 25.5, 4).rotateY(Math.PI / 4).translate(x, y + 22, z), '#bd8670'), tint(new THREE.ConeGeometry(1, 1.8, 4).rotateY(Math.PI / 4).translate(x, y + 35.6, z), '#bd8670'), box(.25, 3, .25, x, y + 38, z, BRONZE), box(.25, .25, 1.6, x, y + 38.6, z, BRONZE));
  for (const s of [-1, 1]) { const Z = z + s * BASIN, g = street(x, Z); w.add(drum(4.6, 4.9, 1.1, x, g, Z, PALE, 16), drum(4.3, 4.3, .06, x, g + 1.05, Z, '#54808a', 16), drum(1, .8, 3.2, x, g, Z, TRAVERTINE, 10), drum(.8, 3.4, .9, x, g + 3.2, Z, TRAVERTINE, 14), drum(.6, .45, 2.4, x, g + 4, Z, TRAVERTINE, 8), drum(.5, 1.7, .6, x, g + 6.2, Z, TRAVERTINE, 12)); }
}

// ---- palaces
const papal = once(() => { const s = new Sheet(9, 60, 34); s.r(0, 0, 9, 60, '#d2a778').stains(40, .08); for (let y = 0; y < 60; y += 7.5) { const big = y % 15 === 0; s.win(big ? 3.6 : 3.8, y + 2.4, big ? 1.7 : 1.4, big ? 2.9 : 2.2, { edge: PALE, rim: .3 }).r(3.2, y + (big ? 5.7 : 4.9), 2.6, .22, PALE).band(y + 6.9, .28, PALE); } return s; });
/** The Palace of Justice: all of travertine, rusticated below, half columns above. */
const justice = once(() => { const s = new Sheet(6.4, 46, 40); s.stone('#e0d6c1', 1.6, .8, 'rgba(60,45,25,.42)', 0, 0, 6.4, 10, .1).stone('#e4dbc8', 1.6, .7, 'rgba(60,45,25,.14)', 0, 10, 6.4, 36, .05); s.win(2, 2, 2.4, 5.6, { top: 'round', edge: PALE, rim: .4 });
  for (const [y, h] of [[10.8, 9], [21.8, 7.4]]) { s.r(.25, y, .8, h, PALE).r(1.05, y, .2, h, 'rgba(60,45,25,.35)').r(.1, y + h - .6, 1.1, .6, PALE); s.win(2.3, y + 1.2, 1.9, h - 3.4, { top: y < 20 ? 'round' : 'flat', edge: PALE, rim: .4 }).r(1.7, y + h - 1.4, 3.1, .35, PALE); }
  s.win(2.5, 31.6, 1.5, 2, { edge: PALE, rim: .3 }).win(2.5, 38.4, 1.5, 2.4, { edge: PALE, rim: .3 }); return s.band(9.6, .7, PALE, .9).band(20.2, 1, PALE, 1).band(29.6, 1.2, PALE, 1.4).band(35, .9, PALE, .8).band(44.6, 1.2, PALE).stains(24, .1); });
function court(w, units) { const top = u => u.h; w.clad(units, justice(), top); w.roofs(units, top, '#b8a990');
  const F = { x: 386, z: 541, yaw: .4 }, y = 42.2, B = '#5d6b58', horse = x => [tint(new THREE.CapsuleGeometry(.62, 1.9, 3, 8).rotateX(Math.PI / 2 - .18).translate(x, y + 3.6, 3), B), rod([x, y + 4, 4.1], [x, y + 5.7, 5], .45, B, .32), box(.42, .5, 1.1, x, y + 5.7, 5.4, B), ...[[2, -.3], [2.4, .3], [3.9, -.3], [4.4, .3]].map(([z, k]) => rod([x + k, y + 3.3, z], [x + k, y + 1, z + (z > 3 ? .8 : -.3)], .2, B, .13, 5))];
  w.put(F, [box(10, 1, 9, 0, y + .5, 1, PALE), ...[-3, -1, 1, 3].flatMap(horse), box(2.8, 1.7, 2.2, 0, y + 2.6, -.8, B), drum(1, 1, .3, -1.6, y + 1.7, -.8, B, 10), ...statue(0, y + 2.4, -1, 1.5, B)]); } // the bronze chariot looks out over the river
const near = a => u => u.area > a;
/** Numbers of the houses that tools/world/build_world.py gives: they follow from where the middle of a building lies. */
const river = {
  walls: [...RIVER.walls.flatMap(sidesOf).filter(e => !seam(...e)), ...sidesOf(round(...SQUARE, 3.4)), ...[-1, 1].flatMap(s => sidesOf(round(SQUARE[0], SQUARE[1] + s * BASIN, 5)))],
  houses: { 8000971: { takes: near(5000), build: colonnade, open: true }, 7304662: { takes: near(5000), build: colonnade, open: true }, 3521974: { build: palace, open: true }, 418089: { build: palace }, 4459907: { build: court } },
  stands: stand => {
    stand(banks); stand(angels); stand(square);
    // the river runs through the whole map: what lies low along it is drawn by blocks of town, for who is within sight of them
    for (const l of grouped(wilds(), ([at]) => at)) stand(w => { for (const [, ...face] of l) w.tri(overgrown(), ...face); }, 2000);
    for (const l of grouped(RIVER.quay, ([, [ring]]) => middleOf(ring))) stand(w => quays(w, l), 2600);
    for (const l of grouped(RIVER.bridges, middleOf)) stand(w => { for (const r of l) bridge(w, r); }, 2600);
  },
};
/** The river and St Peter's, here, and then each quarter, which says in its own file what it has. */
const drawn = assemble([river, centro, south, east, appia, north, pigneto, eur, tuscolana, ostia, borghese, monuments]);
export const WALLS = drawn.WALLS.flatMap(s => pieces(s)).concat(standing(SIDES));
export const { LANDMARKS, steps, taken, gone, skyline } = drawn;
/** Ten angels on the bridge before the castle. */
function angels(w) {
  const at = [42, 703]; let r = null, b = 1e9; for (const q of RIVER.bridges) { const d = away(q, ...at); if (inRing(q, ...at) || d < b) { b = inRing(q, ...at) ? -1 : d; r = q; } } if (!r) return;
  const s = sidesOf(r).filter(([a, , , ]) => a === a).map(([a, c, d, e]) => ({ a: [a, c], b: [d, e], l: Math.hypot(d - a, e - c) })).filter(e => e.l > 6 && Math.abs(e.b[1] - e.a[1]) > Math.abs(e.b[0] - e.a[0]));
  for (const side of [-1, 1]) { const P = s.filter(e => Math.sign((e.a[0] + e.b[0]) / 2 - at[0] - (((e.a[1] + e.b[1]) / 2 - at[1]) * SLANT)) === side); if (!P.length) continue; const z = P.flatMap(e => [e.a[1], e.b[1]]), z0 = Math.min(...z), z1 = Math.max(...z); for (let i = 0; i < 5; i++) { const Z = z0 + (z1 - z0) * (i + .5) / 5, e = P.find(e => (e.a[1] - Z) * (e.b[1] - Z) <= 0); if (!e) continue; const X = e.a[0] + (e.b[0] - e.a[0]) * (Z - e.a[1]) / (e.b[1] - e.a[1]); w.add(...angel(X + side * .2, street(X - side * 1, Z) + .9, Z, 1.15, '#ddd6c6', side < 0 ? 0 : Math.PI)); } }
}
const SLANT = 0.06;

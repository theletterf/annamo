/* What is drawn by hand from Termini to San Giovanni and San Lorenzo: the railway with its station, Porta Maggiore and the aqueducts, the
   Lateran, Santa Croce, San Lorenzo outside the walls, the University. Where things stand and how high the houses are comes from the
   regional map and OpenStreetMap; ruins, fronts and all their detail are by eye. */
import { THREE, Sheet, drum, box, rod, tint, flat, largest } from '../../src/landmarks/kit.js';
import { BRONZE, GRANITE, LEAD, MARBLE, PALE, PINK, TILE, TRAVERTINE, all, church, clad, column, facing, figure, fountain, front, gable, obelisk, once, place, plain, street, tower, triumph, archway as arch } from './centro.js';
import BASINS from './basins.json';
import RIVER from './river.json';
import { trait } from '../../src/shared/hash.js';
import { listAt } from '../../src/shared/lists.js';
import { areaOf, circle, middleOf, sidesOf, toPoints } from '../../src/shared/ring.js';

const BRICK = '#a87458';
export const V2 = l => l.map(p => new THREE.Vector2(...p));
/** A wall cut out in its own axes: an outline, and arches as [middle, half width, height, from]. */
export const pierced = (outline, arches, deep, z, c) => { const S = new THREE.Shape(V2(outline)); for (const [m, r, h, from = -.99] of arches) S.holes.push(arch(m, r, h, from)); return tint(new THREE.ExtrudeGeometry(S, { depth: deep, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, z), c); };
export const slab = (L, H, low = -1) => [[-L / 2, low], [L / 2, low], [L / 2, H], [-L / 2, H]];
/** What stops wheels between the arches of such a wall. */
export const footings = (F, L, arches, d) => { let from = -L / 2; return [...arches, [L / 2, 0]].flatMap(([m, r]) => { const a = from, b = m - r; from = m + r; return [-d, d].map(v => [...place(F, [a, v]), ...place(F, [b, v])]); }); };

// ---- the railway: a ribbon of ballast with sleepers and rails for each track of river.json, following the ground
const track = once(() => { const s = new Sheet(3.4, 12, 40); s.r(0, 0, 3.4, 12, '#8d857a'); for (let i = 0; i < 700; i++) s.r((i * .618034 % 1) * 3.4, (i * .754878 % 1) * 12, .09, .07, i % 3 ? '#6f675e' : '#aaa296'); for (let y = .2; y < 12; y += .6) s.r(.45, y, 2.5, .24, '#b5afa4').r(.45, y, 2.5, .05, 'rgba(30,24,18,.45)'); for (const x of [.93, 2.4]) s.r(x - .05, 0, .17, 12, '#5b4335').r(x, 0, .07, 12, '#d6d8d8'); s.tall = true; return s; });
const chunk = (x, z, n = 400) => `${Math.floor(x / n)}_${Math.floor(z / n)}`;
/** Things of a list by the block of town they stand in. */
export const grouped = (l, at) => { const m = new Map(); for (const v of l) { const k = chunk(...at(v)); listAt(m, k).push(v); } return [...m.values()]; };
const LAID = [...RIVER.tracks, ...RIVER.under].flatMap(l => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, c, d] = l.slice(i, i + 4), L = Math.hypot(c - a, d - b), n = Math.ceil(L / 12); if (L > .3) for (let k = 0; k < n; k++) o.push([a + (c - a) * k / n, b + (d - b) * k / n, a + (c - a) * (k + 1) / n, b + (d - b) * (k + 1) / n, L / n]); } return o; });
function rails(w, l) {
  for (const [a, b, c, d, L] of l) { const nx = -(d - b) / L * 1.7, nz = (c - a) / L * 1.7, P = (x, z, s) => [x + nx * s, street(x + nx * s, z + nz * s) + .24, z + nz * s]; w.tri(track(), [P(a, b, 1), P(c, d, 1), P(c, d, -1), P(a, b, -1)], [[0, 0], [0, L / 12], [1, L / 12], [1, 0]], [0, 1, 0]); }
}
const PLATFORMS = RIVER.platform.map(l => { const r = toPoints(l); let long = 0, u = [1, 0]; r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > long) { long = L; u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; } }); const [x, z] = middleOf(r); return { r, u, x, z, area: Math.abs(areaOf(r)), long }; });
/** Its edge, half a metre up; the long ones have a roof on a row of columns. */
function platform(w, { r, u, area, x, z }) {
  const Y = Math.max(...r.map(p => street(...p))) + .75; w.block(r, Y - 2, Y, '#b9b3a8'); if (area < 2500) return;
  const S = r.map(p => (p[0] - x) * u[0] + (p[1] - z) * u[1]), T = r.map(p => (p[1] - z) * u[0] - (p[0] - x) * u[1]), a = Math.min(...S), b = Math.max(...S), m = (Math.min(...T) + Math.max(...T)) / 2, F = { x: x - u[1] * m, z: z + u[0] * m, yaw: -Math.atan2(u[1], u[0]) }, L = Math.min(b - a, 300), c = a + L / 2, P = [box(L, .35, 8.6, c, 5.4, 0, '#d9d5ca'), box(L, .5, .3, c, 5.2, 4.3, '#efece2'), box(L, .5, .3, c, 5.2, -4.3, '#efece2')];
  for (let i = 8; i < L; i += 16) P.push(box(.7, 5.4, 1.3, a + i, 2.6, 0, '#cfcabd')); w.put(F, P, Y);
}

// ---- Termini: the hall of 1950 under its long wave of a roof, the offices behind, the wings of the thirties
const offices = once(() => { const s = new Sheet(6, 28.3, 44); s.stone('#ddd3bf', 1.5, .75, 'rgba(70,55,35,.13)', 0, 0, 6, 28.3, .05); for (let y = 11.4; y < 27; y += 1.75) s.r(0, y, 6, .62, '#2c3338').r(0, y + .62, 6, .1, '#f1ead9'); return s.stains(12, .05); }), wing = once(() => { const s = new Sheet(5.4, 27.6, 44); s.stone('#d9cbb0', 1.35, .7, 'rgba(70,52,30,.2)', 0, 0, 5.4, 27.6, .08); s.fill(.9, 0, 3.6, 7.6, 'round', '#e9dfc9').fill(1.2, 0, 3, 7.2, 'round', '#3a3027'); for (const y of [10, 14.6, 19.2]) s.fill(1.7, y, 2, 3, 'round', '#e9dfc9').fill(1.85, y, 1.7, 2.8, 'round', '#2c2b2b'); return s.band(8.7, .5, PALE).band(26.4, .6, PALE).stains(14, .08); }), glazed = once(() => { const s = new Sheet(8, 14, 40); s.r(0, 0, 8, 14, '#d5d3cb'); for (let x = 0; x < 8; x += 2) for (let y = .2; y < 13; y += 3.2) s.r(x + .1, y, 1.8, 3, y > 6 ? '#6b8494' : '#3f5563'); return s; });
const HALL = facing(2907, 803, -.79, -.613), WAVE = [[-52, 9.6], [-40, 12.4], [-30, 12.9], [-20, 11.4], [-10, 9.2], [-3, 8.4], [5, 9.4], [12, 11.2], [19, 12.6]];
const sign = once(() => { const s = new Sheet(30, 1.6, 40); s.r(0, 0, 30, 1.6, '#e7e2d6'); s.text('STAZIONE TERMINI', 15, .8, 1.3, '#3b3a38', '600 1px Helvetica, sans-serif', 24); return s; });
const hall = { build(w, units) {
  w.clad(units, glazed(), u => Math.min(u.h, 8.6)).roofs(units, u => Math.min(u.h, 8.6), '#c9c4b8'); const c = new THREE.SplineCurve(V2(WAVE)).getPoints(28).map(p => [p.x, p.y]), S = new THREE.Shape(V2([...c, ...[...c].reverse().map(([x, y]) => [x, y - (x > 17 ? .4 : 1.1)])]));
  const P = [tint(new THREE.ExtrudeGeometry(S, { depth: 129, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(64.5, 0, 0), '#e7e2d6')]; for (let x = -62; x <= 62; x += 6.2) P.push(box(.7, 10.5, 1.1, x, 5, .6, '#dcd6c8')); w.put(HALL, P); // the wave runs from the platforms out over the pavement
  w.hang(HALL, sign(), -15, 15, 6.6, 8.2, 1.4);
} };
/** The water tower on Via Giolitti by Angiolo Mazzoni: a slim white drum with a stair winding round it. */
const cistern = { build(w, units) { const u = units.reduce((a, b) => b.h > a.h ? b : a), { x, z, h } = u; w.add(drum(3, 3, h * .62, x, 0, z, '#e4dfd3', 18), drum(3.2, 4.6, 1.6, x, h * .62, z, '#e4dfd3', 18), drum(4.6, 4.6, h * .34, x, h * .62 + 1.6, z, '#ece7dc', 18)); for (let i = 0; i < 60; i++) { const a = i * .36; w.add(box(1.5, .28, .8, x + 3.7 * Math.cos(a), .5 + i * h * .0102, z + 3.7 * Math.sin(a), '#cfc9bb')); } } };

// ---- aqueducts: a line, its height, how far apart the arches stand
const ARCHED = [
  [[3377, 2311.1, 3466.2, 2280.2], 13, 7.4], [[3565.4, 2226.7, 3653.1, 2160.2], 14, 7.4], [[3682.4, 2136.3, 3809, 2038.8], 15, 7.4], [[3846.5, 2002.6, 3894.1, 1968.9, 3922.3, 1966.2, 3973.6, 1934.9, 4000.9, 1930.2, 4055.3, 1940.2], 15, 7.4], // Nero's branch of the Aqua Claudia, to the Palatine
  [[3411.1, 1410.2, 3433.9, 1385.7], 11, 5.6], [[3582.5, 1134.4, 3598.5, 1132.2], 9, 6], [[3607, 1131, 3671, 1205.6], 9, 6],                       // Aqua Julia, Aqua Felice
];
/** Such lines cut into straight walls with their arches. */
export const spansOf = l => l.flatMap(([l, h, step]) => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, c, d] = l.slice(i, i + 4), L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / step)); o.push({ F: facing((a + c) / 2, (b + d) / 2, (d - b) / L, -(c - a) / L), L, h, n, arches: Array.from({ length: n }, (_, k) => [(k + .5 - n / 2) * L / n, L / n * .31, h * .72]) }); } return o; });
const SPANS = spansOf(ARCHED);
export function aqueduct(w, l, deep = 2.4) {
  for (const { F, L, h, n, arches } of l) { const y = Math.min(...[-.5, 0, .5].map(t => street(...place(F, [t * L, 0])))), top = Array.from({ length: n * 2 + 1 }, (_, i) => [L / 2 - i * L / n / 2, h - 2.2 * trait(i, L) ** 3]); w.put(F, [pierced([[-L / 2, -1], [L / 2, -1], ...top], arches, deep, -deep / 2, '#b08163'), box(L, .35, deep + .5, 0, h * .5, 0, '#a37256')], y); }
}

// ---- Porta Maggiore: two aqueducts crossed two roads here, and the arches became a gate
const MAGGIORE = facing(4083.5, 1884.6, .86, .51), BIG = [[-6.6, 3.2, 14], [6.6, 3.2, 14]], SMALL = [[-13.4, 1.1, 6.6, 1.2], [0, 1.1, 6.6, 1.2], [13.4, 1.1, 6.6, 1.2]], NICHES = [[-13.4, 1, 13.4, 8.6], [0, 1, 13.4, 8.6], [13.4, 1, 13.4, 8.6]];
const attic = once(() => { const s = new Sheet(32, 9, 40); s.stone('#d2c3a4', 1.6, .75, 'rgba(70,50,28,.2)', 0, 0, 32, 9, .08); ['TI·CLAVDIVS·DRVSI·F·CAISAR·AVGVSTVS·GERMANICVS·PONTIF·MAXIM', 'IMP·CAESAR·VESPASIANVS·AVGVST·PONTIF·MAX·TRIB·POT·II', 'IMP·T·CAESAR·DIVI·F·VESPASIANVS·AVGVSTVS·PONTIFEX·MAXIMVS'].forEach((t, i) => { s.band(8.4 - i * 3, .5, PALE, .6); s.text(t, 16, 6.9 - i * 3, .95, '#64533c', '600 1px Georgia, serif', 29); }); return s; });
function maggiore(w) {
  const y = street(MAGGIORE.x, MAGGIORE.z), P = [pierced(slab(32, 15.4), [...BIG, ...SMALL, ...NICHES], 6.2, -3.1, '#cdbd9d'), box(33, .8, 7, 0, 15.6, 0, PALE), box(32, 9, 6, 0, 20.4, 0, '#d2c3a4'), box(32.8, .6, 6.8, 0, 25, 0, PALE)];
  for (const s of [-1, 1]) for (const m of [-13.4, 0, 13.4]) { for (const x of [-1.9, 1.9]) P.push(drum(.55, .5, 7.4, m + x, 1.4, s * 3.5, '#c7b591', 9), box(1.6, 1.6, 1.4, m + x, .5, s * 3.5, '#bba985'), box(1.4, .8, 1.3, m + x, 9.1, s * 3.5, PALE)); P.push(gable(5.6, 1.7, 1.3, 9.5, s > 0 ? 4.1 : -2.9, '#d8c9aa')); }
  w.put(MAGGIORE, P, y); for (const s of [0, Math.PI]) w.hang({ ...MAGGIORE, yaw: MAGGIORE.yaw + s }, attic(), -16, 16, y + 15.9, y + 24.8, 3.06);
}
/** The tomb of Eurysaces, who baked bread for the army: its round holes are thought to be kneading machines. */
const BAKER = [[4101.6, 1884.5], [4090.5, 1883.3], [4087.9, 1888.5], [4095.8, 1891.7]], kneaders = once(() => { const s = new Sheet(7.5, 10, 50); s.stone('#d6cab2', 1.5, .8, 'rgba(70,55,35,.2)', 0, 0, 7.5, 10, .06); for (let x = .8; x < 7; x += 1.45) s.r(x, .4, 1.1, 3.4, '#c6b89c').r(x + 1.1, .4, .16, 3.4, 'rgba(50,38,24,.45)'); for (const y of [5.2, 6.9]) for (const x of [1.3, 3.75, 6.2]) s.disc(x, y, .66, '#e6dcc6').disc(x, y, .52, '#4c4134'); s.text('EST·HOC·MONIMENTVM·MARCEI·VERGILEI·EVRYSACIS', 3.75, 4.35, .42, '#5b4c39', '600 1px Georgia, serif', 7.2); return s.band(4, .25, PALE).band(8.4, .3, PALE).r(0, 8.7, 7.5, 1, '#c9bb9f'); });

// ---- the gate of 1574 in the wall by the Lateran, and the seven arches cut for the traffic on both sides of it
const GIOVANNI = facing(3596, 2501.5, .4, .917), LANES = [-23.5, -15.4, -6.55, 3.5, 13.7, 22.8, 31.6].map((m, i) => [m, i === 3 ? 2.6 : 2.7, i === 3 ? 7.6 : 7]);
function giovanni(w) {
  const y = street(GIOVANNI.x, GIOVANNI.z), P = [pierced(slab(67.6, 10.6), LANES, 3, -1.5, '#ad7d60'), box(67.6, .4, 3.4, 0, 10.7, 0, '#c2a07e'), pierced(slab(13, 13.4).map(([a, b]) => [a + 3.5, b]), [LANES[3]], 4.4, -2.2, TRAVERTINE), box(14, .8, 5.2, 3.5, 13.6, 0, PALE), box(8, 2.6, 3.6, 3.5, 15.2, 0, TRAVERTINE), gable(8.6, 1.8, 3.8, 16.5, 1.9, PALE)];
  for (const s of [-1, 1]) { for (const x of [-1.6, 8.6]) for (let k = 0; k < 7; k++) P.push(box(2 - k % 2 * .4, 1.5, .7, x, .8 + k * 1.75, s * 2.4, PALE)); P.push(box(2.6, 1.6, .5, 3.5, 9.6, s * 2.4, MARBLE)); }
  w.put(GIOVANNI, P, y);
}

// ---- the Lateran: the palace and the houses behind the basilica, which is an open model (monuments.js); the baptistery
const palazzo = once(() => { const s = new Sheet(6.2, 31, 40); s.r(0, 0, 6.2, 31, '#d9b888').stains(24, .06).r(0, 0, 6.2, 2, PALE); for (const [y, h, t] of [[4, 3.6, 'flat'], [12.6, 4.4, 'flat'], [21.4, 4, 'flat']]) s.win(2.1, y, 2, h, { top: t, edge: PALE, rim: .4 }).r(1.4, y + h + .55, 3.4, .35, PALE); return s.win(2.3, 9.2, 1.6, 1.2, { edge: PALE, rim: .25, rows: 1 }).band(11.2, .5, PALE).band(19.8, .5, PALE).band(30, 1.1, PALE, 1.1); });
const wall = church(4088688, { color: 1, plain: true }), lateranPalace = { build(w, units) {
  const home = u => u.z < 2462 && u.x > 3250 && u.h > 25, P = units.filter(u => home(u) && u.area > 80); w.clad(P, palazzo(), u => u.h).roofs(P, u => u.h, TILE); tower.build(w, units.filter(u => home(u) && u.area <= 80));
  wall.build(w, units.filter(u => u.x < 3245 && u.z > 2547))
} };
const font = once(() => { const s = new Sheet(8, 16, 34); s.r(0, 0, 8, 16, '#c8936a').stains(20, .1); s.win(3, 7.6, 2, 3.2, { edge: PALE, rim: .3 }).band(11.6, .5, PALE).band(15.3, .6, PALE); s.tall = true; return s; });
const baptistery = { build(w, units) { const top = u => u.h; w.clad(units, font(), top).roofs(units, top, TILE); const u = largest(units), r = Math.sqrt(u.area / Math.PI); w.add(drum(r * .96, r * .34, 3.2, u.x, u.h, u.z, TILE, 8, Math.PI / 8), drum(r * .34, r * .34, 3.4, u.x, u.h + 3, u.z, '#d9c4a0', 8, Math.PI / 8), drum(r * .4, .1, 1.8, u.x, u.h + 6.4, u.z, LEAD, 8, Math.PI / 8)); } };
const stairs = once(() => { const s = new Sheet(6, 14, 40); s.stone('#d8c9ab', 1.4, .7, 'rgba(70,52,30,.15)', 0, 0, 6, 14, .05); s.fill(1.1, 0, 3.8, 6.6, 'round', PALE).fill(1.5, 0, 3, 6.1, 'round', '#3a2f25'); s.win(2.1, 8.6, 1.8, 2.9, { edge: PALE, rim: .35 }); return s.band(7.6, .5, PALE).band(13.4, .6, PALE); });
/** What is left of the hall of Leo III: a niche with a mosaic on gold. */
const LEO = facing(3427.4, 2381.4, .2, .98), mosaic = once(() => { const s = new Sheet(8, 8, 60); s.fill(0, 0, 8, 8, 'round', '#c89b3c'); for (let i = 0; i < 1500; i++) s.r((i * .618 % 1) * 8, (i * .755 % 1) * 6.6, .07, .07, i % 4 ? '#e0bb5c' : '#a97c26'); [.8, 1.8, 2.7, 5.3, 6.2, 7.2].forEach(x => s.r(x - .22, .6, .5, 2.6, '#ece6d6').disc(x, 3.5, .26, '#c98f66')); return s.r(3.6, .6, .8, 3.4, '#5b3f7d').disc(4, 4.4, .34, '#c98f66').ring(4, 4.4, .55, .1, '#f4e3a0'); });
const leo = w => { const y = street(LEO.x, LEO.z); w.put(LEO, [box(16, 15, 5, 0, 7.5, -2.5, '#cdb994'), gable(17, 3.4, 5.4, 15, .2, PALE), box(17, .7, 5.6, 0, 14.8, -2.5, PALE), ...[-6.6, 6.6].flatMap(x => column(x, .6, 0, 14.2, .6, PALE)), box(10.4, 1.2, .6, 0, 3.6, .2, PALE)], y); w.hang(LEO, mosaic(), -4.4, 4.4, y + 4.4, y + 13.2, .1); };

// ---- basilicas that kept, or were given back, an older face
export const plainBrick = once(() => { const s = new Sheet(8, 20, 40); s.stone('#b58263', .5, .14, 'rgba(70,35,20,.18)', 0, 0, 8, 20, .12); s.fill(3.2, 11, 1.6, 3.6, 'round', '#d9c9a6').fill(3.4, 11.2, 1.2, 3.2, 'round', '#4a3c30'); s.tall = true; return s.band(19, .5, PALE, .5); });
const frieze = once(() => { const s = new Sheet(25, 1.4, 50); s.r(0, 0, 25, 1.4, '#c99f4c'); for (let x = .2; x < 25; x += .8) s.disc(x + .3, .7, .3, x % 1.6 < .8 ? '#6d2f2a' : '#2f5a4a'); return s; });
/** San Lorenzo outside the walls: six ancient columns before a front of bare brick, rebuilt after the bombs of 1943. */
const PORCH = facing(4507.6, 657, -.968, .25), lorenzo = { build(w, units) {
  const nave = units.reduce((a, b) => b.h > a.h ? b : a), rest = units.filter(u => u !== nave), T = u => u.h - 2.6; w.clad(units, plainBrick(), T).roofs(rest, T, TILE).ridge(nave, nave.h - 2.6, 3, TILE);
  const P = [box(25, 1.5, 5.4, 0, 6.6, 2.4, '#dcd0b6'), box(25, .5, 6, 0, 7.6, 2.4, PALE), tint(new THREE.ExtrudeGeometry(new THREE.Shape(V2([[0, 0], [6.4, 0], [0, 2.4]])), { depth: 25.6, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(12.8, 7.8, -.4), TILE), box(25, .3, 5.4, 0, .15, 2.4, PALE)]; for (let i = 0; i < 6; i++) P.push(...column((i - 2.5) * 4, 4.4, .3, 5.6, .42, i % 2 ? GRANITE : MARBLE)); for (const x of [-11.9, 11.9]) P.push(box(1.2, 6, 1.4, x, 3, 4.4, '#b58263')); w.put(PORCH, P); w.hang(PORCH, frieze(), -12.5, 12.5, 5.95, 7.3, 5.15);
} };
const portal = once(() => { const s = new Sheet(6, 14, 50); s.r(0, 0, 6, 14, TRAVERTINE).r(.8, 0, 4.4, 7.2, PALE).r(1.3, 0, 3.4, 6.7, '#2c241c'); s.fill(1.2, 8.8, 3.6, 4.2, 'round', PALE).fill(1.7, 9.2, 2.6, 3.4, 'round', '#33404a'); return s; });
/** Santa Croce: a front that swells like a wave, with an oval hall behind it. */
const CROCE = facing(4110.6, 2227, -.914, -.406), croce = { build(w, units) {
  w.clad(units, plainBrick(), u => u.h).roofs(units, u => u.h, TILE); const S = (r, h, y, c, n = 12) => tint(new THREE.ExtrudeGeometry(new THREE.Shape(V2([[-r, 0], ...Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1; return [t * r, -(1.6 + 1.9 * Math.cos(t * Math.PI))]; }), [r, 0]])), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), c); // it comes forward in the middle
  const P = [S(12, 17, 0, TRAVERTINE), S(12.5, .9, 17, PALE), S(12, 1.6, 17.9, '#d3c7ad')], out = x => 1.7 + 1.9 * Math.cos(x / 12 * Math.PI); for (const x of [-10.8, -6.6, -3.4, 3.4, 6.6, 10.8]) P.push(box(1.2, 15.4, .6, x, 8.6, out(x) + .1, PALE), box(1.6, 1.4, .9, x, 15.8, out(x) + .1, MARBLE)); P.push(gable(8, 2.6, 1.2, 19.5, 3.4, PALE)); for (const x of [-10, -6, -2.4, 2.4, 6, 10]) P.push(...figure(x, x * x < 9 ? 20.6 : 19.5, out(x) - .9, 1.9, MARBLE)); P.push(rod([0, 22, 2.8], [0, 25.4, 2.8], .12, BRONZE), rod([-.8, 24.4, 2.8], [.8, 24.4, 2.8], .12, BRONZE));
  w.put(CROCE, P); w.hang(CROCE, portal(), -2.8, 2.8, 0, 13.6, 3.66);
} };

// ---- ruins of brick
export const ruined = once(() => { const s = new Sheet(12, 12, 40); s.stone(BRICK, .5, .16, 'rgba(70,35,20,.22)', 0, 0, 12, 12, .2); for (const [x, y, a, b] of [[1, 2, 3, 1.4], [7, 6.4, 3.4, 1.2], [4, 9.6, 2.6, 1]]) s.r(x, y, a, b, 'rgba(206,180,142,.35)'); s.tall = true; return s.stains(40, .16); });
/** The hall of ten sides on Via Giolitti that is wrongly called the temple of Minerva Medica. Its dome fell in 1828. */
const medica = { open: true, build(w, units) {
  const [x, z] = [3809, 1607], R = 13.4; for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI * 2, F = facing(x + R * Math.cos(a), z + R * Math.sin(a), Math.cos(a), Math.sin(a)), L = 2 * R * Math.tan(Math.PI / 10) + 1.2, h = 17 + 3 * trait(i, 3), low = i % 5 ? [[0, 2.7, 7.4]] : [[0, 3, 8.6]]; w.put(F, [pierced([[-L / 2, -1], [L / 2, -1], [L / 2, h], [L * .1, h - 1.6 * trait(i, 5)], [-L / 2, h]], [...low, [0, 2.3, 15.4, 10.2]], 2.4, -2.4, '#b17d60')]); if (i % 5) w.put(F, [tint(new THREE.CylinderGeometry(3.9, 3.9, 8.4, 9, 1, false, -Math.PI / 2, Math.PI).translate(0, 4.2, -.2), '#a5735a')]); if (i > 4 && i < 9) w.put(F, [tint(new THREE.CylinderGeometry(9.2, 13, 5, 3, 1, true, -Math.PI / 10, Math.PI / 5).translate(0, h + 1.4, -R), '#a5735a')]); }
} };
const TROPHIES = [[3138.8, 1445.5], [3122.9, 1446.3], [3121.5, 1461.7], [3117.2, 1470.6], [3139.9, 1479.4], [3141.5, 1476.8], [3137.7, 1473.3], [3136.6, 1467.3]];
function trophies(w) { const y = street(3130, 1461) - 1; w.block(TROPHIES, y, y + 9, '#8f7a58', ruined()); const F = facing(3131, 1450, -.05, -1); w.put(F, [pierced([[-7.6, 8], [7.6, 8], [7.6, 15.4], [5, 17], [1, 15.8], [-3, 17.6], [-7.6, 14]], [[-3.9, 2, 14, 9.6], [3.9, 2, 14, 9.6]], 7, -9, '#a87458')], y); }

// ---- the University: everything of 1935 in travertine and coloured brick
export const modern = [['#ddd2bb', '#efe8d8'], ['#c9905c', '#e6dcc6'], ['#b9775a', '#e6dcc6']].map(([c, l], k) => once(() => { const s = new Sheet(8, 22, 40); s.stone(c, k ? .4 : 1.5, k ? .12 : .75, 'rgba(60,40,20,.15)', 0, 0, 8, 22, .06).r(0, 0, 8, 1.4, l); for (let y = 2.4; y < 20; y += 4.6) for (const x of [1.1, 5.1]) s.r(x - .15, y - .15, 2.1, 3, l).r(x, y, 1.8, 2.7, '#3c4c57').r(x + .85, y, .1, 2.7, l).r(x, y + 1.7, 1.8, .1, l); s.tall = true; return s.r(0, 21.2, 8, .8, l).stains(14, .06); }));
const studium = once(() => { const s = new Sheet(40, 3.4, 40); s.r(0, 0, 40, 3.4, '#e6dcc8'); s.text('STVDIVM·VRBIS', 20, 1.7, 2, '#6a5a44', '600 1px Georgia, serif', 30); return s; });
const SAPIENZA = facing(4064.6, 599.4, -.937, .35), rectorate = { build(w, units) {
  w.clad(units, modern[0](), u => u.h).roofs(units, u => u.h, '#cfc7b6'); const P = [box(40, 3.6, 7, 0, 21.8, 3, '#e6dcc8'), box(44, .5, 11, 0, .25, 5, PALE)]; for (const x of [-18, -10.8, -3.6, 3.6, 10.8, 18]) P.push(box(2.2, 20, 2.2, x, 10, 5, '#e9e0cd')); w.put(SAPIENZA, P); w.hang(SAPIENZA, studium(), -20, 20, 20.1, 23.5, 6.6);
} };
const minerva = w => { fountain(w, 4029.4, 613, 10.9); const y = street(4029.4, 613); w.add(box(3, 5, 3, 4029.4, y + 2.5, 613, PALE), ...figure(4029.4, y + 5, 613, 3.4, BRONZE), rod([4027.4, y + 5, 613], [4027.4, y + 13.5, 613], .1, BRONZE)); };

const archway = once(() => { const s = new Sheet(5.4, 9, 60); s.stone(TRAVERTINE, 1.2, .6, 'rgba(70,52,30,.3)', 0, 0, 5.4, 9).fill(.7, 0, 4, 7, 'round', '#2b241d'); return s; });
const pane = once(() => { const s = new Sheet(5, 6, 50); s.r(0, 0, 5, 6, PALE).r(1.3, .8, 2.4, 3.6, '#2c3338').r(.6, 4.9, 3.8, .6, '#f2ead8'); return s; });
/** Michelangelo's gate at the end of Via XX Settembre, his last building. */
const PIA = facing(3018.6, -86.4, -.85, .52), pia = { build(w, units) {
  w.clad(units, plainBrick(), u => Math.min(u.h, 12)).roofs(units, u => Math.min(u.h, 12), PALE); const P = [box(33, .8, 2, 0, 12.2, -.2, PALE), box(10, 10.5, 2, 0, 17.4, -1, '#d9ccb2'), gable(11.5, 3.6, 2.4, 22.6, .2, PALE), ...[-3.4, 3.4].map(x => box(1.5, 9, 1.2, x, 4.5, .5, PALE)), gable(9.6, 2.6, 1.6, 9.2, 1.2, PALE), box(9, .9, 1.6, 0, 9, .4, PALE)]; for (let i = 0; i < 14; i++) if (Math.abs(i - 6.5) > 2.2) P.push(box(1.4, 1.5, .8, (i - 6.5) * 2.4, 13.3, 0, TRAVERTINE)); w.put(PIA, P);
  w.hang(PIA, archway(), -2.7, 2.7, 0, 9, .2); for (const s of [-1, 1]) for (const x of [10.6]) w.hang(PIA, pane(), s * x - 2.4, s * x + 2.4, 4.4, 10, .15);
} };

/** The basins, and the obelisk of the Lateran. */
const POOLS = [...BASINS.east, ...BASINS.minerva, [3224, 2396, 4.2]];
export const BARRIERS = [...SPANS.flatMap(({ F, L, arches }) => footings(F, L, arches, 1.2)), ...footings(MAGGIORE, 32, BIG, 3.1), ...footings(GIOVANNI, 67.6, LANES, 1.5), ...sidesOf(BAKER), ...sidesOf(TROPHIES), ...sidesOf([[-8, 0], [8, 0], [8, -5], [-8, -5]].map(p => place(LEO, p))), ...POOLS.flatMap(q => sidesOf(circle(...q)))];

export const EAST = Object.fromEntries([
  [6570198, hall], [6321569, clad(offices, '#c9c4b8')], ...all([5104340, 6885175, 8839079, 6874804, 4453542, 2389294], clad(wing, '#b9b2a4')), [7746640, clad(glazed, '#c9c4b8')], ...all([5572039, 7847518], clad(glazed, '#c9c4b8')), [1534628, cistern],
  [4088688, lateranPalace], [7053215, baptistery], [7304691, clad(stairs, TILE)], [5944515, lorenzo], [3834723, tower], [897825, croce], [7776382, tower], plain(8634857, 1), [195672, medica], [201434, rectorate], [280264, pia], [515887, clad(ruined, '#8f7a58')],
  front(3267371, [-.74, .68], 31, 1), front(6780735, [.6, .8], 22, 2), front(1463103, [-.48, .88], 24, 0), front(2029574, [.75, -.67], 25, 1), front(7868284, [-.74, -.67], 38, 2), front(4289508, [.96, -.29], 24, 2), front(3602400, [-.66, -.75], 18, 2), front(7958526, [-.68, -.73], 20, 1), front(2692162, [.89, -.45], 34, 1), front(4197476, [-.94, .35], 30, 2), front(1332190, [-.96, .28], 15, 0), front(5448354, [.91, -.41], 22, 1), front(392412, [-.92, -.4], 14, 0),
  plain(7913260, 1), plain(8361034, 1), plain(7597803, 1), plain(1913276, 0), [7426307, clad(modern[0], TILE)],
  ...[5465194, 3153925, 4215265, 2475492, 1828474, 5375846, 6652674, 7479396, 3817315, 5690432, 4233879, 2227966, 2962576].map((b, i) => [b, clad(modern[[0, 1, 0, 2][i % 4]], '#c4bba9')]), ...all([3741625, 5887881, 5593705, 3326669], clad(modern[0], '#c4bba9')),
]);

export function east(stand) {
  for (const l of grouped(LAID, ([a, b]) => [a, b])) stand(w => rails(w, l), 420);
  for (const l of grouped(PLATFORMS, p => [p.x, p.z])) stand(w => { for (const p of l) platform(w, p); }, 600);
  for (const l of grouped(SPANS, s => [s.F.x, s.F.z])) stand(w => aqueduct(w, l), 700);
  stand(maggiore, 1000); stand(w => { const y = street(4095, 1887) - .3; w.cap(BAKER, y + 10, '#c9bb9f'); for (const [a, b, c, d] of sidesOf(BAKER)) { const l = Math.hypot(c - a, d - b); w.hang(facing((a + c) / 2, (b + d) / 2, (d - b) / l, -(c - a) / l), kneaders(), -l / 2, l / 2, y, y + 10, 0); } }, 500); stand(giovanni, 700); stand(leo, 500); stand(trophies, 500);
  stand(w => { triumph(w, 2938.5, 1403, 1.375, 11, 3.6, 9, false, street(2938.5, 1403)); triumph(w, 3576.5, 1141.9, .905, 18, 4, 13, false, street(3576.5, 1141.9)); obelisk(w, 3224, 2396, 32, 11, PINK); }, 900);
  stand(minerva, 700); stand(w => { for (const q of BASINS.east) fountain(w, ...q); }, 600);
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: EAST, stands: east };

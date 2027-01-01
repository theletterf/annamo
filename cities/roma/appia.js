/* What is drawn by hand south of the old walls: the gasometers and bridges of Ostiense, San Paolo, and the tombs, ruins and churches along
   the Appia. Where things stand and how high the houses are comes from the regional map and OpenStreetMap; ruins, fronts and all their
   detail are by eye. */
import { THREE, Sheet, drum, box, cap, rod, tint, largest } from '../../src/landmarks/kit.js';
import { BRONZE, GRANITE, MARBLE, PALE, TILE, TRAVERTINE, all, clad, column, facing, figure, front, gable, once, place, plain, street, tower } from './centro.js';
import { V2, footings, modern, pierced, plainBrick, ruined, slab } from './east.js';
import { trait } from '../../src/shared/hash.js';
import { listAt } from '../../src/shared/lists.js';
import { circle, sidesOf } from '../../src/shared/ring.js';

const IRON = '#5d5a58', RUST = '#7a5a4a', TUFF = '#a89072';

// ---- the gasometers: iron cages in which the holders rose and fell; middle, radius, height, posts, rings
const HOLDERS = [[729.5, 4320.3, 31, 89, 24, 9], [994.4, 4256, 24, 38, 16, 4], [944, 4277.6, 17.8, 32, 14, 3], [905, 4300.4, 17.8, 32, 14, 3]];
function holder(w, [x, z, r, H, n, m]) {
  const y = Math.min(...circle(x, z, r, 8).map(p => street(...p))), P = (i, h) => { const a = i / n * Math.PI * 2; return [x + r * Math.cos(a), y + h, z + r * Math.sin(a)]; };
  for (let i = 0; i < n; i++) { w.add(rod(P(i, -1), P(i, H), .42, RUST, .3, 4)); for (let k = 1; k <= m; k++) { const h = H * k / m, l = H * (k - 1) / m; w.add(rod(P(i, h), P(i + 1, h), .26, IRON, .26, 3), rod(P(i, l), P(i + 1, h), .1, IRON, .1, 3), rod(P(i + 1, l), P(i, h), .1, IRON, .1, 3)); } }
  w.add(drum(r - 2, r - 2, 1.6, x, y - .6, z, '#8d8578', 24));
}

// ---- bridges: the iron one of 1863, whose sides Romans still call the bridge of iron, and the white arch over the railway from 2012
const INDUSTRIA = facing(501.7, 4054.8, .272, .962);
function industria(w) {
  const y = Math.max(...[-60, 0, 60].map(u => street(...place(INDUSTRIA, [u, 0])))) + .1, P = [];
  for (const v of [-4.8, 4.8]) { P.push(box(123, .7, .8, 0, 6.4, v, IRON), box(123, .7, .8, 0, .5, v, IRON)); for (let u = -61.5; u < 61; u += 4.1) P.push(box(.4, 5.6, .5, u, 3.4, v, IRON), rod([u, .7, v], [u + 4.1, 6.2, v], .14, IRON, .14, 4), rod([u, 6.2, v], [u + 4.1, .7, v], .14, IRON, .14, 4)); }
  for (let u = -61.5; u <= 62; u += 12.3) P.push(box(.4, .5, 10, u, 6.6, 0, IRON)); w.put(INDUSTRIA, P, y);
}
const SETTIMIA = facing(1409, 4566, -.087, .996), WHITE = '#eceae4';
/** Two white arches that lean together: half their length, height, and half the distance between them at the top and at the feet. */
export function leaning(w, F, half, high, top, foot) {
  const y = Math.min(...[-half, 0, half].map(u => street(...place(F, [u, 0])))), n = 22, P = [], at = (i, s) => { const t = i / n * 2 - 1, h = 1 - t * t; return [t * half, high * h - .5, s * (foot - (foot - top) * h)]; };
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { P.push(rod(at(i, s), at(i + 1, s), .95, WHITE, .95, 7)); if (i > 1) P.push(rod(at(i, s), [at(i, s)[0], 0, s * foot * .86], .07, '#c9c9c6', .07, 3)); }
  if (top < 6) for (let i = 5; i <= n - 5; i += 2) P.push(rod(at(i, -1), at(i, 1), .4, WHITE, .4, 6)); w.put(F, P, y);
}
const settimia = w => leaning(w, SETTIMIA, 74, 27, 4, 17.5);

// ---- San Paolo outside the walls: rebuilt after the fire of 1823, with a court of a hundred granite columns before a golden front
const PAOLO = facing(838.9, 5516, -.978, -.208), mosaic = once(() => { const s = new Sheet(32, 32, 40); s.r(0, 0, 32, 32, '#dccfae').r(1.2, 14, 29.6, 8.6, '#c4a262').r(1.2, 23.4, 29.6, 8.6, '#c9a868'); for (let i = 0; i < 4200; i++) s.r(1.2 + (i * .618034 % 1) * 29.4, 14 + (i * .754878 % 1) * 17.6, .3, .22, ['#d6b87c', '#b8965a', '#cfae6c'][i % 3]);
  for (const x of [5.4, 14, 22.6]) s.fill(x - .4, 13.6, 4.8, 9, 'round', '#e9dfc6').fill(x, 14, 4, 8.4, 'round', '#33404a'); for (const x of [3.1, 11.7, 20.3, 28.9]) s.r(x - .75, 14.4, 1.5, 5, '#ece4d4').disc(x, 20.1, .6, '#c08a62'); s.disc(16, 27, 1, '#c08a62').r(14.9, 23.6, 2.2, 2.8, '#6a2f4a').ring(16, 27, 1.5, .25, '#f7e8b0'); for (const x of [8.6, 23.4]) s.r(x - .8, 23.6, 1.6, 3, '#e6dccb').disc(x, 27.2, .7, '#c08a62'); return s.band(13.4, .8, PALE).band(22.9, .7, PALE); });
const aisle = once(() => { const s = new Sheet(9, 30, 34); s.stone('#d9ceb6', 1.6, .8, 'rgba(70,55,35,.14)', 0, 0, 9, 30, .05); s.win(3, 4.4, 3, 5.2, { top: 'round', edge: PALE, rim: .4 }).win(3, 18.6, 3, 6, { top: 'round', edge: PALE, rim: .4 }); return s.band(11.6, .6, PALE).band(29, .8, PALE); });
const COURT = [[-34, 0], [-34, 70], [34, 70], [34, 0]];   // its four corners in the axes of the front, along it and away from it
const paolo = { build(w, units) {
  const cloister = q => { const [v, d] = [PAOLO.x, PAOLO.z].map((o, i) => (q[i] + q[i + 2]) / 2 - o); return v * -.978 + d * -.208 > -2.5; }; // the map shows walls where the columns stand
  units = units.map(u => u.h < 16 ? { ...u, walls: u.walls.filter(q => !cloister(q)) } : u); const nave = units.reduce((a, b) => b.area * b.h > a.area * a.h ? b : a) ; w.clad(units, aisle(), u => u.h).roofs(units.filter(u => u !== nave), u => u.h, TILE); w.cap(nave.ring, nave.h, TILE, nave.holes);
  const P = [gable(31, 6.6, 3, 30, .2, PALE), box(31, 1, 1.6, 0, 30, -.2, PALE), box(.4, 3, .4, 0, 38, -1, BRONZE), box(1.8, .4, .4, 0, 38.4, -1, BRONZE)]; w.put(PAOLO, P); w.hang(PAOLO, mosaic(), -15, 15, 0, 30, .3);
} };
/** Its bell tower: a square, eight sides, then a ring of columns. */
const BELLS = [979, 5542.5], bells = { build(w) {
  const [x, z] = BELLS, c = '#e3dac6'; w.add(box(12.4, 22, 12.4, x, 11, z, c), box(13.4, 1, 13.4, x, 22, z, PALE), box(11, 12, 11, x, 28, z, c), box(12, .9, 12, x, 34, z, PALE), drum(5.4, 5.2, 14, x, 34.4, z, c, 8, Math.PI / 8), drum(5.9, 5.9, .8, x, 48.2, z, PALE, 8, Math.PI / 8), drum(2.6, 2.6, 9, x, 49, z, '#8d8576', 10), drum(4.4, 4.4, .8, x, 57.6, z, PALE, 12), cap(3.8, 3.6, x, 58.4, z, c, 12), rod([x, 62, z], [x, 65, z], .12, BRONZE));
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832; w.add(...column(x + 3.8 * Math.cos(a), z + 3.8 * Math.sin(a), 49, 8.6, .36, MARBLE, 6)); } for (const [h, k, s] of [[8, 6.25, 2.6], [24.5, 5.55, 2.4]]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.add(box(dz ? s : .12, 6, dx ? s : .12, x + dx * k, h + 3, z + dz * k, '#3d3a36'));
} };
function quadriporticus(w) {
  const y = Math.min(...COURT.map(p => street(...place(PAOLO, p)))), P = []; for (const s of [-1, 1]) P.push(box(10.4, 1.5, 70, s * 29, 12, 35, PALE), box(.6, 12, 70, s * 33.6, 5.6, 35, '#e2d8c4')); P.push(box(58, 1.5, 10.4, 0, 12, 65, PALE), box(47, 1.8, 9.6, 0, 14.2, 3.8, PALE), box(68, 11.6, .5, 0, 5.8, -.6, '#e2d8c4'));
  for (let v = 12; v < 60; v += 4.2) for (const s of [-1, 1]) P.push(...column(s * 24.6, v, 0, 11.3, .6, GRANITE, 8)); for (let u = -33; u <= 33.1; u += 4.4) for (const v of [60.6, 69.3]) if (v > 61 || Math.abs(u) < 25) P.push(...column(u, v, 0, 11.3, .6, GRANITE, 8)); for (let u = -22.5; u < 23; u += 5) P.push(...column(u, 8, 0, 13.3, .85, GRANITE, 9));
  P.push(box(3.4, 3, 3.4, 0, 1.5, 35, PALE), ...figure(0, 3, 35, 3, MARBLE), rod([1.3, 5, 35.6], [1.3, 9.4, 35.6], .1, '#d8d4c8')); w.put(PAOLO, P, y); // Paul in the middle, with his sword
}

// ---- the round tomb of Cecilia Metella, from about 25 BC, with the battlements the Caetani gave it when they made it their tower
const METELLA = [4558.5, 6247], marble = once(() => { const s = new Sheet(15.4, 11, 50); s.stone('#ddd2ba', 1.7, .85, 'rgba(80,62,38,.3)', 0, 0, 15.4, 11, .08); s.r(0, 9.2, 15.4, 1.2, '#e9e0cc'); for (let x = .8; x < 15; x += 2.2) s.disc(x, 9.8, .42, '#b9ab8e').line([[x, 9.7], [x + 1.1, 9.4], [x + 2.2, 9.7]], .16, '#b9ab8e'); s.tall = false; return s.band(9, .3, PALE).stains(20, .12); });
/** Rubble of lava and mortar, once behind marble. */
const rubble = once(() => { const s = new Sheet(12, 12, 40); s.stone('#a3927a', .6, .32, 'rgba(60,46,30,.35)', 0, 0, 12, 12, .2).stains(30, .14); s.tall = true; return s; });
function metella(w) {
  const [x, z] = METELLA, y = street(x, z), F = facing(x, z, -.77, -.64); w.block([[-15, -15], [15, -15], [15, 15], [-15, 15]].map(p => place(F, p)), y - 1, y + 7, TUFF, rubble()); const c = circle(x, z, 14.7, 24);
  for (const [a, b, d, e] of sidesOf(c)) { const l = Math.hypot(d - a, e - b), G = facing((a + d) / 2, (b + e) / 2, (a + d) / 2 - x, (b + e) / 2 - z); w.hang(G, marble(), -l / 2 - .02, l / 2 + .02, y + 7, y + 18, 0, [0, 0, .25, 1]); } w.cap(c, y + 18, TUFF); w.block(circle(x, z, 13.4, 24), y + 17.9, y + 20.4, TUFF, rubble());
  for (let i = 0; i < 24; i += 1) { const a = i / 24 * 6.2832; w.add(box(1, 2, 1.9, 13, y + 21.2, 0, i % 3 ? TUFF : '#97836a').rotateY(-a).translate(x, 0, z)); }
}
/** The Caetani castle beside it, and other walls without a roof: lines with their height. */
const CASTLE = [[[4540, 6272, 4500, 6300, 4514, 6316], 9], [[4520, 6323, 4538, 6343, 4549, 6357], 7], [[4555, 6362, 4575, 6382], 7], [[4628, 6302, 4606, 6281, 4596, 6269], 8], [[4713, 6390, 4703, 6381, 4683, 6360], 6]];
// ---- the Circus of Maxentius, 500 m long: two towers by the starting gates, low walls, and the arch at the far end
const CIRCUS = facing(4697, 5965, -.036, .9994), BEND = 205, HALF = 40, TRACK = [[-250, -HALF], [BEND, -HALF], ...Array.from({ length: 9 }, (_, i) => { const a = (i + 1) / 10 * Math.PI - Math.PI / 2; return [BEND + HALF * Math.cos(a), HALF * Math.sin(a)]; }), [BEND, HALF], [-250, HALF]];
const WALLED = [...CASTLE.map(([l, h]) => [l, h]), ...TRACK.slice(1).map((p, i) => [[...place(CIRCUS, TRACK[i]), ...place(CIRCUS, p)], 4.4]).filter((_, i) => i !== 5), [[...place(CIRCUS, [-110, -4]), ...place(CIRCUS, [150, 1])], 1.3]];
const STUBS = WALLED.flatMap(([l, h], k) => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) { const [a, b, c, d] = l.slice(i, i + 4), L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 9)); for (let j = 0; j < n; j++) if (h < 2 || h > 5 || trait(j, k + 7) > .16) { const q = t => [a + (c - a) * t, b + (d - b) * t], [p, r] = [q(j / n), q((j + 1) / n)]; o.push({ p, r, h: h * (1 - .45 * trait(j, k)), h1: h * (1 - .45 * trait(j + 1, k)), d: h < 2 ? 3 : .9 }); } } return o; });
function stubs(w, l) {
  for (const { p, r, h, h1, d } of l) { const L = Math.hypot(r[0] - p[0], r[1] - p[1]), F = facing((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, (r[1] - p[1]) / L, -(r[0] - p[0]) / L), y = Math.min(street(...p), street(...r)); const near = place(F, [-L / 2, 0]), left = Math.hypot(near[0] - p[0], near[1] - p[1]) < .1 ? [h, h1] : [h1, h]; w.put(F, [pierced([[-L / 2, -1], [L / 2, -1], [L / 2, left[1]], [L * .15, (h + h1) * .5 - .4 * trait(L, 3)], [-L / 2, left[0]]], [], d * 2, -d, h > 5 ? '#a8957a' : '#a97a5e')], y); }
}
const TOWERS = [[4440, 5997]], ARCO = [4947, 5974.4];
function circus(w) { for (const [x, z] of TOWERS) { const y = street(x, z) - 1; w.block(circle(x, z, 5, 12), y, y + 14, '#8f7a58', ruined()); } const F = facing(...ARCO, .9994, .036); w.put(F, [pierced([[-7, -1], [7, -1], [7, 6], [4, 8.6], [-3, 9.4], [-7, 7]], [[0, 2.4, 6.4]], 4, -2, '#a97a5e')], street(...ARCO)); }

// ---- churches and tombs with a face of their own
const VISAGE = facing(4142.5, 5841.5, .82, -.57), sebastiano = { build(w, units) {
  w.clad(units, plainBrick(), u => u.h).roofs(units, u => u.h, TILE); const P = [pierced(slab(17, 7.4, 0), [[-5.2, 1.9, 6], [0, 1.9, 6], [5.2, 1.9, 6]].map(a => [...a, .01]), 3, 0, TRAVERTINE), box(17.8, .8, 3.8, 0, 7.6, 1.5, PALE), box(16.4, 7, 1, 0, 11.4, .4, '#e2cfa9'), box(17, .8, 1.8, 0, 15, 0, PALE), gable(17, 3.2, 1.6, 15.4, .8, PALE), box(17, 7.4, .2, 0, 3.7, .3, '#4b3a2d')]; for (const x of [-7.6, -2.9, 2.9, 7.6]) P.push(box(1, 6.6, .5, x, 11.3, 1, PALE)); for (const x of [-5.2, 0, 5.2]) P.push(box(1.8, 3, .2, x, 11.4, .9, '#33404a')); w.put(VISAGE, P); // three arches on ancient columns
} };
const PRONAOS = facing(4852.5, 5616.5, .993, .118), urbano = { build(w, units) { w.clad(units, plainBrick(), u => u.h - 2).roofs(units, u => u.h - 2, TILE); const P = [gable(13.4, 3, 1, 10, .4, '#b58263'), box(13.4, 1, 1, 0, 9.6, -.1, MARBLE)]; for (const x of [-5, -1.7, 1.7, 5]) P.push(...column(x, .3, 0, 7.2, .42, MARBLE, 9)); w.put(PRONAOS, P); } };
const concrete = once(() => { const s = new Sheet(8, 6, 40); s.r(0, 0, 8, 6, '#a7a49b').stains(18, .08); for (let y = 1; y < 6; y += 1) s.r(0, y, 8, .03, 'rgba(40,40,36,.3)'); s.tall = true; return s; });
/** Halls of power, gas and trade from around 1910. */
const works = once(() => { const s = new Sheet(6, 24, 40); s.r(0, 0, 6, 24, '#d8c6a0').stains(20, .07).r(0, 0, 6, 1.6, TRAVERTINE).r(0, 0, .8, 24, '#e6d9ba').r(5.2, 0, .8, 24, '#e6d9ba'); s.win(1.6, 3, 2.8, 7, { top: 'round', edge: PALE, rim: .3, cols: 3, rows: 5 }).win(1.6, 13.4, 2.8, 6, { top: 'round', edge: PALE, rim: .3, cols: 3, rows: 4 }); return s.band(11.8, .5, PALE).band(23, .8, PALE); });
/** The station of 1940: a long porch on plain square pillars, all of travertine. */
const porch = once(() => { const s = new Sheet(5.6, 10.5, 50); s.stone('#ddd3bf', 1.5, .75, 'rgba(70,55,35,.13)', 0, 0, 5.6, 10.5, .05).r(.9, 0, 3.8, 7.8, '#3a3630').r(.9, 3, 3.8, .12, '#8d8576'); for (const x of [.9, 2.15, 3.4]) s.r(x + 1.15, 0, .1, 7.8, '#8d8576'); return s.band(8.6, .4, PALE); });
/** Annia Regilla's tomb, in bricks of two colors. */
const regilla = { build(w, units) { const u = largest(units); w.clad(units, plainBrick(), v => v.h - 1.6); w.ridge(u, u.h - 1.6, 2.2, TILE); w.roofs(units.filter(v => v !== u), v => v.h - 1.6, TILE); } };
const stump = { build(w, units) { w.clad(units, ruined(), u => u.h).roofs(units, u => u.h - .3, '#8f8a5c'); } };
/** A tower or castle of rough stone with battlements. */
export const keep = { build(w, units) { w.clad(units, ruined(), u => u.h); for (const u of units) { w.cap(u.ring, u.h - 1, TUFF); u.ring.forEach(([a, b], i) => { const [c, d] = u.ring[(i + 1) % u.ring.length], L = Math.hypot(c - a, d - b), n = Math.round(L / 2.2); if (L > 3 && u.h > 12) for (let k = 0; k < n; k++) w.add(box(1.1, 1.4, 1.1, a + (c - a) * (k + .5) / n, u.h + .6, b + (d - b) * (k + .5) / n, TUFF)); }); } } };

const cage = ([x, z, r]) => sidesOf(circle(x, z, r, r < 20 ? 10 : 16)), box4 = (F, a, b, c, d) => sidesOf([[a, b], [c, b], [c, d], [a, d]].map(p => place(F, p)));
export const BARRIERS = [...HOLDERS.flatMap(cage), ...box4(facing(...METELLA, -.77, -.64), -15, -15, 15, 15), ...TOWERS.flatMap(p => sidesOf(circle(...p, 5, 8))), ...footings(facing(...ARCO, .9994, .036), 14, [[0, 2.4]], 2), ...STUBS.filter(s => s.h > 1.4).map(s => [...s.p, ...s.r]),
  ...[-33.6, 33.6].map(u => [...place(PAOLO, [u, 0]), ...place(PAOLO, [u, 70])]), ...box4(facing(...place(PAOLO, [0, 35]), -.978, -.208), -1.7, -1.7, 1.7, 1.7), ...[-4.8, 4.8].map(v => [...place(INDUSTRIA, [-61.5, v]), ...place(INDUSTRIA, [61.5, v])])];

export const APPIA = Object.fromEntries([
  [5866981, paolo], [4199935, bells], [34411, sebastiano], [1420457, clad(plainBrick, TILE)], [8613308, urbano], [5711995, stump], [3841756, regilla], [6976533, stump], [8403354, stump], [8836647, stump], [4198698, stump], [1497696, stump], [907617, stump], [5863634, keep], [6987168, keep], [6991389, clad(concrete, '#b3b0a6')], [7988284, clad(porch, '#cfc7b6')],
  ...all([4268121, 539044, 281522, 5960489], clad(works, '#b9ab8e')), [7703975, tower],
  front(1410269, [.35, -.94], 46, 0), front(2066748, [.37, -.93], 26, 1), front(1996521, [-.13, -.99], 26, 2), front(6770103, [.15, .99], 24, 1), front(3169658, [.93, .37], 30, 2), front(8460592, [.8, .61], 8, 0), front(5446171, [.86, -.52], 26, 1), front(8326703, [.31, -.95], 22, 2), front(5655923, [1, -.08], 34, 0), front(6422365, [.76, .65], 11, 1),
  plain(393178, 1), plain(3098408, 2), plain(363200, 1), plain(2882124, 0), plain(5919909, 1), [7585919, clad(modern[1], TILE)], ...all([7901077, 3108302, 4184222], clad(modern[2], TILE)), ...all([6173068, 6850652, 2409893, 7655369], clad(modern[0], '#c4bba9')), [7826869, clad(modern[0], '#c4bba9')],
]);

export function appia(stand) {
  for (const h of HOLDERS) stand(w => holder(w, h), h[3] > 60 ? 2600 : 1200); stand(industria, 900); stand(settimia, 1400); stand(quadriporticus, 700); stand(metella, 1000); stand(circus, 800);
  const at = new Map(); for (const s of STUBS) { const k = `${Math.floor(s.p[0] / 400)}_${Math.floor(s.p[1] / 400)}`; listAt(at, k).push(s); } for (const l of at.values()) stand(w => stubs(w, l), 600);
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: APPIA, stands: appia };

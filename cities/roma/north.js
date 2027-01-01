/* What is drawn by hand north of Prati and the Villa Borghese: the stadiums of the Foro Italico, the halls of the Auditorium, the Mosque, the
   fairy palaces of the Coppedè, bridges, and the towers of Monte Mario. Where things stand and how high the houses are comes from the
   regional map and OpenStreetMap; the stadiums' sections, fronts and all detail are by eye. */
import { THREE, Sheet, drum, box, cap, rod, tint, largest } from '../../src/landmarks/kit.js';
import { leaning } from './appia.js';
import { BRONZE, LEAD, MARBLE, PALE, TILE, TRAVERTINE, all, clad, column, facing, figure, front, gable, once, place, plain, street, tower } from './centro.js';
import { shapeFrom } from '../../src/shared/propGeometry.js';
import { footings, modern, pierced, plainBrick, slab } from './east.js';
import { circle, outward, sidesOf } from '../../src/shared/ring.js';

// ---- rings: a stadium is a few of them, one above the other
/** Points on an oval in its own axes: across, along, how square it is, and a height. */
const N = 48, oval = (a, b, y, k = 2, n = N) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [a * Math.sign(c) * Math.abs(c) ** (2 / k), y, b * Math.sign(s) * Math.abs(s) ** (2 / k)]; });
/** The surface between two rings, seen from above or outside; `under`: from the other side. */
function skin(A, B, color, under = false) {
  const P = []; A.forEach((p, i) => { const j = (i + 1) % A.length, q = [p, B[i], B[j], p, B[j], A[j]]; P.push(...(under ? q.reverse() : q).flat()); });
  return tint(shapeFrom(P), color);
}
/** The highest ground below an oval, so that no field is drowned by its own meadow. */
const level = (F, a, b) => Math.max(...oval(a, b, 0, 2, 12).concat(oval(a / 2, b / 2, 0, 2, 8)).map(([u, , v]) => street(...place(F, [u, v])))) + .4;
const turf = (w, F, a, b, k, y, color) => w.cap(oval(a, b, 0, k).map(([u, , v]) => place(F, [u, v])), y, color), CLAY = '#b4603c', GRASS = '#5f8f3f', RED = '#a4503f';
const seats = (P, low, high, rows, color, k, step = '#d8d5cc') => { for (let i = 0; i < rows; i++) { const at = t => low.map((v, j) => v + (high[j] - v) * t), [a, b, y] = at(i / rows), [c, d, z] = at((i + 1) / rows); P.push(skin(oval(c, d, z, k), oval(a, b, z, k), i % 2 ? color[1] : color[0]), skin(oval(a, b, z, k), oval(a, b, y, k), step)); } };

// ---- the Olimpico, with the white roof of 1990 that hangs from its own rim
const OLIMPICO = facing(-921, -2839, -.164, -.986);
function olimpico(w) {
  const y = level(OLIMPICO, 63, 95), P = [], out = [114, 148]; seats(P, [64, 96, 2.4], [...out, 23], 10, ['#4f7fae', '#6a95bd'], 2.2);
  P.push(skin(oval(64, 96, 2.4, 2.2), oval(64, 96, -1, 2.2), '#c9c5ba'), skin(oval(...out, -8, 2.2), oval(...out, 23, 2.2), '#d9d5ca')); for (const [y0, y1, c] of [[.2, 4.6, '#59636a'], [9, 11, '#7d868b'], [16, 18, '#7d868b']]) P.push(skin(oval(114.3, 148.3, y0, 2.2), oval(114.3, 148.3, y1, 2.2), c)); const rim = oval(119, 153, 27, 2.2), eye = oval(72, 106, 31.5, 2.2), low = eye.map(([a, , b]) => [a, 30.7, b]);
  P.push(skin(rim, eye, '#f1f1ee', true), skin(rim, eye, '#dcdcd8'), skin(eye, low, '#c4c6c6'), skin(low, eye, '#c4c6c6'));
  const foot = oval(117, 151, -4, 2.2), top = oval(119, 153, 33, 2.2); rim.forEach((p, i) => { const j = (i + 1) % N; P.push(rod(top[i], top[j], .8, '#f4f4f2', .8, 6), rod(p, p.map((v, k) => (v + rim[j][k]) / 2 + (k === 1 ? 6 : 0)), .3, '#f4f4f2', .3, 4), rod(p.map((v, k) => (v + rim[j][k]) / 2 + (k === 1 ? 6 : 0)), rim[j], .3, '#f4f4f2', .3, 4), rod(rim[i], rim[j], .7, '#f4f4f2', .7, 6)); if (i % 3 === 0) P.push(rod(foot[i], top[i], .9, '#ececea', .9, 7), rod(top[i], eye[i], .12, '#d5d8da', .12, 3)); });
  for (const v of [-52.5, 0, 52.5]) P.push(box(68, .06, .3, 0, .62, v, '#f2f2ee')); for (const u of [-34, 34]) P.push(box(.3, .06, 105, u, .62, 0, '#f2f2ee')); for (const s of [-1, 1]) { P.push(box(40, .06, .3, 0, .62, s * 36, '#f2f2ee'), rod([-3.7, .5, s * 52.5], [-3.7, 3, s * 52.5], .1, '#fff'), rod([3.7, .5, s * 52.5], [3.7, 3, s * 52.5], .1, '#fff'), rod([-3.7, 3, s * 52.5], [3.7, 3, s * 52.5], .1, '#fff')); for (const u of [-20, 20]) P.push(box(.3, .06, 16.5, u, .62, s * 44.2, '#f2f2ee')); }
  w.put(OLIMPICO, P, y); turf(w, OLIMPICO, 63, 95, 2.2, y + .25, RED); turf(w, OLIMPICO, 50, 82, 2.4, y + .45, GRASS);
}

// ---- the marble stadium, whose steps carry an athlete from every province, and the sunken tennis court with its own
const MARMI = facing(-705.3, -2876.1, -.643, -.766), PIETRANGELI = facing(-821.6, -2318.5, -.212, -.977), CENTRALE = facing(-794, -2194, .24, .97);
function athletes(P, ring, n, y, size) { for (let i = 0; i < n; i++) { const [u, , v] = ring[i]; P.push(box(1.3, 1.1, 1.3, u, y + .5, v, MARBLE), ...figure(u, y + 1, v, size, MARBLE)); } }
function marmi(w) {
  const y = level(MARMI, 38, 95), P = []; seats(P, [38, 95, .5], [51, 108, 5], 5, ['#e9e5da', '#f3f0e8'], 2.6, '#cfcabc'); P.push(skin(oval(53, 110, 5, 2.6), oval(51, 108, 5, 2.6), '#f3f0e8'), skin(oval(53, 110, -5, 2.6), oval(53, 110, 5, 2.6), '#d8d2c2'));
  athletes(P, oval(52, 109, 0, 2.6, 59), 59, 5, 1.75); w.put(MARMI, P, y); turf(w, MARMI, 38, 95, 2.6, y + .25, RED); turf(w, MARMI, 29, 85, 2.8, y + .4, GRASS);
}
function courts(w) {
  for (const [F, a, b, A, B, h, k, c] of [[PIETRANGELI, 16, 32, 31, 50, 4.5, 6, ['#ece8dd', '#f4f1e9']], [CENTRALE, 15, 24, 31, 43, 13, 4, ['#c96a3a', '#4c6f94']]]) {
    const y = level(F, a, b), P = []; seats(P, [a, b, .5], [A, B, h], h > 9 ? 9 : 6, c, k); P.push(skin(oval(A, B, -4, k), oval(A, B, h, k), '#d6d0c0')); if (h < 9) athletes(P, oval(A - .8, B - .8, 0, k, 18), 18, h, 1.75);
    for (const v of [-11.9, -6.4, 6.4, 11.9]) P.push(box(11, .05, .1, 0, .42, v, '#fff')); for (const u of [-5.5, -4.1, 4.1, 5.5]) P.push(box(.1, .05, 23.8, u, .42, 0, '#fff')); P.push(box(12.6, .95, .08, 0, .85, 0, '#e8e8e4')); w.put(F, P, y); turf(w, F, a, b, k, y + .35, CLAY);
  }
}
/** The Flaminio of 1959, bare concrete by Nervi; its covered stand is a house of the map. */
const FLAMINIO = facing(531, -2063, .131, -.991);
function flaminio(w) {
  const y = level(FLAMINIO, 40, 60), P = [], out = oval(66, 90, 0, 3.4); seats(P, [40, 60, 1.6], [66, 90, 11], 8, ['#b5b0a4', '#c4bfb3'], 3.4, '#a19c90'); P.push(skin(oval(64, 88, -4, 3.4), oval(66, 90, 11, 3.4), '#a9a498'), skin(oval(40, 60, 1.6, 3.4), oval(40, 60, -1, 3.4), '#a9a498'));
  out.forEach(([u, , v], i) => { if (i % 2 === 0) P.push(rod([u * 1.06, -2, v * 1.05], [u, 11, v], .5, '#b9b4a8', .4, 4)); }); w.put(FLAMINIO, P, y); turf(w, FLAMINIO, 40, 60, 3.4, y + .3, GRASS);
}

// ---- the imperial square: a monolith of 1932, the sphere fountain, and Pomodoro's great globe before the Farnesina
const MONOLITH = [-582, -2612], GLOBE = [-604.6, -3022.5], POOL = [-761.5, -2704.5];
function forum(w) {
  { const [x, z] = MONOLITH, y = street(x, z), F = facing(x, z, .89, .456); w.put(F, [box(15, .7, 15, 0, .2, 0, PALE), box(9, 1.4, 9, 0, 1, 0, MARBLE), box(5.4, 5, 5.4, 0, 4, 0, MARBLE), drum(2.5, 1.7, 27, 0, 6.5, 0, MARBLE, 4, Math.PI / 4), drum(1.7, .05, 3, 0, 33.5, 0, '#c9a659', 4, Math.PI / 4)], y); }
  for (const [[x, z], r, c, R] of [[POOL, 1.5, MARBLE, 7], [GLOBE, 1.75, '#b98a3a', 7]]) { const y = street(x, z); w.add(drum(R, R, .7, x, y - .1, z, PALE, 24), drum(R - .5, R - .5, .06, x, y + .6, z, '#5f8791', 24), drum(.8, .6, 1.2, x, y + .4, z, PALE, 10), tint(new THREE.SphereGeometry(r, 20, 12).toNonIndexed().translate(x, y + 1.4 + r, z), c)); if (r > 1.6) for (let i = 0; i < 9; i++) w.add(box(.16, .5 + i % 3 * .5, .3, r * .97, y + 1.4 + r + (i % 4 - 1.5) * .5, 0, '#4a3a22').rotateY(i * .7).translate(x, 0, z)); }
}

// ---- the sports hall of 1957: a shell of ribs on thirty-six forked props
const HALL = [400, -2358], palazzetto = { build(w, units) {
  const [x, z] = HALL, P = [drum(28, 28, 7.4, x, -1, z, '#6f8791', 36), cap(30.2, 12.6, x, 7.6, z, '#cfcabd', 36), drum(3.4, 3.2, 1.8, x, 19.4, z, '#b9b4a6', 16), cap(3.4, .9, x, 21.2, z, '#cfcabd', 16)];
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, at = (r, y, d = 0) => [x + r * Math.cos(a + d), y, z + r * Math.sin(a + d)]; P.push(rod(at(38.5, -1), at(34.4, 3.6), .5, '#c4bfb2', .45, 5), rod(at(34.4, 3.6), at(30, 8, -.075), .34, '#c4bfb2', .3, 4), rod(at(34.4, 3.6), at(30, 8, .075), .34, '#c4bfb2', .3, 4), rod(at(28.4, 6), at(28.4, 0), .12, '#d8d5cc', .12, 4)); for (let k = 0; k < 6; k++) { const q = t => at(30.35 * Math.cos(t), 7.65 + 12.7 * Math.sin(t)); P.push(rod(q(k * .24), q(k * .24 + .24), .16, '#b8b3a6', .16, 3)); } } w.add(...P);
} };

// ---- Renzo Piano's three halls: beetles of lead over walls of thin brick
const beetle = rise => ({ build(w, units) {
  w.clad(units, plainBrick(), u => u.h * .5); for (const u of units) {
    const r = outward(u.ring), H = u.h * rise, ring = (k, y) => r.map(([a, b]) => [u.x + (a - u.x) * k, y, u.z + (b - u.z) * k]);
    const L = [[1.09, .34], [1.12, .48], [1.05, .68], [.86, .85], [.6, .95], [.28, .995], [.02, 1]].map(([k, y]) => ring(k, H * y)); for (let i = 1; i < L.length; i++) w.add(skin(L[i - 1], L[i], i % 2 ? '#87898a' : '#939595')); w.add(skin(L[0], ring(.98, H * .4), '#5b4636'));
  }
} });

// ---- the Mosque of 1995 by Portoghesi: leaden domes over yellow brick, and a minaret that opens like a palm
const PRAYER = facing(2425, -2925, .55, -.84), sand = once(() => { const s = new Sheet(6, 12, 40); s.stone('#d9c49c', .5, .13, 'rgba(110,80,40,.18)', 0, 0, 6, 12, .1); s.fill(2, 2.4, 2, 6.2, 'ogive', '#4a4338').band(10.8, .5, PALE); s.tall = true; return s; });
const mosque = { build(w, units) {
  w.clad(units, sand(), u => u.h).roofs(units, u => u.h, '#b9b2a0'); const P = [cap(11.8, 7.4, 0, 21.8, 0, LEAD, 28), rod([0, 29, 0], [0, 32, 0], .12, BRONZE)]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (i % 3 === 0 || k % 3 === 0) P.push(drum(3.4, 3.4, 1.4, (i - 1.5) * 9.6, 17.3, (k - 1.5) * 9.6, '#d9c49c', 14), cap(3.6, 3, (i - 1.5) * 9.6, 18.7, (k - 1.5) * 9.6, LEAD, 14)); w.put(PRAYER, P);
} };
const minaret = { build(w, units) {
  const { x, z } = units[0], c = '#d9c49c'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = (r, y) => [x + r * Math.cos(a), y, z + r * Math.sin(a)]; w.add(rod(p(1.5, -1), p(1.1, 26), .42, c, .3, 5), rod(p(1.1, 26), p(3, 31.5), .3, c, .24, 5), rod(p(3, 31.5), p(.4, 37), .24, c, .16, 5)); } w.add(drum(.7, .7, 27, x, -1, z, '#c7b188', 8), drum(2.9, 2.9, .5, x, 31.2, z, PALE, 8), drum(.35, .08, 5, x, 36, z, LEAD, 6), tint(new THREE.TorusGeometry(.7, .12, 5, 14, 4.6).toNonIndexed().rotateZ(2).translate(x, 41.8, z), '#c9a659'));
} };

// ---- the Coppedè, built from 1915 to 1927 out of every style at once
const fairy = once(() => { const s = new Sheet(10, 23, 50); s.stone('#dccdab', 1.1, .55, 'rgba(80,60,35,.2)', 0, 0, 10, 23, .09).r(0, 0, 10, 4.6, '#c4b18b').stone('#c4b18b', 1.4, .7, 'rgba(60,45,25,.4)', 0, 0, 10, 4.6, .12);
  for (const x of [1.2, 6.2]) { s.win(x, .8, 2.6, 3.1, { top: 'round', edge: '#e8dcc0', rim: .3 }).win(x + .2, 5.8, 2.2, 3.4, { top: 'round', edge: '#efe5cd', rim: .35 }).win(x + .4, 11, 1.8, 2.8, { edge: '#efe5cd', rim: .3 }).win(x, 15.6, 1.1, 2.6, { top: 'round', edge: '#efe5cd', rim: .2 }).win(x + 1.4, 15.6, 1.1, 2.6, { top: 'round', edge: '#efe5cd', rim: .2 }); s.r(x - .3, 10.1, 3.2, .3, '#a98d62').r(x - .3, 5.1, 3.2, .35, '#efe5cd'); }
  s.r(0, 19, 10, 2, '#b86f4a'); for (let x = .6; x < 10; x += 1.2) s.disc(x, 20, .42, '#e6c987').disc(x + .6, 20, .16, '#5e7c6a'); return s.band(4.6, .4, '#efe5cd').band(14.4, .3, '#efe5cd').band(21, .9, '#8a6a48').stains(18, .1); });
const palace = { build(w, units) { w.clad(units, fairy(), u => u.h).roofs(units, u => u.h, TILE); for (const u of units) if (u.area < 110 && u.h > 24) w.add(drum(Math.sqrt(u.area) * .8, .1, Math.sqrt(u.area) * .7, u.x, u.h, u.z, TILE, 4, Math.PI / 4)); } };
const ARCO = facing(2942, -1135.6, .998, .07), FROGS = [3021.9, -1147];
function coppede(w) {
  const y = street(ARCO.x, ARCO.z), P = [pierced(slab(12.4, 19), [[0, 3.9, 11.5]], 10.4, -5.2, '#dccdab'), box(13, .8, 11.4, 0, 19.2, 0, '#8a6a48'), box(11.4, .9, 9.8, 0, 20, 0, TILE)]; for (const s of [-1, 1]) { P.push(box(12.4, .5, .5, 0, 12.6, s * 5.3, '#efe5cd')); for (const u of [-4.4, 0, 4.4]) P.push(box(1.7, 2.8, .14, u, 15.4, s * 5.25, '#39434a'), box(2.2, .3, .3, u, 13.9, s * 5.35, '#efe5cd'), box(2.2, .3, .3, u, 17, s * 5.35, '#efe5cd')); }
  P.push(rod([0, 11.4, 0], [0, 8.6, 0], .08, '#2f2b27'), tint(new THREE.TorusGeometry(1.3, .1, 5, 18).toNonIndexed().rotateX(Math.PI / 2).translate(0, 8.4, 0), '#2f2b27')); for (let i = 0; i < 8; i++) P.push(box(.24, .5, .24, 1.3 * Math.cos(i * .785), 8.7, 1.3 * Math.sin(i * .785), '#f1dca0')); w.put(ARCO, P, y); // the great iron lamp under the arch
  const [x, z] = FROGS, g = street(x, z), Q = [drum(4.6, 4.6, .7, x, g - .1, z, '#cdbf9f', 20), drum(4.1, 4.1, .06, x, g + .6, z, '#5f8791', 20), drum(.9, 1.3, 1.4, x, g + .3, z, '#cdbf9f', 8), drum(1.4, 2.2, .6, x, g + 1.7, z, '#cdbf9f', 16), drum(.4, .4, .5, x, g + 2.3, z, '#cdbf9f', 8)]; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = r => [x + r * Math.cos(a), z + r * Math.sin(a)]; const [a1, b1] = q(2); Q.push(cap(.3, .34, a1, g + 2.3, b1, '#7c8566', 7)); if (i % 2) { const [c, d] = q(3.4); Q.push(...figure(c, g + .5, d, .7, '#cdbf9f')); } } w.add(...Q); // twelve small frogs, of which eight sit on the bowl
}

// ---- the oldest bridge has a gate tower of 1805 at its far end; the youngest here hangs from two white arches
const TORRETTA = facing(65, -3079, .33, .944), MUSICA = facing(-502.6, -2015.4, .272, .962);
function bridges(w) {
  const y = street(TORRETTA.x, TORRETTA.z), P = [pierced(slab(12.2, 14), [[0, 2.5, 8]], 8.6, -4.3, TRAVERTINE), box(13, .8, 9.4, 0, 14, 0, PALE), box(9, 9, 7, 0, 18.8, 0, '#d9cdb0'), box(9.8, .8, 7.8, 0, 23.4, 0, PALE)]; for (const s of [-1, 1]) { P.push(box(12.6, .5, .4, 0, 9.4, s * 4.4, PALE)); for (const u of [-2.4, 2.4]) P.push(box(1.3, 2.6, .12, u, 19, s * 3.52, '#3a4248')); P.push(box(1.6, 2.6, .12, 0, 11.4, s * 4.33, '#3a4248')); } w.put(TORRETTA, P, y); leaning(w, MUSICA, 92, 20, 7, 13);
}

// ---- Monte Mario: the masts, the tower that watched the sun, and the golden Madonna
const MASTS = [[-1103, -1788, 62], [-1223, -1708, 74], [-1617, -1959, 48], [-1684, -1207, 52]], MADONNA = [-1408, -2900];
function mast(w, [x, z, h]) { const y = street(x, z); for (let k = 0; k < 10; k++) { const a = k / 10, b = (k + 1) / 10, c = k % 2 ? '#e9e7e2' : '#c2402f', r = t => 3.2 * (1 - t * .85), p = (i, t) => [x + r(t) * [1, -1, -1, 1][i % 4], y + h * t, z + r(t) * [1, 1, -1, -1][i % 4]]; for (let i = 0; i < 4; i++) w.add(rod(p(i, a), p(i, b), .2, c, .18, 4), rod(p(i, a), p(i + 1, b), .09, c, .09, 3), rod(p(i, b), p(i + 1, b), .09, c, .09, 3)); if (k > 5) w.add(drum(1.1, 1.1, .5, x + 1.6, y + h * a, z, '#eceae6', 10)); } w.add(rod([x, y + h, z], [x, y + h + 9, z], .14, '#c2402f')); }
function madonna(w) { const [x, z] = MADONNA, y = street(x, z); w.add(box(7, 3, 7, x, y + 1, z, TRAVERTINE), box(4.4, 13, 4.4, x, y + 8.5, z, '#d9cdb0'), box(5.4, .8, 5.4, x, y + 15, z, PALE), ...figure(x, y + 15.4, z, 4, '#c9a042')); }
const solar = { build(w, units) { w.clad(units, plaster(), u => u.h - 4); for (const u of units) { w.cap(u.ring, u.h - 4, PALE); w.add(drum(3.1, 3.1, 1.2, u.x, u.h - 4, u.z, PALE, 16), cap(3.1, 3.2, u.x, u.h - 2.8, u.z, '#c9d0d2', 16)); } } };
const plaster = once(() => { const s = new Sheet(6, 6, 40); s.r(0, 0, 6, 6, '#e6dcc6').r(2.5, 1.8, 1, 2, '#3d464c').stains(8, .08); s.tall = true; return s; });

// ---- big plain houses of the twentieth century
/** The ministry in the Farnesina, 1937 to 1959: nine rows of windows in white travertine. */
const ministry = once(() => { const s = new Sheet(5.2, 45.5, 30); s.stone('#e6dfcf', 1.7, .85, 'rgba(80,65,40,.12)', 0, 0, 5.2, 45.5, .05); for (let y = 3; y < 42; y += 4.6) s.r(1.4, y - .2, 2.4, 3.2, '#f0eadc').r(1.6, y, 2, 2.8, '#45535c').r(2.55, y, .1, 2.8, '#d9d3c4'); s.tall = true; return s.band(44.4, 1, PALE); });
/** Offices and halls of the Foro Italico, in Pompeian red. */
const pompeian = once(() => { const s = new Sheet(7, 20, 40); s.r(0, 0, 7, 20, '#a8483a').stains(18, .06).r(0, 0, 7, 1.8, MARBLE); for (let y = 3; y < 17; y += 5) for (const x of [1, 4.2]) s.r(x - .2, y - .2, 2.2, 3.5, MARBLE).r(x, y, 1.8, 3.1, '#3f4b53').r(x + .85, y, .1, 3.1, MARBLE); s.tall = true; return s.r(0, 19.2, 7, .8, MARBLE); });
/** Zaha Hadid's museum: smooth concrete, and glass only in long bands. */
const ribbon = once(() => { const s = new Sheet(18, 8, 30); s.r(0, 0, 18, 8, '#c5c3bd').r(0, 4.6, 18, 1.5, '#39434a').r(0, 0, 18, .5, '#8e8c86'); for (let x = 0; x < 18; x += 3) s.r(x, 0, .03, 4.6, '#aeaca6'); return s.stains(14, .05); });
const loggia = once(() => { const s = new Sheet(4.4, 3.4, 50); s.r(0, 0, 4.4, 3.4, '#4a565d').r(0, 0, 4.4, 1.15, '#ebe7dc').r(0, 3.1, 4.4, .3, '#ebe7dc').r(0, 0, .3, 3.4, '#ddd8cb').r(2.3, 1.15, .1, 2, '#c9c5ba'); s.tall = true; return s; });
const bare = once(() => { const s = new Sheet(8, 6, 40); s.r(0, 0, 8, 6, '#b3aea2').stains(16, .1); for (let y = 1; y < 6; y++) s.r(0, y, 8, .03, 'rgba(50,46,40,.3)'); for (const x of [0, 4]) s.r(x, 0, .5, 6, '#a29d91'); s.tall = true; return s; });
/** Vignola's little church of 1553, the first with an oval dome. */
const vignola = { build(w, units) { const u = largest(units); w.clad(units, modern[0](), v => v === u ? 9.4 : v.h).roofs(units, v => v === u ? 9.4 : v.h, PALE); w.add(drum(1, 1, 2.6, 0, 0, 0, '#ddd2bb', 24).scale(5.6, 1, 4.6).translate(u.x, 9.3, u.z), cap(1, 2.6, 0, 0, 0, LEAD, 24).scale(5.6, 1, 4.6).translate(u.x, 11.9, u.z)); } };

export const NORTH = Object.fromEntries([
  [2755331, palazzetto], [327457, beetle(1.5)], [8134972, beetle(1.25)], [4024382, beetle(1.3)], [2074420, mosque], [277572, minaret], [300345, clad(bare, '#a9a498')], [6585516, clad(ribbon, '#d3d1cb')], [1482515, solar], [3738213, clad(loggia, '#cfcabd')], [2606010, clad(ministry, '#cfc7b6')], [8236791, clad(modern[0], '#c4bba9')], [7950492, vignola],
  ...all([6712758, 7659038, 5607309, 8452090, 2540666, 2017510, 5514692], clad(pompeian, '#c4bba9')), ...all([4657824, 6755368, 748321, 1633433, 489199], palace), [2484196, { build() { } }], ...all([4436139, 776770], tower), [7748826, clad(plainBrick, TILE)], [794510, clad(plainBrick, TILE)], [2227091, clad(plainBrick, TILE)],
  front(8194905, [.15, .99], 34, 0), front(8316191, [.63, .78], 30, 1), front(6575419, [-.13, -.99], 30, 0), front(7913417, [.3, .95], 24, 1), front(6031658, [.6, -.8], 24, 2), front(4595859, [.82, .58], 26, 0), front(6024354, [-1, 0], 20, 1), front(5574177, [.3, -.95], 26, 2), front(6179892, [.37, .93], 26, 1), front(7213241, [-.73, -.69], 30, 0), plain(5941992, 0), plain(3799573, 1), plain(6796684, 2), plain(568007, 0), plain(2087861, 1), plain(4801372, 0),
]);

const around = (F, a, b, k, n = 24) => sidesOf(oval(a, b, 0, k, n).map(([u, , v]) => place(F, [u, v]))), ring = (p, r) => sidesOf(circle(...p, r, 10));
export const BARRIERS = [...around(OLIMPICO, 116, 150, 2.2), ...around(MARMI, 53, 110, 2.6), ...around(PIETRANGELI, 31, 50, 6), ...around(CENTRALE, 31, 43, 4), ...around(FLAMINIO, 66, 90, 3.4), ...ring(MONOLITH, 6), ...ring(GLOBE, 7), ...ring(POOL, 7), ...ring(FROGS, 4.6), ...ring(MADONNA, 4.6), ...MASTS.flatMap(([x, z]) => ring([x, z], 4)), ...footings(ARCO, 12.4, [[0, 3.9]], 5.2), ...footings(TORRETTA, 12.2, [[0, 2.5]], 4.3)];

export function north(stand) {
  stand(olimpico, 2600); stand(marmi, 700); stand(courts, 600); stand(flaminio, 900); stand(forum, 900); stand(coppede, 500); stand(bridges, 1200); stand(madonna, 1500); for (const m of MASTS) stand(w => mast(w, m), 2600);
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: NORTH, stands: north };

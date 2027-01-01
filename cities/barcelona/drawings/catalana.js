import { Sheet, GLASS, THREE, tint, hash } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
import { insidePoints, outward } from '../../../src/shared/ring.js';
import { kit, paneOf, plain } from './badalonaKit.js';
import { SQUARE } from './catalanaPlan.js';
/* La Catalana, the new quarter of Sant Adrià by the Besòs: the two long blocks that face each other across the square, and the ones round
   them. Outlines and heights are the map's; balconies, brick, slate and the grey chimneys are drawn by eye after photographs from the
   street. The backs, the far ends and the blocks dressed in bands are estimates. */
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** What a block is put together from, u along its front and v into it. `turn` draws it the other way round. */
const parts = (K, turn = 1) => ({
  box: (c, u0, u1, h0, h1, v0, v1) => K.box(c, Math.min(u0 * turn, u1 * turn), Math.max(u0 * turn, u1 * turn), h0, h1, v0, v1),
  /** A painted wall at the depth v; it looks towards `n`: -1 the front, 1 the back. */
  wall: (s, u0, u1, h0, h1, v, n = -1) => K.wall([u0 * turn, v], [u1 * turn, v], h0, h1, s, { n: [0, n] }),
  end: (s, u, v0, v1, h0, h1, n) => K.wall([u, v0].map((x, i) => i ? x : x * turn), [u * turn, v1], h0, h1, s, { n: [n * turn, 0] }),
});

/* ---- the two blocks of the square */
const PL = 2.87, S0 = 1.1, floor = k => S0 + k * PL, Y6 = floor(6), ROOF = 22.9, BACK = 14.8;
const BRICK = '#d3c0aa', GREY = '#9ba1a6', WHITE = '#d6d4cc', SMOKE = '#474b52', STEEL = '#b9bdbf', SLAB = '#b7b1a6', BLIND = '#adb0b1';
const brick = (s, x, y, w, h) => s.stone(BRICK, .29, .083, 'rgba(150,130,110,.45)', x, y, w, h, .08);
/** A blind let down by so much of the window, 0 to 1. */
function blinds(s, x, y, w, h, down) {
  if (down <= 0) return;
  const t = h * down; s.r(x, y + h - t, w, t, '#b4b7b8');
  for (let k = .06; k < t; k += .08) s.r(x, y + h - k, w, .016, 'rgba(110,112,114,.35)');
}
function pane(s, x, y, w, h, down) {
  s.r(x, y, w, h, '#cfcfcb');
  const n = w > 1.4 ? 3 : 2, k = (w - .1) / n;
  for (let i = 0; i < n; i++) s.r(x + .08 + i * k, y + .08, k - .07, h - .16, GLASS);
  if (down < .6) s.home(x + .08, y + .08, w - .16, (h - .16) * (1 - down));
  blinds(s, x, y, w, h, down);
}
const DOORS = [[.15, 1.7], [2.75, 1.5], [5.1, 1.95], [7.95, 1.5], [10.25, 1.6]], DOWN = [1, .25, 0, 1, .55, 1, 0, .3, 1, 0];
/** A sheet of two storeys, which repeats upwards. */
const twoFloors = (W, floor, ppm) => { const s = new Sheet(W, floor * 2, ppm); s.floors = 2; return s; };
function paintGallery() {
  const s = twoFloors(12, PL, 80).stone('#6b5f59', .5, .1, 'rgba(84,74,68,.6)', 0, 0, 12, PL * 2, .06);
  for (let j = 0; j < 2; j++) DOORS.forEach(([x, w], i) => { s.r(x - .06, j * PL, w + .12, PL, '#a3a6a8'); pane(s, x, j * PL + .06, w, 2.3, DOWN[(j * 5 + i * 3) % 10]); });
  return s;
}
function paintRear() {
  const s = twoFloors(12.15, PL, 60); brick(s, 0, 0, 12.15, s.H);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { s.r(i * 4.05 + 1.1, j * PL + .8, 1.8, 1.45, GREY); pane(s, i * 4.05 + 1.18, j * PL + .86, 1.62, 1.3, DOWN[(j * 4 + i * 7) % 10]); }
  return s;
}
function paintSlats() {
  const s = new Sheet(2.4, .96, 90).r(0, 0, 2.4, .96, '#d6d4cd');
  for (let i = 0; i < 8; i++) s.r(0, i * .12, 2.4, .026, '#85867f');
  return s.r(0, 0, .02, .96, '#8f908d');
}
function paintSlate() {
  const s = new Sheet(2.4, 1.2, 160).r(0, 0, 2.4, 1.2, '#3f4246');
  for (let j = 0, y = 0; y < 1.2; j++) {
    const h = .03 + hash(j, 71) * .05;
    for (let x = -hash(j, 72) * .3, i = 0; x < 2.4; i++) { const w = .12 + hash(j, i, 73) * .38, k = 84 + hash(j, i, 74) * 58 | 0; s.r(x, y, w - .008, h - .006, `rgb(${k},${k + 3},${k + 7})`); x += w; }
    y += h;
  }
  return s;
}
function paintVents() {
  const s = new Sheet(1, 1.15, 80).r(0, 0, 1, 1.15, '#6d7277');
  for (let i = 0; i < 12; i++) s.r(0, i * .1, 1, .05, '#33373b');
  return s;
}
const gallery = once(paintGallery), rear = once(paintRear), slats = once(paintSlats), slate = once(paintSlate), vents = once(paintVents);
const bare = once(() => { const s = twoFloors(4, PL, 60); return brick(s, 0, 0, 4, s.H); });
const panels = once(() => { const s = new Sheet(3.2, PL, 60).r(0, 0, 3.2, PL, GREY).stains(3, .04); s.floors = 1; return s.r(0, 0, 3.2, .02, '#878d92').r(0, 0, .015, PL, '#878d92').r(1.6, 0, .015, PL, '#878d92'); });
const MILK = paneOf('#cdd8da', '#e8e8e4', 1.68);
const ROWS = [[7.4, 16.7], [17.7, 33.4], [34.4, 50.2], [51.2, 64.4]];

/** The body: storeys of balconies between ends of brick, the top floor set back. */
function body({ box, wall, end }) {
  wall(gallery(), 7.3, 64.4, S0, Y6, 2.3); wall(bare(), 64.4, 68, S0, Y6, 2.3); wall(panels(), 1, 7.3, S0, Y6, 4.5); wall(bare(), 0, 1, S0, Y6, 4.5); wall(rear(), 0, 68, S0, Y6, BACK, 1);
  end(bare(), 0, 4.5, BACK, S0, Y6, -1); end(bare(), 68, 2.3, BACK, S0, Y6, 1); end(panels(), 7.3, 2.3, 4.5, S0, Y6, -1); box(SLAB, 0, 68, Y6 - .12, Y6 + .02, 2.3, BACK);
  wall(gallery(), 7.3, 62.2, Y6, 21.4, 4.6); wall(bare(), 3.3, 7.3, Y6, ROOF, 4.6); wall(bare(), 62.2, 65.1, Y6, ROOF, 4.6); box(BRICK, 7.3, 65.1, 21.35, ROOF, 4.5, 4.9);
  wall(rear(), 3.3, 65.1, Y6, ROOF, BACK - .02, 1); end(bare(), 3.3, 4.6, BACK, Y6, ROOF, -1); end(bare(), 65.1, 4.6, BACK, Y6, ROOF, 1); box('#b3ada2', 3.3, 65.1, ROOF - .1, ROOF + .02, 4.6, BACK);
  box('#8a857c', -.6, 68, -3, S0, 2.3, BACK);
  for (let k = 0; k < 6; k++) for (const [a, b] of [[1.25, 3.05], [3.35, 5.9]]) box(k === 3 && b > 4 ? GLASS : BLIND, a, b, floor(k) + .05, floor(k) + 2.4, 4.42, 4.52);
}
/** Terraces at both ends of the top floor, behind brick and under a thin roof; `s`: 1 where the outer wall is at `a`, -1 where it is at `b`. */
function topTerrace({ box }, a, b, s) {
  const x = s > 0 ? a : b - .25, post = s > 0 ? a + .35 : b - .5;
  box(BRICK, x, x + .25, Y6, Y6 + 1.25, 4.3, BACK); box(BRICK, a, b, Y6, Y6 + 1.25, 4.3, 4.55); box(BRICK, a, b, Y6, Y6 + 1.25, BACK - .25, BACK);
  box(WHITE, x - .03, x + .28, Y6 + 1.25, Y6 + 1.3, 4.27, BACK); box(WHITE, a - .4, b + .4, 21.1, 21.32, 6.2, BACK + .3);
  box(STEEL, post, s > 0 ? a + .5 : b - .35, Y6, 21.1, 12.6, 12.75);
}
/** The long parapet of the top floor and the canopy over it. */
function topFront({ box, wall }) {
  wall(panels(), 7.3, 62.4, Y6 - .2, Y6 + 1.12, 1.95); box(GREY, 7.3, 62.4, Y6 - .2, Y6 + 1.1, 1.97, 2.1); box(WHITE, 7.3, 62.4, Y6 + 1.12, Y6 + 1.17, 1.9, 2.15); box(SLAB, 7.3, 62.4, Y6 - .1, Y6 + .03, 2.1, 4.6);
  box(GREY, 62.3, 62.45, Y6 - .2, Y6 + 1.12, 2.1, 4.6); box(WHITE, 7.3, 63, 21.12, 21.36, 2.3, 4.6);
  for (let u = 13; u < 62; u += 7.8) box(GREY, u, u + .08, Y6, Y6 + 1.95, 2.2, 4.6);
}
/** The grey chimney with its vents, and the steel pipe. */
function chimney({ box, wall }) {
  box(GREY, 6.1, 7.3, -1, 23.7, 2.5, 5.2); wall(panels(), 6.1, 7.3, .1, 23.7, 2.49); box('#5a5f64', 6.02, 7.38, 23.7, 24.85, 2.42, 5.28); wall(vents(), 6.02, 7.38, 23.7, 24.85, 2.41); box(STEEL, 5.7, 5.92, ROOF, 26.7, 5.4, 5.62);
}
/** One white balcony from a to b on the floor k of the row q, its front at V. */
function balcony({ box, wall }, a, b, k, V) {
  const y = floor(k);
  box(SLAB, a, b, y - .2, y, V + .08, 2.3); box(WHITE, a, b, y - .3, y + .71, V + .01, V + .08); wall(slats(), a, b, y - .32, y + .72, V); box(STEEL, a, b, y + 1.04, y + 1.09, V + .04, V + .09);
  for (let u = a + .1; u < b; u += 3.1) box(STEEL, u, u + .04, y + .7, y + 1.06, V + .04, V + .08);
  for (const u of [a, b - .05]) box(SMOKE, u, u + .05, y - .25, y + .95, V + .1, 2.3);
  for (let u = a + 7.85; u < b - 3; u += 7.85) box(GREY, u, u + .07, y, y + 1.9, .95, 2.3);
}
/** What people put on it: an awning here, a box of flowers there. */
function lived({ box }, a, b, k, q, V) {
  const y = floor(k);
  if (hash(q, k, 81) < .35) { const u = a + 1 + hash(k, q, 82) * (b - a - 5); box('#a7abad', u, u + 3.2, y + 2.35, y + 2.5, .3, 2.3); }
  if (hash(q, k, 83) >= .5) return;
  const u = a + .6 + hash(q, k, 84) * (b - a - 4); box('#4d4845', u, u + 2.4, y + .55, y + .74, V - .2, V - .02);
  for (let i = 0; i < 8; i++) { const h = hash(i, k, q), x = u + .05 + i * .29; box(h < .25 ? '#a8433f' : '#5b7540', x, x + .22, y + .7, y + .92 + h * .2, V - .22, V + .02); }
}
/** White balconies in rows, a dark gap between one row and the next. */
function balconies(P) {
  ROWS.forEach(([a, b], q) => {
    const V = q % 2 ? .1 : .02;
    for (let k = 1; k < 6; k++) { balcony(P, a, b, k, V); lived(P, a, b, k, q, V); }
    P.box(WHITE, a - .15, b + .15, Y6 - .22, Y6 - .02, V - .35, 2.4); if (q) P.box('#4d4845', a - 1, a, S0, Y6 - .2, 1.7, 2.35);
  });
}
/** Balconies of smoked glass between the chimney and the brick corner, and at the back corners; then the windows of both ends. */
function corners({ box }) {
  for (let k = 1; k < 6; k++) {
    const y = floor(k); box(WHITE, .55, 6.1, y - .22, y - .02, 2.55, 4.6);
    box(SMOKE, .7, 6.1, y - .02, y + .95, 2.68, 2.74); box(SMOKE, .7, .76, y - .02, y + .95, 2.7, 4.5); box(STEEL, .66, 6.1, y + 1, y + 1.05, 2.66, 2.72);
    for (const [a, b] of [[0, 4.2], [63.8, 68]]) { box(WHITE, a, b, y - .2, y, BACK, 16); box(SMOKE, a, b, y, y + .95, 15.92, 15.98); box(BLIND, a + .5, b - .5, y + .05, y + 2.35, BACK, BACK + .05); }
  }
  box(WHITE, .55, 6.1, Y6 - .22, Y6 - .02, 2.55, 4.6);
  for (let k = 0; k < 6; k++) for (const [x, s] of [[0, -1], [68, 1]]) { const y = floor(k), c = (m, d, h0, h1, v0, v1) => box(m, x, x + s * d, h0, h1, v0, v1); c(GREY, .03, y + .85, y + 2.15, 9.9, 13); c(GLASS, .05, y + .92, y + 2.08, 12.2, 12.9); c(WHITE, .35, y + 2.45, y + 2.62, 9.6, BACK); }
}
/** Heads of the stairs and solar panels. `sun`: which way the panels lean, 1 towards the square. */
function onTheRoof({ K, box, turn }, sun) {
  for (const [a, b, v] of [[5.3, 9.4, 6.5], [22.3, 26.2, 9.1], [39, 42.9, 9], [55.8, 59.9, 9]]) { box('#c3c4ba', a, b, ROOF, 25.4, v, BACK - .1); box(STEEL, a - .1, b + .1, 25.4, 25.5, v - .1, BACK); }
  for (let u = 10.5; u < 61; u += 3.6) for (const v of [5.2, 7]) {
    K.put(tint(new THREE.BoxGeometry(3.3, .06, 1.45).rotateX(-sun * .76).translate((u + 1.65) * turn, ROOF + .85, v + .6), '#5a6b8c'));
    for (const x of [u + .3, u + 2.9]) box(STEEL, x, x + .06, ROOF, ROOF + .85, v + .57, v + .63);
  }
}
/** The terraces of the ground floor: a wall of slate with white glass on it. */
function groundTerraces({ K, box, wall, turn }) {
  const W = -2.6; box(SLAB, -.6, 66, S0 - .1, S0, W + .3, 2.3); box('#4a4d51', -.6, 66, -3, 1.45, W + .02, W + .3); wall(slate(), -.6, 66, 0, 1.45, W);
  for (const u of [-.6, 65.7]) box('#54575b', u, u + .3, -3, 1.45, W, 4.4);
  box(WHITE, -.65, 66.05, 1.45, 1.53, W - .04, W + .34); K.rail([[-.55 * turn, W + .14], [65.95 * turn, W + .14]], 1.53, MILK(), { tall: .85, hand: '#e4e4df' });
  for (let u = 9; u < 65; u += 7.85) box(GREY, u, u + .07, S0, S0 + 1.8, W + .3, 2.3);
}
const facing = (at, turn, sun) => (w, units) => {
  const K = kit(w, { ...at, y: Math.max(...units.map(u => u.base)) }), P = { K, turn, ...parts(K, turn) };
  body(P); topTerrace(P, 0, 3.3, 1); topTerrace(P, 65.1, 68, -1); topFront(P); chimney(P); balconies(P); corners(P); onTheRoof(P, sun); groundTerraces(P);
};
const across = v => ({ x: SQUARE.x + .69276 * v, z: SQUARE.z + .72112 * v });
export const south = facing({ ...across(0), yaw: SQUARE.yaw }, 1, 1), north = facing({ ...across(50.9), yaw: SQUARE.yaw + Math.PI }, -1, -1);

/* ---- the blocks round them, from the map's own volumes */
/** One edge a → b of the outline `o`, cut where the height of the neighbour behind it changes. */
function* stretches(a, b, o, others) {
  const l = len(a, b); if (l < .1) return;
  const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, n = Math.max(1, Math.ceil(l / .5)), at = s => [a[0] + ux * s, a[1] + uz * s];
  const foot = Array.from({ length: n }, (_, k) => { const [x, z] = at((k + .5) * l / n), p = [x + uz * .3, z - ux * .3]; return Math.max(0, ...others.filter(q => insidePoints(q.r, ...p)).map(q => q.h)); });
  for (let k = 0, from = 0; k < n; k++) {
    if (k < n - 1 && foot[k + 1] === foot[k]) continue;
    const s0 = from * l / n, s1 = (k + 1) * l / n; from = k + 1;
    if (foot[k] < o.h - .5) yield { a: at(s0), b: at(s1), l: s1 - s0, lo: foot[k], hi: o.h };
  }
}
/** The walls of these volumes that show, cut where the neighbour changes: [a, b] with how high the foot and the top are. */
function shown(K, units) {
  const R = units.map(u => ({ h: K.height(u), r: outward(u.ring.map(p => K.back(...p))) }));
  return R.flatMap(o => { const others = R.filter(q => q !== o); return o.r.flatMap((a, i) => [...stretches(a, o.r[(i + 1) % o.r.length], o, others)]); });
}
/** Boxes along one wall: from s0 to s1 metres along it, out0 to out1 metres off it. */
function along(K, f) {
  const yaw = Math.atan2(-(f.b[1] - f.a[1]) / f.l, (f.b[0] - f.a[0]) / f.l);
  return (color, s0, s1, h0, h1, out0, out1) => {
    if (h1 - h0 < .01 || s1 - s0 < .01) return;
    K.put(tint(new THREE.BoxGeometry(s1 - s0, h1 - h0, out1 - out0), color).translate((s0 + s1) / 2, 0, -(out0 + out1) / 2).rotateY(yaw).translate(f.a[0], (h0 + h1) / 2, f.a[1]));
  };
}
const FLOOR = 3.05;
/** One wall `f` in its sheet, with its coping and what stands out from it. */
function dressWall(K, f, { sheet, foot, coping, relief }) {
  const s = sheet(f)(), n = Math.max(1, Math.round((f.hi - foot) / FLOOR)), pl = (f.hi - foot) / n, q = Math.max(0, Math.round((f.lo - foot) / pl)), put = along(K, f), from = Math.max(f.lo, foot);
  K.wall(f.a, f.b, from, f.hi, s, { rows: (f.hi - from) / pl / s.floors });
  if (foot && !f.lo) K.wall(f.a, f.b, 0, foot, footing(), { rows: 1 });
  put(coping, -.05, f.l + .05, f.hi - .02, f.hi + .3, -.2, .08);
  if (f.l > 6) relief(put, f, { n, q, Y: k => foot + k * pl, pl });
}
/** A block whose walls all wear one dress. `relief(put, f, floors)` draws what stands out from the wall `f`, on the floors `q` to `n`; volumes smaller than `least` are left out. */
const dressed = (dress, least = 0) => (w, units) => {
  const main = units.filter(u => u.area > least), K = kit(w, { ...SQUARE, y: Math.max(...units.map(u => u.base)) }); K.roofs(main, '#b3ada2');
  for (const f of shown(K, main)) dressWall(K, f, dress);
};
function paintFooting() {
  const s = new Sheet(4.2, 4, 60).r(0, 0, 4.2, 4, '#7d8a92'); s.floors = 1;
  for (let x = 1.1; x < 4.2; x += .35) s.r(x, .5, .05, 3, '#8f979c');
  s.r(0, 0, 4.2, .5, '#c9c4ba').r(0, 3.5, 4.2, .5, '#c9c4ba');
  for (let j = 0; j < 40; j++) for (let i = 0; i < 3; i++) { const k = 84 + hash(i, j, 5) * 58 | 0; s.r(i * .3 + (j % 2) * .05, j * .1, .29, .09, `rgb(${k},${k + 4},${k + 8})`); }
  return s;
}
const footing = once(paintFooting);

// frames of pale concrete with sliding slats, and balconies of blue glass that grow wider away from them
function paintLoggia() {
  const s = twoFloors(12, FLOOR, 60);
  for (let j = 0; j < 2; j++) {
    const y = j * FLOOR; s.r(0, y, 12, FLOOR, '#5b5852').r(4.6, y + .1, 7.4, 2.5, '#cfc0a0').r(4.6, y + 2.35, 7.4, .3, '#3a342c');
    for (const x of [5.4, 8.4]) pane(s, x, y + .12, 2.1, 2.15, DOWN[(j * 3 + x * 2 | 0) % 10]);
    s.r(0, y + .1, 4.6, 2.5, '#6f675a').r(1.1, y + .12, 1.7, 2, GLASS);
  }
  return s;
}
const FRAME = '#d3cec5', BLUE = '#76819a', LEDGE = '#cfcabb', loggia = once(paintLoggia), smooth = plain('#cbc6bd', 6, FLOOR * 2, 5);
/** Whether a wall runs along z: only such walls have loggias. */
const sideways = f => Math.abs(f.b[1] - f.a[1]) >= f.l * .8;
/** One loggia, from s0 to s1 along the wall: its frame, the slats (at `c`) and the balcony on to `e`. */
function frame(put, s0, s1, e, y, pl, slid) {
  put(FRAME, s0, s1, y + .02, y + .98, .72, .95); put(FRAME, s0, s1, y + 2.62, y + pl, .72, .95); put(FRAME, s0, s0 + .55, y + .98, y + 2.62, .72, .95); put(FRAME, s1 - .38, s1, y + .98, y + 2.62, .72, .95); put(FRAME, s0, s0 + .18, y, y + pl, 0, .72);
  const g = s1 - s0 - .95, c = s0 + .6 + (slid ? g * .46 : 0);
  for (let j = 0; j < 8; j++) put('#c4ccd3', c, c + g * .52, y + 1.03 + j * .2, y + 1.15 + j * .2, .78, .81);
  put(LEDGE, s1 - 1.4, e, y - .16, y + .1, 0, 1.36);
  for (let s = s1; s < e - .3; s += 1.6) put(BLUE, s + .02, Math.min(e, s + 1.58), y + .12, y + 1, 1.28, 1.31);
  put('#8f979c', s1, e, y + 1.06, y + 1.1, 1.27, 1.32);
}
function frames(put, f, { n, q, Y, pl }) {
  if (!sideways(f)) return;
  const m = Math.max(1, Math.round(f.l / 12)), W = f.l / m; if (!f.lo) put(LEDGE, 0, f.l, 3.75, 4.08, 0, 1);
  for (let i = 0; i < m; i++) for (let k = q; k < n; k++) frame(put, i * W + .14, i * W + W * .385 + .35, (i + 1) * W - .1, Y(k), pl, (i * 5 + k * 3) % 4 === 1);
}
export const framed = dressed({ sheet: f => f.l > 5.5 && Math.abs(f.b[1] - f.a[1]) > f.l * .8 ? loggia : smooth, foot: 4, coping: LEDGE, relief: frames }, 60);

const SAND = '#e4d6bd';
/** A band of `n` windows, each `w` wide, from x on the floor j. */
function sandyWindows(s, x, y, n, w, j) {
  s.r(x, y + .95, n * w, 1.3, '#5a5a58');
  for (let i = 0; i < n; i++) {
    const c = (i * 3 + j * 2 + n) % 4, X = x + .08 + i * w; s.r(X, y + 1.03, w - .15, 1.14, c ? GLASS : '#d8d4c8');
    if (c === 1) s.home(X, y + 1.03, w - .15, 1.14);
    if (c === 2) s.r(X, y + 1.6, w - .15, .57, '#dcd7ca');
  }
}
function paintSandy() {
  const s = twoFloors(12, FLOOR, 70).stone(SAND, 1.5, FLOOR / 2, 'rgba(120,100,72,.3)', 0, 0, 12, FLOOR * 2, .04);
  for (let j = 0; j < 2; j++) for (const [x, n, w] of [[.7, 4, 1.57], [8, 2, 1.9]]) sandyWindows(s, x, j * FLOOR, n, w, j);
  return s;
}
const sandy = once(paintSandy), FIN = '#c79a4c', IRON = '#4d4845';
function finned(put, f, { n, q, Y }) {
  for (let u = f.l - 4.4; u > .4; u -= 11) for (let k = Math.max(q, 1); k < n; k++) {
    const y = Y(k), t = Y(k + 1); put(SLAB, u, u + 3.9, y, t - .2, 0, .03); put(BLIND, u + .3, u + 2.9, y + .02, y + 2.35, .02, .05); put(GLASS, u + .4, u + (k % 3 ? 2.8 : 1.6), y + .05, y + 2.25, .04, .07);
    put(WHITE, u - .1, u + 4, y - .2, y, 0, 1.15); put(WHITE, u - .1, u + 4, t - .2, t, 0, 1.15); put(FIN, u + 3.2, u + 3.9, y, t - .2, .98, 1.06); if (k % 2) put(FIN, u, u + .7, y, t - .2, .98, 1.06);
    put(IRON, u, u + 3.9, y + 1.02, y + 1.07, 1.08, 1.12); for (let s = 0; s < 3.9; s += .39) put(IRON, u + s, u + s + .03, y, y + 1.03, 1.09, 1.115);
  }
}
/** Pale stone, windows in bands and balconies between golden fins. */
export const golden = dressed({ sheet: () => sandy, foot: 0, coping: WHITE, relief: finned });

function paintIron() {
  const s = new Sheet(7.5, FLOOR * 2, 70).r(0, 0, 7.5, FLOOR * 2, '#544c48'); s.floors = 2;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) pane(s, i * 2.5 + .35, j * FLOOR + .1, 1.75, 2.35, [0, .4, 1, 0, 0, .7][i + j * 3]);
  return s;
}
const iron = once(paintIron), CONCRETE = '#c4c2bc';
function posts(put, f, { n, q, Y }) {
  if (!f.lo) put('#8f3b34', 0, f.l, 0, 2.8, 0, .06);
  for (let k = Math.max(q, 1); k <= n; k++) put(CONCRETE, 0, f.l, Y(k) - .12, Y(k) + .06, 0, .75);
  const m = Math.max(1, Math.round(f.l / 2.5)), W = f.l / m;
  for (let i = 0; i <= m; i++) put(IRON, i * W - .04, i * W + .04, f.lo, f.hi, .62, .7);
  for (let k = Math.max(q, 1); k < n; k++) for (let i = 0; i < m; i++) {
    const h = hash(i, k, 91), a = i * W + .06, b = (i + 1) * W - .06; put(SMOKE, a, b, Y(k) + .1, Y(k) + 1.05, .6, .63);
    if (h < .4) put('#a7abad', a, b, Y(k + 1) - .3 - h * 3, Y(k + 1) - .14, .64, .66);
  }
}
/** Slim steel posts from floor to floor, bare slabs, grey awnings, a red ground floor. */
export const posted = dressed({ sheet: () => iron, foot: 0, coping: CONCRETE, relief: posts });

/** What fills one window of the bands: a blind, a wall or a room, by its number k. */
function bandWindow(s, x, y, k) {
  s.r(x, y, .1, 1.5, '#d6d3cb');
  if (k < 2) s.r(x + .1, y + (k ? .6 : 0), 1.4, k ? .9 : 1.5, '#c4c2ba');
  else if (k === 4) s.r(x, y, 1.5, 1.5, '#8d8a83');
  else if (k === 5) s.home(x + .1, y, 1.4, 1.5);
}
function paintStrips() {
  const s = new Sheet(12, FLOOR * 2, 60).r(0, 0, 12, FLOOR * 2, '#c9c6be'); s.floors = 2;
  for (let j = 0; j < 2; j++) { const y = j * FLOOR + .95; s.r(0, y, 12, 1.5, GLASS); for (let i = 0; i < 8; i++) bandWindow(s, i * 1.5, y, (i * 5 + j * 3) % 7); }
  return s;
}
const strips = once(paintStrips);
/** White bands, windows all along between them. */
export const banded = dressed({ sheet: () => strips, foot: 0, coping: WHITE, relief: (put, f, { n, q, Y }) => { for (let k = Math.max(q, 1); k <= n; k++) put('#cfccc4', 0, f.l, Y(k) - .35, Y(k) + (k < n ? .92 : .3), 0, .4); } });

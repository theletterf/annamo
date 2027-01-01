import { Sheet, box, front, rod, hash, drum, tint, flat, THREE } from '../../../src/landmarks/kit.js';
import { once, sides, walls } from '../../../src/landmarks/shapes.js';
import { H } from '../../../src/shared/land.js';
/* Les Tres Xemeneies of the Paral·lel, what is left of the power station of La Canadenca, with the office blocks beside them, stripped to their
   concrete frames, and the square in front. Not the chimneys of Sant Adrià (xemeneies.js). Outlines from the city's map, the chimneys' places
   from the ICGC's aerial photograph (CC BY 4.0), heights of the chimneys and all the rest by eye after photographs on Wikimedia Commons. */

/** Middle of each chimney, from the south-west to the one by the square, and how the blocks beside them are turned. */
export const CHIMNEYS = [[821.4, 861.4], [843, 870.5], [864.2, 878.3]];
const TURN = -.365, HIGH = 72, FOOT = 7.6, PEDESTAL = 13;
const BRICK = ['#9c5b40', '#91523a', '#a66446', '#8a5038'], HOOP = '#6f4434', IRON = '#3e3835';
const brick = (i, n) => BRICK[Math.floor(hash(i, n, 61) * BRICK.length)];

/** One chimney on its square foot: a gable on each face, the tapering shaft with its iron hoops, and the crown. */
function chimney(w, n) {
  const [x, z] = CHIMNEYS[n], F = { x, z, yaw: TURN }, P = [], a = FOOT / 2;
  for (let i = 0; i < PEDESTAL; i++) P.push(box(FOOT, 1.02, FOOT, 0, i + .5, 0, brick(i, n)));
  P.push(box(FOOT + .5, 2, FOOT + .5, 0, -.5, 0, '#7c4a36'), box(FOOT + .3, .35, FOOT + .3, 0, PEDESTAL, 0, '#b07a5c'));
  for (let k = 0; k < 4; k++) {
    const turn = k * Math.PI / 2, gable = flat([[-a, PEDESTAL, a], [a, PEDESTAL, a], [0, PEDESTAL + 3.4, a]], [0, 0, 1], brick(k, n + 3));
    P.push(gable.rotateY(turn), box(1.1, 2.1, .12, 0, 1.05, a + .02, '#2c2320').rotateY(turn), box(.9, 1.3, .12, 0, 8.6, a + .02, '#3a2b25').rotateY(turn));
    for (const s of [-1, 1]) P.push(rod([s * a, PEDESTAL + .1, a], [0, PEDESTAL + 3.5, a], .16, '#b07a5c', .16, 4).rotateY(turn));
  }
  const r = y => 2.9 - .95 * (y - PEDESTAL) / (66 - PEDESTAL);
  for (let y = PEDESTAL, i = 0; y < 66; y++, i++) P.push(drum(r(y), r(Math.min(66, y + 1)), Math.min(1, 66 - y), 0, y, 0, brick(i, n + 7), 20));
  for (let y = PEDESTAL + 3.8; y < 65.5; y += 1.7) P.push(drum(r(y) + .07, r(y + .16) + .07, .16, 0, y, 0, HOOP, 20));
  P.push(drum(1.95, 2.9, 1.5, 0, 66, 0, '#8c4f38', 20), drum(3.05, 3.05, .45, 0, 67.5, 0, '#a96a4c', 20), drum(2.2, 2.15, 3.6, 0, 67.95, 0, brick(1, n), 20), drum(2.4, 2.4, .45, 0, HIGH - .45, 0, HOOP, 20), drum(1.8, 1.8, .06, 0, HIGH, 0, '#1d1a18', 20));
  for (let i = 0; i < 20; i++) { const p = (k, y) => [Math.sin(k * Math.PI / 10) * 3, y, Math.cos(k * Math.PI / 10) * 3]; P.push(rod(p(i, 67.9), p(i, 69), .04, IRON, .04, 4), rod(p(i, 69), p(i + 1, 69), .04, IRON, .04, 4)); }
  // the ladder up the side towards the square
  for (const s of [-.28, .28]) P.push(rod([s, PEDESTAL + 3, r(PEDESTAL) + .18], [s, 66, r(66) + .18], .04, IRON, .04, 4));
  for (let y = PEDESTAL + 3.4; y < 66; y += .45) { const out = r(y) + .18; P.push(rod([-.28, y, out], [.28, y, out], .02, IRON, .02, 3)); }
  w.put(F, P, H(x, z));
}
/** The corners of the chimneys' feet, which stop a wheel. */
const feet = CHIMNEYS.flatMap(([x, z]) => {
  const c = Math.cos(TURN), s = Math.sin(TURN), a = FOOT / 2, q = [[-a, -a], [a, -a], [a, a], [-a, a]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]);
  return q.map((p, i) => [...p, ...q[(i + 1) % 4]]);
});

/* ---- the blocks */
const CONCRETE = '#c9c6bc', SHADE = '#a8a59c', INSIDE = '#3c3d3b';
const tags = once(() => {
  const s = new Sheet(16, 2.4, 64).r(0, 0, 16, 2.4, '#5d6064'), names = ['POBLE SEC', 'SEKO', 'LA CANADENCA', 'NOU'], colors = ['#e9e7df', '#8fb6d8', '#d8d5cc', '#e0b24a'];
  for (let i = 0; i < 4; i++) s.text(names[i], 2 + i * 4, 1.2, 1.5, colors[i], 'italic 900 1px Arial, sans-serif', 3.6);
  return s;
});
const masonry = once(() => { const s = new Sheet(8, 8, 128).stone('#9d5a42', .26, .075, 'rgba(210,190,170,.35)', 0, 0, 8, 8, .16); s.tall = true; return s; });
/** A concrete frame with nothing left in it. It is open on purpose: floors and columns, a dark core far inside, and sky through the rest. */
function frame(w, u, floors, banners = false) {
  const up = u.base - w.base, n = Math.max(1, floors), step = u.h / n, mid = [u.x, u.z];
  const inner = u.ring.map(([x, z]) => [mid[0] + (x - mid[0]) * .68, mid[1] + (z - mid[1]) * .72]);
  w.block(inner, up, up + u.h - .4, INSIDE);
  for (let i = 1; i <= n; i++) { const y = up + i * step; w.cap(u.ring, y - .04, SHADE); w.cap(u.ring, y - .38, '#77756f'); }
  for (const F of sides(u.ring)) {
    const parts = [], cols = Math.max(1, Math.round(F.w / 5.6));
    for (let i = 1; i <= n; i++) parts.push(box(F.w, .55, .3, 0, i * step - .27, -.14, CONCRETE));
    for (let i = 0; i <= cols; i++) parts.push(box(.5, u.h + .5, .5, -F.w / 2 + .25 + (F.w - .5) * i / cols, u.h / 2 - .25, -.24, CONCRETE));
    parts.push(box(F.w, 1, .1, 0, -.4, -.2, '#77756f'));
    w.put(F, parts, up);
    // tags sprayed high up, where the floor edges and parapets were left bare
    if (banners && F.w > 14) for (const [i, x] of [[n, -.18], [Math.round(n / 2), .2]]) w.hang(F, tags(), x * F.w - 6, x * F.w + 6, up + i * step - step * .55, up + i * step, -.05);
  }
}
/** The tall block beside the chimneys, thirteen floors, and the lower one behind it. */
export function tall(w, units) {
  for (const u of units) {
    if (u.area < 90) continue; // the foot of the first chimney, which the chimney draws
    frame(w, u, Math.round(u.h / 3.3), u.h > 30);
  }
}
/** The four floors by the square, with the windowless brick end towards the Paral·lel. */
export function low(w, units) {
  const main = units.reduce((a, u) => u.area > a.area ? u : a);
  for (const u of units) {
    if (u !== main) { w.block(u.ring, u.base - w.base + main.h, u.base - w.base + u.h, '#8f8b82'); continue; }
    frame(w, u, 4);
    for (const F of sides(u.ring)) if (Math.cos(F.yaw) < -.7 && F.w > 6) {
      w.hang(F, masonry(), -F.w / 2, F.w / 2, u.base - w.base - 1, u.base - w.base + u.h + 1.2, .3, [0, 0, F.w / 8, (u.h + 2.2) / 8]);
      w.put(F, [box(F.w + .2, .25, .5, 0, u.h + 1.3, .1, '#b9b3a6')], u.base - w.base);
    }
  }
}
const glazing = once(() => { const s = new Sheet(6, 3.5, 128).r(0, 0, 6, 3.5, '#1d1f22'); for (let i = 0; i < 4; i++) s.r(i * 1.5 + .04, .5, 1.42, 2.9, '#17202b').r(i * 1.5 + .04, .5, 1.42, .03, '#4a4d50'); s.tall = true; return s; });
/** The block of black glass west of them. */
export function dark(w, units) { for (const u of units) { const up = u.base - w.base; walls(w, u.ring, glazing(), up, up + u.h); w.block(u.ring, up - 4, up, '#232426'); w.cap(u.ring, up + u.h, '#55524d'); } }

/* ---- the square */
const PAINT = ['#e5483b', '#f2a81d', '#2fa9c9', '#7cbf4a', '#d54f9c', '#6b4fb3', '#f4f1e6', '#1f2a36', '#f26d2b'];
const graffiti = [0, 1, 2].map(k => once(() => {
  const s = new Sheet(14, 2.7, 72).r(0, 0, 14, 2.7, PAINT[[2, 1, 7][k]]), pick = i => PAINT[Math.floor(hash(i, k, 63) * PAINT.length)];
  for (let i = 0; i < 90; i++) { const x = hash(i, k, 64) * 14, y = hash(i, k, 65) * 2.7, r = .1 + hash(i, k, 66) * .55; if (i % 3) s.disc(x, y, r, pick(i)); else s.shape([[x - r * 2, y], [x, y + r], [x + r * 2, y - r * .3]], pick(i + 5)); }
  const words = [['KASE', 'BCN', 'ROC'], ['POBLE', 'SEK', 'NOUS'], ['TPK', 'ALMA', 'FERRO']][k];
  words.forEach((t, i) => { const x = 2.4 + i * 4.6, f = 'italic 900 1px Arial, sans-serif'; for (const [dx, dy] of [[-.09, 0], [.09, 0], [0, .09], [0, -.09]]) s.text(t, x + dx, 1.25 + dy, 1.7, '#141414', f, 4); s.text(t, x, 1.25, 1.7, pick(i + 40), f, 4); });
  return s;
}));
/** The long painted wall between the square and the blocks, and two walls standing free on it. */
const PAINTED = [[[897.2, 819.5], [884.9, 851.9]], [[884.9, 851.9], [875.2, 880.2]], [[875.2, 880.2], [871.2, 892]], [[906, 872], [916.5, 876]], [[921, 884], [928.5, 893.5]]];
const painted = PAINTED.map(([a, b]) => [...a, ...b]);
function paint(w) {
  PAINTED.forEach(([a, b], i) => {
    const F = front(...a, ...b), y = H(F.x, F.z), sheet = graffiti[i % 3]();
    w.put(F, [box(F.w, 2.7, .3, 0, 1.35, 0, '#8d877c'), box(F.w + .1, .12, .4, 0, 2.76, 0, '#b9b3a6')], y);
    for (const yaw of [F.yaw, F.yaw + Math.PI]) w.hang({ ...F, yaw }, sheet, -F.w / 2, F.w / 2, y, y + 2.7, .17, [0, 0, Math.min(1, F.w / sheet.W), 1]);
  });
}
const RUST = '#6e3f2d', RUSTY = '#83492f';
/** A great valve of the old station, set up on a steel plate. */
const VALVE = [923, 837.8];
function valve(w) {
  const [x, z] = VALVE, S = [box(5.4, .45, 4, 0, .22, 0, '#4a3a33')];
  const mouth = new THREE.CylinderGeometry(1.25, 1.25, 2.2, 22, 1, true).rotateX(Math.PI / 2).translate(0, 1.75, .2), inside = mouth.clone().scale(.86, .86, 1).translate(0, .245, 0), back = new THREE.CircleGeometry(1.25, 22).translate(0, 1.75, -.9);
  S.push(tint(mouth, RUST), tint(inside, '#2a1a14'), tint(back, RUST), tint(new THREE.TorusGeometry(1.24, .14, 8, 26).translate(0, 1.75, 1.3), RUSTY));
  S.push(drum(.9, .85, 2.1, 0, 2.3, -.3, RUSTY, 18), drum(1.05, 1.05, .22, 0, 4.4, -.3, RUST, 18), drum(.72, .72, 1.9, 0, 4.62, -.3, RUST, 18), drum(.88, .88, .2, 0, 6.5, -.3, RUSTY, 18), drum(.1, .1, 1.3, 0, 6.7, -.3, IRON, 8), drum(.3, .3, 1.6, -1.25, .45, -.3, RUST, 12));
  w.put({ x, z, yaw: 1.2 }, S, H(x, z));
}
/** The two insulators of the substation, set up in the park on a painted block. The map takes the block for a house, as it does two others
    that are the feet of sculptures. */
const BLOCK = [959, 845], INSULATORS = [[957.8, 844.4], [960.6, 845.4]];
function insulators(w) {
  INSULATORS.forEach(([x, z], k) => {
    const S = [], h = 2.4 + k * .5;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.push(rod([i * .95, .3, j * .95], [i * .35, h, j * .35], .09, '#d6a21c', .07, 5));
    S.push(box(1, .3, 1, 0, h + .1, 0, '#d6a21c'));
    for (let i = 0; i < 14; i++) S.push(drum(.4 - i * .012, .22 - i * .005, .22, 0, h + .25 + i * .24, 0, '#3a2a25', 12));
    S.push(drum(.28, .28, .6, 0, h + 3.6, 0, '#c2481f', 12));
    w.put({ x, z, yaw: TURN }, S, H(x, z) + 2.4);
  });
  const [x, z] = BLOCK, F = { x, z, yaw: TURN }, y = H(x, z);
  w.put(F, [box(6, 2.4, 3.4, 0, 1.2, 0, '#8d877c')], y);
  for (const [k, out, half] of [[0, 1.72, 3], [1, 3.02, 1.7]]) for (const turn of [0, Math.PI]) w.hang({ ...F, yaw: TURN + turn + k * Math.PI / 2 }, graffiti[1](), -half, half, y, y + 2.4, out, [0, 0, half / 7, 1]);
}
/** The chair of rusted steel by the pavement of the Paral·lel. */
const CHAIR = [995.3, 829.7];
function chair(w) {
  const [x, z] = CHAIR, S = [box(3, .35, 2.6, 0, 3.6, 0, RUSTY), box(3, 3.2, .3, 0, 5.35, -1.15, RUSTY)];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.push(box(.34, 3.5, .34, i * 1.3, 1.75, j * 1.1, RUST));
  w.put({ x, z, yaw: -.1 }, S, H(x, z));
}
const post = ([x, z], r) => [[x - r, z, x + r, z], [x, z - r, x, z + r]];
export const PIECE = {
  walls: [...feet, ...painted, ...post(VALVE, 2), ...post(CHAIR, 1.5), ...post(BLOCK, 3)],
  stands(stand) {
    stand(w => CHIMNEYS.forEach((_, n) => chimney(w, n)));
    stand(w => { paint(w); valve(w); insulators(w); chair(w); }, 350);
  },
};

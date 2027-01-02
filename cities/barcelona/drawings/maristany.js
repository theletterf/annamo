import { Work, Sheet, flat, drum, box, GLASS, front, hash } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
import { kit, plain } from './badalonaKit.js';
/* Avinguda d'Eduard Maristany before the Besòs, after photographs taken from the road: the petrol station by the ramp of the Ronda Litoral, the
   offices in bands of beige board behind their fence of slats, and the hall beside them under its pale green eaves. Outlines are the map's,
   heights the ICGC's LiDAR; how the fronts are shared out and the sides the photographs do not show are estimates. */
/** Axes along the avenue: x runs towards the Besòs, z to its right. */
const AVENUE = { x: 5464, z: -4079, yaw: .9425 }, axes = (w, units, A = AVENUE) => kit(w, { ...A, y: w.base });
const ringOf = (K, u, out = 0) => { const p = u.ring.map(([x, z]) => K.back(x, z)), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length; return p.map(([x, z]) => [x + Math.sign(x - cx) * out, z + Math.sign(z - cz) * out]); };
/** A railing of two bars round the roof, `h` metres up. */
const rails = (K, ring, h) => ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)), nx = (b[1] - a[1]) / l * .03, nz = (a[0] - b[0]) / l * .03;
  for (let k = 0; k < n; k++) K.pole('#9aa1a0', a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, h, h + 1.05, .03, .03, 6);
  for (const y of [.55, 1.05]) K.slab([a, b, [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], h + y, .05, '#9aa1a0'); });

const boards = once(() => { const s = new Sheet(12, 8.3, 60).r(0, 0, 12, 8.3, '#d9c8a8'); s.floors = 1;
  for (let i = 0; i < 19; i++) s.r(0, i * .44, 12, .4, ['#dccbab', '#d2bf9c', '#e0d1b4'][Math.floor(hash(i, 4) * 3)]).r(0, i * .44, 12, .045, '#8f7f66');
  for (const y of [1.5, 5]) for (const x of [1.4, 2.5, 7.4, 8.5]) s.r(x, y, .95, .62, '#4a4f54').r(x + .06, y + .06, .83, .5, GLASS);
  return s.r(0, 7.4, 12, .9, '#a9aeac').stains(8, .03); });
/** The offices: two floors in bands, and a flat roof of metal that stands out on all sides. */
export function offices(w, units) {
  const K = axes(w, units); for (const u of units) { const wide = ringOf(K, u, 1.1); K.walls(ringOf(K, u), 0, 8.3, boards(), 1); K.slab(wide, 8.55, .3, '#a3aaac'); rails(K, ringOf(K, u, .6), 8.5); }
}
const green = once(() => { const s = new Sheet(6, 8.8, 60).r(0, 0, 6, 8.8, '#b4b5af').r(0, 5.9, 6, 2.9, '#a9bfb0'); s.floors = 1; for (let y = 0; y < 5.9; y += 1.45) s.r(0, y, 6, .03, '#8f908b'); for (let x = 0; x < 6; x += 1.5) s.r(x, 0, .03, 5.9, '#8f908b').r(x, 5.9, .07, 2.9, '#7d978a'); for (let y = 6.2; y < 8.8; y += .5) s.r(0, y, 6, .05, '#8ba596'); return s.stains(10, .05); });
/** The hall, closed below and with louvres above. */
export function greenHall(w, units) { const K = axes(w, units); for (const u of units) { K.walls(ringOf(K, u), 0, 8.8, green(), 1); K.slab(ringOf(K, u, 1.6), 9.4, 1, '#a5bdb0'); rails(K, ringOf(K, u, 1.2), 9.4); } }

/** The petrol station: a grey kiosk with a red edge, and the roof over its pumps. Axes along the long side of that roof, towards the river. */
const STATION = { x: 5332, z: -3991, yaw: -2.3562 };
export function station(w, units) {
  const K = axes(w, units, STATION), RED = '#c8202b', GREY = '#a9acac';
  for (const u of units) { K.walls(ringOf(K, u), 0, 4.5, plain(GREY)(), 1); K.slab(ringOf(K, u), 4.52, .1, '#d9d9d5'); }
  // the roof: 30 by 19 m from the kiosk on, in white with a red edge
  K.box('#e9e8e3', 12, 38, 5.3, 6.35, -19, 0); K.box(RED, 11.9, 38.1, 5.75, 6.4, -19.1, .1);
  K.box('#f0efea', 12.3, 37.7, 6.38, 6.44, -18.7, -.3);
  for (const x of [17, 25, 33]) for (const z of [-14.5, -4.5]) { K.box('#d8d8d4', x - .2, x + .2, 0, 5.3, z - .2, z + .2); K.box('#c9c5bb', x - 2.6, x + 2.6, 0, .16, z - .6, z + .6); for (const d of [-1.5, 1.5]) { K.box(RED, x + d - .45, x + d + .45, .16, .6, z - .28, z + .28); K.box('#f1f0ec', x + d - .45, x + d + .45, .6, 1.95, z - .28, z + .28); K.box('#22282e', x + d - .32, x + d + .32, 1.3, 1.75, z - .3, z + .3); } }
}
/** The board with the prices, by the crossing. It carries no name. */
function prices(w, [x, z, yaw], y) {
  const K = kit(w, { x, z, yaw, y }); K.box('#c8202b', -.85, .85, 0, 5.6, -.2, .2);
  for (let i = 0; i < 4; i++) { K.box('#f1f0ec', -.68, .68, .7 + i * .75, 1.3 + i * .75, -.22, .22); K.box('#20262b', .02, .6, .8 + i * .75, 1.2 + i * .75, -.24, .24); }
  K.box('#f1f0ec', -.68, .68, 4.1, 5.2, -.22, .22);
}

/** The fence along the pavement: upright slats, 2.7 m high, as its corners. */
const FENCE = [[5447, -4062], [5494, -4132], [5506.5, -4150.5]], TALL = 2.7, slats = once(() => { const s = new Sheet(3, TALL, 90).r(0, 0, 3, TALL, '#6c675f'); s.floors = 1; for (let i = 0; i < 20; i++) s.r(i * .15 + .01, .05, .125, TALL - .05, ['#b3ada3', '#a8a298', '#bbb5aa'][Math.floor(hash(i, 8) * 3)]); return s; });
function fence(w, a, b, ground, solid) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3), at = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
  for (let k = 0; k < n; k++) { const p = at(k), q = at(k + 1), y = Math.min(ground(...p), ground(...q)); for (const [c, d] of [[p, q], [q, p]]) { const F = front(...c, ...d); w.hang(F, slats(), -F.w / 2, F.w / 2, y - .2, y + TALL, .04); } }
  solid.push([...a, ...b]);
}
/** The low wall with a railing of dark slats that runs along the avenue under the Ronda. */
function railing(w, at, solid) {
  const A = { x: 5372.3, z: -3966, yaw: .983 }, step = 2.4, n = 18, c = Math.cos(A.yaw), s = Math.sin(A.yaw), K = kit(w, { ...A, y: 0 }), DARK = '#33373b';
  for (let i = 0; i < n; i++) {
    const x = i * step, y = at(A.x + x * c, A.z - x * s);
    K.box('#a8a59b', x, x + step, y - .4, y + .9, 0, .3); K.box(DARK, x, x + .16, y + .9, y + 1.95, .04, .26);
    for (let k = 0; k < 5; k++) K.box(DARK, x, x + step, y + 1.05 + k * .2, y + 1.12 + k * .2, .1, .2);
  }
  solid.push([A.x, A.z, A.x + n * step * c, A.z - n * step * s]);
}
/** Tall masts with two small floodlights each, and the plain flags of the petrol station. */
const MASTS = [[5350, -3955.6], [5344.2, -3983], [5399.6, -4044], [5407.8, -4052], [5429.4, -4033.6]];
function masts(w, at) { for (const [x, z] of MASTS) { const y = at(x, z); w.add(drum(.14, .09, 14, x, y, z, '#7d8285', 8)); for (const h of [10.5, 12.5]) w.add(box(.5, .18, .22, x, y + h, z, '#55595c')); } }
function pennants(w, at) { const K = kit(w, { ...STATION, y: 0 }); for (let i = 0; i < 4; i++) { const x = 13 + i * 7, y = at(...K.at([x, 1.2])); K.pole('#d5d7d6', x, 1.2, y, y + 9.5, .04, .04, 6); K.box(i % 2 ? '#c8202b' : '#eceae4', x, x + 1.1, y + 8.6, y + 9.4, 1.19, 1.21); } }

/** The bed of pale concrete between two kerbs on which the trams cross the bridge over the Besòs, as far as the bridge goes. */
function trackBed(w, at) {
  const u = [.5316, -.847], p = (s, o, h) => { const x = 5652.5 + u[0] * s - u[1] * o, z = -4408.1 + u[1] * s + u[0] * o; return [x, at.height(x, z) + h, z]; }, UP = [0, 1, 0];
  for (let s = 0; s < 180; s++) {
    const [x, y, z] = p(s + .5, 0, 0); if (y - at.street(x, z) < .3) continue;
    for (let o = -3.3; o < 3.2; o += .6) w.add(flat([p(s, o, .008), p(s, o + .6, .008), p(s + 1, o + .6, .008), p(s + 1, o, .008)], UP, '#a09b92'));
    for (const d of [-1, 1]) for (const [a, b, h, k, n] of [[3.3, 3.6, .12, .12, UP], [3.6, 3.6, .12, 0, [-u[1] * d, 0, u[0] * d]], [3.3, 3.3, 0, .12, [u[1] * d, 0, -u[0] * d]]]) {
      const q = [p(s, a * d, h), p(s, b * d, k), p(s + 1, b * d, k), p(s + 1, a * d, h)]; w.add(flat(d > 0 ? q : q.reverse(), n, '#c3c0b7'));
    }
  }
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = {
  tiles: new Set(['13_-11', '13_-10', '14_-12']),
  street(g, t, at) {
    const w = new Work([], 0);
    if (t.i === 14) trackBed(w, at);
    else if (t.j === -11) { FENCE.slice(1).forEach((b, i) => fence(w, FENCE[i], b, at.street, t.solid)); railing(w, at.street, t.solid); }
    else { prices(w, [5343.5, -3988, .6], at.street(5343.5, -3988)); masts(w, at.street); pennants(w, at.street); }
    w.done(g);
  },
};

import { Sheet, GLASS, box, flat, front, rod } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
/* The Palau Municipal d'Esports of Badalona (Esteve Bonell and Francesc Rius, 1991), built for the basketball of 1992. Outlines and heights from the
   ICGC's LiDAR and aerial photograph (CC BY 4.0); stone, glass, doors and masts by eye after photographs on Wikimedia Commons.
   u runs along the hall towards the main door, v across it, y counts from the ground under the hall, 7.8 m above the sea. */
const C = [5921.46, -6719.25], U = [.9055, .4243], V = [-.4243, .9055], GROUND = 7.8;
const STONE = '#c6c1b4', CREAM = '#ddd3a4', ROOF = '#e6e5df', EAVE = '#d9d2ae', DARK = '#3a3c3b';
export const at = (u, v) => [C[0] + U[0] * u + V[0] * v, C[1] + U[1] * u + V[1] * v];
/** The saw teeth of the roof: where each begins, its height there and where the next one stands. */
export const TEETH = [[-54, 24.7, 21.6], [-37, 24.4, 21.4], [-20.6, 24.3, 21.4], [-4.6, 24.3, 21.6], [9.6, 24.4, 21.7], [25.7, 24.3, 21], [41.5, 23.6, 17.9], [61]];
/** Half the width of the drum under that roof, of the wall round it, and of the eave over the wall. */
const drum = u => 45 * Math.sqrt(Math.max(0, 1 - ((u - 3.5) / 57.5) ** 2)), oval = (a, b, t) => [5 - a * Math.cos(t), b * Math.sin(t)];
const STEPS = 30, TURN = 2.09, sweep = (a, b, tail) => { const h = [...Array.from({ length: STEPS + 1 }, (_, i) => oval(a, b, i / STEPS * TURN)), ...tail]; return [...h.slice(1).reverse().map(([u, v]) => [u, -v]), ...h]; };
/** From the point beside the door round the back of the hall to the other one. */
export const WALL = sweep(65, 51, [[52, 38], [66, 29.5], [77, 21.5], [85, 16.5]]), RIM = sweep(69, 55, [[52, 41.5], [64, 34], [76, 26.5], [85, 17.2]]);
const slabs = once(() => new Sheet(12.8, 12, 45).stone(STONE, 1.6, .8, 'rgba(80,76,66,.35)', 0, 0, 12.8, 12, .07).stains(10, .04));
const wedge = [false, true].map(named => once(() => { const s = new Sheet(22.7, 20, 45).stone(STONE, 1.6, .8, 'rgba(80,76,66,.35)', 0, 0, 22.7, 20, .07); s.r(7, 5.2, 4.2, 2.9, DARK).r(7.15, 5.35, 3.9, 2.6, GLASS).r(9, 5.35, .1, 2.6, DARK); return named ? s.text("PALAU MUNICIPAL D'ESPORTS", 12, 3.7, .95, '#55534c', '600 1px Helvetica, sans-serif', 17) : s; }));
const band = once(() => { const s = new Sheet(9.6, 4.6, 45).r(0, 0, 9.6, 4.6, DARK); for (let i = 0; i < 4; i++) s.r(i * 2.4 + .1, .25, 2.2, 4.1, GLASS).r(i * 2.4 + 1.17, .25, .06, 4.1, '#777a78'); return s.r(0, 0, 9.6, .2, STONE); });
const metal = once(() => { const s = new Sheet(6, 12, 40).r(0, 0, 6, 12, CREAM); for (let x = 0; x < 6; x += .5) s.r(x, 0, .05, 12, 'rgba(90,80,40,.22)'); return s.r(0, 4, 6, .14, 'rgba(90,80,40,.4)'); });
const riser = once(() => { const s = new Sheet(6, 3.4, 40).r(0, 0, 6, 3.4, '#cfd2cf'); for (let x = 0; x < 6; x += 1.5) s.r(x + .08, .5, 1.34, 2.2, '#8fa0a6'); return s; });
const doors = once(() => { const s = new Sheet(12, 9, 50).r(0, 0, 12, 9, DARK); for (let i = 0; i < 6; i++) { s.r(i * 2 + .1, .1, 1.8, 2.7, GLASS); s.r(i * 2 + .1, 3, 1.8, 2.6, GLASS); s.r(i * 2 + .1, 5.8, 1.8, 3, GLASS); s.r(i * 2 + .97, .1, .06, 2.7, '#8b8e8c'); } return s; });

export function palauEsports(w) {
  const y = GROUND - w.base, up = v => y + v, p3 = ([u, v], h) => { const [x, z] = at(u, v); return [x, up(h), z]; };
  /** A sheet on the wall from a to b, whose top may slope. It looks away from the hall, or with `inward` towards it. */
  const hang = (a, b, sheet, lo, ha, hb = ha, run = 0, inward = false) => {
    const A = at(...a), B = at(...b), l = Math.hypot(B[0] - A[0], B[1] - A[1]), m = at(5, 0); if (l < .05) return run; let n = [(B[1] - A[1]) / l, -(B[0] - A[0]) / l];
    if (n[0] * ((A[0] + B[0]) / 2 - m[0]) + n[1] * ((A[1] + B[1]) / 2 - m[1]) < 0 !== inward) n = [-n[0], -n[1]];
    const s = sheet.W, right = n[1] * (B[0] - A[0]) - n[0] * (B[1] - A[1]) > 0 ? 1 : -1, q = [p3(a, lo), p3(b, lo), p3(b, hb), p3(a, ha)], uv = [[run / s, 0], [run / s - right * l / s, 0], [run / s - right * l / s, (hb - lo) / sheet.H], [run / s, (ha - lo) / sheet.H]];
    w.tri(sheet, right > 0 ? q : q.toReversed(), right > 0 ? uv : uv.toReversed(), [n[0], 0, n[1]]); return run - right * l;
  };
  const level = (pts, h, color, side = 1) => { // a face seen from above, or with side -1 from below; h gives its height at each point
    const q = pts.map((p, i) => p3(p, typeof h === 'function' ? h(p, i) : h)), [a, b, c] = [0, 1, 2].map(k => q[Math.floor(k * q.length / 3)]), e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n), turn = n[1] * side < 0; if (l < .01) return; n = n.map(v => v / l * (turn ? -1 : 1)); w.add(flat(turn ? q.reverse() : q, n, color)); };
  // the wall of stone with its band of glass, higher towards the two points beside the door
  const lift = u => u < 58 ? 0 : (u - 58) / 27 * 2.3; let run = 0, glass = 0;
  for (let i = 1; i < WALL.length; i++) { const a = WALL[i - 1], b = WALL[i]; run = hang(a, b, slabs(), -4, 9.4, 9.4, run); glass = hang(a, b, band(), 9.4, 14.4 + lift(a[0]), 14.4 + lift(b[0]), glass); }
  // the eave: a ring that leans inwards, from the drum to well beyond the wall
  const inner = RIM.map(([u, v]) => u < 52 ? [3.5 + (u - 5) / 69 * 57.5, v / 55 * 45] : [Math.min(63, 52 + (u - 52) * .4), Math.sign(v) * (u > 70 ? 11.5 : Math.max(11.5, drum(Math.min(60.5, 48 + (u - 52) * .7))))]);
  for (let i = 1; i < RIM.length; i++) { const q = [RIM[i - 1], RIM[i], inner[i], inner[i - 1]], h = d => (p, k) => (k < 2 ? 15.7 + lift(p[0]) : 14.9 + lift(p[0]) * .3) - d; for (const [d, s] of [[0, 1], [.35, -1]]) { const t = [[0, 1, 2], [0, 2, 3]]; for (const f of t) level(f.map(j => q[j]), (p, k) => h(d)(p, f[k]), s > 0 ? EAVE : '#a9a48c', s); }
    const [a, b] = q, A = at(...a), B = at(...b), F = front(...A, ...B), l = F.w; if (l > .05) { const n = [Math.sin(F.yaw), 0, Math.cos(F.yaw)], out = n[0] * (F.x - C[0]) + n[2] * (F.z - C[1]) > 0 ? 1 : -1, r = [p3(a, h(.35)(a, 0)), p3(b, h(.35)(b, 0)), p3(b, h(0)(b, 0)), p3(a, h(0)(a, 0))]; for (const k of [1, -1]) w.add(flat(k > 0 ? r : r.toReversed(), n.map(v => v * out), EAVE)); } }
  // the drum and its roof: seven teeth, each upright side with its lights looking back
  for (let i = 0; i < TEETH.length - 1; i++) {
    const [u0, hi, lo] = TEETH[i], u1 = TEETH[i + 1][0], top = u => hi + (lo - hi) * (u - u0) / (u1 - u0), U_ = Array.from({ length: 13 }, (_, k) => u0 + (u1 - u0) * k / 12);
    for (const s of [-1, 1]) { let r = 0; for (let k = 1; k < U_.length; k++) r = hang([U_[k - 1], s * drum(U_[k - 1])], [U_[k], s * drum(U_[k])], metal(), 13.5, top(U_[k - 1]), top(U_[k]), r); }
    level([...U_.map(u => [u, drum(u)]), ...U_.toReversed().map(u => [u, -drum(u)])].filter(([u, v], k, l) => !k || Math.hypot(u - l[k - 1][0], v - l[k - 1][1]) > .05), p => top(p[0]), ROOF);
    const below = i ? TEETH[i - 1][2] : 13.5; if (drum(u0) > .5) hang([u0, -drum(u0)], [u0, drum(u0)], i ? riser() : metal(), below, hi);
  }
  // the door between the two points, under a concrete roof on one round column
  for (const s of [-1, 1]) hang([63, s * 11.5], [85, s * 16.5], wedge[+(s < 0)](), -2, 14.9, 18, 0, true);
  hang([62.5, -11.5], [62.5, 11.5], doors(), -1, 11.6);
  const F = { x: at(67.5, 0)[0], z: at(67.5, 0)[1], yaw: Math.atan2(U[0], U[1]) }; w.put(F, [box(24.4, .5, 11, 0, 11.9, 0, '#b1ad9f')], y);
  w.add(rod(p3([71, 0], -2), p3([71, 0], 11.7), .35, DARK, .35, 14));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const u = 71 + k * 2.4, v = s * (13 + (u - 63) * .227 - 1.7); w.add(rod(p3([u, v], 3.4), p3([u, v], 13.5), .06, '#6d6f6d', .05, 6)); }
  // the side doors, each under a slab of its own
  for (const t of [.42, .95, 1.5]) for (const s of [-1, 1]) { const [u, v] = oval(65, 51, t), a = at(u, s * v), b = oval(65, 51, t + .01), e = at(b[0], s * b[1]); let G = front(...a, ...e); if (Math.sin(G.yaw) * (a[0] - C[0]) + Math.cos(G.yaw) * (a[1] - C[1]) < 0) G = { ...G, yaw: G.yaw + Math.PI }; w.put(G, [box(5, 3, .3, 0, 1.6, .1, DARK), box(6.5, .25, 5, 0, 3.6, 2.4, EAVE)], y); }
}

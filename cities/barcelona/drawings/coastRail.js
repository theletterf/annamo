import { Work, Sheet, THREE, box, drum, rod, tint, GLASS } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
import { hash } from '../../../src/shared/hash.js';
import { inTile } from './gorgSouthPlan.js';
import { BRIDGE, FROM, PLATFORMS, RAILS, SIDINGS, TO, WAYS, at, place, trainAt } from './coastRailPlan.js';
/* The coast railway through Sant Adrià and Badalona: ballast, sleepers and rails, the wires, the wall with its fence, two stations, the bridge
   over the Besòs, and a train each way. Where things lie is in coastRailPlan.js; the look is by eye after photographs, the train a commuter
   unit of five cars in white and orange without the operator's marks. */
const CONCRETE = '#b8b2a6', STEEL = '#9aa1a3', DARK = '#3a3e41', ORANGE = '#ee7a1e', CREAM = '#efeee6', STEP = 10;
const gravel = once(() => { const s = new Sheet(6, 6, 60).r(0, 0, 6, 6, '#8d857a'); for (let i = 0; i < 2600; i++) s.r(hash(i, 1) * 6, hash(i, 2) * 6, .09, .07, ['#6f675e', '#a59d92', '#7d756b', '#958779'][i % 4]); s.tall = true; return s; });
const dirt = once(() => { const s = new Sheet(6, 6, 50).r(0, 0, 6, 6, '#a89b85'); for (let i = 0; i < 1300; i++) s.r(hash(i, 3) * 6, hash(i, 4) * 6, .08 + hash(i, 5) * .12, .07, ['#8f836f', '#b8ab95', '#857d6d', '#7f8560'][i % 4]); s.tall = true; return s; });
const sleepers = once(() => { const s = new Sheet(3, 12, 60).r(0, 0, 3, 12, '#8d857a'); for (let i = 0; i < 1500; i++) s.r(hash(i, 6) * 3, hash(i, 7) * 12, .09, .07, ['#6f675e', '#a59d92', '#7a6656'][i % 3]); for (let y = .15; y < 12; y += .6) s.r(.2, y, 2.6, .26, '#b9b4a9').r(.2, y, 2.6, .05, 'rgba(30,24,18,.45)').r(.5, y, .26, .26, '#7d6b58').r(2.24, y, .26, .26, '#7d6b58'); s.tall = true; return s; });
const paving = once(() => { const s = new Sheet(4, 4, 60).r(0, 0, 4, 4, '#c2bdb2'); for (let x = 0; x < 4; x += .4) for (let y = 0; y < 4; y += .4) s.r(x, y, .39, .39, hash(x * 10, y * 10) < .5 ? '#bdb8ad' : '#c8c3b8'); s.tall = true; return s; });
const boards = once(() => { const s = new Sheet(5, 3, 60); for (let i = 0; i < 12; i++) s.r(0, i * .25, 5, .24, ['#6e6253', '#776a5a', '#665a4c'][i % 3]).r(0, i * .25 + .24, 5, .01, '#3d352c'); return s; });
const name = (t, red) => once(() => { const s = new Sheet(6, .8, 90).r(0, 0, 6, .8, red ? '#a8262c' : '#24485f'); s.text(t, 3, .4, .5, '#f4f4f0', '600 1px Helvetica, sans-serif', 5.6); return s; });
const NAMES = [name('Sant Adrià de Besòs'), name('Badalona', true)];
/** Four corners on a sheet, turned the way they face. */
function quad(w, sheet, p, uv, n) {
  const [a, b, c] = p, u = b.map((v, i) => v - a[i]), v = c.map((q, i) => q - a[i]), k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  k < 0 ? w.tri(sheet, p.toReversed(), uv.toReversed(), n) : w.tri(sheet, p, uv, n);
}
const offset = (l, s) => { for (let i = 1; i < l.length; i++) if (s >= l[i - 1][0] && s <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (s - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return null; };
/** The edges of the ballast at `s`. */
const bed = s => { const [, b] = at(s), o = SIDINGS.map(l => offset(l, s)).filter(v => v !== null); return [Math.min(b, ...o) - 2.2, Math.max(0, ...o) + 2.2]; };
const on = (o, y, F) => [F.x - F.dz * o, y, F.z + F.dx * o], axis = F => ({ x: F.x, z: F.z, yaw: -Math.atan2(F.dz, F.dx) }), way = s => WAYS.find(q => Math.abs(q - s) < STEP / 2);
/** The green steel over the river, from bank to bank: three lattice girders of 5 m panels and the bars that brace them overhead, well over the
    wires. `a`, `b`: its outer sides; `y(x)`: the height of the rails x metres along. */
const GREEN = 1540, PAINT = '#3f7a6c', HIGH = 7.3, PANEL = 5;
function girders(w, F, a, b, y, long) {
  const n = Math.round(long / PANEL), x = i => -long / 2 + i * long / n, bar = (p, q, r) => rod(p, q, r, PAINT, r, 4);
  for (const o of [a, (a + b) / 2, b]) for (let i = 0; i < n; i++) { const p = x(i), q = x(i + 1), Y = y(p), E = y(q), [lo, hi] = i % 2 ? [[p, Y - .3, o], [q, E + HIGH, o]] : [[p, Y + HIGH, o], [q, E - .3, o]];
    w.put(F, [bar([p, Y - .3, o], [q, E - .3, o], .2), bar([p, Y + HIGH, o], [q, E + HIGH, o], .2), bar([p, Y - .3, o], [p, Y + HIGH, o], .1), bar(lo, hi, .1), bar([p, Y + 3.4, o], [q, E + 3.4, o], .06)]); }
  for (let i = 0; i < n; i++) { const p = x(i), q = x(i + 1), Y = y(p) + HIGH; w.put(F, [bar([p, Y, a], [p, Y, b], .09), bar([p, Y, a], [q, Y, (a + b) / 2], .05), bar([p, Y, b], [q, Y, (a + b) / 2], .05)]); }
}
/** A tile of it. `t.solid` gets the fences. */
export function railway(g, t, ground) {
  const w = new Work([], 0), UP = [0, 1, 0], mine = F => inTile(t, F.x, F.z);
  /** A ribbon from s to e between two offsets, each with a height at either end. */
  const strip = (sheet, s, e, S, E, [a, A], [b, B], ya, yb, Ya, Yb, W, H) => quad(w, sheet, [on(a, ya, S), on(A, Ya, E), on(B, Yb, E), on(b, yb, S)], [[0, s / H], [0, e / H], [(B - A) / W, e / H], [(b - a) / W, s / H]], UP);
  for (let s = FROM; s < TO; s += STEP) {
    const e = Math.min(TO, s + STEP), m = (s + e) / 2, M = place(m); if (!mine(M)) continue;
    const S = place(s), E = place(e), p = at(s), q = at(e), y = p[0], Y = q[0], [l, h] = bed(s), [L, H] = bed(e), wet = m > BRIDGE[0] && m < BRIDGE[1], F = axis(M), long = e - s, mid = (y + Y) / 2, tilt = Math.atan2(Y - y, long);
    const beam = (o, up, wide, high, c) => box(long, high, wide, 0, 0, 0, c).rotateZ(tilt).translate(0, mid + up, o);
    strip(gravel(), s, e, S, E, [l, L], [h, H], y - .17, y - .17, Y - .17, Y - .17, 6, 6);
    if (wet) { // the bridge: a deck on two girders, with a footboard and railing
      w.put(F, [beam(l - .5, -.55, 1.1, .8, CONCRETE), beam(h + .5, -.55, 1.1, .8, CONCRETE), beam((l + h) / 2, -.75, h - l, .5, '#96918a'), beam(l + 1.2, -1.5, .7, 1.4, '#a39d92'), beam(h - 1.2, -1.5, .7, 1.4, '#a39d92')]);
      for (const o of [l - .95, h + .95]) w.put(F, [beam(o, .85, .06, .06, STEEL), beam(o, .4, .04, .04, STEEL), ...[-3.75, -1.25, 1.25, 3.75].map(x => box(.06, 1, .06, x, mid + .35, o, STEEL))]);
      if (m < GREEN) girders(w, F, l - .3, h + .3, x => mid + x / long * (Y - y), long);
      if (Math.round((s - BRIDGE[0]) / STEP) % 3 === 1) w.put(F, [box(1.4, mid + .8, h - l - .6, 0, (mid - 2.2) / 2 - .4, (l + h) / 2, '#a9a398'), box(2, .5, h - l, 0, mid - 2.35, (l + h) / 2, CONCRETE)]);
    } else for (const [i, a, A, side] of [[2, l, L, -1], [3, h, H, 1]]) {
      strip(gravel(), s, e, S, E, [a, A], [a + side * .7, A + side * .7], y - .17, y - .6, Y - .17, Y - .6, 6, 6);
      const c = [a + side * .25, A + side * .25], f = [p[i], q[i]].map((v, k) => side * Math.max(side * v, side * c[k] + .4)); // earth from the ballast to the fence
      const cuts = Array.from({ length: 4 }, (_, k) => [c[0] + (f[0] - c[0]) * k / 3, c[1] + (f[1] - c[1]) * k / 3]), hi = (o, F) => { const [x, , z] = on(o, 0, F); return ground(x, z) + .05; };
      for (let k = 1; k < 4; k++) strip(dirt(), s, e, S, E, cuts[k - 1], cuts[k], hi(cuts[k - 1][0], S), hi(cuts[k][0], S), hi(cuts[k - 1][1], E), hi(cuts[k][1], E), 6, 6);
      if (side > 0 ? m > 2480 && m < 2960 : m > 4600 && m < 4650) continue; // the slats along the avenue, or the station, stand here already
      const gap = way(m), ends = gap === undefined ? [[0, 1]] : [[0, Math.max(0, (gap - 2.5 - s) / long)], [Math.min(1, (gap + 2.5 - s) / long), 1]];
      for (const [u, v] of ends) { if (v - u < .03) continue;
        const P = k => { const G = place(s + long * k); return on(f[0] + (f[1] - f[0]) * k, 0, G); }, a = P(u), b = P(v), len = Math.hypot(b[0] - a[0], b[2] - a[2]), Q = { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, yaw: -Math.atan2(b[2] - a[2], b[0] - a[0]) }, base = Math.min(ground(a[0], a[2]), ground(b[0], b[2])), n = Math.max(1, Math.round(len / 2.5));
        w.put(Q, [box(len, 1, .22, 0, .3, 0, CONCRETE), box(len, .08, .3, 0, .83, 0, '#c9c4b9'), ...[1.25, 1.65, 2.05].map(k => box(len, .035, .035, 0, k, 0, '#5f7a68')), ...Array.from({ length: n }, (_, k) => box(.06, 1.3, .06, -len / 2 + (k + .5) * len / n, 1.45, 0, '#5f7a68'))], base);
        t.solid.push([a[0], a[2], b[0], b[2]]); }
    }
    // the tracks
    for (const [k, o, O] of [[0, 0, 0], [1, p[1], q[1]], ...SIDINGS.map((r, i) => [i + 2, offset(r, s), offset(r, e)])]) {
      if (o === null || O === null) continue; const up = .012 + k * .004, turn = Math.atan2(O - o, long);
      strip(sleepers(), s, e, S, E, [o - 1.5, O - 1.5], [o + 1.5, O + 1.5], y - .17 + up, y - .17 + up, Y - .17 + up, Y - .17 + up, 3, 12);
      for (const r of [-.87, .87]) w.put(F, [box(long + .1, .15, .08, 0, 0, 0, '#6f5444').rotateY(-turn).rotateZ(tilt).translate(0, mid - .085, (o + O) / 2 + r), box(long + .1, .02, .06, 0, 0, 0, '#cfd3d4').rotateY(-turn).rotateZ(tilt).translate(0, mid, (o + O) / 2 + r)]);
    }
    const gap = way(m); if (gap !== undefined) { const G = place(gap), v = at(gap), d = axis(G), put = (a, b, ya, yb) => quad(w, boards(), [[-2.5, a], [2.5, a], [2.5, b], [-2.5, b]].map(([x, o], i) => { const c = Math.cos(d.yaw), k = Math.sin(d.yaw); return [G.x + x * c + o * k, i < 2 ? ya : yb, G.z - x * k + o * c]; }), [[0, a / 3], [1, a / 3], [1, b / 3], [0, b / 3]], UP), low = o => { const [x, , z] = on(o, 0, G); return ground(x, z) + .07; }, [a, b] = bed(gap);
      put(v[2] - .5, a, low(v[2] - .5), v[0] - .03); put(a, b, v[0] - .03, v[0] - .03); put(b, v[3] + .5, v[0] - .03, low(v[3] + .5)); }
  }
  // masts every 50 m, an arm over each track, and the wires
  for (let s = FROM; s <= TO; s += 50) {
    const F = place(s); if (!mine(F)) continue; const [y, b] = at(s), A = axis(F), e = Math.min(TO, s + 50), N = place(e), Y = at(e);
    for (const [o, O, side] of [[0, 0, 1], [b, Y[1], -1]]) {
      const m = o + side * 2.9; w.put(A, [box(.24, 8, .24, 0, 3.4, m, STEEL), box(.6, .5, .6, 0, -.1, m, CONCRETE), rod([0, 6.1, m], [0, 6.75, o - side * .1], .045, STEEL, .04, 5), rod([0, 7.1, m], [0, 6.75, o - side * .1], .03, STEEL, .03, 4), rod([0, 5.95, m], [0, 5.55, o], .035, STEEL, .03, 4), drum(.09, .09, .3, 0, 5.95, m - side * .35, '#6b4a3a', 6)], y);
      if (e > s) { const sag = k => 6.75 - 3.2 * k * (1 - k), pt = (k, h) => { const a = on(o, 0, F), c = on(O, 0, N); return [a[0] + (c[0] - a[0]) * k, y + (Y[0] - y) * k + h, a[2] + (c[2] - a[2]) * k]; }; w.add(rod(pt(0, 5.5), pt(1, 5.5), .013, DARK, .013, 3)); for (let k = 0; k < 4; k++) { w.add(rod(pt(k / 4, sag(k / 4)), pt((k + 1) / 4, sag((k + 1) / 4)), .013, DARK, .013, 3)); if (k) w.add(rod(pt(k / 4, sag(k / 4)), pt(k / 4, 5.5), .008, DARK, .008, 3)); } }
    }
  }
  PLATFORMS.forEach((d, i) => {
    const base = s => d.track ? at(s)[1] : 0, sign = d.roof && NAMES[i >> 1](), old = i > 1, skip = d.out ?? 0;
    for (let s = d.from; s < d.to; s += STEP) {
      const e = Math.min(d.to, s + STEP), M = place((s + e) / 2); if (!mine(M)) continue; const S = place(s), E = place(e), y = at(s)[0] + .68, Y = at(e)[0] + .68, a = base(s) + d.side * (1.68 + skip), A = base(e) + d.side * (1.68 + skip), b = a + d.side * d.wide, B = A + d.side * d.wide, F = axis(M), mid = (y + Y) / 2, len = e - s, c = (a + A) / 2, f = (b + B) / 2;
      strip(paving(), s, e, S, E, [a, A], [b, B], y, y, Y, Y, 4, 4); strip(dirt(), s, e, S, E, [a, A], [a + d.side * .1, A + d.side * .1], y + .01, y + .01, Y + .01, Y + .01, 6, 6);
      w.put(F, [box(len + .1, 1.5, .2, 0, mid - .77, c + d.side * .12, CONCRETE), box(len + .1, 1.5, .2, 0, mid - .77, f - d.side * .1, CONCRETE), ...skip ? [] : [box(len, .015, .1, 0, mid + .012, c + d.side * .75, '#f0d23c')]]);
      if (s === d.from || e === d.to) w.put(F, [box(.2, 1.5, d.wide, (s === d.from ? -1 : 1) * (len / 2 - .1), mid - .77, (c + f) / 2, CONCRETE)]);
      const n = (s - d.from) / STEP, o = (c + f) / 2, roof = d.roof && s >= d.roof[0] && e <= d.roof[1], top = old ? '#8f8a84' : '#e3e1da', rim = old ? '#54565a' : '#8b9296';
      if (roof) { w.put(F, [box(len + .02, .16, d.wide - .3, 0, mid + 3.45, o, top), box(len + .02, .32, .1, 0, mid + 3.4, c + d.side * .2, rim), box(len + .02, .32, .1, 0, mid + 3.4, f - d.side * .2, rim)]); if (n % 2 === 0) w.put(F, [box(.22, 3.4, .22, 0, mid + 1.7, o + d.side * .5, old ? '#45484b' : STEEL), box(.12, .22, d.wide - .4, 0, mid + 3.26, o, rim), box(1.8, .06, .45, 3, mid + .46, o + d.side * .7, '#6d4b35'), box(1.8, .4, .05, 3, mid + .78, o + d.side * .92, '#6d4b35'), box(1.5, .45, .3, 3, mid + .22, o + d.side * .7, DARK)]); }
      if (sign && n % 5 === 2) for (const turn of [0, Math.PI]) w.hang({ ...F, x: F.x - M.dz * (f - d.side * .25), z: F.z + M.dx * (f - d.side * .25), yaw: F.yaw + turn }, sign, -2, 2, mid + 2.15, mid + 2.68, .04);
      if (sign && n % 5 === 2) w.put(F, [-1.6, 1.6].map(x => box(.07, 2.7, .05, x, mid + 1.35, f - d.side * .25, STEEL)));
    }
    const P = [d.from, (d.from + d.to) / 2, d.to].flatMap(s => { const F = place(s), a = base(s) + d.side * (1.68 + skip); return [on(a, 0, F), on(a + d.side * d.wide, 0, F)]; });
    for (const [a, b] of [[0, 2], [2, 4], [1, 3], [3, 5], [0, 1], [4, 5]]) if (inTile(t, (P[a][0] + P[b][0]) / 2, (P[a][2] + P[b][2]) / 2)) t.solid.push([P[a][0], P[a][2], P[b][0], P[b][2]]);
  });
  w.done(g);
}

// ---- the train. A car runs along x, its middle at 0, on the rails at y 0
const CARS = [21.6, 18, 18, 18, 21.6], NOSE = 4.4, LONG = CARS.reduce((a, b) => a + b), HALF = [[1.40, .42], [1.47, .60], [1.47, 2.95], [1.40, 3.32], [1.20, 3.60], [.80, 3.78], [0, 3.86]];
const flank = (L, cab) => once(() => { const s = new Sheet(L, 3, 95).r(0, 0, L, 3, CREAM).r(0, 0, L, .3, '#7e8386'), end = cab ? L - 2.2 : L - .5, doors = cab ? [3.4, 11.2] : [3.6, 12.9], y = v => v - .55; s.r(.5, y(1.7), end - .5, 1.06, '#23282c').r(.55, y(1.78), end - .6, .92, GLASS).r(.5, y(1.66), end - .5, .05, '#6a2a62');
  for (let x = 1.9; x < end; x += 1.7) s.r(x, y(1.78), .07, .92, '#23282c');
  for (const x of doors) { s.r(x - .64, y(.74), 2.6, 2.1, ORANGE).r(x - .04, y(.74), 1.38, 2.1, '#3a4146'); for (const d of [0, .67]) s.r(x + d, y(.78), .63, 2, ORANGE).r(x + d + .1, y(1.7), .43, .96, GLASS); }
  if (cab) s.r(L - 1.6, y(.78), .85, 2.1, '#5d6468').r(L - 1.57, y(.78), .79, 2.07, '#d9d8d0').r(L - 1.45, y(1.75), .55, .9, GLASS); return s; });
const FLANK = [flank(17.2, true), flank(18, false)];
const face = once(() => { const s = new Sheet(3, 3.7, 150).r(0, 0, 3, 3.7, CREAM), g = s.g, oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }; oval(1.5, 2.32, 1.36, 1.5, ORANGE); s.r(.85, .48, 1.3, 1, ORANGE); oval(1.5, 2.42, 1.13, 1.24, '#15191d'); oval(1.5, 2.42, 1.02, .82, GLASS); s.r(0, 0, 3, .22, '#3f464b').r(1.1, .3, .8, .18, '#26292c').r(.95, 1.36, 1.1, .2, '#0d0f11'); for (const e of [-1, 1]) { oval(1.5 + e * 1.06, 1.42, .16, .1, '#fffdf2'); oval(1.5 + e * .9, 1.2, .09, .07, '#c9342a'); } s.text('R1 MATARÓ', 1.5, 1.46, .17, '#ff9a2e', '700 1px monospace', 1.05); return s; });
function car(L, cab, bow) {
  const g = new THREE.Group(), w = new Work([], 0), x0 = -L / 2 + .12, x1 = cab ? L / 2 - NOSE : L / 2 - .12, m = (x0 + x1) / 2, l = x1 - x0, P = [], K = (c, ...a) => P.push(box(...a, c)), sheet = FLANK[cab ? 0 : 1]();
  for (const e of [1, -1]) for (let i = 1; i < HALF.length; i++) {
    const [a, y] = HALF[i - 1], [b, Y] = HALF[i], k = Math.hypot(Y - y, a - b), n = [0, (a - b) / k, e * (Y - y) / k], q = [[x0, y, a * e], [x1, y, a * e], [x1, Y, b * e], [x0, Y, b * e]], v = h => Math.max(.004, Math.min(.996, (h - .55) / 3));
    if (i < 4) quad(w, sheet, q, [[0, v(y)], [1, v(y)], [1, v(Y)], [0, v(Y)]], n); else { const s = new THREE.BufferGeometry(), up = e > 0 ? [0, 1, 2, 0, 2, 3] : [1, 0, 3, 1, 3, 2]; s.setAttribute('position', new THREE.Float32BufferAttribute(up.flatMap(j => q[j]), 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2)); s.computeVertexNormals(); P.push(tint(s, '#80868a')); }
  }
  for (const x of cab ? [-L / 2] : [-L / 2, L / 2]) K(DARK, .5, 3.1, 2.6, x, 2.1, 0); for (const e of [-1, 1]) K('#6f757a', l - 1.6, .42, .1, m, 3.9, e * .92); for (let i = 0; i < 3; i++) K('#8f9599', l * .2, .34, 1.4, x0 + l * (.2 + i * .3), 3.98, 0);
  for (const bx of [x0 + 1.3, x1 - 1]) { K('#2a2d30', 3, .35, 2.2, bx, .55, 0); for (const v of [-1.1, 1.1]) for (const e of [-1, 1]) P.push(tint(new THREE.CylinderGeometry(.44, .44, .12, 14).rotateX(Math.PI / 2).translate(bx + v, .44, e * .87), '#5a5147')); } K(DARK, l - 6.5, .4, 2.3, m, .42, 0);
  if (bow) { K('#5b6064', 2.2, .1, 1.5, m, 4.06, 0); for (const e of [-.5, .5]) P.push(rod([m - 1, 4.12, e], [m + .9, 4.75, e * .4], .03, '#a5342b', .03, 5), rod([m + .9, 4.75, e * .4], [m - .3, 5.45, e * .9], .03, '#a5342b', .03, 5)); P.push(rod([m - .3, 5.47, -.95], [m - .3, 5.47, .95], .045, '#a5342b', .045, 5)); }
  if (cab) { // the nose: a rounded plan that draws back with the height
    const F = [[.42, 3.9], [.62, 4.25], [1.05, 4.38], [1.35, 4.3], [1.8, 3.95], [2.4, 3.3], [3, 2.55], [3.5, 1.8], [3.86, .9]], along = (T, y, a, b) => { let i = 1; while (i < T.length - 1 && y > T[i][a]) i++; const p = T[i - 1], q = T[i]; return p[b] + (q[b] - p[b]) * Math.min(1, (y - p[a]) / (q[a] - p[a])); };
    const at = (i, j) => { const y = .42 + 3.44 * j / 16, t = -Math.PI / 2 + Math.PI * i / 22, z = Math.max(.02, along(HALF, y, 1, 0)) * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** .62; return [x1 + along(F, y, 0, 1) * Math.max(0, Math.cos(t)) ** .78, y, z]; }, uv = ([, y, z]) => [.5 - z / 3, (y - .3) / 3.7];
    for (let i = 0; i < 22; i++) for (let j = 0; j < 16; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], a = q[2].map((v, k) => v - q[0][k]), b = q[3].map((v, k) => v - q[1][k]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const k = Math.hypot(...n) || 1, e = n[0] * (q[0][0] - x1 + .3) + n[2] * q[0][2] < 0 ? -1 : 1; quad(w, face(), q, q.map(uv), n.map(v => v / k * e)); }
  }
  w.add(...P); w.done(g); return g;
}
let trains = [];
/** Puts up a train for each way; they stand hidden until `run`. */
export function rolling(scene) { trains = [1, -1].map(dir => { const cars = CARS.map((L, i) => { const g = car(L, i === 0 || i === 4, i === 1 || i === 3); g.visible = false; g.userData.loose = true; scene.add(g); return g; }); return { dir, cars }; }); }
/** Moves them; `t` in seconds, `gone`: none runs. */
export function run(t, gone = false) {
  for (const { dir, cars } of trains) {
    const s = gone ? null : trainAt(t, dir); let q = s === null ? 0 : s + dir * LONG / 2;
    cars.forEach((g, i) => {
      const L = CARS[i], a = q - dir * L * .2, b = q - dir * L * .8, m = q - dir * L / 2; q -= dir * L; g.visible = s !== null && m > FROM + L / 2 && m < TO - L / 2; if (!g.visible) return;
      const [A, B] = [a, b].map(v => { const p = at(v); return on(dir > 0 ? 0 : p[1], p[0], place(v)); }), dx = A[0] - B[0], dz = A[2] - B[2], turned = i === 4;
      g.position.set((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2); g.rotation.order = 'YZX'; g.rotation.set(0, Math.atan2(-dz, dx) + (turned ? Math.PI : 0), Math.atan2(A[1] - B[1], Math.hypot(dx, dz)) * (turned ? -1 : 1)); g.updateMatrixWorld(true);
    });
  }
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { tiles: RAILS, street: (g, t, at) => railway(g, t, at.street), skyline: rolling, moving: run };

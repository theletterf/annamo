import * as THREE from 'three';
import { inside, bounds, crossings } from './ring.js';
import { listAt } from './lists.js';
import { reader } from './steps.js';
/* The lie of the land. Heights stand on a grid 16 m apart, and between them the ground is flat triangles, cut along x-z. Whatever lies on
   the ground is cut along the same lines, so that street, pavement and paint always share one surface.
   Along the sea and in the bed of a river the ground lies on two levels (tools/passes/seafront.py, tools/passes/river.py): below the wall counts a grid of its own, `under`. The squares the wall
   runs through are cut along it, and each piece belongs to one side.
   Both are kept in whole decimetres, as the files have them, and `under` only where the two grounds differ: they cover the whole city. */
export const G = 16, TILE = 400;
/** Whether anything of tile t lies within `reach` of a place, measured along the axes. */
export const reaches = (t, { x, z }, reach) => Math.abs(t.ox + TILE / 2 - x) <= TILE / 2 + reach && Math.abs(t.oz + TILE / 2 - z) <= TILE / 2 + reach;
/* The grid is kept in blocks of 16 x 16, and only those a square of the map lies on or near: a city is no rectangle, and a phone should not
   carry the country round it. `blocks` says where each begins in `h`, or -1. `zone` has a block of its own only where the ground has two levels. */
const SIDE = 16, NEAR = 8; // points along a block, and round a square
export const land = {
  rings: [], h: null, nx: 0, nz: 0, x0: 0, z0: 0, wide: 0, blocks: null, zone: null, past: null,
  /** `tiles`: the squares of the map, where the file has the ground only round those. */
  load({ nx, nz, x0, z0, dry = [], d }, tiles = null) {
    const wide = Math.ceil(nx / SIDE), blocks = new Int32Array(wide * Math.ceil(nz / SIDE));
    Object.assign(this, { nx, nz, x0, z0, dry, wide, blocks });
    const n = mark(this, tiles), h = this.h = new Int16Array(n * SIDE * SIDE), next = reader(d, nx);
    for (let j = 0, first = 0; j < nz; j++) for (let i = 0, v = first; i < nx; i++) {
      v += next(); if (!i) first = v;
      const b = blocks[(j >> 4) * wide + (i >> 4)];
      if (b >= 0) h[b + (j & 15) * SIDE + (i & 15)] = v;
    }
  },
  /** A point of the grid by its number, in decimetres. */
  at(k) { const i = k % this.nx, j = (k - i) / this.nx, b = this.blocks[(j >> 4) * this.wide + (i >> 4)]; return b < 0 ? 0 : this.h[b + (j & 15) * SIDE + (i & 15)]; },
  put(k, v) { const i = k % this.nx, j = (k - i) / this.nx, b = this.blocks[(j >> 4) * this.wide + (i >> 4)]; if (b >= 0) this.h[b + (j & 15) * SIDE + (i & 15)] = v; },
  /** On which level the cell with that number lies: 0 above, 1 below, 2 on the wall between. */
  level(k) { const i = k % this.nx, j = (k - i) / this.nx, z = this.zone[(j >> 4) * this.wide + (i >> 4)]; return z ? z[(j & 15) * SIDE + (i & 15)] : 0; },
  mark(k, v) { const i = k % this.nx, j = (k - i) / this.nx; (this.zone[(j >> 4) * this.wide + (i >> 4)] ??= new Uint8Array(SIDE * SIDE))[(j & 15) * SIDE + (i & 15)] = v; },
  /** The two grounds there, one call for each place: `line` is the wall, `ring` holds what lies below it, `up` and `low` the heights that differ. */
  split({ line, ring, up, low }) {
    const u = this.under ??= new Map(), at = this.nx; this.zone ??= Array(this.blocks.length).fill(null);
    for (const [k, v] of up) { if (!u.has(k)) u.set(k, this.at(k)); this.put(k, v); } for (const [k, v] of low) u.set(k, v);
    this.rings.push(ring); this.wall ??= new Map(); const cell = (i, j) => (j - this.z0) * at + i - this.x0;
    const [a, c, b, d] = bounds(ring);
    // a row of squares at a time: a long river has thousands of corners, too many to go through for each square
    for (let j = Math.floor(c / G); j * G < d; j++) {
      const past = crossings(ring, (j + .5) * G);
      for (let n = 0; n + 1 < past.length; n += 2) for (let i = Math.max(Math.floor(a / G), Math.ceil(past[n] / G - .5)); (i + .5) * G < past[n + 1]; i++) this.mark(cell(i, j), 1);
    }
    // where the outline passes, a point has to be looked at by itself; only the wall itself is a fold of the ground
    for (let i = 0, n = ring.length; i < n; i += 2) { const x0 = ring[i], z0 = ring[i + 1], x1 = ring[(i + 2) % n], z1 = ring[(i + 3) % n], m = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 4); for (let k = 0; k <= m; k++) this.mark(cell(Math.floor((x0 + (x1 - x0) * k / m) / G), Math.floor((z0 + (z1 - z0) * k / m) / G)), 2); }
    for (let i = 0; i + 1 < line.length; i++) { if (!line[i] || !line[i + 1]) continue; /* null: the wall ends, and another begins */ const [x0, z0] = line[i], [x1, z1] = line[i + 1], l = Math.hypot(x1 - x0, z1 - z0), s = [(z1 - z0) / l, -(x1 - x0) / l]; s.push(x0 * s[0] + z0 * s[1], x0, z0, x1, z1); const m = Math.ceil(l * 4); for (let k = 0; k <= m; k++) { const q = cell(Math.floor((x0 + (x1 - x0) * k / m) / G), Math.floor((z0 + (z1 - z0) * k / m) / G)), r = listAt(this.wall, q); if (!r.includes(s)) r.push(s); } }
  },
  /** The ground of one square and a little round it, for the worker: what `take` makes a land of again. The rings go there by themselves. */
  piece(ox, oz, margin = 2) {
    const i0 = Math.floor(ox / G) - margin, j0 = Math.floor(oz / G) - margin, n = TILE / G + 2 * margin + 1, h = new Int16Array(n * n), out = { h, n, x0: i0, z0: j0 };
    const own = (i, j) => (j + j0 - this.z0) * this.nx + i + i0 - this.x0, inside = (i, j) => i + i0 >= this.x0 && j + j0 >= this.z0 && i + i0 - this.x0 < this.nx && j + j0 - this.z0 < this.nz;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!inside(i, j)) continue;
      const k = own(i, j), q = j * n + i; h[q] = this.at(k);
      const level = this.zone ? this.level(k) : 0, low = this.under?.get(k), wall = level === 2 && this.wall.get(k);
      if (level) (out.zone ??= new Uint8Array(n * n))[q] = level;
      if (low !== undefined) (out.under ??= new Map()).set(q, low);
      if (wall) (out.wall ??= new Map()).set(q, wall);
    }
    return out;
  },
  take({ h, n, x0, z0, zone, under, wall }) {
    this.load({ nx: n, nz: n, x0, z0, d: new Uint8Array(n * n) });
    for (let k = 0; k < h.length; k++) this.put(k, h[k]);
    this.zone = zone ? Array(this.blocks.length).fill(null) : null; zone?.forEach((v, k) => { if (v) this.mark(k, v); });
    this.under = under ?? new Map(); this.wall = wall ?? new Map();
  }
};
/** Gives a place in `h` to every block that is needed, and says how many there are. */
function mark({ nx, nz, x0, z0, wide, blocks }, tiles) {
  blocks.fill(tiles ? -1 : 0);
  for (const [a, b] of tiles ?? []) {
    const from = (t, o) => Math.max(0, Math.floor(t * TILE / G) - o - NEAR) >> 4, to = (t, o, n) => Math.min(n - 1, Math.ceil((t + 1) * TILE / G) - o + NEAR) >> 4;
    for (let j = from(b, z0); j <= to(b, z0, nz); j++) for (let i = from(a, x0); i <= to(a, x0, nx); i++) blocks[j * wide + i] = 0;
  }
  let n = 0;
  for (let k = 0; k < blocks.length; k++) if (blocks[k] === 0) blocks[k] = n++ * SIDE * SIDE;
  return n;
}
const below = (x, z) => land.rings.some(r => inside(r, x, z));
const cellOf = (x, z) => (Math.floor(z / G) - land.z0) * land.nx + Math.floor(x / G) - land.x0;
/** 0 off the grid as well: nothing is known of two levels there. */
const levelAt = (x, z) => { const i = Math.floor(x / G) - land.x0, j = Math.floor(z / G) - land.z0; return i < 0 || j < 0 || i >= land.nx || j >= land.nz ? 0 : land.level(j * land.nx + i); };
/** Does this place lie below the wall along the sea? */
export function lower(x, z) { const k = land.zone ? levelAt(x, z) : 0; return k === 1 || k === 2 && below(x, z); }
/** Height of the bare ground. `side` says which of the two grounds is meant, for a point on the wall between them. */
export function H(x, z, side) {
  const X = x, Z = z;
  x = x / G - land.x0; z = z / G - land.z0; const i = x < 0 ? 0 : x > land.nx - 2 ? land.nx - 2 : x | 0, j = z < 0 ? 0 : z > land.nz - 2 ? land.nz - 2 : z | 0, a = Math.min(1, Math.max(0, x - i)), b = Math.min(1, Math.max(0, z - j)), k = j * land.nx + i, corner = a >= b ? k + 1 : k + land.nx;
  const from = land.blocks[(j >> 4) * land.wide + (i >> 4)]; if (from < 0) return land.past ? land.past(X, Z) : 0;
  let p, q, t;
  if ((i & 15) < 15 && (j & 15) < 15) { const h = land.h, o = from + (j & 15) * SIDE + (i & 15); p = h[o]; q = h[a >= b ? o + 1 : o + SIDE]; t = h[o + SIDE + 1]; }
  else { p = land.at(k); q = land.at(corner); t = land.at(k + land.nx + 1); }
  if (land.zone && (side ?? lower(X, Z))) { const u = land.under; p = u.get(k) ?? p; q = u.get(corner) ?? q; t = u.get(k + land.nx + 1) ?? t; }
  return (a >= b ? p + a * (q - p) + b * (t - q) : p + b * (q - p) + a * (t - q)) / 10;
}
/** What is left and right of the line a·x + b·z = c, both in the order they came. */
function cut(P, a, b, c) {
  const L = [], R = [], n = P.length; let x0 = P[n - 2], z0 = P[n - 1], d0 = a * x0 + b * z0 - c;
  for (let i = 0; i < n; i += 2) { const x = P[i], z = P[i + 1], d = a * x + b * z - c; if ((d0 < -1e-6 && d > 1e-6) || (d0 > 1e-6 && d < -1e-6)) { const t = d0 / (d0 - d), X = x0 + (x - x0) * t, Z = z0 + (z - z0) * t; L.push(X, Z); R.push(X, Z); } if (d <= 1e-6) L.push(x, z); if (d >= -1e-6) R.push(x, z); x0 = x; z0 = z; d0 = d; }
  return [L, R];
}
/** A surface laid on the ground of one tile; coordinates count from the tile's corner. */
export class Drape {
  p = []; i = []; low = [];
  constructor(ox, oz) { this.ox = ox; this.oz = oz; }
  /** A piece of one square; where the wall along the sea passes, it falls apart along it. */
  emit(P, off) {
    if (P.length < 6) return; let x = 0, z = 0; const n = P.length / 2; for (let i = 0; i < P.length; i += 2) { x += P[i] / n; z += P[i + 1] / n; } x += this.ox; z += this.oz;
    const walls = land.zone && levelAt(x, z) === 2 && land.wall.get(cellOf(x, z)); if (!walls) return this.lay(P, off, lower(x, z));
    let l = [P]; for (const [a, b, c] of walls) l = l.flatMap(r => r.length < 6 ? [] : cut(r, a, b, c - a * this.ox - b * this.oz));
    for (const r of l) if (r.length > 5) { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } this.lay(r, off, lower(x * 2 / r.length + this.ox, z * 2 / r.length + this.oz)); }
  }
  lay(P, off, low) { const n = P.length / 2, k = this.p.length / 3; for (let i = 0; i < P.length; i += 2) { this.p.push(P[i], H(P[i] + this.ox, P[i + 1] + this.oz, low) + off, P[i + 1]); this.low.push(low); } for (let i = 1; i < n - 1; i++) this.i.push(k, k + i, k + i + 1); }
  cell(P, i, j, off) { let lo = 1e9, hi = -1e9; const c = (i - j) * G; for (let k = 0; k < P.length; k += 2) { const d = P[k] - P[k + 1] - c; if (d < lo) lo = d; if (d > hi) hi = d; } if (hi < 1e-6 || lo > -1e-6) return this.emit(P, off); const [L, R] = cut(P, 1, -1, c); this.emit(L, off); this.emit(R, off); }
  convex(P, off) {
    let a = 1e9, b = -1e9; for (let k = 0; k < P.length; k += 2) { if (P[k] < a) a = P[k]; if (P[k] > b) b = P[k]; }
    const i0 = Math.floor(a / G + 1e-7), i1 = Math.max(i0, Math.ceil(b / G - 1e-7) - 1); let rest = P;
    for (let i = i0; i <= i1; i++) { let col = rest; if (i < i1) [col, rest] = cut(rest, 1, 0, (i + 1) * G); if (col.length < 6) continue; let c = 1e9, d = -1e9; for (let k = 1; k < col.length; k += 2) { if (col[k] < c) c = col[k]; if (col[k] > d) d = col[k]; } const j0 = Math.floor(c / G + 1e-7), j1 = Math.max(j0, Math.ceil(d / G - 1e-7) - 1); let r2 = col; for (let j = j0; j <= j1; j++) { let q = r2; if (j < j1) [q, r2] = cut(r2, 0, 1, (j + 1) * G); if (q.length > 5) this.cell(q, i, j, off); } }
  }
  poly(rings, off) { const V = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; }, o = V(rings[0]), h = rings.slice(1).map(V), t = THREE.ShapeUtils.triangulateShape(o, h), all = [o, ...h].flat(); for (const [a, b, c] of t) { const A = all[a], B = all[b], C = all[c], s = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); if (Math.abs(s) < 1e-6) continue; this.convex(s < 0 ? [A.x, A.y, B.x, B.y, C.x, C.y] : [A.x, A.y, C.x, C.y, B.x, B.y], off); } }
  square(off) { for (let i = 0; i < TILE / G; i++) for (let j = 0; j < TILE / G; j++) { const a = i * G, b = a + G, c = j * G, d = c + G; this.emit([a, c, b, d, b, c], off); this.emit([a, c, a, d, b, d], off); } }
  geo() { const g = new THREE.BufferGeometry(), n = this.p.length / 3, N = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const x = this.p[i * 3] + this.ox, z = this.p[i * 3 + 2] + this.oz, s = this.low[i], dx = (H(x + 9, z, s) - H(x - 9, z, s)) / 18, dz = (H(x, z + 9, s) - H(x, z - 9, s)) / 18, l = 127 / Math.hypot(dx, 1, dz); N[i * 4] = -dx * l; N[i * 4 + 1] = l; N[i * 4 + 2] = -dz * l; } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setIndex(this.i); return g; }
}
/** Where a stretch of line crosses the folds of the ground: its parts, as shares of its length. */
export function folds(x0, z0, x1, z1) {
  const t = [0, 1], add = (a, b) => { if (Math.abs(b - a) < 1e-6) return; const lo = Math.min(a, b), hi = Math.max(a, b); for (let k = Math.ceil(lo / G); k * G < hi; k++) { const s = (k * G - a) / (b - a); if (s > .001 && s < .999) t.push(s); } }; add(x0, x1); add(z0, z1); add(x0 - z0, x1 - z1); return t.length > 2 ? t.sort((a, b) => a - b) : t;
}
/** The same for a line that may cross the wall along the sea: there it is cut twice, a hair before and a hair behind. */
export function drops(x0, z0, x1, z1, ox = 0, oz = 0) {
  const T = folds(x0, z0, x1, z1); if (!land.zone) return T; const X0 = x0 + ox, Z0 = z0 + oz, dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), seen = new Set(), more = [];
  for (let k = 0, n = Math.ceil(l / 4); k <= n; k++) for (const s of land.wall.get(cellOf(X0 + dx * k / n, Z0 + dz * k / n)) ?? []) { if (seen.has(s)) continue; seen.add(s); const [a, b, c, x, z, u, w] = s, q = a * dx + b * dz; if (Math.abs(q) < 1e-6) continue; const t = (c - a * X0 - b * Z0) / q, m = ((X0 + dx * t - x) * (u - x) + (Z0 + dz * t - z) * (w - z)) / ((u - x) ** 2 + (w - z) ** 2); if (t > 0 && t < 1 && m >= 0 && m <= 1) more.push(Math.max(0, t - .01 / l), Math.min(1, t + .01 / l)); }
  return more.length ? [...T, ...more].sort((a, b) => a - b) : T;
}

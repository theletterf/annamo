import * as THREE from 'three';
import { inside, bounds, crossings } from './ring.js';
import { listAt } from './lists.js';
/* The lie of the land. Heights stand on a grid 16 m apart, and between them the ground is flat triangles, cut along x-z. Whatever lies on
   the ground is cut along the same lines, so that street, pavement and paint always share one surface.
   Along the sea and in the bed of a river the ground lies on two levels (tools/passes/seafront.py, tools/passes/river.py): below the wall counts a grid of its own, `under`. The squares the wall
   runs through are cut along it, and each piece belongs to one side.
   Both are kept in whole decimetres, as the files have them, and `under` only where the two grounds differ: they cover the whole city, and the worker has a copy. */
export const G = 16, TILE = 400;
/** Whether anything of tile t lies within `reach` of a place, measured along the axes. */
export const reaches = (t, { x, z }, reach) => Math.abs(t.ox + TILE / 2 - x) <= TILE / 2 + reach && Math.abs(t.oz + TILE / 2 - z) <= TILE / 2 + reach;
export const land = { rings: [], h: null, nx: 0, nz: 0, x0: 0, z0: 0, load(d) { this.nx = d.nx; this.nz = d.nz; this.x0 = d.x0; this.z0 = d.z0; this.dry = d.dry ?? []; const h = this.h = new Int16Array(d.nx * d.nz); let i = 0; for (let j = 0; j < d.nz; j++) { let v = j ? h[(j - 1) * d.nx] : 0; for (let k = 0; k < d.nx; k++) { v += d.d[i]; h[i++] = v; } } },
  /** The two grounds there, one call for each place: `line` is the wall, `ring` holds what lies below it, `up` and `low` the heights that differ. */
  split({ line, ring, up, low }) {
    const h = this.h, u = this.under ??= new Map(), at = this.nx, zone = this.zone ??= new Uint8Array(h.length); for (const [k, v] of up) { if (!u.has(k)) u.set(k, h[k]); h[k] = v; } for (const [k, v] of low) u.set(k, v);
    this.rings.push(ring); this.wall ??= new Map(); const cell = (i, j) => (j - this.z0) * at + i - this.x0;
    const [a, c, b, d] = bounds(ring);
    // a row of squares at a time: a long river has thousands of corners, too many to go through for each square
    for (let j = Math.floor(c / G); j * G < d; j++) {
      const past = crossings(ring, (j + .5) * G);
      for (let i = Math.floor(a / G), k = 0; i * G < b; i++) { while (k < past.length && past[k] <= (i + .5) * G) k++; if ((past.length - k) % 2) zone[cell(i, j)] = 1; }
    }
    // where the outline passes, a point has to be looked at by itself; only the wall itself is a fold of the ground
    for (let i = 0, n = ring.length; i < n; i += 2) { const x0 = ring[i], z0 = ring[i + 1], x1 = ring[(i + 2) % n], z1 = ring[(i + 3) % n], m = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 4); for (let k = 0; k <= m; k++) zone[cell(Math.floor((x0 + (x1 - x0) * k / m) / G), Math.floor((z0 + (z1 - z0) * k / m) / G))] = 2; }
    for (let i = 0; i + 1 < line.length; i++) { if (!line[i] || !line[i + 1]) continue; /* null: the wall ends, and another begins */ const [x0, z0] = line[i], [x1, z1] = line[i + 1], l = Math.hypot(x1 - x0, z1 - z0), s = [(z1 - z0) / l, -(x1 - x0) / l]; s.push(x0 * s[0] + z0 * s[1], x0, z0, x1, z1); const m = Math.ceil(l * 4); for (let k = 0; k <= m; k++) { const q = cell(Math.floor((x0 + (x1 - x0) * k / m) / G), Math.floor((z0 + (z1 - z0) * k / m) / G)), r = listAt(this.wall, q); if (!r.includes(s)) r.push(s); } }
  } };
const below = (x, z) => land.rings.some(r => inside(r, x, z));
const cellOf = (x, z) => (Math.floor(z / G) - land.z0) * land.nx + Math.floor(x / G) - land.x0;
/** Does this place lie below the wall along the sea? */
export function lower(x, z) { const k = land.zone?.[cellOf(x, z)]; return k === 1 || k === 2 && below(x, z); }
/** Height of the bare ground. `side` says which of the two grounds is meant, for a point on the wall between them. */
export function H(x, z, side) {
  const X = x, Z = z;
  x = x / G - land.x0; z = z / G - land.z0; const i = x < 0 ? 0 : x > land.nx - 2 ? land.nx - 2 : x | 0, j = z < 0 ? 0 : z > land.nz - 2 ? land.nz - 2 : z | 0, a = Math.min(1, Math.max(0, x - i)), b = Math.min(1, Math.max(0, z - j)), k = j * land.nx + i, h = land.h, corner = a >= b ? k + 1 : k + land.nx;
  let p = h[k], q = h[corner], t = h[k + land.nx + 1];
  if (land.zone && (side ?? (land.zone[k] === 1 || land.zone[k] === 2 && below(X, Z)))) { const u = land.under; p = u.get(k) ?? p; q = u.get(corner) ?? q; t = u.get(k + land.nx + 1) ?? t; }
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
    const q = land.zone ? cellOf(x, z) : 0, walls = land.zone?.[q] === 2 && land.wall.get(q); if (!walls) return this.lay(P, off, lower(x, z));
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

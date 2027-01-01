import { within as withinRings, bounds } from '../shared/ring.js';
import { listAt } from '../shared/lists.js';
import { nearestAlong } from '../shared/line.js';
/* The houses as solid blocks, for whoever leaves the street: walls to stick to and roofs to stand on. A block is an outline
   with holes, from `lo` up to `hi`. `open` blocks are canopies: only their roof counts. */
const CELL = 16;
/** Is the point inside the outline and in none of the holes? */
export const within = (b, x, z) => withinRings(b.rings, x, z);
/** The nearest point on the walls: [x, z, distance]. */
export function wallNear(b, x, z) {
  let best = Infinity, X = 0, Z = 0;
  for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], t = nearestAlong(x, z, r[j], r[j + 1], dx, dz);
    const px = r[j] + dx * t, pz = r[j + 1] + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best) { best = d; X = px; Z = pz; }
  }
  return [X, Z, best];
}
/** Blocks sorted into squares of the map. */
export class BlockMap {
  cells = new Map(); seen = 0;
  add(rings, lo, hi, open = false) {
    const box = bounds(rings[0]), [a, c, b, d] = box;
    const block = { rings, lo, hi, open, box, seen: 0 };
    for (let i = Math.floor(a / CELL); i <= Math.floor(b / CELL); i++) for (let j = Math.floor(c / CELL); j <= Math.floor(d / CELL); j++) {
      const k = i * 4096 + j; listAt(this.cells, k).push(block);
    }
    return block;
  }
  /** Every block whose box comes within r of the point, once. */
  near(x, z, r, f) {
    const n = ++this.seen;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
      for (const b of this.cells.get(i * 4096 + j) ?? []) {
        if (b.seen === n) continue; b.seen = n; const q = b.box;
        if (x > q[0] - r && x < q[2] + r && z > q[1] - r && z < q[3] + r) f(b);
      }
    }
  }
}
/** A drawing without an outline on the map, such as a dome or a spire, as a field of heights read from its own triangles.
    Close by it is as fine as FINE metres; for looking far it is COARSE. What one can walk into says so by userData.hollow(x, z): what is
    solid there, [from, to] over the sea, the topmost first, or nothing where all of it is. */
const FINE = .5, COARSE = 2;
export class Field {
  constructor(root) {
    root.updateMatrixWorld(true); this.hollow = root.userData.hollow; const tri = []; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; this.lo = root.matrixWorld.elements[13] - 8;
    root.traverse(o => {
      const p = o.isMesh && !o.isInstancedMesh && o.geometry.attributes.position; if (!p) return;
      const e = o.matrixWorld.elements, I = o.geometry.index, n = I ? I.count : p.count;
      for (let i = 0; i < n; i++) { const k = I ? I.getX(i) : i, x = p.getX(k), y = p.getY(k), z = p.getZ(k), X = e[0] * x + e[4] * y + e[8] * z + e[12], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; tri.push(X, e[1] * x + e[5] * y + e[9] * z + e[13], Z); if (X < a) a = X; if (X > b) b = X; if (Z < c) c = Z; if (Z > d) d = Z; }
    });
    this.empty = !tri.length || b - a > 400 || d - c > 400; if (this.empty) return;
    this.x = Math.floor(a / COARSE) * COARSE; this.z = Math.floor(c / COARSE) * COARSE; this.w = Math.ceil((b - this.x) / COARSE + 1) * COARSE / FINE; this.d = Math.ceil((d - this.z) / COARSE + 1) * COARSE / FINE;
    const h = this.h = new Float32Array(this.w * this.d).fill(-1e9);
    for (let i = 0; i < tri.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.slice(i, i + 9), long = Math.max(Math.hypot(ax - bx, az - bz), Math.hypot(bx - cx, bz - cz), Math.hypot(ax - cx, az - cz)), s = Math.max(1, Math.ceil(long / FINE * 1.4));
      for (let k = 0; k <= s; k++) for (let l = 0; l <= s - k; l++) { const u = k / s, w = l / s, q = 1 - u - w, y = ay * q + by * u + cy * w, j = Math.floor((ax * q + bx * u + cx * w - this.x) / FINE) + Math.floor((az * q + bz * u + cz * w - this.z) / FINE) * this.w; if (y > h[j]) h[j] = y; }
    }
    const k = COARSE / FINE, W = this.W = this.w / k, D = this.D = this.d / k, g = this.g = new Float32Array(W * D).fill(-1e9);
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) { const y = h[j * this.w + i], q = Math.floor(j / k) * W + Math.floor(i / k); if (y > g[q]) g[q] = y; }
  }
  /** The surface at a point: sloping where the drawing slopes, sharp where it is sharp. */
  top(x, z) {
    const X = (x - this.x) / FINE - .5, Z = (z - this.z) / FINE - .5, i = Math.floor(X), j = Math.floor(Z), a = X - i, b = Z - j, at = (i, j) => i < 0 || j < 0 || i >= this.w || j >= this.d ? -1e9 : this.h[j * this.w + i], own = at(Math.round(X), Math.round(Z)), y = (i, j) => { const q = at(i, j); return Math.abs(q - own) < .75 ? q : own; };
    return (y(i, j) * (1 - a) + y(i + 1, j) * a) * (1 - b) + (y(i, j + 1) * (1 - a) + y(i + 1, j + 1) * a) * b;
  }
  near(x, z, r, f) {
    const fine = r < 3, s = fine ? FINE : COARSE, W = fine ? this.w : this.W, D = fine ? this.d : this.D, h = fine ? this.h : this.g;
    for (let j = Math.max(0, Math.floor((z - r - this.z) / s)); j <= Math.min(D - 1, Math.floor((z + r - this.z) / s)); j++) for (let i = Math.max(0, Math.floor((x - r - this.x) / s)); i <= Math.min(W - 1, Math.floor((x + r - this.x) / s)); i++) {
      const hi = h[j * W + i]; if (hi < this.lo + 9) continue; const a = this.x + i * s, c = this.z + j * s, rings = [[a, c, a + s, c, a + s, c + s, a, c + s]], [roof, ...floors] = this.hollow?.(a + s / 2, c + s / 2) ?? [[this.lo]];
      f({ rings, lo: roof[0], hi, open: false, field: fine ? this : null }); for (const [lo, hi] of floors) f({ rings, lo: Math.max(lo, this.lo), hi, open: false, field: null, floor: true });
    }
  }
}
/** The blocks of the squares that stand just now. A square is read when somebody first comes near. */
export class CityBlocks {
  read = new WeakMap(); fields = [];
  constructor(tiles, stands = () => []) { this.tiles = tiles; this.stands = stands; }
  /** Things that stand for good. Read when first needed, one at a time. */
  field(root) { let q = this.read.get(root); if (!q) this.read.set(root, q = new Field(root)); return q; }
  of(t) {
    let m = this.read.get(t); if (m) return m;
    this.read.set(t, m = new BlockMap()); const { ox, oz } = t, move = r => r.map((v, i) => v + (i % 2 ? oz : ox));
    /** A box against a wall: middle of its back, which way it looks, how wide and how deep. */
    const box = (x, z, yaw, w, d, back = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [x + ox + a * c + b * s, z + oz - a * s + b * c]; return [...P(-w / 2, -back), ...P(w / 2, -back), ...P(w / 2, d), ...P(-w / 2, d)]; };
    const small = (ring, lo, hi, more) => Object.assign(m.add([ring], lo, hi), { small: true }, more), out = yaw => ({ ledge: [Math.sin(yaw), Math.cos(yaw)] });
    for (const u of t.W.units) {
      if (u.drawn) continue; // by hand: see `hand` below
      const top = u.base + (u.top ?? u.h); m.add(u.rings.map(move), u.base + (u.foot || -6), top, !!u.open);
      if (u.roofSteps) for (const [rise, rings] of u.roofSteps) m.add(rings.map(move), top - .1, top + rise).small = true;
      if (u.setback && !u.open) { const [rise, ...q] = u.setback; m.add([move(q.map(v => v * .1))], top - 1, top + rise * .1); }
    }
    for (const [ring, lo, hi] of t.lofts ?? []) m.add([move(ring)], lo, hi); // penthouses and stair houses on the roofs
    for (const [x0, z0, x1, z1, nx, nz, lo, hi] of t.rims ?? []) small([x0 + ox, z0 + oz, x1 + ox, z1 + oz, x1 + ox - nx * .16, z1 + oz - nz * .16, x0 + ox - nx * .16, z0 + oz - nz * .16], lo - .4, hi);
    for (const [x, y, z, yaw, [w, , d]] of t.ledges ?? []) small(box(x, z, yaw, w, d), y - .15, y + 1.05, out(yaw));
    for (const [x, y, z, yaw, w, d, h] of t.bays ?? []) small(box(x, z, yaw, w, d), y, y + h, out(yaw));
    for (const [x, y, z, , k = 1] of t.tops?.tanks ?? []) small(Array.from({ length: 16 }, (_, i) => i % 2 ? z + oz + Math.sin((i >> 1) * Math.PI / 4) * .75 * k : x + ox + Math.cos((i >> 1) * Math.PI / 4) * .75 * k), y - .7 * k, y + .7 * k);
    for (const [x, y, z, yaw] of t.tops?.dorm ?? []) small(box(x, z, yaw, 1.5, .35, 1.15), y - .3, y + 2.4);
    for (const [x, y, z, yaw, [w]] of t.tops?.gables ?? []) { small(box(x, z, yaw, w, .15, .2), y - .3, y + 1); small(box(x, z, yaw, w * .5, .15, .2), y, y + 2); }
    return m;
  }
  /** Trees and lampposts a line can hold to: [x, y, z, how far a branch reaches]. */
  perches(x, z, r, f) {
    for (const t of this.tiles.at.values()) if (t.ready && this.tiles.far(t.i, t.j, x, z) < r) for (const l of [t.limbs, t.poles]) for (const q of l ?? []) if (Math.hypot(q[0] - x, q[2] - z) < r) f(q);
  }
  near(x, z, r, f) {
    for (const g of this.stands()) { const [X, Z] = g.userData.at; if (Math.hypot(X - x, Z - z) > 260) continue; const q = this.field(g); if (!q.empty) q.near(x, z, r, f); }
    for (const t of this.tiles.at.values()) if (t.ready && this.tiles.far(t.i, t.j, x, z) < r + 60) { this.of(t).near(x, z, r, f); for (const g of [...t.hand ?? [], ...t.spots]) { const q = this.field(g); if (!q.empty) q.near(x, z, r, f); } }
  }
}

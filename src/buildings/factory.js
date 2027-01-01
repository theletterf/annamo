import { roofStrips } from './roof.js';
import { gaps } from './gaps.js';
import * as THREE from 'three';
import { hash, pick } from '../shared/hash.js';
import { area, inside, clip, toPoints } from '../shared/ring.js';
/* One factory or warehouse: walls of sheet metal or brick, roller doors with their docks, a roof as a saw or in shallow bays, and what stands on it.
   See factories.js for which houses are factories. */
const linear = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const CLADDING = ['#c9ccc8', '#b4bec6', '#d8d2c2', '#98a8ae', '#e3e1da', '#8fa398', '#cfcdc6', '#d6d8d6', '#7f93a8', '#c2b8a2'].map(linear);
const BRICK = ['#a9664d', '#9a5c48', '#b77b5c'].map(linear), ROOF = ['#9ea2a0', '#b9bab5', '#8a8f92', '#9c6a58', '#c6c5be', '#adb3b6'].map(linear);
const DOORS = ['#4d6d8f', '#8a9094', '#a04436', '#c7c9c6', '#4f6b58', '#d2a634'].map(linear), PALE = linear('#d9d8d2'), DARK = linear('#3b3e40'), GLASS = linear('#48606e'), RED = linear('#b4463a'), YELLOW = linear('#d9ab27'), OCHRE = linear('#d0a02c');
export const STEEL = linear('#aeb2b0'), WHITE = linear('#e6e4dc');
/* what a surface is: */
export const SHEET = 0, ROLLER = 1, DECK = 2, BRICKS = 3, PANES = 4, PLAIN = 5;
export class Mesh {
  p = []; n = []; c = []; f = []; i = [];
  vert(x, y, z, nx, ny, nz, col, u, v, k) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.c.push(col[0] * 65535, col[1] * 65535, col[2] * 65535, 0); this.f.push(u, v, k); return this.p.length / 3 - 1; }
  /** Corners anticlockwise as seen from the front: [x, y, z, u, v]. */
  face(pts, nor, col, k) { const a = pts.map(q => this.vert(q[0], q[1], q[2], ...nor, col, q[3], q[4], k)); for (let i = 2; i < a.length; i++) this.i.push(a[0], a[i - 1], a[i]); }
  /** An upright round thing: from y0 to y1, closed on top. */
  drum(x, z, r, y0, y1, col, k, sides = 10, top = col) {
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, b = (s + 1) / sides * Math.PI * 2, m = (a + b) / 2;
      this.face([[x + Math.cos(b) * r, y0, z + Math.sin(b) * r, (s + 1) * r * .6, y0], [x + Math.cos(a) * r, y0, z + Math.sin(a) * r, s * r * .6, y0], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r, s * r * .6, y1], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r, (s + 1) * r * .6, y1]], [Math.cos(m), 0, Math.sin(m)], col, k);
      this.face([[x, y1, z, 0, 0], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r, 1, 0], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r, 0, 1]], [0, 1, 0], top, PLAIN);
    }
  }
  /** A box standing on y, turned so that its length runs along (dx, dz). */
  block(x, z, y, dx, dz, len, high, deep, col, k = PLAIN) {
    const nx = dz, nz = -dx, c = (a, b) => [x + dx * a * len / 2 + nx * b * deep / 2, z + dz * a * len / 2 + nz * b * deep / 2], side = (a, b, nor, w) => { const [p, q] = [c(...a), c(...b)]; this.face([[p[0], y, p[1], 0, 0], [q[0], y, q[1], w, 0], [q[0], y + high, q[1], w, high], [p[0], y + high, p[1], 0, high]], nor, col, k); };
    side([1, 1], [-1, 1], [nx, 0, nz], len); side([-1, -1], [1, -1], [-nx, 0, -nz], len); side([1, -1], [1, 1], [dx, 0, dz], deep); side([-1, 1], [-1, -1], [-dx, 0, -dz], deep);
    this.face([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => { const p = c(a, b); return [p[0], y + high, p[1], a, b]; }), [0, 1, 0], col, PLAIN);
  }
  geo() { const g = new THREE.BufferGeometry(), A = (n, a, s, q) => g.setAttribute(n, new THREE.BufferAttribute(a, s, q)); A('position', new Float32Array(this.p), 3); A('normal', new Int8Array(this.n), 4, true); A('color', new Uint16Array(this.c), 4, true); A('face', new Float32Array(this.f), 3); g.setIndex(this.i); return g; }
}
/** How many bays a roof of a given width has, and how high each of them rises. */
const STYLES = {
  flat: { bays: () => 1, rise: () => 0 },
  saw: { bays: span => Math.min(16, Math.max(1, Math.round(span / 8.5))), rise: () => 2.5 },
  gable: { bays: span => Math.min(8, Math.max(1, Math.round(span / 17))), rise: wide => Math.min(2.4, wide * .13) }
};
class Factory {
  /** `m` is the mesh it goes into, (cx, cz) its middle and `ar` its area. */
  constructor(t, m, u, cx, cz, ar) {
    Object.assign(this, { t, m, u, cx, cz, ar, b: u.b, base: u.base, seed: Math.round(cx * 7 + cz * 13) });
    const r = k => this.luck(k), brick = r(2) < .2 && ar < 5000;
    this.h = Math.max(u.h, ar > 320 ? 6 + r(1) * 3.5 : ar > 90 ? 4.2 + r(1) * 1.5 : u.h);
    this.col = pick(brick ? BRICK : CLADDING, r(3)); this.kind = brick ? BRICKS : SHEET; this.roof = pick(ROOF, r(4)); this.door = pick(DOORS, r(5));
    // outlines run so that the way out of a wall from p to q is (dz, -dx)
    this.outline = u.rings.map((ring, k) => { const p = toPoints(ring); if (area(ring) > 0 !== (k === 0)) p.reverse(); return p; });
    if (u.roof?.[1] > 0) {
      const { dx, dz, strips } = roofStrips(this.outline[0], u.roof);
      Object.assign(this, { dx, dz, ex: dz, ez: -dx, strips, rise: Math.max(...strips.map(s => s[3])) });
    } else {
      this.turn(); this.strips = this.lay();
    }
  }
  luck(k) { return hash(this.b, 71, k); }
  /** Finds the longest wall, which runs along e. The roof rises and falls along d, across it. */
  turn() {
    let ex = 1, ez = 0, long = 0;
    for (const [a, c] of edges(this.outline[0])) { const l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > long) { long = l; ex = (c[0] - a[0]) / l; ez = (c[1] - a[1]) / l; } }
    Object.assign(this, { ex, ez, dx: -ez, dz: ex });
  }
  /** How far along d a place lies. */
  along([x, z]) { return x * this.dx + z * this.dz; }
  /** Cuts the roof into strips [from, to, height there, height there], the heights counted from the eaves. */
  lay() {
    let s0 = 1e9, s1 = -1e9; for (const p of this.outline[0]) { const s = this.along(p); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
    this.style = this.styleFor(s1 - s0);
    const { bays, rise } = STYLES[this.style], n = bays(s1 - s0), wide = (s1 - s0) / n, up = this.rise = rise(wide), strips = [];
    for (let k = 0; k < n; k++) { const a = s0 + k * wide; if (this.style === 'gable') strips.push([a, a + wide / 2, 0, up], [a + wide / 2, a + wide, up, 0]); else strips.push([a, a + wide, 0, up]); }
    return strips;
  }
  styleFor(span) {
    if (this.u.rings.length > 1 || this.ar < 170 || span < 7) return 'flat';
    return this.ar > 450 && this.luck(6) < .4 ? 'saw' : this.luck(6) < .84 ? 'gable' : 'flat';
  }
  /** Wall from a to b, from `lo` up to `hi0` at its start and `hi1` at its end, `off` metres before the house; of its length only what lies between `s` and `e`. */
  wall(ax, az, bx, bz, lo, hi0, hi1, c, k, off = 0, s = 0, e) {
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = uz, nz = -ux, { base } = this; e ??= len;
    // seen from outside, left is the wall's end
    const P = (q, y) => [bx - ux * q + nx * off, base + y, bz - uz * q + nz * off, q, y];
    this.m.face([P(s, lo), P(e, lo), P(e, hi1), P(s, hi0)], [nx, 0, nz], c, k);
  }
  /** A level piece of one of the house's walls. */
  panel(w, lo, hi, c, k, off, s, e) { this.wall(w.x0, w.z0, w.x1, w.z1, lo, hi, hi, c, k, off, s, e); }
  draw(first) {
    for (const strip of this.strips) { this.cover(strip); if (this.rise) this.gables(strip); if (this.style === 'saw') this.skylight(strip); }
    const longest = this.walls(); this.roofThings();
    if (first) { this.chimney(); this.silos(); if (longest) this.pipes(longest); } // once for each house
    return this.h;
  }
  /** How high the roof is over a strip. */
  over([a, c, ya, yb], x, z) { return this.h + ya + (yb - ya) * Math.min(1, Math.max(0, (x * this.dx + z * this.dz - a) / (c - a))); }
  /** The roof over a strip. */
  cover(strip) {
    const [a, c, ya, yb] = strip, { m, base, dx, dz, ex, ez, roof } = this, v = p => p[0] * dx + p[1] * dz, flat = this.outline.map(p => clip(clip(p, q => v(q) - a), q => c - v(q))).filter(p => p.length > 2);
    if (!flat.length || !flat[0].length) return;
    const slope = (yb - ya) / (c - a), nl = Math.hypot(slope, 1), V = p => p.map(q => new THREE.Vector2(...q)), tri = THREE.ShapeUtils.triangulateShape(V(flat[0]), flat.slice(1).map(V)), all = flat.flat();
    const first = all.map(([x, z]) => m.vert(x, base + this.over(strip, x, z), z, -dx * slope / nl, 1 / nl, -dz * slope / nl, roof, x * ex + z * ez, x * dx + z * dz, DECK));
    for (const [i, j, k] of tri) { const A = all[i], B = all[j], E = all[k], up = (B[0] - A[0]) * (E[1] - A[1]) - (B[1] - A[1]) * (E[0] - A[0]) < 0; m.i.push(first[i], first[up ? j : k], first[up ? k : j]); }
  }
  /** What stands above the eaves along the outline. */
  gables(strip) {
    for (const p of this.outline) for (const [A, B] of edges(p)) {
      const part = within(this.along(A), this.along(B), strip); if (!part) continue;
      const [f, g] = part, x0 = A[0] + (B[0] - A[0]) * f, z0 = A[1] + (B[1] - A[1]) * f, x1 = A[0] + (B[0] - A[0]) * g, z1 = A[1] + (B[1] - A[1]) * g;
      // face() wants the height at the wall's start first
      if (Math.hypot(x1 - x0, z1 - z0) > .05) this.wall(x0, z0, x1, z1, this.h, this.over(strip, x0, z0), this.over(strip, x1, z1), this.col, this.kind);
    }
  }
  /** A saw's upright side is all window. */
  skylight([, c]) {
    const { ex, ez, dx, dz, h, rise, col, kind } = this, cuts = [], line = c - .02;
    for (const p of this.outline) for (const [A, B] of edges(p)) { const sa = this.along(A) - line, sb = this.along(B) - line; if (sa * sb < 0) { const f = sa / (sa - sb); cuts.push((A[0] + (B[0] - A[0]) * f) * ex + (A[1] + (B[1] - A[1]) * f) * ez); } }
    cuts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const P = v => [ex * v + dx * c, ez * v + dz * c], [px, pz] = P(cuts[i]), [qx, qz] = P(cuts[i + 1]);
      // the way out of it is d
      this.wall(px, pz, qx, qz, h, h + .35, h + .35, col, kind); this.wall(px, pz, qx, qz, h + .35, h + rise - .2, h + rise - .2, GLASS, PANES); this.wall(px, pz, qx, qz, h + rise - .2, h + rise, h + rise, col, PLAIN);
    }
  }
  /** Draws the walls and gives back the longest along the street. */
  walls() {
    const { t, h, rise, col, kind } = this; let longest = null;
    for (const [x0, z0, x1, z1, lo, side] of this.u.walls) {
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < .04) continue;
      const wx = (x1 - x0) / len, wz = (z1 - z0) / len, w = { x0, z0, x1, z1, wx, wz, nx: wz, nz: -wx, len };
      if (lo < 2) t.solid.push([x0 + t.ox, z0 + t.oz, x1 + t.ox, z1 + t.oz]);
      const foot = lo < .1 ? Math.min(0, this.ground(w, 0), this.ground(w, len), this.ground(w, len / 2)) - .3 : lo, top = h + (rise ? 0 : .45);
      if (top - foot < .1) continue;
      this.panel(w, foot, top, col, side === 3 ? SHEET : kind);
      if (!rise) this.panel(w, top - .16, top, PALE, PLAIN, .06);
      if (lo > .1 || len < 2.4) continue;
      if (side === 0 && (!longest || len > longest.len)) longest = w;
      this.openings(w, side);
    }
    this.close();
    return longest;
  }
  /** Where the map has no wall and no neighbour stands, a plain one closes the hall down to the ground. */
  close() {
    const { t, u, h, col, kind } = this, ground = (x, z) => t.street(x, z);
    for (const p of this.outline) for (const [[ax, az], [bx, bz]] of edges(p)) {
      const len = Math.hypot(bx - ax, bz - az); if (len < .15) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (const [s, e, from, to] of gaps(u, t.W.units, [ax, az, bx, bz], h, ground)) this.wall(ax + dx * s, az + dz * s, ax + dx * e, az + dz * e, from, to, to, col, kind, -.03);
    }
  }
  /** The pavement before a wall, `s` metres from its left end. */
  ground({ x1, z1, wx, wz, nx, nz }, s) { return this.t.street(x1 - wx * s + nx * .3, z1 - wz * s + nz * .3) - this.base; }
  openings(w, side) {
    const { b, h } = this, { len } = w;
    // backs and sides: a strip of windows high up on some
    if ((side === 1 || side === 2) && len > 12 && h > 6 && hash(b, Math.round(w.x0 * 3 + w.z0), 12) < .5) this.panel(w, h - 1.9, h - .9, GLASS, PANES, .08, 1.5, len - 1.5);
    if (side === 0 && len >= 4.5 && h >= 3.4) this.street(w);
  }
  /** Along the street: roller doors at their docks, a way in, windows high up. */
  street(w) {
    const { b, h, seed } = this, n = Math.max(1, Math.floor(w.len / 5.8)), wide = w.len / n, office = n > 2 && h > 6 && hash(b, seed, 5) < .45;
    for (let j = 0; j < n; j++) {
      const s = j * wide, mid = s + wide / 2, y0 = this.ground(w, mid), q = hash(b, seed + j, 9);
      if (office && j === 0) for (let fl = 0; fl < Math.floor((h - 1) / 3); fl++) this.panel(w, y0 + 1 + fl * 3, y0 + 2.7 + fl * 3, GLASS, PANES, .08, s + .5, s + wide - .3);
      else if (q < .55 || n === 1) this.dock(w, mid, Math.min(3.8, wide - 1), y0, q < .12, seed + j);
      else {
        if (q > .8) this.panel(w, y0 - .05, y0 + 2.15, this.door, PLAIN, .08, mid - .55, mid + .55);
        if (h > 5) this.panel(w, h - 1.9, h - .8, GLASS, PANES, .08, s + .45, s + wide - .45);
      }
    }
  }
  /** A roller door, `ajar` or shut, and the dock before it: its lip and two buffers, and a roof over some. */
  dock(w, mid, wide, y0, ajar, seed) {
    const { m, base, h } = this, { wx, wz, nx, nz } = w, high = Math.min(h - .9, 4.3), a = mid - wide / 2, e = mid + wide / 2, X = w.x1 - wx * mid, Z = w.z1 - wz * mid;
    this.panel(w, y0 - .05, y0 + high + .18, DARK, PLAIN, .05, a - .16, e + .16);
    this.panel(w, y0 + (ajar ? 2.2 : 0), y0 + high, this.door, ROLLER, .09, a, e);
    m.block(X + nx * .16, Z + nz * .16, base + y0 - .05, wx, wz, wide, .2, .3, DARK);
    for (const k of [-1, 1]) m.block(X + wx * k * (wide / 2 + .32) + nx * .22, Z + wz * k * (wide / 2 + .32) + nz * .22, base + y0 - .05, wx, wz, .22, 1.05, .22, k < 0 ? YELLOW : DARK);
    if (hash(this.b, seed, 10) < .4 && h > high + 1) m.block(X + nx * .62, Z + nz * .62, base + y0 + high + .34, wx, wz, wide + .9, .12, 1.24, STEEL);
  }
  // ---- what stands on and beside it
  /** Whether something round finds room on the roof. */
  fits(x, z, rad) { const [o, ...holes] = this.u.rings; return [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]].every(([a, c]) => inside(o, x + a, z + c) && !holes.some(q => inside(q, x + a, z + c))); }
  /** A place for it, between a corner and the middle. */
  spot(k, rad) {
    const { b, cx, cz, outline: [o] } = this;
    for (let i = 0; i < 6; i++) { const v = o[Math.floor(hash(b, k, i) * o.length)], f = .25 + .5 * hash(b, k + 1, i), x = v[0] + (cx - v[0]) * f, z = v[1] + (cz - v[1]) * f; if (this.fits(x, z, rad)) return [x, z]; }
    return null;
  }
  roofAt(x, z) { const s = this.along([x, z]); for (const [a, c, ya, yb] of this.strips) if (s >= a && s <= c) return this.h + ya + (yb - ya) * (s - a) / (c - a); return this.h; }
  roofThings() {
    const { m, b, seed, ar, cx, cz, ex, ez, base } = this; if (ar <= 120) return;
    for (let k = 0, n = Math.min(5, Math.floor(ar / 260) + (hash(b, seed, 11) < .5 ? 1 : 0)); k < n; k++) {
      const x = cx + (hash(b, seed, 20 + k) - .5) * Math.sqrt(ar) * .7, z = cz + (hash(b, seed, 30 + k) - .5) * Math.sqrt(ar) * .7; if (!this.fits(x, z, 1.5)) continue;
      const q = hash(b, seed, 40 + k), y = base + this.roofAt(x, z) - .25;
      if (q < .5) m.block(x, z, y, ex, ez, 2.2, 1.1, 1.5, STEEL); else if (q < .8) m.drum(x, z, .35, y, y + 1.5, STEEL, PLAIN, 6); else m.block(x, z, y, ex, ez, 6.5, .65, 1.1, STEEL, SHEET);
    }
  }
  /** Of bricks, or of steel with red and white rings. */
  chimney() {
    const { m, base } = this, p = this.ar > 380 && this.luck(8) < .2 && this.spot(81, 1.6); if (!p) return;
    const top = base + (this.h + 9 + this.luck(9) * 16), rad = .75 + this.luck(10) * .7;
    if (this.luck(11) < .5) { m.drum(...p, rad, base, top, BRICK[1], BRICKS, 9, DARK); m.drum(...p, rad * 1.14, top - .5, top, BRICK[0], BRICKS, 9, DARK); return; }
    m.drum(...p, rad * .8, base, top - 6, STEEL, PLAIN, 8);
    for (let k = 0; k < 4; k++) m.drum(...p, rad * .8, top - 6 + k * 1.5, top - 4.5 + k * 1.5, k % 2 ? WHITE : RED, PLAIN, 8, DARK);
  }
  silos() {
    if (this.ar <= 600 || this.luck(12) >= .16) return;
    const { m, base, ex, ez } = this, rad = 1.7 + this.luck(13), p = this.spot(91, rad + .2); if (!p) return;
    const top = base + (this.h + 4 + this.luck(15) * 6), col = this.luck(16) < .5 ? WHITE : STEEL;
    for (let k = -1; k < 2 + (this.luck(14) < .5 ? 1 : 0); k++) {
      const x = p[0] + ex * k * rad * 2.15, z = p[1] + ez * k * rad * 2.15; if (!this.fits(x, z, rad)) continue;
      m.drum(x, z, rad, base, top, col, SHEET, 10); m.drum(x, z, rad * .45, top, top + .9, STEEL, PLAIN, 8);
    }
  }
  /** Two pipes along the street, on posts. */
  pipes({ x1, z1, wx, wz, nx, nz, len }) {
    const { t, m, h, base } = this; if (len <= 9 || h <= 4.5 || this.luck(17) >= .35) return;
    const P = (s, o) => [x1 - wx * s + nx * o, z1 - wz * s + nz * o], y = base + h - .75;
    for (let k = 0; k < 2; k++) m.block(...P(len / 2, .3 + k * .02), y - k * .42, wx, wz, len - 1, .22, .22, k ? OCHRE : STEEL);
    for (const s of [.7, len - .7]) { const [x, z] = P(s, .28); m.drum(x, z, .17, t.street(x, z), y + .25, STEEL, PLAIN, 6); }
  }
}
const edges = p => p.map((a, i) => [a, p[(i + 1) % p.length]]);
/** The part of an edge, as shares of its length, that lies over a strip: its ends lie `sa` and `sb` along d. */
function within(sa, sb, [a, c]) {
  if (Math.abs(sb - sa) < 1e-6) return sa < a - 1e-6 || sa > c - 1e-6 ? null : [0, 1];
  const p0 = (a - sa) / (sb - sa), p1 = (c - sa) / (sb - sa), f = Math.max(0, Math.min(p0, p1)), g = Math.min(1, Math.max(p0, p1));
  return g - f < 1e-3 ? null : [f, g];
}
/** Draws a house as a factory and says how tall it got. `first`: no other building of this house has been drawn. */
export const drawFactory = (t, m, u, cx, cz, ar, first) => new Factory(t, m, u, cx, cz, ar).draw(first);

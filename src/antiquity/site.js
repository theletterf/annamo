import { LOOK } from './mesher.js';

/* Tools to put up a building in measures of its own: u metres to its right, v metres to its front, y metres above its floor. */
export const MARBLE = '#e9e2d3', TRAVERTINE = '#d8c8a6', BRICK = '#ab7c5e', TILES = '#ad6c4e', BRONZE = '#8d7440', GOLD = '#d9ae45', CONCRETE = '#bdb3a0', DARK = '#3a2c22';
const BAY = 3.2; // metres of wall for each window or arch
const NONE = { color: MARBLE, look: LOOK.plain };

export class Site {
  /** `floor`: how high above the sea it stands. */
  constructor({ x, z, front = 0, floor }, { mesh, solid, columns }) {
    const a = front * Math.PI / 180;
    Object.assign(this, { x, z, floor, s: Math.sin(a), c: Math.cos(a), mesh, solid, columns, part: mesh.part(x, z) });
  }
  /** A place on the map. */
  on(u, v) { return [this.x + this.c * u + this.s * v, this.z + this.s * u - this.c * v]; }
  p(u, v, y) { const [x, z] = this.on(u, v); return [x, this.floor + y, z]; }
  face(corners, { color, look } = NONE, uv = null, top = 0) { this.mesh.face(this.part, corners.map(q => this.p(...q)), color, look, uv, top); }

  /** An upright wall from (u0, v0) to (u1, v1), seen with the first end to the left. `bay`: metres for each window; `storey`: metres for each row of arches. */
  wall([u0, v0], [u1, v1], y0, y1, skin = NONE, { bay = BAY, storey = 0, foot = 0 } = {}) {
    const long = Math.hypot(u1 - u0, v1 - v0), whole = skin.look === LOOK.flats || skin.look === LOOK.town || skin.look === LOOK.arches;
    const n = whole ? Math.max(1, Math.round(long / bay)) : long, rows = y => storey ? (y - foot) / storey : y - foot;
    this.face([[u0, v0, y0], [u1, v1, y0], [u1, v1, y1], [u0, v0, y1]], skin, [[0, rows(y0)], [n, rows(y0)], [n, rows(y1)], [0, rows(y1)]], rows(y1));
  }
  /** What one bumps into along the outline of a rectangle. */
  stop(u0, u1, v0, v1) { this.solid.ring([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => this.on(...q))); }
  stopLine(a, b) { this.solid.wall(...this.on(...a), ...this.on(...b)); }

  /** A box without a bottom. */
  box([u0, u1], [v0, v1], [y0, y1], skin = NONE, { top = NONE, solid = true, ...more } = {}) {
    for (const [a, b] of [[[u0, v1], [u1, v1]], [[u1, v1], [u1, v0]], [[u1, v0], [u0, v0]], [[u0, v0], [u0, v1]]]) this.wall(a, b, y0, y1, skin, more);
    if (top) this.flat([u0, u1], [v0, v1], y1, top);
    if (solid) this.stop(u0, u1, v0, v1);
  }
  flat([u0, u1], [v0, v1], y, skin) { this.face([[u0, v1, y], [u1, v1, y], [u1, v0, y], [u0, v0, y]], skin, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]); }
  /** A roof with its ridge towards the front, and the two gables. */
  gable([u0, u1], [v0, v1], y, rise, { roof = { color: TILES, look: LOOK.tiles }, end = { color: MARBLE, look: LOOK.plain }, over = .5 } = {}) {
    const m = (u0 + u1) / 2, a = u0 - over, b = u1 + over, c = v0 - over, d = v1 + over, slope = Math.hypot(m - a, rise), long = d - c;
    this.face([[a, c, y], [a, d, y], [m, d, y + rise], [m, c, y + rise]], roof, [[0, 0], [long, 0], [long, slope], [0, slope]]);
    this.face([[b, d, y], [b, c, y], [m, c, y + rise], [m, d, y + rise]], roof, [[0, 0], [long, 0], [long, slope], [0, slope]]);
    for (const [q, r, v] of [[a, b, d], [b, a, c]]) this.face([[q, v, y], [r, v, y], [m, v, y + rise]], end);
    this.face([[a, c, y], [b, c, y], [b, d, y], [a, d, y]], end); // seen from below, between the columns
  }
  /** The same with its ridge to the sides. */
  across([u0, u1], [v0, v1], y, rise, more) { this.sideways().gable([-v1, -v0], [u0, u1], y, rise, more); }
  sideways() { const s = Object.create(this); [s.s, s.c] = [this.c, -this.s]; return s; }
  /** A vault of concrete with its length towards the front. */
  vault([u0, u1], [v0, v1], y, rise, skin = { color: CONCRETE, look: LOOK.plain }, n = 10) {
    const m = (u0 + u1) / 2, r = (u1 - u0) / 2, at = i => [m - r * Math.cos(Math.PI * i / n), y + rise * Math.sin(Math.PI * i / n)];
    for (let i = 0; i < n; i++) {
      const [a, ya] = at(i), [b, yb] = at(i + 1);
      this.face([[a, v0, ya], [a, v1, ya], [b, v1, yb], [b, v0, yb]], skin);
      this.face([[a, v1, y], [b, v1, y], [b, v1, yb], [a, v1, ya]], skin);
      this.face([[b, v0, y], [a, v0, y], [a, v0, ya], [b, v0, yb]], skin);
    }
  }
  /** A round wall, cone or step: radius r0 at y0 and r1 at y1. */
  drum(u, v, [r0, r1], [y0, y1], skin = NONE, { n = 28, solid = false, storey = 0 } = {}) {
    const at = (i, r) => [u + Math.cos(i / n * 2 * Math.PI) * r, v - Math.sin(i / n * 2 * Math.PI) * r];
    const part = 2 * Math.PI * Math.max(r0, r1) / n, high = storey ? (y1 - y0) / storey : y1 - y0;
    for (let i = 0; i < n; i++) {
      const [a, b] = at(i + 1, r0), [c, d] = at(i, r0), [e, f] = at(i, r1), [g, h] = at(i + 1, r1), k = skin.look === LOOK.arches ? 1 : part;
      this.face([[c, d, y0], [a, b, y0], [g, h, y1], [e, f, y1]], skin, [[i * k, 0], [(i + 1) * k, 0], [(i + 1) * k, high], [i * k, high]], high);
    }
    if (solid) this.solid.disc(...this.on(u, v), Math.max(r0, r1));
  }
  disk(u, v, r, y, skin = NONE, n = 28) { this.face(Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * 2 * Math.PI) * r, v + Math.sin(-i / n * 2 * Math.PI) * r, y]), skin); }
  /** A dome over a round wall. `steps` is how many rings it has. */
  dome(u, v, r, y, rise, skin = { color: CONCRETE, look: LOOK.plain }, { steps = 7, eye = 0 } = {}) {
    const last = eye ? Math.acos(eye / r) : Math.PI / 2, at = i => [Math.max(.01, r * Math.cos(last * i / steps)), y + rise * Math.sin(last * i / steps)];
    for (let i = 0; i < steps; i++) { const [a, ya] = at(i), [b, yb] = at(i + 1); this.drum(u, v, [a, b], [ya, yb], skin); }
  }

  column(u, v, y, high, r = high / 19, { solid = true, color = MARBLE } = {}) {
    const [x, z] = this.on(u, v);
    this.columns.push([x, this.floor + y, z, r, high, color]);
    if (solid) this.solid.disc(x, z, r * 1.2);
  }
  /** Columns from one place to another, both ends included. */
  row(a, b, every, y, high, r, more) {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / every));
    for (let i = 0; i <= n; i++) this.column(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, y, high, r, more);
  }

  /** A wall with a round opening one can go through: from u0 to u1, v0 to v1 deep, up to `top`. The opening is 2r wide round `m`, its arch springs at `spring`. */
  archway([u0, u1], [v0, v1], top, { m = (u0 + u1) / 2, r, spring, foot = -2 }, skin = NONE, { solid = true, n = 8 } = {}) {
    for (const [a, b] of [[u0, m - r], [m + r, u1]]) if (b - a > .05) this.box([a, b], [v0, v1], [foot, top], skin, { solid });
    const at = i => [m - r * Math.cos(Math.PI * i / n), spring + r * Math.sin(Math.PI * i / n)];
    for (let i = 0; i < n; i++) {
      const [a, ya] = at(i), [b, yb] = at(i + 1);
      this.face([[a, v1, ya], [b, v1, yb], [b, v1, top], [a, v1, top]], skin);
      this.face([[b, v0, yb], [a, v0, ya], [a, v0, top], [b, v0, top]], skin);
      this.face([[a, v0, ya], [b, v0, yb], [b, v1, yb], [a, v1, ya]], skin);
    }
    this.flat([m - r, m + r], [v0, v1], top, skin);
  }

  /** Pulls a cross section along a path. `path`: [u, v, the way out as u and v, metres so far]; `profile`: [metres out, height, skin of the piece that follows, metres for a storey].
      Below `lift` it is open, for a way through. */
  sweep(path, profile, { lift = null, bay = BAY } = {}) {
    const up = y => lift === null ? y : Math.max(lift, y), at = ([u, v, a, b], [out, y]) => [u + a * out, v + b * out, up(y)];
    for (let i = 1; i < path.length; i++) for (let k = 1; k < profile.length; k++) {
      const p = path[i - 1], q = path[i], from = profile[k - 1], to = profile[k], [, , skin, storey] = from;
      if (up(from[1]) === up(to[1]) && from[0] === to[0]) continue;
      const scale = skin.look === LOOK.arches ? bay : 1, [a, b] = [p[4] / scale, q[4] / scale], rows = this.#rows(from, to, storey, up);
      this.face([at(p, from), at(q, from), at(q, to), at(p, to)], skin, [[a, rows[0]], [b, rows[0]], [b, rows[1]], [a, rows[1]]], rows[1]);
    }
    if (lift === null) return;
    for (let i = 1; i < path.length; i++) { const p = path[i - 1], q = path[i], o = profile[0], e = profile.at(-1); this.face([at(p, e), at(q, e), at(q, o), at(p, o)], profile[0][2]); }
  }
  #rows(from, to, storey, up) {
    if (storey) return [up(from[1]) / storey, up(to[1]) / storey];
    return from[0] === to[0] ? [up(from[1]), up(to[1])] : [0, Math.hypot(to[0] - from[0], to[1] - from[1])];
  }
  /** Closes the end of what was pulled along a path. `turn`: seen from the other side. */
  end(place, profile, turn) {
    const [u, v, a, b] = place, ring = profile.map(([out, y]) => [u + a * out, v + b * out, y]);
    this.face(turn ? ring.reverse() : ring, profile[0][2]);
    this.stopLine(ring[0], ring.at(-1));
  }
}

/** An oval as a path, from one angle to another (0: to the right, a quarter turn: to the front). */
export function oval(ru, rv, from, to, n) {
  const path = [];
  let long = 0;
  for (let i = 0; i <= n; i++) {
    const t = from + (to - from) * i / n, u = Math.cos(t) * ru, v = Math.sin(t) * rv, a = u / ru ** 2, b = v / rv ** 2, l = Math.hypot(a, b);
    if (i) long += Math.hypot(u - path[i - 1][0], v - path[i - 1][1]);
    path.push([u, v, a / l, b / l, long]);
  }
  return path;
}

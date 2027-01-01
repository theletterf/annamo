import { clamp } from '../shared/numbers.js';
import { hash } from '../shared/hash.js';
import { along, nearestAlong } from '../shared/line.js';
import { MOODS } from './cheer.js';
import { facing } from './company.js';
/* Who stands along the course of a marathon, and where. Draws nothing, so that the tests can run it. */
const PART = 24; // metres of the course that are filled at a time
const AHEAD = 130, BEHIND = 50; // metres along it where somebody stands
const ROOM = .85; // metres from one to the next
const NEAR = 3.3, CLEAR = 4.9, FAR = 17; // metres from the line: the least, what the runners need, and the most
const TAG = 'fans';

export class Fans {
  parts = new Map();
  /** `line`: the measured course. `ends`: metres along it where stages begin and end. `rows`: the barriers, as `fences` of traffic/closed.js gives them.
      `world`: { ready(x, z), raised(x, z), height(x, z), solid }. `kinds`: how many bodies there are. */
  constructor(line, ends, rows, world, kinds) {
    Object.assign(this, { line, ends, world, kinds, length: line.at(-1)[2], behind: new Map() });
    for (const row of rows) { // the barriers of each part of the course, and which side of them is outside
      const { s, x, z } = this.#nearest(row.x, row.z), out = (row.x - x) * -row.uz + (row.z - z) * row.ux < 0 ? -1 : 1, k = Math.floor(s / PART);
      this.behind.set(k, [...this.behind.get(k) ?? [], { ...row, out }]);
    }
  }
  /** The place on the course next to x, z: how far off, and how far along. With `k`, only round that part. */
  #nearest(x, z, k) {
    let best = { off: Infinity };
    for (let i = 1; i < this.line.length; i++) {
      if (k !== undefined && (this.line[i][2] < (k - 2) * PART || this.line[i - 1][2] > (k + 3) * PART)) continue;
      const [ax, az, s] = this.line[i - 1], [bx, bz] = this.line[i], t = nearestAlong(x, z, ax, az, bx - ax, bz - az);
      const X = ax + (bx - ax) * t, Z = az + (bz - az) * t, off = (x - X) ** 2 + (z - Z) ** 2;
      if (off < best.off) best = { off, x: X, z: Z, s: s + Math.hypot(X - ax, Z - az) };
    }
    best.off = Math.sqrt(best.off);
    return best;
  }
  /** How full it is at `s`, from 0 to 1: packed where a stage begins or ends, and here and there a group. */
  fill(s) {
    const end = Math.min(...this.ends.map(e => Math.abs(e - s)));
    return Math.max(clamp(1.25 - end / 60), .12 + .55 * hash(Math.floor(s / 37), 5) ** 1.5);
  }
  #free = (x, z) => !this.world.solid.out({ x, z }, .36);
  #stand(list, x, z, seed, k) {
    const { off, x: X, z: Z, s } = this.#nearest(x, z, k);
    if (off < NEAR) return;
    // they look where the runners come from
    const [fx, fz] = along(this.line, Math.max(0, s - off)), yaw = facing(fx - x, fz - z), a = Math.hypot(X - x, Z - z) || 1, ux = (Z - z) / a * .16, uz = -(X - x) / a * .16;
    this.world.solid.push(Object.assign([x - ux, z - uz, x + ux, z + uz], { low: true, slim: true, open: true }), TAG + k);
    let kind = seed * 7919 % 1 * this.kinds | 0;
    while (this.kinds > 6 && list.slice(-5).some(q => q.kind === kind)) kind = (kind + 1) % this.kinds; // no twins side by side
    list.push({ x, z, yaw, home: yaw, y: this.world.height(x, z), seed, kind, h: .95 + hash(seed * 1e4, 3) * .1, tone: .85 + .28 * hash(seed * 1e4, 4) });
  }
  /** The nearest place at the side of the road, `s` metres along, on the right (1) or the left (-1). `back`: whoever finds the
      front row taken. Null if nobody can stand there. */
  #kerb(s, side, back) {
    const { world } = this, [x, z, dx, dz] = along(this.line, s), ux = -dz * side, uz = dx * side;
    if (this.#railed(s, x, z, dx, dz, side)) return null;
    const fits = d => world.raised(x + ux * d, z + uz * d) && this.#free(x + ux * d, z + uz * d);
    let d = CLEAR;
    while (d < FAR && !fits(d)) d += .35;
    if (d >= FAR || world.solid.ray(x, z, x + ux * d, z + uz * d, world.height(x, z)) < 1) {
      if (back || world.raised(x, z)) return null;
      for (d = CLEAR - .35; d > NEAR && !fits(d);) d -= .35; // a narrow street
      if (d <= NEAR || world.solid.ray(x, z, x + ux * d, z + uz * d, world.height(x, z)) < 1) return null;
    }
    return { x: x + ux * d, z: z + uz * d, ux, uz };
  }
  /** Whether barriers run along that side there: then one stands behind them. */
  #railed(s, x, z, dx, dz, side) {
    const k = Math.floor(s / PART);
    return [k - 1, k, k + 1].some(i => this.behind.get(i)?.some(f => {
      const a = (f.x - x) * dx + (f.z - z) * dz, b = ((f.z - z) * dx - (f.x - x) * dz) * side;
      return b > 0 && Math.abs(f.ux * dx + f.uz * dz) > .8 && Math.abs(a) < f.n * 1.15 + 1;
    }));
  }
  #part(k) {
    const list = [];
    for (const { x, z, ux, uz, n, out } of this.behind.get(k) ?? []) { // behind the barriers
      const half = n * 1.15 - .5, many = Math.floor(2 * half / ROOM), full = Math.max(.45, this.fill(k * PART));
      for (let i = 0; i <= many; i++) {
        const seed = hash(x * 10 + i, z * 10, 7), u = -half + i * ROOM + (seed - .5) * .25, X = x + ux * u - uz * out * .62, Z = z + uz * u + ux * out * .62;
        if (hash(seed * 1e5, 2) < full && this.#free(X, Z)) this.#stand(list, X, Z, seed, k);
      }
    }
    for (let i = 0; i < PART / ROOM; i++) for (const side of [-1, 1]) for (const row of [0, 1]) {
      const s = k * PART + i * ROOM, seed = hash(k * 64 + i, side * 2 + row, 11);
      if (s > this.length || seed > this.fill(s) * (row ? .45 : 1)) continue;
      const at = this.#kerb(s + (seed - .5) * .3, side, row); // the second row finds the first one in the way
      if (at) this.#stand(list, at.x + at.ux * .05, at.z + at.uz * .05, hash(k * 64 + i, side * 2 + row, 13), k);
    }
    return list;
  }
  /** Fills what comes near and empties what is left behind: one part at a time. */
  step(s) {
    const lo = Math.max(0, Math.floor((s - BEHIND) / PART)), hi = Math.floor(Math.min(this.length, s + AHEAD) / PART);
    for (const k of this.parts.keys()) if (k < lo || k > hi) this.#drop(k);
    let best = null;
    for (let k = lo; k <= hi; k++) if (!this.parts.has(k) && (best === null || Math.abs(k * PART - s) < Math.abs(best * PART - s))) {
      const [x, z] = along(this.line, Math.min(this.length, (k + .5) * PART));
      if (this.world.ready(x, z)) best = k;
    }
    if (best !== null) this.parts.set(best, this.#part(best));
    return best !== null;
  }
  #drop(k) { this.world.solid.drop(TAG + k); this.parts.delete(k); }
  clear() { for (const k of [...this.parts.keys()]) this.#drop(k); }
  get list() { return [...this.parts.values()].flat(); }
}
/** What one does at a moment: claps most of the time, and more when a runner they cheer for is near. */
export function mood(seed, time, near) {
  const r = hash(Math.floor(time / 6 + seed * 10), seed * 1e5, 9);
  return near ? 1 + Math.floor(r * (MOODS - 1)) % MOODS : r < .55 ? 0 : 1 + Math.floor((r - .55) / .45 * (MOODS - 1));
}

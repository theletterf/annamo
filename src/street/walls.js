import { H } from '../shared/land.js';
import { clamp, lerp } from '../shared/numbers.js';
import { listAt } from '../shared/lists.js';

const CELL = 8, SLIM = .45;

/** Walls and the like that stop the wheel, each belonging to the tile that brought it. `low` marks what a giant steps over, and
    `slim` trunks and posts; one sees through or over what is `open`. */
export class Solid {
  m = new Map(); by = new Map();
  push(s, tag = 0) {
    const [a, b, c, d] = s;
    s.tag = tag;
    const cells = this.by.get(tag) ?? this.by.set(tag, new Set()).get(tag);
    for (let i = Math.floor(Math.min(a, c) / CELL); i <= Math.floor(Math.max(a, c) / CELL); i++)
      for (let j = Math.floor(Math.min(b, d) / CELL); j <= Math.floor(Math.max(b, d) / CELL); j++) {
        const k = i * 4096 + j;
        listAt(this.m, k).push(s);
        cells.add(k);
      }
  }
  drop(tag) {
    for (const k of this.by.get(tag) ?? []) {
      const list = this.m.get(k).filter(s => s.tag !== tag);
      if (list.length) this.m.set(k, list);
      else this.m.delete(k);
    }
    this.by.delete(tag);
  }
}

/** What the wheel and the eye run into. */
export class Walls extends Solid {
  /** While set, parked cars are not there. */
  noCars = false;
  near(x, z, f) {
    const I = Math.floor(x / CELL), J = Math.floor(z / CELL);
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) {
      const list = this.m.get(i * 4096 + j);
      if (list) for (const s of list) f(s);
    }
  }
  /** Walls count only on their own level: those of the Rondas say how low and how high they stand (lo, hi), all others stand on the ground. */
  met(s, y, g) { return s.lo === undefined ? y > g - 2 && y < g + 4 : y > s.lo - .8 && y < s.hi; }
  /** Pushes `p` out of the walls closer than `r`; a giant (`over`) steps over the low ones and brushes past trunks and posts. Returns the direction away from the last one it touched, or null. */
  out(p, r, y, over = false) {
    let hit = null;
    const g = H(p.x, p.z);
    y ??= g;
    for (let k = 0; k < 2; k++) this.near(p.x, p.z, s => {
      if (!this.met(s, y, g) || over && s.low || this.noCars && s.car) return;
      const [a, b, c, d] = s, dx = c - a, dz = d - b, near = over && s.slim ? Math.min(r, SLIM) : r;
      const t = clamp(((p.x - a) * dx + (p.z - b) * dz) / (dx * dx + dz * dz || 1));
      const ex = p.x - a - dx * t, ez = p.z - b - dz * t, l = Math.hypot(ex, ez);
      if (l >= near || l <= 1e-5) return;
      p.x += ex / l * (near - l);
      p.z += ez / l * (near - l);
      hit = [ex / l, ez / l];
    });
    return hit;
  }
  /** How far one sees from a to b before a wall: 1 all the way, less if one is between them. From high up (`over`) only houses count. */
  ray(ax, az, bx, bz, y, over = false) {
    let first = 1;
    const g = H(ax, az), rx = bx - ax, rz = bz - az;
    y ??= g;
    const steps = Math.ceil(Math.hypot(rx, rz) / 6), seen = new Set();
    for (let k = 0; k <= steps; k++) this.near(lerp(ax, bx, k / steps), lerp(az, bz, k / steps), s => {
      if (seen.has(s) || s.open || this.noCars && s.car) return;
      seen.add(s);
      if (over && (s.low || s.slim)) return;
      if (!this.met(s, y, g) || y > s.top - .6) return;
      const [a, b, c, d] = s, sx = c - a, sz = d - b, q = rx * sz - rz * sx;
      if (Math.abs(q) < 1e-9) return;
      const u = ((a - ax) * sz - (b - az) * sx) / q, v = ((a - ax) * rz - (b - az) * rx) / q;
      if (u > 0 && u < first && v >= 0 && v <= 1) first = u;
    });
    return first;
  }
}

import { inside } from '../shared/ring.js';
import { clamp } from '../shared/numbers.js';
/* A place below ground as one walks it: where the walls are, how high the roof is, which stretch is surveyed. Metres from the
   plan's origin, x east, z south. No drawing here. The plans come from tools/fetch/fetch_underground.py. */
export const SURVEYED = 0, SUPPOSED = 1, WIDE = 2;
const SHOULDERS = .2, CELL = 1, DOOR = 1; // metres: room for oneself, squares of the list of walls, how near the door leads out
/** One plan as a list of its stretches, each with the stairs that leave it: `to` is the stretch they lead to, `way` and `there` are where they stand on either side. */
export function storeys(plan) {
  const all = [plan, ...plan.more ?? []].map(p => new Cave({ ...p, height: plan.height, look: plan.look }));
  for (const s of plan.stairs ?? []) {
    const [a, b] = [s.slice(0, 4), s.slice(4)];
    for (const [[k, ...way], [to, ...there]] of [[a, b], [b, a]]) all[k].stairs.push({ to, way, there, down: all[to].level > all[k].level });
  }
  return all;
}
const VAULT = { slope: .75, rise: .9 }; // the roof climbs from the walls inwards

export class Cave {
  constructor(plan) {
    Object.assign(this, { origin: plan.origin, floors: plan.floors, height: plan.height, look: plan.look, way: plan.way, name: plan.name, level: plan.level, stairs: [] });
    this.rings = plan.walls.map(([ring]) => ring);
    this.sides = plan.walls.flatMap(([ring, kinds]) => kinds.map((kind, i) => {
      const a = i * 2, b = (a + 2) % ring.length;
      return { x0: ring[a], z0: ring[a + 1], x1: ring[b], z1: ring[b + 1], kind };
    }));
    this.cells = new Map();
    for (const s of this.sides) this.#list(s);
  }
  /** Puts a side into the squares it passes, and those next to them. */
  #list(s) {
    const lo = (a, b) => Math.floor(Math.min(a, b) / CELL) - 1, hi = (a, b) => Math.floor(Math.max(a, b) / CELL) + 1;
    for (let i = lo(s.x0, s.x1); i <= hi(s.x0, s.x1); i++) for (let j = lo(s.z0, s.z1); j <= hi(s.z0, s.z1); j++) {
      const key = i + ',' + j;
      if (this.cells.has(key)) this.cells.get(key).push(s);
      else this.cells.set(key, [s]);
    }
  }
  near(x, z) { return this.cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? []; }
  /** Whether a spot is within the walls. */
  open(x, z) { let c = false; for (const r of this.rings) if (inside(r, x, z)) c = !c; return c; }
  /** How far the next wall is, up to a metre. */
  clear(x, z) {
    let d = CELL;
    for (const s of this.near(x, z)) d = Math.min(d, reach(s, x, z).d);
    return d;
  }
  /** How high the roof is: lowest at the walls. */
  roof(x, z) { return this.height + Math.min(VAULT.rise, this.clear(x, z) * VAULT.slope); }
  /** What kind of stretch one stands in, as the floor there says. */
  kind(x, z) {
    const f = this.floors.find(([, [outline, ...holes]]) => inside(outline, x, z) && !holes.some(h => inside(h, x, z)));
    return f ? f[0] : SURVEYED;
  }
  /** Moves someone by (dx, dz), along the walls where they are in the way. Returns how far that was. */
  walk(you, dx, dz) {
    let x = you.x + dx, z = you.z + dz;
    for (let n = 0; n < 4; n++) {
      let worst = null, least = SHOULDERS - 1e-4;
      for (const s of this.near(x, z)) { const r = reach(s, x, z); if (r.d < least) { least = r.d; worst = r; } }
      if (!worst) break;
      if (worst.d < 1e-6) return 0;
      const k = SHOULDERS / worst.d;
      x = worst.x + (x - worst.x) * k; z = worst.z + (z - worst.z) * k;
    }
    if (!this.open(x, z) || this.clear(x, z) < SHOULDERS * .6) return 0;
    const moved = Math.hypot(x - you.x, z - you.z);
    you.x = x; you.z = z;
    return moved;
  }
  /** Just inside a door or the foot of a stair, looking in. */
  arrive([x, z, yaw] = this.way) { return { x: x + Math.sin(yaw) * 2.4, z: z - Math.cos(yaw) * 2.4, yaw }; }
  /** Whether someone stands in the door to the street. */
  leaving(you) { return !!this.way && by(this.way, you); }
  /** The stairs someone steps onto. */
  climbing(you) { return this.stairs.find(s => by(s.way, you)) ?? null; }
}
const by = ([x, z], you) => Math.hypot(you.x - x, you.z - z) < DOOR;
/** The point of a side nearest to (x, z), and how far it is. */
function reach({ x0, z0, x1, z1 }, x, z) {
  const dx = x1 - x0, dz = z1 - z0, t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)), X = x0 + dx * t, Z = z0 + dz * t;
  return { x: X, z: Z, d: Math.hypot(x - X, z - Z) };
}
/** Cuts triangles until no edge is longer than `most`. An edge is always cut in its middle, so that neighbours still meet. */
export function fine(triangles, most) {
  const out = [], todo = [...triangles], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  while (todo.length) {
    const t = todo.pop(), long = [0, 1, 2].filter(i => Math.hypot(t[i][0] - t[(i + 1) % 3][0], t[i][1] - t[(i + 1) % 3][1]) > most);
    if (!long.length) { out.push(t); continue; }
    if (long.length === 3) {
      const [a, b, c] = t, p = mid(a, b), q = mid(b, c), r = mid(c, a);
      todo.push([a, p, r], [p, b, q], [r, q, c], [p, q, r]);
      continue;
    }
    // one edge: two triangles. Two edges: cut off their corner, then the four-sided rest.
    const i = long.length === 1 ? long[0] : (long[0] === 0 && long[1] === 2 ? 2 : long[0]), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3];
    if (long.length === 1) { const p = mid(a, b); todo.push([a, p, c], [p, b, c]); }
    else { const p = mid(a, b), q = mid(b, c); todo.push([p, b, q], [a, p, q], [a, q, c]); }
  }
  return out;
}

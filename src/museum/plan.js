import { Cave } from '../underground/cave.js';
/* A museum as one walks it: rooms, the passages between them, benches in the way. Metres from the middle of the house, x east, z south.
   No drawing here. The rooms come from museums/<id>/museum.json. */
export const WALL = 0, BENCH = 1; // what stands at the edge of the floor
/** Which way is out through each wall of a room: [dx, dz]. */
const OUT = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
const holds = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

/** The sides of floored squares with no floor behind them, by the corner they start from, each with the floor to its right. */
function edges(boxes, solid) {
  const all = [...boxes, ...solid], cuts = k => [...new Set(all.flatMap(b => [b[k], b[k + 2]]))].sort((a, b) => a - b), xs = cuts(0), zs = cuts(1), sides = new Map();
  const on = (list, i, j) => list.some(b => holds(b, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)), floored = (i, j) => on(boxes, i, j) && !on(solid, i, j);
  const add = (a, b, i, j) => { if (!floored(i, j)) sides.set(String(a), [...sides.get(String(a)) ?? [], { a, b, kind: on(solid, i, j) ? BENCH : WALL }]); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) if (floored(i, j)) {
    const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
    add([x0, z0], [x1, z0], i, j - 1); add([x1, z0], [x1, z1], i + 1, j); add([x1, z1], [x0, z1], i, j + 1); add([x0, z1], [x0, z0], i - 1, j);
  }
  return sides;
}
/** The outlines of a floor made of boxes, less the boxes that stand on it, each with what is behind its sides: [[ring, kinds], ...]. */
export function outlines(boxes, solid) {
  const sides = edges(boxes, solid), rings = [];
  for (const list of sides.values()) while (list.length) {
    const ring = [], kinds = [];
    for (let s = list.pop(); s; s = sides.get(String(s.b))?.pop()) { ring.push(...s.a); kinds.push(s.kind); }
    rings.push([ring, kinds]);
  }
  return rings;
}

/** Where a painting hangs: the middle of it on the wall, the way it looks into the room, and its size. As high as its picture wants it: photographs are
    often cut a little closer than the canvas. */
export function hang(work, rooms) {
  const { box: [x0, z0, x1, z1] } = rooms.find(r => r.id === work.room), [dx, dz] = OUT[work.wall], w = work.size[0], h = w * work.pixels[1] / work.pixels[0];
  // `at`: metres from the middle of the wall to the right, for someone who looks at it
  const x = dx ? dx > 0 ? x1 : x0 : (x0 + x1) / 2 - dz * work.at, z = dz ? dz > 0 ? z1 : z0 : (z0 + z1) / 2 + dx * work.at;
  return { work, x, z, y: Math.max(1.62, .8 + h / 2), w, h, nx: -dx, nz: -dz, yaw: Math.atan2(-dx, -dz) };
}

/** Everything of a museum that someone on foot can meet. */
export class Floor {
  constructor(museum, origin) {
    const { rooms, passages, benches, height, way, works } = museum;
    Object.assign(this, { rooms, passages, benches, height, way });
    const boxes = [...rooms.map(r => r.box), ...passages], walls = outlines(boxes, benches);
    this.cave = new Cave({ origin, height, way, walls, floors: boxes.map(([x0, z0, x1, z1]) => [0, [[x0, z0, x1, z0, x1, z1, x0, z1]]]) });
    this.hung = works.map(w => hang(w, rooms));
  }
  /** What the maps draw. */
  plan(name) { const { origin, rings, way } = this.cave; return { name, origin, rings, way, stairs: [], floors: [[0, rings]] }; }
  room(x, z) { return this.rooms.find(r => holds(r.box, x, z)) ?? null; }
}

const REACH = 5.5, WIDE = .62; // metres, and radians to either side: how near and how straight one has to face a painting
/** The painting someone at (x, z) looks at along `yaw`, or null. Big ones are seen from further away. */
export function faced(hung, { x, z }, yaw) {
  let best = null, least = Infinity;
  for (const p of hung) {
    const dx = p.x - x, dz = p.z - z, far = Math.hypot(dx, dz), front = -(dx * p.nx + dz * p.nz);
    if (front < .1 || far > REACH + p.w / 2) continue;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, -dz) - yaw), Math.cos(Math.atan2(dx, -dz) - yaw)));
    if (off > WIDE + Math.atan(p.w / 2 / far) * .5) continue;
    const score = off * 3 + far * .3;
    if (score < least) { least = score; best = p; }
  }
  return best;
}

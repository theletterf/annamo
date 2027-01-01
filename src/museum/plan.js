import { Cave } from '../underground/cave.js';
/* A museum as one walks it: rooms, the passages between them, benches and sculptures in the way, stairs to another floor. Metres from the middle of the house, x east, z south.
   No drawing here. The rooms come from museums/<id>/museum.json. */
export const WALL = 0, BENCH = 1; // what stands at the edge of the floor
const NICHE = [1.3, .8]; // metres: how far a flight of stairs goes into its wall, and half its width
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
  const { box: [x0, z0, x1, z1], high } = rooms.find(r => r.id === work.room), [dx, dz] = OUT[work.wall], w = work.size[0], h = w * work.pixels[1] / work.pixels[0];
  // `at`: metres from the middle of the wall to the right, for someone who looks at it
  const x = dx ? dx > 0 ? x1 : x0 : (x0 + x1) / 2 - dz * work.at, z = dz ? dz > 0 ? z1 : z0 : (z0 + z1) / 2 + dx * work.at;
  return { work, x, z, y: work.y ?? Math.max(1.62, .8 + h / 2), w, h, high, nx: -dx, nz: -dz, yaw: Math.atan2(-dx, -dz) };
}

/** The floor a sculpture takes up, its plinth and all. */
const foot = ({ at: [x, z], plinth: [w, d] }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
/** One end of a flight of stairs: where one stands before it, looking into the room, and the hole it makes in the wall. */
function flight([x, z, yaw], down, rooms) {
  const [dx, dz] = [-Math.round(Math.sin(yaw)), Math.round(Math.cos(yaw))], { box } = rooms.find(r => holds(r.box, x, z)), [deep, half] = NICHE;
  const wall = dx ? box[dx > 0 ? 2 : 0] : box[dz > 0 ? 3 : 1], far = wall + (dx + dz) * deep, [a, b] = [Math.min(wall, far), Math.max(wall, far)];
  return { x: dx ? wall : x, z: dz ? wall : z, dx, dz, down, deep, half, box: dx ? [a, z - half, b, z + half] : [x - half, a, x + half, b] };
}

/** Everything of a museum that someone on foot can meet. */
export class Floor {
  constructor(museum, origin) {
    const { passages, benches, height, way, works, stairs = [], sculptures = [], photos = [], levels = [{ shift: [0, 0] }] } = museum, rooms = museum.rooms.map(r => ({ high: height, level: 0, ...r }));
    Object.assign(this, { rooms, passages, benches, way, sculptures, photos, levels });
    const boxes = [...rooms.map(r => r.box), ...passages], walls = outlines(boxes, [...benches, ...sculptures.map(foot)]);
    this.cave = new Cave({ origin, height, way, walls, floors: boxes.map(([x0, z0, x1, z1]) => [0, [[x0, z0, x1, z0, x1, z1, x0, z1]]]) });
    for (const s of stairs) this.cave.stairs.push({ way: s.slice(0, 3), there: s.slice(3), down: false }, { way: s.slice(3), there: s.slice(0, 3), down: true });
    this.flights = this.cave.stairs.map(({ way: at, down }) => flight(at, down, rooms));
    this.hung = works.map(w => hang(w, rooms));
  }
  /** What the maps draw of the floor at (x, z). The floors lie side by side here, on the map one above the other. */
  plan(name, x = this.way[0], z = this.way[1]) {
    const level = this.level(x, z), { name: storey, shift: [dx, dz] } = this.levels[level], { origin: [ox, oz], way, stairs } = this.cave, here = ([a, b]) => this.level(a, b) === level;
    const rings = this.cave.rings.filter(r => here(r));
    return { name: [name, storey].filter(Boolean).join(' · '), origin: [ox - dx, oz - dz], rings, way: here(way) ? way : null, stairs: stairs.filter(s => here(s.way)), floors: [[0, rings]] };
  }
  /** Which floor a spot is on: that of the nearest room. */
  level(x, z) {
    const off = ({ box: [x0, z0, x1, z1] }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
    return this.rooms.reduce((a, b) => off(b) < off(a) ? b : a).level;
  }
  /** The painting of this room that someone looks at, see below. */
  faced(you, yaw) { const room = this.room(you.x, you.z)?.id; return faced(this.hung.filter(h => h.work.room === room), you, yaw); }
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

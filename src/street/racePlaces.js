import { H } from '../shared/land.js';
/* What stands along the course of a marathon, and where, from the lists of world/marathon.json: arches where stages begin and end, a sign at each
   kilometre, and tables with water. Draws nothing, so that the tests can run it. */
export const TABLE = { long: 6, deep: .76, high: .86 }; // three tables in a row, along the course
const KEEP = 3.2, GOOD = 4.3; // metres from the line that stay free, and that are enough not to look any further
const LEG = .55, PASS = 2.6; // how thick an arch is, from its middle, and the least metres from the line to its legs
const OURS = /^(closures|stands|fans)/; // what the race puts up itself
const rows = (list, n) => Array.from({ length: (list?.length ?? 0) / n }, (_, i) => list.slice(i * n, i * n + n)), rad = degrees => degrees * Math.PI / 180;
const way = h => ({ ux: Math.cos(rad(h)), uz: Math.sin(rad(h)) });
const spot = ([x, z, h, off]) => ({ x, z, off, ...way(h) });

/** `left` and `right`: metres from the line to the legs of an arch. `off`: metres to the right of the line, 0 where nothing finds room. */
export const racePlaces = plan => ({
  arches: rows(plan.arches, 5).map(([x, z, h, left, right]) => ({ x, z, left, right, ...way(h) })),
  signs: rows(plan.signs, 4).map(spot),
  tables: rows(plan.tables, 4).map(spot)
});
/** How a thing is turned about the y axis whose far side (-z) looks along the course. Its x is then to the right of the line. */
export const turned = ({ ux, uz }) => Math.atan2(-ux, -uz);
/** A place `right` metres to the right of p and `on` metres further along the course. */
export const from = ({ x, z, ux, uz }, right, on) => [x - uz * right + ux * on, z + ux * right + uz * on];

/** How far one gets from a towards b before a house, a fence or a parapet: 1 all the way. What the race itself puts up does not count, nor do
    parked cars while there are none. */
export function open(solid, [ax, az], [bx, bz], y = H(ax, az)) {
  const rx = bx - ax, rz = bz - az, n = Math.ceil(Math.hypot(rx, rz) / 4);
  const g = H(ax, az);
  let first = 1;
  for (let k = 0; k <= n; k++) solid.near(ax + rx * k / n, az + rz * k / n, s => {
    const sx = s[2] - s[0], sz = s[3] - s[1], q = rx * sz - rz * sx;
    if (OURS.test(s.tag) || s.car && solid.noCars || Math.abs(q) < 1e-9 || !solid.met(s, y, g)) return;
    const u = ((s[0] - ax) * sz - (s[1] - az) * sx) / q, v = ((s[0] - ax) * rz - (s[1] - az) * rx) / q;
    if (u > 0 && u < first && v >= 0 && v <= 1) first = u;
  });
  return first;
}
/** How far from the line, up to `far`, a thing has room at a place. `deep`: how far it reaches behind that, `half` along the course both ways. */
const roomAt = (p, solid, side, far, deep, half) => Math.min(...[-half, 0, half].map(on => (far + deep) * open(solid, from(p, 0, on), from(p, side * (far + deep), on), p.y))) - deep;
/** Where a thing at the side of the road stands: as far from the line as `off` says, or nearer where a house or a parapet is in the way, or else on the
    other side, or a few steps on. `p.y` is how high the street lies there. Null if it would leave too little of the street everywhere. */
export function beside(p, solid, deep, half = 0) {
  const far = Math.abs(p.off), right = Math.sign(p.off);
  let best = { room: 0 };
  search: for (const on of [0, 4, -4, 8, -8, 12, -12, 18, -18, 26, -26]) for (const side of [right, -right]) {
    const [x, z] = from(p, 0, on), q = { ...p, x, z }, room = roomAt(q, solid, side, far, deep, half);
    if (room > best.room) best = { q, side, room };
    if (room >= GOOD) break search;
  }
  if (best.room < KEEP) return null;
  const { q, side, room } = best, [x, z] = from(q, side * room, 0);
  return { ...q, x, z, side };
}
/** An arch whose legs stand clear of the houses. */
export function offWalls(p, solid) {
  const room = (side, far) => Math.max(PASS, open(solid, [p.x, p.z], from(p, side * (far + LEG), 0), p.y) * (far + LEG) - LEG);
  return { ...p, left: room(-1, p.left), right: room(1, p.right) };
}
/** The four walls round a thing w metres wide and l long whose middle is `right` of the place p. One sees over them. */
export function around(p, right, w, l) {
  const q = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => from(p, right + a / 2, b / 2));
  return q.map((a, i) => Object.assign([...a, ...q[(i + 1) % 4]], { low: true, open: true }));
}
/** Those who hand out the water, behind the table: where, and the way they look, which is across the road. */
export const helpers = p => [-1.9, .1, 2].map(on => { const [x, z] = from(p, p.side * .78, on); return { x, z, home: Math.atan2(-p.uz * p.side, p.ux * p.side) }; });
/** Cups on the road after a table, where runners dropped them: metres to the right of its middle and along. */
export const dropped = (p, many, random) => Array.from({ length: many }, () => [-p.side * (.9 + random() ** 1.5 * 4.5), 1 + random() ** 1.3 * 24]);

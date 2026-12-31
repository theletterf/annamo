/* Riding buses and trams: where one can stand in them, how a tram with a rider drives, and which stop is where. No drawing here. */
import { boardable } from './operators.js';
import { boarding } from '../street/kerb.js';
import { point } from './transit.js';
import { listAt } from '../shared/lists.js';

/** Metres a second from stop to stop, halts and red lights included, as measured on the game's own buses. */
export const PACE = 6;
const LEAVES = 25; // seconds after its time at a stop that a bus is, typically, really under way: doors, and the light ahead

/** Seconds until a bus or tram can be boarded at a stop, or null once it has left. `a` is its timetabled arrival, `dist` the stops along
    its way, `c` the vehicle if it is on the streets ({ s, door }). A bus drives faster than its timetable and waits at each stop for its
    time, so it pulls in soon after it is due out of the stop before; a tram that nobody has waited for yet keeps to the timetable. */
export function boardWait(a, now, dist, c, bus) {
  const here = dist[a.stop];
  if (c && c.s > here + 3) return null;
  if (c && c.door > 0 && here - c.s < 3) return 0;
  const due = bus && a.before != null ? Math.min(a.at, a.before + LEAVES + (here - dist[a.stop - 1]) / PACE) : a.at;
  if (!c) return due - now < -8 ? null : Math.max(0, due - now);
  // Still short of the stop before: it waits there for its time. Otherwise only the way left counts.
  const holds = bus && a.stop && c.s < dist[a.stop - 1] + 3;
  return Math.max((here - c.s) / PACE, holds ? due - now : 0);
}

/** A driven tram: runs at a tram's usual speed between stops, not the timetable's average, and halts at each one with its doors open. */
export function drivenStep(c, dt) {
  const limit = Math.min(11.1, boarding(c, dt));
  c.v += Math.max(-2 * dt, Math.min(1.1 * dt, limit - c.v));
  c.s = Math.min(c.run.points.at(-1)[2], c.s + c.v * dt);
}

/* One place in a vehicle is `a` metres ahead of its middle and `u` to its right. A frame is a rigid piece of it: it holds `from`..`to`
   along the vehicle, has its own middle `mid`, and stands at x, y, z heading yaw (0 looks to -z, as the models do). */
export const frameAt = (frames, a) => frames.find(f => a >= f.from && a <= f.to) ?? frames.reduce((b, f) => Math.abs(f.mid - a) < Math.abs(b.mid - a) ? f : b);
export function place(frames, a, u) {
  const f = frameAt(frames, a), s = Math.sin(f.yaw), c = Math.cos(f.yaw), l = a - f.mid;
  return { x: f.x - s * l + c * u, y: f.y, z: f.z - c * l - s * u, yaw: f.yaw };
}

export const SHAPES = {
  bus: { from: -5.8, to: 5.8, half: 1.2, floor: .38, doors: [4.6, -.4], seats: [2.9, 2, 1.1, -1.9, -2.8, -3.7, -4.6] },
  bendy: { from: -11.7, to: 5.8, half: 1.2, floor: .38, doors: [4.6, -.4, -8.6], seats: [2.9, 2, 1.1, -1.9, -2.8, -5.2, -6.1, -7, -10.2, -11] },
  tram: { from: -16.2, to: 16.2, half: 1.24, floor: .36, doors: [-14, -5.5, 5.5, 14], seats: [-12, -11.1, -8, -7.1, -1.1, -.2, .7, 7.1, 8, 11.1, 12] }
};
export const DOOR = .75; // half the width of a doorway
export const doorAt = (shape, a) => shape.doors.find(d => Math.abs(a - d) < DOOR);

/** The one of several places along a vehicle that is nearest to `a`. */
export const nearest = (places, a) => places.reduce((b, p) => Math.abs(p - a) < Math.abs(b - a) ? p : b);
/** The sides with doors: a tram opens on both (-1 left, 1 right), a bus on the right only. */
export const sidesOf = kind => kind === 'tram' ? [-1, 1] : [1];
/** The rigid pieces of a bus: one, or two with a joint between them. */
export function busFrames(c, bendy, y = c.y) {
  const { x, z, yaw, trailer: t } = c;
  if (!bendy) return [{ from: -5.8, to: 5.8, mid: 0, x, y, z, yaw }];
  return [{ from: -3.5, to: 5.8, mid: 0, x, y, z, yaw }, { from: -11.7, to: -3.5, mid: -7.77, x: t.x, y: t.y ?? y, z: t.z, yaw: t.yaw }];
}
/** Who sits and stands inside already: the same people whenever the same vehicle is boarded. */
export function passengers(id, { doors, seats, half, to }) {
  let seed = 0; for (const ch of String(id)) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const rnd = () => (seed = (seed * 7919 + 13) % 9973) / 9973, list = [];
  for (const a of seats) for (const s of [-1, 1]) if (rnd() < .38) list.push({ a: a + .02, u: s * (half - .36), h: 0, does: 'sits', seed: rnd() });
  for (const d of doors.slice(1)) if (rnd() < .7) list.push({ a: d + (rnd() - .5), u: -.62 * (rnd() < .5 ? -1 : 1), h: rnd() * 6, does: rnd() < .4 ? 'reads' : 'stands', seed: rnd() });
  list.push({ a: to - .75, u: -.55, h: 0, does: 'sits', seed: .5 }); // the driver
  return list;
}

/** Where a step from [a, u] ends: in the aisle, in a doorway, or out. `sides`: -1, 1 for the sides whose doors stand open. */
export function walkIn(shape, a, u, da, du, sides) {
  const na = Math.min(shape.to - .5, Math.max(shape.from + .5, a + da)); let nu = u + du;
  const door = doorAt(shape, na), wide = door !== undefined ? shape.half - .1 : .34;
  if (Math.abs(nu) > wide) {
    if (door !== undefined && sides.includes(Math.sign(nu))) return { a: na, u: nu, out: Math.abs(nu) > shape.half + .15 ? Math.sign(nu) : 0 };
    nu = Math.sign(nu) * wide;
    // Beside a seat one does not slide into it from a doorway.
    if (Math.abs(u) > .36) return { a, u, out: 0 };
  }
  return { a: na, u: nu, out: 0 };
}

const CELL = 40, key = (x, z) => Math.round(x / CELL) + ',' + Math.round(z / CELL);
/** Every place in the city where vehicles of a timetable halt, with the [pattern, stop] pairs that halt there. */
export function stopIndex(transit, names, open = () => true) {
  const stops = [], grid = new Map();
  const near = (x, z, r, fits = () => true) => { let best = null, d = r; const n = Math.ceil(r / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const s of grid.get(key(x + i * CELL, z + j * CELL)) ?? []) { const l = Math.hypot(s.x - x, s.z - z); if (l < d && fits(s)) { d = l; best = s; } } return best; };
  transit.data.patterns.forEach(([op, line, path, dist, own], pattern) => boardable(op) && dist.forEach((s, i) => {
    const [x, z] = transit.place(path, s); if (!open(x, z)) return;
    // The other side of the street is another stop: only vehicles going the same way share one.
    const [a, b] = transit.place(path, s - 4), [u, v] = transit.place(path, s + 4), l = Math.hypot(u - a, v - b) || 1, right = [-(v - b) / l, (u - a) / l];
    let stop = near(x, z, 14, q => q.right[0] * right[0] + q.right[1] * right[1] > 0);
    if (!stop) {
      stop = { x, z, right, refs: [], lines: new Set(), name: (typeof own?.[i] === 'string' ? own[i] : names(x, z, right)) ?? '' }; stops.push(stop); listAt(grid, key(x, z)).push(stop); }
    stop.refs.push([pattern, i]); stop.lines.add(line);
  }));
  return { stops, near };
}

/** The first stop that a vehicle `s` metres along its way has not left behind by more than `slack`. */
export function stopAhead(dist, s, slack = 3) { let i = 0; while (i < dist.length - 1 && dist[i] < s - slack) i++; return i; }
/** The last stop of a pattern that lies inside the map, seen from stop `from` on. */
export function lastInside(transit, pattern, from, open) {
  const [, , path, dist] = transit.data.patterns[pattern]; let i = from;
  while (i + 1 < dist.length && open(...transit.place(path, dist[i + 1]))) i++;
  return i;
}
export const tidy = name => name.split('|')[0].trim();

/** Looks up the name of a bus stop in bus_names.json rows: [x, z, name]. */
export function namer(rows) {
  const grid = new Map();
  for (const r of rows) listAt(grid, key(r[0], r[1])).push(r);
  return (x, z) => { let best = '', d = 25; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, name] of grid.get(key(x + i * CELL, z + j * CELL)) ?? []) { const l = Math.hypot(a - x, b - z); if (l < d) { d = l; best = name; } } return best; };
}

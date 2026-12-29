/* A station with two side platforms, as one walks it: platforms, the way out at each end, a hall above the tracks, the stairs to
   the street. x along the tracks, z to the right of them, y from the platform up. No drawing here. */
import { inside, site } from './lines.js';
import { TRAIN } from './service.js';
export const PIT = 1.1, STEP = .28;
export const PASS = { from: 4.3, to: 6.9, flat: 3, run: 7.4, high: 2.5 }, HALL = { deep: 16, wide: 8, high: 2.75, lane: 3.4 }, UP = { a: 8.4, b: 11.4, run: 5.6, rise: 3.4 }, LINK = { a: .1, b: 2.4, run: 5 };
export const ESC = { wide: 1.2, clear: .26, over: .75, speed: .5 }; // the escalator along the outer wall of each stair: its width, how far from its middle one can stand, how far its rails reach past the steps, m/s
export const COLUMNS = [[6.6, 3.9], [12.6, 3.1]], GATE = { long: .8, step: 1.05 };
const R = .3; // room for one's shoulders
/** ways: the entrances in the street that lead here (net.js); others: the lines one can change to. */
export function plan(spec, line, ways = [], others = []) {
  const q = site(line, spec.name); if (!q) return null;
  if (spec.generic) { q.gap = 3.5; q.decks = q.decks.map(d => d && { half: Math.min(60, Math.max(TRAIN.long / 2 + 1, d.half)), edge: 1.6, wide: Math.min(5, Math.max(3.6, d.wide)) }); if (spec.size) q.decks = q.decks.map(d => ({ edge: 1.6, half: spec.size.half, wide: spec.size.wide ?? d?.wide ?? 4 })); }
  // Where the map has both tracks on one line, or a tube for each, the spec says how far apart they are drawn.
  else if (spec.gap) { q.gap = spec.gap; q.decks = q.decks.map(() => ({ half: spec.half, edge: spec.gap / 2, wide: spec.wide })); }
  // The edge lies close to the train, whatever the outline on the map says: it is good to a hand's breadth or two, and one has to get in.
  const half = q.decks[0]?.half ?? spec.half ?? Math.max(45, TRAIN.long / 2 + 1), edge = q.gap / 2 + Math.min(TRAIN.wide / 2 + .1, Math.max(q.decks[0]?.edge ?? 1.5, TRAIN.wide / 2 + .08)), wall = edge + (q.decks[0]?.wide ?? 4), top = spec.hall ?? 4.6;
  const far = half + PASS.flat + PASS.run, end = far + HALL.deep, zones = [], blocks = [], exits = [];
  const zone = (x0, x1, z0, z1, y = () => 0, more = {}) => zones.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, ...more });
  const lane = Math.max(spec.style ? edge + .5 : 0, Math.min(PASS.from, wall - 2.7)), shut = lane + (PASS.to - PASS.from);
  for (const d of [1, -1]) {
    zone(-half - .6, half + .6, d * (edge + R), d * (wall - .55), () => 0, { deck: d });
    for (const e of [1, -1]) {
      zone(e * half, e * (half + PASS.flat + .05), d * (lane + R), d * (shut - R));
      const rise = x => (Math.abs(x) - half - PASS.flat) / PASS.run * top, m = shut - ESC.wide / 2, foot = half + PASS.flat;
      zone(e * foot, e * far, d * (lane + R), d * (shut - ESC.wide - ESC.clear), rise); zone(e * foot, e * far, d * (m - ESC.clear), d * (m + ESC.clear), rise, { lifts: e });
      for (const s of [-1, 1]) for (const [x0, x1, y] of [[foot - ESC.over, foot, 0], [far, far + ESC.over, top]]) { const z = d * (m + s * .56); blocks.push({ x0: Math.min(e * x0, e * x1) + .15, x1: Math.max(e * x0, e * x1) - .15, z0: z - .1, z1: z + .1, y }); }
    }
  }
  const spots = ways.map(k => { const [s, t] = inside(q, k.x, k.z); return { ...k, s, t }; });
  for (const e of [1, -1]) {
    zone(e * (far - .05), e * (end - R), -HALL.wide + R, HALL.wide - R, () => top, { hall: e });
    // The gates: posts, and lanes between them.
    for (let z = -HALL.wide; z < HALL.wide - .1; z += 1.05) blocks.push({ x0: Math.min(e * (far + HALL.lane - .8), e * (far + HALL.lane + .8)), x1: Math.max(e * (far + HALL.lane - .8), e * (far + HALL.lane + .8)), z0: z - .14, z1: z + .14, y: top, gate: e });
    const block = (x0, x1, z0, z1) => blocks.push({ x0: Math.min(e * x0, e * x1), x1: Math.max(e * x0, e * x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y: top }), side = ways.length && spots.some(k => Math.sign(k.s) === e && k.kind === 'lift') ? Math.sign(spots.find(k => Math.sign(k.s) === e && k.kind === 'lift').t) || 1 : 1;
    for (const [x, z] of COLUMNS) for (const d of [1, -1]) block(far + x - .25, far + x + .25, d * z - .25, d * z + .25);
    block(end - .75, end, -1.6, 1.6); block(end - .62, end, -side * 4.6 - 1.45, -side * 4.6 + 1.45); block(far + 12.45, far + 13.4, HALL.wide - .82, HALL.wide); block(far + 7.95, far + 8.05, -.66, .66); // ticket machines, booth, drinks, the map on its legs
    const here = spots.filter(k => Math.sign(k.s) === e), stairs = here.filter(k => k.kind === 'stairs').sort((a, b) => a.t - b.t);
    stairs.slice(0, 2).forEach((k, i) => {
      const d = stairs.length > 1 ? (i ? 1 : -1) : Math.sign(k.t) || 1; exits.push({ ...k, e, d });
      zone(e * (far + UP.a + R), e * (far + UP.b - R), d * (HALL.wide - R - .05), d * (HALL.wide + UP.run), (x, z) => top + Math.max(0, Math.abs(z) - HALL.wide) / UP.run * UP.rise, { exit: exits.length - 1 });
    });
    const lift = here.find(k => k.kind === 'lift'); if (lift) exits.push({ ...lift, e, d: Math.sign(lift.t) || 1 });
  }
  // Passages to other lines, before the gates: one steps through a side wall of the hall.
  const links = others.slice(0, 4).map((l, i) => ({ ...l, e: i < 2 ? 1 : -1, d: i & 1 ? -1 : 1 }));
  for (const { e, d } of links) zone(e * (far + LINK.a + R), e * (far + LINK.b - R), d * (HALL.wide - R - .05), d * (HALL.wide + LINK.run), () => top);
  const p = { ...q, spec, line, links, half, edge, wall, lamp: spec.lamp ? edge + spec.lamp : wall - 1.45, top, far, end, lane, shut, zones, blocks, exits };
  furnish(p); return p;
}
/** What stands along the wall of the platforms in platforms.js, bay by bay as one reads the wall, and how much room each takes: half its width, its depth. */
const maps = (i, p) => i === Math.round(p.bays * p.spec.maps) ? 'maps' : null, SETS = {
  stone: (i, p) => maps(i, p) ?? (i % 8 === 4 ? 'post' : i % 4 === 1 ? 'ad' : i % 4 === 3 ? 'rest' : null),
  glass: (i, p) => maps(i, p) ?? (i % 6 === 1 ? 'fire' : i % 3 === 2 ? 'bench' : null),
  tube: (i, p) => maps(i, p) ?? (p.spec.arches ? [null, 'arch', null, 'fire', 'arch', 'ad'][i % 6] : i % 6 === 5 ? 'fire' : i % 3 === 1 ? 'bench' : i % 3 === 2 ? 'ad' : null),
}, ROOM = { stone: { ad: [1.1, 1], maps: [1.1, 1], post: [.3, .8] }, glass: { bench: [1.05, .9], fire: [.6, .5] }, tube: { bench: [1.2, 1.05], ad: [1.15, .7], maps: [1.15, .7] } };
function along(p, pick, room) {
  for (const d of [1, -1]) for (let i = 0; i < p.bays; i++) {
    const kind = pick(d > 0 ? i : p.bays - 1 - i, p), x = -p.half + (i + .5) * p.bay, [w, deep] = room[kind] ?? []; if (!kind) continue; p.things.push({ kind, x, d });
    if (w) p.blocks.push({ x0: x - w, x1: x + w, z0: Math.min(d * (p.wall - deep), d * p.wall), z1: Math.max(d * (p.wall - deep), d * p.wall), y: 0 });
  }
}
/** Benches, bins and the lift of each platform, bay by bay. The pilasters stand between the bays. */
function furnish(p) {
  const { spec, half, wall, blocks } = p, bay = spec.bay; p.bays = Math.floor(2 * half / bay); p.bay = 2 * half / p.bays; p.things = [];
  if (spec.style) return along(p, SETS[spec.style], ROOM[spec.style]);
  const deep = spec.floor.tone ? .75 : 1; // a ledge along the wall takes less room than a bench
  for (const d of [1, -1]) {
    const lift = Math.round(p.bays * (spec.lift ?? .68));
    for (let i = 0; i < p.bays; i++) {
      const x = -half + (i + .5) * p.bay;
      if (i === lift) { p.things.push({ kind: 'lift', x, d }); blocks.push({ x0: x - 1.9, x1: x + 1.9, z0: Math.min(d * (wall - 1.75), d * wall), z1: Math.max(d * (wall - 1.75), d * wall), y: 0 }); continue; }
      if (i === Math.round(p.bays * spec.maps)) { p.things.push({ kind: 'maps', x, d }); continue; }
      if (i % 5 !== (d > 0 ? 4 : 2)) { p.things.push({ kind: 'bench', x, d }); blocks.push({ x0: x - 1.25, x1: x + 1.25, z0: Math.min(d * (wall - deep), d * wall), z1: Math.max(d * (wall - deep), d * wall), y: 0 }); }
      if (i % 3 === 1) { p.things.push({ kind: 'bin', x: x + p.bay * .36, d }); blocks.push({ x0: x + p.bay * .36 - .5, x1: x + p.bay * .36 + .5, z0: Math.min(d * (wall - .9), d * wall), z1: Math.max(d * (wall - .9), d * wall), y: 0 }); }
      if (i % 3 === 0) p.things.push({ kind: 'fire', x: x - p.bay / 2 + .02, d });
      if (i % 4 === 1) p.things.push({ kind: 'way', x: x - p.bay * .25, d });
    }
  }
}
/** The height of the floor for someone at height y, or null where nobody can stand. */
export function floor(p, x, z, y) {
  for (const b of p.blocks) if (Math.abs(b.y - y) < 1.5 && x > b.x0 - (b.gate ? .1 : .2) && x < b.x1 + (b.gate ? .1 : .2) && z > b.z0 - .2 && z < b.z1 + .2) return null;
  let best = null; for (const q of p.zones) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { const h = q.y(x, z); if (Math.abs(h - y) < .7 && (best === null || Math.abs(h - y) < Math.abs(best - y))) best = h; }
  return best;
}
/** Which way the escalator somebody stands on carries: +1 or -1 along x, 0 for none. */
export const carried = (p, you) => p.zones.find(q => q.lifts && you.x > q.x0 && you.x < q.x1 && you.z > q.z0 && you.z < q.z1 && Math.abs(q.y(you.x) - you.y) < .3)?.lifts ?? 0;
/** One step of the walker; along a wall one slides on. */
export function walk(p, you, dx, dz, people = [], aboard = null) {
  const met = (x, z) => you.y < 1 && people.some(q => !q.sits && Math.hypot(q.x - x, q.z - z) < Math.min(.5, Math.hypot(q.x - you.x, q.z - you.z) - 1e-4)); // nobody walks through those who wait
  for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) { if (!a && !b) continue; const y = floor(p, you.x + a, you.z + b, you.y) ?? (you.y < .1 && aboard?.(you.x + a, you.z + b) ? 0 : null); if (y !== null && !met(you.x + a, you.z + b)) { you.x += a; you.z += b; you.y = y; return Math.hypot(a, b); } }
  return 0;
}
/** The exit someone has just taken, if any. */
export function leaving(p, you) {
  for (const k of p.exits) {
    if (k.kind === 'lift') { if (k.e * you.x > p.end - 1 && Math.abs(you.z - liftAt(p, k)) < .8 && you.y > p.top - .5) return k; }
    else if (k.e * you.x > p.far && k.d * you.z > HALL.wide + UP.run - .5) return k;
  }
  return null;
}
/** The passage to another line someone has just walked through, if any. */
export const changing = (p, you) => p.links.find(l => l.e * you.x > p.far && l.e * you.x < p.far + LINK.b && l.d * you.z > HALL.wide + LINK.run - .8) ?? null;
/** Where one stands having come from another line. */
export const from = (p, l) => ({ x: l.e * (p.far + (LINK.a + LINK.b) / 2), z: l.d * (HALL.wide + 2), y: p.top, yaw: l.d > 0 ? 0 : Math.PI });
export const liftAt = (p, k) => k.d * 4.6;
/** Where one stands having come in through an exit, looking into the hall. */
export function arrive(p, k) {
  if (!k) return { x: p.far + 6, z: 0, y: p.top, yaw: -Math.PI / 2 }; // no way up here
  return k.kind === 'lift' ? { x: k.e * (p.end - 1.7), z: liftAt(p, k), y: p.top, yaw: k.e > 0 ? -Math.PI / 2 : Math.PI / 2 }
    : { x: k.e * (p.far + (UP.a + UP.b) / 2), z: k.d * (HALL.wide + 1.1), y: p.top + 1.1 / UP.run * UP.rise, yaw: k.d > 0 ? 0 : Math.PI };
}

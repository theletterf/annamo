import { inside } from '../shared/ring.js';
/* Where the outline of a house has no wall: plain geometry, for closeUp.js. */
const STEP = 2, CELL = 8; // metres between two looks for a neighbour, and the side of a square of the lookup
/** Which houses of a list may hold a point: a tile has a thousand of them, and asks at every stretch of wall. */
const lookups = new WeakMap(), NONE = [];
const key = (i, j) => (i + 4096) * 8192 + j + 4096;
function near(units, x, z) {
  let cells = lookups.get(units);
  if (!cells) {
    lookups.set(units, cells = new Map());
    for (const v of units) {
      const r = v.rings[0]; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.min(b, r[i + 1]); c = Math.max(c, r[i]); d = Math.max(d, r[i + 1]); }
      for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) { const k = key(i, j), list = cells.get(k); if (list) list.push(v); else cells.set(k, [v]); }
    }
  }
  return cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE;
}
/** The stretches of the edge a→b that walls of the list cover, and from what height each does. */
function covers(walls, ax, az, dx, dz, len) {
  const out = [];
  for (const [x0, z0, x1, z1, lo] of walls) {
    if (Math.abs((x0 - ax) * dz - (z0 - az) * dx) > .25 || Math.abs((x1 - ax) * dz - (z1 - az) * dx) > .25) continue;
    const s = (x0 - ax) * dx + (z0 - az) * dz, e = (x1 - ax) * dx + (z1 - az) * dz, from = Math.max(0, Math.min(s, e)), to = Math.min(len, Math.max(s, e));
    if (to - from > .02) out.push([from, to, lo]);
  }
  return out;
}
/** From what height the wall is there above the place m of an edge: from `top` if there is none. */
function bottom(have, m, top) {
  let lo = top; for (const h of have) if (h[0] < m && h[1] > m && h[2] < lo) lo = h[2];
  return lo;
}
/** How high the house next door to `u` covers the wall at (x, z), at least `from`; above the floor of `u`. */
function hidden(u, units, x, z, from) {
  for (const v of near(units, x, z)) if (v !== u && v.walls && !v.open && !v.drawn && inside(v.rings[0], x, z) && !v.rings.slice(1).some(r => inside(r, x, z))) from = Math.max(from, v.base + v.h - u.base);
  return from;
}
/** Adds a gap to the list, or makes the last one longer if it goes on at the same height. */
function addGap(out, [s, e, from, lo]) {
  const last = out.at(-1);
  if (last && Math.abs(last[1] - s) < .01 && Math.abs(last[2] - from) < .2 && last[3] === lo) { last[1] = e; last[2] = Math.min(last[2], from); } else out.push([s, e, from, lo]);
}
/** The edge in short pieces, [from, to], that begin and end where a wall does. */
function* pieces(have, len) {
  const cuts = [...new Set([0, len, ...have.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const n = Math.max(1, Math.ceil((cuts[k + 1] - cuts[k]) / STEP)), step = (cuts[k + 1] - cuts[k]) / n;
    if (step < .02) continue; // two walls end at all but the same place
    for (let i = 0; i < n; i++) { const s = cuts[k] + i * step; yield [s, s + step]; }
  }
}
/** What is missing along one edge: [from, to, bottom, top] in metres along it and above the floor of the house. */
export function gaps(u, units, [ax, az, bx, bz], top, ground, walls = u.walls, least = .15) {
  const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, have = covers(walls, ax, az, dx, dz, len), out = [];
  const level = s => ground(ax + dx * s, az + dz * s);
  for (const [s, e] of pieces(have, len)) {
    const m = (s + e) / 2, lo = bottom(have, m, top);
    // a wall from the floor up reaches the ground by itself, see house.js
    if (lo < .1 && bottom(have, m, Infinity) < .1) continue;
    let from = Math.min(level(s), level(m), level(e)) - u.base - .3;
    if (lo - from < least) continue;
    from = hidden(u, units, ax + dx * m + dz * .15, az + dz * m - dx * .15, from); // just outside the wall
    if (lo - from >= least) addGap(out, [s, e, from, lo]);
  }
  return out;
}

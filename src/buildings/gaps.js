import { inside } from '../shared/ring.js';
/* Where the outline of a house has no wall: plain geometry, for closeUp.js. */
const STEP = 2; // metres between two looks for a neighbour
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
/** What is missing along one edge: [from, to, bottom, top] in metres along it and above the floor of the house. */
export function gaps(u, units, [ax, az, bx, bz], top, ground, walls = u.walls, least = .15) {
  const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, nx = dz, nz = -dx, have = covers(walls, ax, az, dx, dz, len);
  const cuts = [...new Set([0, len, ...have.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b), out = [];
  for (let k = 0; k + 1 < cuts.length; k++) {
    const n = Math.max(1, Math.ceil((cuts[k + 1] - cuts[k]) / STEP)), step = (cuts[k + 1] - cuts[k]) / n;
    for (let i = 0; i < n; i++) {
      if (step < .02) break; // two walls end at all but the same place
      const s = cuts[k] + i * step, e = s + step, m = (s + e) / 2, lo = Math.min(top, ...have.filter(h => h[0] < m && h[1] > m).map(h => h[2]));
      let from = Math.min(ground(ax + dx * s, az + dz * s), ground(ax + dx * m, az + dz * m), ground(ax + dx * e, az + dz * e)) - u.base - .3;
      // a wall from the floor up reaches the ground by itself, see house.js
      if (have.some(h => h[0] < m && h[1] > m && h[2] < .1)) continue;
      const x = ax + dx * m + nx * .15, z = az + dz * m + nz * .15;
      for (const v of units) if (v !== u && v.walls && !v.open && !v.drawn && inside(v.rings[0], x, z) && !v.rings.slice(1).some(r => inside(r, x, z))) from = Math.max(from, v.base + v.h - u.base);
      if (lo - from < least) continue;
      const last = out.at(-1);
      if (last && Math.abs(last[1] - s) < .01 && Math.abs(last[2] - from) < .2 && last[3] === lo) { last[1] = e; last[2] = Math.min(last[2], from); } else out.push([s, e, from, lo]);
    }
  }
  return out;
}

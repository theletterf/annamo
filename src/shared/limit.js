import { clamp } from './numbers.js';
/* The limit of the built city, as lines that run with the city on their left (public/world/edge.json). */
const CELL = 40, LET = 3;
/** Files a piece of a line under every cell it comes near. */
function file(cells, s, ax, az, bx, bz) {
  const first = (a, b) => Math.floor((Math.min(a, b) - CELL) / CELL), last = (a, b) => Math.max(a, b) + CELL;
  for (let c = first(ax, bx); c * CELL <= last(ax, bx); c++) for (let d = first(az, bz); d * CELL <= last(az, bz); d++) { const k = c + ',' + d; let q = cells.get(k); if (!q) cells.set(k, q = []); q.push(s); }
}
/** The lines, ready to be asked: `past(x, z)` is how far beyond the limit a place lies (negative on the city's side, -Infinity away from it). */
export function limitOf(lines) {
  const segs = [], cells = new Map();
  for (const l of lines) for (let i = 0; i + 3 < l.length; i += 2) {
    const [ax, az, bx, bz] = l.slice(i, i + 4), dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (!len) continue;
    const s = [ax, az, dx, dz, len, dz / len, -dx / len]; segs.push(s); // the city lies on the left: outward is (dz, -dx)
    file(cells, s, ax, az, bx, bz);
  }
  function past(x, z) {
    let best = CELL, out = -Infinity, square = 0;
    for (const [ax, az, dx, dz, len, nx, nz] of cells.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? []) {
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (len * len)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      // at a corner two lines are as near: the one that is met more squarely knows the side
      const side = (x - ax) * nx + (z - az) * nz, tie = Math.abs(d - best) < 1e-6;
      if (tie ? Math.abs(side) > square : d < best) { best = d; square = Math.abs(side); out = side >= 0 ? d : -d; }
    }
    return out;
  }
  /** Is this step one out of the city? Whoever is past it already may always come back. */
  const leaves = (x0, z0, x1, z1) => { const to = past(x1, z1); return to > LET && to > past(x0, z0) + 1e-4; };
  /** Metres to the line, roughly, up to `far`. */
  const distance = (x, z, far = 1000) => { let best = far; for (const [ax, az, dx, dz, len] of segs) { if (Math.abs(ax - x) > best + len || Math.abs(az - z) > best + len) continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / (len * len)); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return best; };
  return { segs, past, leaves, distance };
}

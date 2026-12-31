import { mix } from './line.js';
/* Outlines on the ground as flat lists [x, z, x, z, ...]. */
/** Whether a place lies inside one. */
export const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Where it crosses the line at this z, from low x to high. A place there is inside() when an odd number of crossings lies past it. */
export function crossings(r, z) {
  const at = [];
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z)) at.push((r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]);
  return at.sort((a, b) => a - b);
}
/** Whether it lies inside the first of several outlines and in none of the others, which are holes. */
export function within(rings, x, z) { let c = false; for (const r of rings) if (inside(r, x, z)) c = !c; return c; }
/** inside() for an outline kept as points: [[x, z], [x, z], ...]. */
export const insidePoints = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** Its area, below zero when it runs the other way round. */
export const area = r => { let a = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; a += r[i] * r[j + 1] - r[j] * r[i + 1]; } return a / 2; };
/** It measured along its longest side: the way that side runs, and how far along (a) and across (b) each corner lies. */
export function lengthwise(r) {
  let angle = 0, longest = 0;
  for (let i = 0; i < r.length; i += 2) { const dx = r[(i + 2) % r.length] - r[i], dz = r[(i + 3) % r.length] - r[i + 1], l = Math.hypot(dx, dz); if (l > longest) { longest = l; angle = Math.atan2(dz, dx); } }
  const c = Math.cos(angle), s = Math.sin(angle), a = [], b = [];
  for (let i = 0; i < r.length; i += 2) { a.push(r[i] * c + r[i + 1] * s); b.push(-r[i] * s + r[i + 1] * c); }
  return { angle, c, s, a, b };
}
/** How far a place is from a square of the map with its corner at (x0, z0). */
export const fromSquare = (x, z, x0, z0, size) => Math.hypot(Math.max(x0 - x, 0, x - x0 - size), Math.max(z0 - z, 0, z - z0 - size));
/** The box round one: [x0, z0, x1, z1]. */
export function bounds(r) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    x0 = Math.min(x0, r[i]);
    z0 = Math.min(z0, r[i + 1]);
    x1 = Math.max(x1, r[i]);
    z1 = Math.max(z1, r[i + 1]);
  }
  return [x0, z0, x1, z1];
}

/* The same kept as points: [[x, z], [x, z], ...]. */
export const toPoints = r => {
  const points = [];
  for (let i = 0; i < r.length; i += 2) points.push([r[i], r[i + 1]]);
  return points;
};
export const areaOf = points => points.reduce((sum, p, i) => {
  const q = points[(i + 1) % points.length];
  return sum + p[0] * q[1] - q[0] * p[1];
}, 0) / 2;
/** The outline running so that the way out of each side from p to q is (dz, -dx). */
export const outward = points => areaOf(points) > 0 ? points : [...points].reverse();
/** The mean of its corners. */
export const middleOf = points => [0, 1].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);
/** Its sides as [x0, z0, x1, z1], the last one back to the first point. */
export const sidesOf = points => points.map((p, i) => [...p, ...points[(i + 1) % points.length]]);
/** `n` points evenly round a middle. */
export const circle = (x, z, r, n = 8) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i * 2 * Math.PI / n), z + r * Math.sin(i * 2 * Math.PI / n)]);
/** What of it lies where side(p) >= 0, for a straight cut. */
export function clip(points, side) {
  const kept = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length], p = side(a), q = side(b);
    if (p >= 0) kept.push(a);
    if (p * q < 0) kept.push(mix(a, b, p / (p - q)));
  });
  return kept;
}

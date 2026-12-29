/* A sloped roof over a house's outline. Which houses have one, and which way it runs, is measured from the air and kept with the
   tile (tools/roof_shapes.py); here it only takes shape. The roof is the lowest of a few planes over the box round the house: two
   for a gable, four for a hipped roof, one for a single slope. So it fits any outline. */
/** `spec` is [kind, degrees of the ridge from x towards z, slope in hundredths]: `g` gable, `h` hipped, `m` one slope, rising to the left of the ridge. */
export function planesOf(ring, [kind, deg, pct]) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), slope = pct / 100;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < ring.length; i += 2) { const u = ring[i] * c + ring[i + 1] * s, v = ring[i + 1] * c - ring[i] * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  // A plane is its rise per metre along x and z, and its height over the eaves at the origin.
  const plane = (dx, dz, at) => [dx * slope, dz * slope, at * slope];
  const lowV = plane(-s, c, -v0), highV = plane(s, -c, v1), lowU = plane(c, s, -u0), highU = plane(-c, -s, u1);
  return kind === 'm' ? [lowV] : kind === 'h' ? [lowV, highV, lowU, highU] : [lowV, highV];
}
const over = ([a, b, c], x, z) => a * x + b * z + c;
/** How high the roof stands over its eaves at a point. */
export const rise = (planes, x, z) => Math.min(...planes.map(p => over(p, x, z)));
/** The part of an outline [[x, z], …] where `f` is not above zero. */
function clip(points, f) {
  const out = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length], a = f(p), b = f(q);
    if (a <= 0) out.push(p);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out;
}
/** The faces of the roof over an outline [x, z, x, z, …]: each with its corners [x, over the eaves, z] and its plane. */
export function faces(ring, planes) {
  const all = []; for (let i = 0; i < ring.length; i += 2) all.push([ring[i], ring[i + 1]]);
  return planes.flatMap((p, i) => {
    let part = all;
    for (const [j, q] of planes.entries()) if (j !== i && part.length) part = clip(part, ([x, z]) => over(p, x, z) - over(q, x, z));
    return part.length < 3 ? [] : [{ plane: p, corners: part.map(([x, z]) => [x, over(p, x, z), z]) }];
  });
}
/** A wall's top under the roof: the points along it where the roof bends, as [x, over the eaves, z]. */
export function profile(planes, ax, az, bx, bz) {
  const cuts = [0, 1];
  planes.forEach((p, i) => planes.slice(i + 1).forEach(q => {
    const d0 = over(p, ax, az) - over(q, ax, az), d1 = over(p, bx, bz) - over(q, bx, bz);
    if (d0 * d1 < 0) cuts.push(d0 / (d0 - d1));
  }));
  return cuts.sort((a, b) => a - b).map(t => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; return [x, rise(planes, x, z), z]; });
}
/** The outline moved out by `by` metres, for the eaves. Sharp corners are held to twice that. */
export function widen(ring, by) {
  const n = ring.length / 2; let area = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1]; }
  const out = [], side = area > 0 ? 1 : -1;
  const normal = (i, j) => { const dx = ring[j * 2] - ring[i * 2], dz = ring[j * 2 + 1] - ring[i * 2 + 1], l = Math.hypot(dx, dz) || 1; return [dz / l * side, -dx / l * side]; };
  for (let i = 0; i < n; i++) {
    const [ax, az] = normal((i + n - 1) % n, i), [bx, bz] = normal(i, (i + 1) % n), k = by / Math.max(.5, 1 + ax * bx + az * bz);
    out.push(ring[i * 2] + (ax + bx) * k, ring[i * 2 + 1] + (az + bz) * k);
  }
  return out;
}

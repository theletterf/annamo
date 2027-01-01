import { TEAM } from './biga.js';

/* Where there is room for the biga. */
const RINGS = 40, STEP = 2.5, WIDE = 1.5;

/** Whether the biga can stand at a place and go a few lengths ahead. */
export function fits([x, z, yaw], { solid, ground }, ahead = 11) {
  const fx = Math.sin(yaw), fz = -Math.cos(yaw);
  for (let d = -1.5; d <= Math.max(ahead, TEAM + 2); d += 1.5) if (!solid.free(x + fx * d, z + fz * d, WIDE) || ground.wet(x + fx * d, z + fz * d)) return false;
  return !within(x, z, solid);
}
/** Whether a place lies inside something shut: an odd number of walls lies on the way out. */
export function within(x, z, solid) {
  let odd = false;
  for (const [a, b, c, d] of solid.walls) if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) odd = !odd;
  return odd;
}
/** The nearest place with room, looking the way that was asked for if it can. */
export function roomNear([x, z, yaw = 0], world) {
  const turns = [0, .4, -.4, .8, -.8, 1.57, -1.57, 2.4, -2.4, 3.14], [a, b, c, d] = world.ground.box, e = world.ground.edge + 4;
  for (let r = 0; r < RINGS; r++) for (let i = 0, n = r ? 6 + r * 2 : 1; i < n; i++) {
    const t = i / n * 2 * Math.PI, px = Math.min(c - e, Math.max(a + e, x + Math.sin(t) * r * STEP)), pz = Math.min(d - e, Math.max(b + e, z + Math.cos(t) * r * STEP));
    for (const turn of turns) if (fits([px, pz, yaw + turn], world)) return [px, pz, yaw + turn];
  }
  return [x, z, yaw];
}

import { drive } from '../player/travel.js';
const STEP = .08; // metres one walks between two looks at the walls

/** Walks someone for one step of the game, and returns how far. */
export function walk(cave, you, dt, { go, brake, turn, boost }) {
  const n = Math.ceil(dt * 5 / STEP);
  let gone = 0;
  for (let i = 0; i < n; i++) {
    drive(you, dt / n, go, brake, turn, boost);
    const s = you.v * dt / n;
    if (!s) continue;
    const d = cave.walk(you, Math.sin(you.yaw) * s, -Math.cos(you.yaw) * s);
    gone += d * Math.sign(s);
    if (d < Math.abs(s) * .3) you.v *= .8;
  }
  return gone;
}

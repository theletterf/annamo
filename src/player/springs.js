/* What the bicycle, the scooter and the car share of their weight: springs, eased steering and the wobble after a hit. */
import { clamp } from '../shared/numbers.js';

export const G = 9.81;
export const towards = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-dt * rate));

/** A damped spring: `me[key]` swings to `goal`, a little past it. */
export function spring(me, key, goal, k, c, dt) {
  const speed = key + 'Speed';
  me[speed] = (me[speed] ?? 0) + ((goal - (me[key] ?? 0)) * k - (me[speed] ?? 0) * c) * dt;
  me[key] = (me[key] ?? 0) + me[speed] * dt;
}

/** Where the handlebar or wheel is asked to be: keys take a moment to get to full, and come back sooner. */
export function ease(me, turn, v, dt) {
  const stick = me.stick ?? 0, back = Math.abs(turn) < Math.abs(stick) || turn * stick < 0;
  const rate = (back ? 9 : clamp(5.6 - v * .09, 3, 5.6)) * dt;
  me.stick = stick + clamp(turn - stick, -rate, rate);
  return Math.sign(me.stick) * Math.abs(me.stick) ** 1.25;
}

/** What is left of a hard hit: a swing from side to side that dies away. */
export function wobble(me, dt) {
  if (!me.wobble) return 0;
  me.shaking = (me.shaking ?? 0) + dt * 17;
  const w = Math.sin(me.shaking) * me.wobble;
  me.wobble *= Math.exp(-dt * 2.2);
  if (me.wobble < .02) me.wobble = me.shaking = 0;
  return w;
}

/** Turning of a two-wheeler: the rider leans toward the turn asked for, and the turn follows the lean. */
export function carve(me, dt, turn, { base, grip, lock, maxLean, quick }) {
  const v = Math.abs(me.v);
  const limit = Math.min(lock, Math.atan(grip * base / Math.max(4, v * v)) + .012);
  const asked = ease(me, turn, v, dt) * limit;
  me.steer = towards(me.steer, asked, me.hands ? 2.5 : 14, dt);
  const wanted = me.v * Math.tan(me.steer) / base;
  spring(me, 'bank', clamp(Math.atan(me.v * wanted / G), -maxLean, maxLean), quick, 2 * .82 * Math.sqrt(quick), dt);
  // At walking pace the bar turns; from a jog on, the lean does.
  const leaning = clamp((me.v - 1.5) / 3);
  return wanted + (G * Math.tan(me.bank) / Math.max(1.5, me.v) - wanted) * leaning;
}

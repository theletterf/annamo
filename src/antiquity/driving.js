import { clamp, lerp } from '../shared/numbers.js';
import { TEAM } from './biga.js';

/* How the biga moves. Speeds are metres a second. No drawing here. */
export const PACE = { walk: 1.7, trot: 5.2, gallop: 13.5, back: 1.2 };
const GAIN = 2.6, SLOW = 1.1, BRAKE = 6.5, GRIP = 6.5, CAR = .98, CHEST = .78;

export function newRide([x, z, yaw = 0]) { return { x, z, yaw, y: 0, v: 0, bend: 0, turn: 0, pitch: 0, roll: 0, lift: 0, knock: 0, gone: 0 }; }

/** The speed the driver asks for. */
function wanted({ go, brake, boost }) {
  if (brake) return -PACE.back * brake;
  return boost ? PACE.gallop * Math.max(go, .6) : go * PACE.trot;
}
/** How fast one can turn at a speed: on the spot only slowly, and at a gallop no more than the wheels hold. */
export function turning(v) { const s = Math.abs(v); return Math.min(.55 + s * .28, 1.5, GRIP / Math.max(s, .1)); }

/** Where the axle and the two chests are: what the biga bumps with, as [place, radius]. */
function touch(me, { ground, solid }) {
  const fx = Math.sin(me.yaw + me.bend), fz = -Math.cos(me.yaw + me.bend);
  let hit = null;
  for (const [ahead, aside, r] of [[0, 0, CAR], [TEAM * .55, 0, .6], [TEAM + .7, -.42, CHEST], [TEAM + .7, .42, CHEST]]) {
    const dx = fx * ahead - fz * aside, dz = fz * ahead + fx * aside, p = { x: me.x + dx, z: me.z + dz }, n = solid.out(p, r) ?? ground.out(p, r);
    if (!n) continue;
    me.x = p.x - dx; me.z = p.z - dz;
    hit = n;
    if (ahead) me.yaw += clamp((n[0] * Math.cos(me.yaw) + n[1] * Math.sin(me.yaw)) * .035, -.03, .03); // horses turn away from a wall
  }
  return hit;
}
/** The horses stop before a wall and go on along it. Returns how hard the knock was. */
function slowDown(me, [nx, nz]) {
  const into = -(Math.sin(me.yaw) * nx - Math.cos(me.yaw) * nz) * Math.sign(me.v || 1);
  if (into <= 0) return 0;
  const was = Math.abs(me.v);
  me.v *= 1 - Math.min(1, into * into * 1.1);
  return was - Math.abs(me.v);
}

/** One step of `dt` seconds. `ask`: {go, brake, turn, boost}. */
export function drive(me, ask, dt, world) {
  const to = wanted(ask), { ground } = world, fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw), hill = ground.slope(me.x, me.z, fx, fz);
  const aim = to > 0 ? to * clamp(1 - hill * 1.6, .45, 1.1) : to, rate = ask.brake && me.v > 0 ? BRAKE : Math.abs(aim) < Math.abs(me.v) ? SLOW + me.v * .12 : GAIN;
  me.v += clamp(aim - me.v, -rate * dt, rate * dt);
  me.turn = lerp(me.turn, ask.turn, 1 - Math.exp(-dt * 7));
  me.yaw += me.turn * turning(me.v) * dt * (me.v < -.1 ? -1 : 1);
  me.bend = lerp(me.bend, me.turn * clamp(.34 - Math.abs(me.v) * .012, .14, .34), 1 - Math.exp(-dt * 6));
  me.x += Math.sin(me.yaw) * me.v * dt;
  me.z -= Math.cos(me.yaw) * me.v * dt;
  me.gone += Math.abs(me.v) * dt;
  const hit = touch(me, world);
  me.knock = hit ? slowDown(me, hit) : 0;
  settle(me, ground, dt);
}
/** Puts wheels and hooves on the ground. */
export function settle(me, ground, dt) {
  const k = dt ? 1 - Math.exp(-dt * 14) : 1, fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  me.y = ground.height(me.x, me.z);
  me.pitch = lerp(me.pitch, Math.atan(ground.slope(me.x, me.z, fx, fz, .8)), k);
  me.roll = lerp(me.roll, -Math.atan(ground.slope(me.x, me.z, -fz, fx, .75)), k);
  me.lift = lerp(me.lift, ground.height(me.x + fx * TEAM, me.z + fz * TEAM) - me.y, k);
}

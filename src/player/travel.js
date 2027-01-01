import { MAX_VORTEX } from '../shared/aircraft.js';
import { WORDS } from '#city/facts';
import { clamp } from '../shared/numbers.js';

// Speeds are metres per second: `max` by one's own force, `most` downhill.
export const travel = {
  scooter: { label: 'Scooter', width: .7, length: 1.8, radius: .42 },
  foot: { label: 'Walk / run', width: .54, length: .6, radius: .28, max: 5 },
  bike: { label: 'Bicycle', width: .65, length: 1.8, radius: .39, max: 12.5, most: 15.5 },
  car: { label: 'Compact car', width: 1.46, length: 3.55, radius: .77, max: 120 / 3.6 },
  aranya: { label: WORDS.swinger, width: .54, length: .6, radius: .34, max: 60 }, // moved by swing.js
  glider: { label: 'Hang glider', width: .54, length: .6, radius: .28, max: 5 },
  lizard: { label: WORDS.lizard, width: 3.4, length: 4, radius: 1.5, max: 13 }, // its feet and tail: lizardWalk.js
  drone: { label: 'Camera drone', width: .7, length: .7, radius: .4, max: 16 }, // moved by drone.js
  vortex: { label: 'Vortex X1', width: 7, length: 8, radius: 3.5, max: MAX_VORTEX },
};

/** On legs of one's own: speed walking, running and backwards, how fast it gets there and how fast it turns. */
const AFOOT = { walk: 1.55, run: 5, back: 1.65, slow: 10, gain: 8, turn: 2.35 };
const LEGS = { foot: AFOOT, glider: AFOOT, lizard: { walk: 4.6, run: 13, back: 2.8, slow: 8, gain: 5, turn: 1.2 } };
export const walks = id => Object.hasOwn(LEGS, id);
/** What carries parcels and follows a tour by itself. */
export const ordinary = id => !['aranya', 'glider', 'lizard', 'drone', 'vortex'].includes(id);

// of the bicycle (bicycle.js): both ends on their springs, the bar, the legs and how long one wheel was held up
const FRESH = { fork: 0, forkSpeed: 0, forkAt: undefined, forkRise: 0, seat: 0, seatSpeed: 0, seatAt: undefined, seatRise: 0,
  pitchSpeed: 0, bars: 0, effort: 0, risen: 0, down: 1, tired: 0, rattle: 0, sway: 0, locked: false, rear: 0 };
export function switchTravel(me, id) {
  if (!Object.hasOwn(travel, id)) return;
  Object.assign(me, {
    travel: id, v: 0, lat: 0, yawRate: 0, steer: 0, lean: 0, slip: 0,
    pitch: 0, dive: 0, hold: 0, gear: 1, h: 0, vy: 0, spin: 0,
    roll: 0, stride: 0, braking: false, stand: false, hands: false, foot: true, spill: null,
    // of the wheels (handling.js): eased steering, pedals, springs, grip and what is left of a hit
    stick: 0, pedal: 0, throttle: 0, load: 0, loose: 0, bank: 0, bankSpeed: 0, leanSpeed: 0, diveSpeed: 0, bob: 0, bobSpeed: 0, wobble: 0, shaking: 0,
    ...FRESH
  });
}

// 5-speed Fiat 500 gear ratios for engine audio & shift feel.
const GEARS = [0, 9.5, 16.5, 23, 29, 36];
export function carGearRpm(speed) {
  const v = Math.abs(speed);
  let gear = 1;
  while (gear < 5 && v > GEARS[gear]) gear++;
  const lo = gear === 1 ? 0 : GEARS[gear - 1] * .72;
  const hi = GEARS[gear];
  const rpm = clamp((v - lo) / Math.max(1, hi - lo), 0, 1);
  return { gear, rpm };
}

/** Walking and running: feet, a glider's run-up and the lizard's paws. Wheels are in handling.js and bicycle.js. */
export function drive(me, dt, go, brake, turn, boost) {
  const legs = me.legs ?? LEGS[me.travel]; // a race has a pace of its own
  const target = brake ? -legs.back * brake : go * (boost ? legs.run : legs.walk);
  me.v += Math.max(-legs.slow * dt, Math.min(legs.gain * dt, target - me.v));
  me.lat = 0; me.yawRate = 0; me.slip = 0; me.dive = 0;
  me.yaw += turn * legs.turn * dt;
}

/** Integrates both forward (`me.v`) and lateral slip (`me.lat`) velocity into world (x, z). */
export function integrateMove(me, dt) {
  const a = me.yaw, s = Math.sin(a), c = Math.cos(a), lat = me.lat ?? 0;
  me.x += (s * me.v + c * lat) * dt;
  me.z += (-c * me.v + s * lat) * dt;
}

export function limitSpeed(id, v) {
  if (id === 'scooter') return v;
  return Math.max(id === 'car' ? -4 : -(LEGS[id]?.back ?? 0), Math.min(travel[id].most ?? travel[id].max, v));
}

// Three overlapping discs keep the nose and tail clear of kerbs and walls.
export function resolveWalls(me, solid) {
  const radius = travel[me.travel].radius;
  if (me.travel !== 'car') return solid.out(me, radius, me.gy, me.travel === 'lizard');
  let hit = null;
  for (const d of [0, 1.02, -1.02]) {
    const x = Math.sin(me.yaw) * d, z = -Math.cos(me.yaw) * d;
    const point = { x: me.x + x, z: me.z + z };
    const normal = solid.out(point, radius, me.gy);
    if (normal) { hit = normal; me.x = point.x - x; me.z = point.z - z; }
  }
  return hit;
}

/** The speed over the ground, split at something hit: `into` it (below zero) and `past` it. */
function split(me, nx, nz) {
  const fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw), lat = me.lat ?? 0;
  const vx = fx * me.v - fz * lat, vz = fz * me.v + fx * lat;
  return { fx, fz, vx, vz, into: vx * nx + vz * nz, past: vz * nx - vx * nz };
}
/** The other way round: `keep` of the speed past it, and `off` it at so many m/s, become speed ahead and sideways slip. */
function join(me, { fx, fz, past }, nx, nz, keep, off) {
  const vx = -nz * past * keep + nx * off, vz = nx * past * keep + nz * off;
  me.v = vx * fx + vz * fz;
  me.lat = (vz * fx - vx * fz) * .5;
}

/**
 * Resolves velocity after a wall pushout `hit = [nx, nz]`:
 * glancing scrapes slide smoothly along the wall with light friction instead of dead-stopping,
 * while head-on hits absorb momentum cleanly. Returns impact speed (m/s) for audio/shake.
 */
export function resolveWallImpact(me, hit, dt) {
  const [nx, nz] = hit;
  const was = split(me, nx, nz), { fx, fz } = was;
  if (was.into >= 0) return 0;

  const impact = -was.into;
  const speed = Math.hypot(was.vx, was.vz) || 1;
  const ratio = impact / speed; // 0 = parallel scrape, 1 = head-on crash
  const scrub = Math.max(.25, 1 - ratio * .65);
  const bounce = impact > 3 ? .08 * impact : 0;
  join(me, was, nx, nz, scrub, bounce);

  // Gently align heading along the wall on a shallow scrape so vehicles never glue to corners.
  if (ratio > .12 && ratio < .82 && Math.abs(me.v) > .5) {
    const side = fx * nz - fz * nx;
    me.yaw += Math.sign(side || 1) * Math.min(.045, ratio * dt * 3.2) * (me.v >= 0 ? 1 : -1);
  }
  return impact;
}

/** Resolves velocity after pushing out of a traffic vehicle along unit normal `(nx, nz)`. */
export function resolveCarBump(me, nx, nz) {
  const was = split(me, nx, nz), impact = -was.into;
  if (impact <= 0) return 0;
  join(me, was, nx, nz, .72, Math.min(1.6, impact * .22));
  return impact;
}

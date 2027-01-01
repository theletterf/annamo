/* How the scooter and car drive: forgiving grip, with weight. Keys ease in, the pedals bite progressively, a scooter leans
   first and turns with its lean, a car's body rolls and pitches on springs, tires let go and come back gradually, and a
   hard hit leaves a wobble. The bicycle is in bicycle.js, feet are in travel.js. */
import { clamp, lerp } from '../shared/numbers.js';
import { G, carve, ease, spring, towards, wobble } from './springs.js';
import { carGearRpm, travel } from './travel.js';

/** Brakes down to a stop, stands for `hold` seconds, and only then rolls backwards, at `most` m/s. Below `slow` it counts as standing. */
function brakeOrHold(me, dt, brake, { slow, force, hold, back, most }) {
  if (me.v > slow) {
    if (brake) me.v = Math.max(0, me.v - force * brake * dt);
    me.hold = hold;
  } else if (!brake) {
    if (me.v === 0) me.hold = 0;
  } else if (me.v >= -.05 && me.hold > 0) {
    me.v = 0;
    me.hold = Math.max(0, me.hold - dt);
  } else {
    me.hold = 0;
    me.v = Math.max(-most, me.v - back * brake * dt);
  }
}

/** A hit at `force` m/s: from a moderate one on, the rider wobbles and loses some more speed. */
export function upset(me, force) {
  if (force < 4 || me.travel === 'foot') return;
  const hard = clamp((force - 3) / 9);
  me.wobble = Math.max(me.wobble ?? 0, hard);
  me.v *= 1 - .25 * hard;
}

/** The engine pulls the car, or it rolls on and slows by itself. `drag` is what a raised pavement adds. */
function pullOrCoast(me, dt, go, boost, wet, drag) {
  const cap = travel.car.max;
  if (!go || me.v > cap) {
    const slows = me.v < 0 ? 3.8 : .6 + .0021 * me.v * me.v + drag;
    me.v -= Math.sign(me.v) * Math.min(Math.abs(me.v), slows * dt);
  } else if (me.v < 0) {
    me.v = Math.min(0, me.v + 9 * go * dt);
  } else if (me.v < cap) {
    const force = (boost ? 6.6 : 5.6) * (1 - .1 * wet);
    const slows = .4 + .0015 * me.v * me.v + drag;
    me.v = clamp(me.v + (me.throttle * force * (1 - .55 * (me.v / cap) ** 1.3) - slows) * dt, 0, cap);
  }
}

/** The front wheels turn the car. `speed` is from before this step; returns the shake of a wobble. */
function steerCar(me, dt, turn, { skid, speed, grip }) {
  const limit = Math.min(.64, Math.atan(grip * 2.3 / Math.max(8, speed * speed)) + .014);
  me.steer = towards(me.steer, ease(me, turn, speed, dt) * limit, 12, dt);
  const bite = 1 + (me.load > 0 ? .16 : .08) * me.load;
  const handbrake = skid && me.v > 3.5 && Math.abs(turn) > .08 ? 1.4 : 1;
  const wanted = me.v * Math.tan(me.steer) / 2.3 * (me.v < 0 ? .82 : 1) * handbrake * bite;
  me.yawRate = towards(me.yawRate, wanted, skid ? 6 : clamp(9 - speed * .14, 5, 9), dt);
  const shake = wobble(me, dt);
  me.yaw += (me.yawRate + shake * .45) * dt;
  return shake;
}

/** The tail lets go quickly and finds its grip again over half a second or so. `aLat` is the pull sideways. */
function slideCar(me, dt, aLat, { skid, speed, grip, envGrip, wet }) {
  const loadRatio = Math.abs(aLat) / Math.max(1, grip);
  const loose = skid && speed > 2.5 ? 1 : clamp((loadRatio - .8) * 1.6 + .2 * wet);
  me.loose = towards(me.loose ?? 0, loose, loose > (me.loose ?? 0) ? 9 : 2.4, dt);
  me.lat = (me.lat - aLat * dt * lerp(.2, .9, me.loose)) * Math.exp(-lerp(10, 2.4, me.loose) * envGrip * dt);
  if (Math.abs(me.lat) < .002) me.lat = 0;
  if (Math.abs(me.lat) > .35 && speed > 2) me.v -= Math.sign(me.v) * Math.min(Math.abs(me.v), Math.min(Math.abs(me.lat) * .45, 3) * dt);
  me.slip = towards(me.slip, speed > 1.5 ? clamp(Math.atan2(me.lat, speed), -.55, .55) : 0, 10, dt);
}

/** One step of the car. `skid` is the handbrake, `up` a raised pavement that drags. */
export function driveCar(me, dt, go, brake, turn, boost, { skid = false, wet = 0, up = false } = {}) {
  wet = clamp(wet);
  const before = me.v, speed = Math.abs(me.v), envGrip = 1 - .24 * wet;
  me.pedal = towards(me.pedal ?? 0, brake, 8, dt);
  me.throttle = towards(me.throttle ?? 0, go, 4.5, dt);

  brakeOrHold(me, dt, me.pedal > .02 && brake ? me.pedal : 0, { slow: .08, force: 11 * envGrip, hold: .24, back: 3.6, most: 4 });
  if (!brake) pullOrCoast(me, dt, go, boost, wet, up ? 1.3 : 0);
  if (skid && speed > .2) me.v -= Math.sign(me.v) * Math.min(speed, 5.4 * envGrip * dt);

  // Weight that has moved: onto the front wheels under braking (+), which turns in sharper, or onto the rear (-).
  me.load = towards(me.load ?? 0, clamp((before - me.v) / Math.max(dt, 1e-3) / 9 * Math.sign(before || 1), -1, 1), 6, dt);
  const road = { skid, speed, wet, envGrip, grip: 11.8 * envGrip * (skid ? 1.15 : 1) };
  const shake = steerCar(me, dt, turn, road), aLat = me.v * me.yawRate;
  slideCar(me, dt, aLat, road);

  // The body on its springs: it rolls out of a turn, dips under braking, sits back pulling away, and settles.
  spring(me, 'lean', clamp(-aLat / G * .1, -.11, .11) + shake * .05, 70, 8.5, dt);
  const aLong = dt > 1e-5 ? (me.v - before) / dt : 0;
  spring(me, 'dive', clamp(aLong * .0075, -.075, .05), 85, 9, dt);
  me.gear = carGearRpm(me.v).gear;
}

/** One step of the scooter, with its stunts: wheelie, stoppie, no hands, spin in the air. */
export function driveScooter(me, dt, input, env = {}) {
  const { go = 0, brake = 0, turn = 0, boost = false, skid = false, wheel = false, hands = false } = input;
  const air = !!env.air, up = !!env.up, wet = clamp(env.wet ?? 0);
  const v = Math.abs(me.v), before = me.v, envGrip = 1 - .22 * wet;

  me.stand = boost && go > .3;
  me.braking = brake > .1;
  me.hands = !!hands && v > 3;
  me.pedal = towards(me.pedal ?? 0, brake, 8, dt);
  me.throttle = towards(me.throttle ?? 0, go, 4, dt);
  const max = me.stand ? 25 : 12.5, top = me.stand ? 27.4 : 14.4;

  if (!air) {
    if (go && me.v < max) {
      if (me.v < 0) me.v = Math.min(0, me.v + 9 * go * dt);
      else me.v = Math.min(max, me.v + (me.stand ? 6.2 : 3.2) * me.throttle * (1 - me.v / top) ** .6 * dt * 1.2);
    }
    brakeOrHold(me, dt, brake && me.pedal > .02 ? me.pedal : 0, { slow: .12, force: 8 * envGrip, hold: .22, back: 1.8, most: 1.4 });
    if (skid && v > .1) me.v -= Math.sign(me.v) * Math.min(v, 3.4 * envGrip * dt);
    if (!go && !brake && me.v > .3) me.v -= Math.min(me.v, .9 * dt);
    me.v -= me.v * (.028 + v * .0035 + (up ? .025 : 0)) * dt * (go ? .5 : 1);
    if (!go && !brake && Math.abs(me.v) < .12) me.v = 0;
    if (me.v < 0 && !brake) me.v = Math.min(0, me.v + 3.2 * dt);
  }

  const sliding = skid && !air && v > 2.2;
  const rate = carve(me, dt, turn, { base: 1.3, grip: 10 * envGrip, lock: .64, maxLean: .72, quick: 70 }) * (sliding ? 1.3 : 1);
  const shake = air ? 0 : wobble(me, dt);
  me.yawRate = rate;

  if (!air) {
    me.yaw += (rate + shake * .7) * dt;
    me.loose = towards(me.loose ?? 0, sliding ? 1 : wet * .25, sliding ? 9 : 2.6, dt);
    me.lat = (me.lat - me.v * rate * dt * lerp(.12, .85, me.loose)) * Math.exp(-lerp(12, 2.4, me.loose) * envGrip * dt);
    if (Math.abs(me.lat) < .002) me.lat = 0;
  } else if (skid) {
    me.spin += turn * 7.5 * dt;
    me.yaw += turn * 7.5 * dt;
  }

  const slide = !air && v > 2 ? clamp(Math.atan2(me.lat, v), -.55, .55) : 0;
  me.slip = towards(me.slip, sliding ? clamp(turn * .58 - slide * .55, -.75, .75) : -slide * .35, 6, dt);
  if (Math.abs(me.slip) < .002) me.slip = 0;
  me.lean = me.bank - me.slip * .18 + shake * .16;

  const goal = wheel && !air ? (brake && v > 2 ? -.62 : .72) : 0;
  me.pitch = towards(me.pitch, goal, goal ? 3.4 : 7, dt);
  if (Math.abs(me.pitch) < .003) me.pitch = 0;
  const aLong = !air && dt > 1e-5 ? (me.v - before) / dt : 0;
  spring(me, 'dive', goal ? 0 : clamp(aLong * .009, -.09, .06), 110, 11, dt);
}

/** Wheels meet a step `rise` metres up or down at speed: the frame jumps and settles. Returns how strong, up to 1. */
export function kick(me, rise) {
  const strong = clamp(Math.abs(rise) / .15) * clamp((Math.abs(me.v) - 1.5) / 6);
  if (strong <= 0) return 0;
  const soft = me.travel === 'car' ? .6 : 1;
  me.bobSpeed = (me.bobSpeed ?? 0) + Math.sign(rise) * strong * soft * .9;
  me.diveSpeed = (me.diveSpeed ?? 0) + Math.sign(rise) * strong * soft * .5;
  return strong;
}

/** The springs under the rider, after a kick. Returns how far up or down they are. */
export function bounce(me, dt) {
  spring(me, 'bob', 0, 220, 17, dt);
  return me.bob = clamp(me.bob, -.09, .09);
}

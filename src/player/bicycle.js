/* How the bicycle rides. Legs give power, not speed: it leaves quickly and the air gets the rest. The two wheels meet the
   ground one after the other, on springs. What lies under them rolls, holds and rattles in its own way. */
import { clamp, lerp } from '../shared/numbers.js';
import { carve, spring, towards, wobble } from './springs.js';
import { travel } from './travel.js';

/** Half the distance between the wheels, and how big they are. */
export const HALF = .533, WHEEL = .335;
/** What the legs give, in watts for each kilogram of rider and bicycle, and the most they push with. */
const SEATED = { power: 5.4, push: 2.3, top: 7.5 }, STANDING = { power: 14, push: 3.1, top: travel.bike.max };
/** Extra drag in m/s², grip against dry asphalt, and how much it shakes. */
const ROAD = { drag: 0, grip: 1, rough: .12 };
export const UNDER = {
  road: ROAD,
  paving: { drag: .03, grip: .97, rough: .25 },
  boards: { drag: .05, grip: .9, rough: .4 },
  cobbles: { drag: .22, grip: .85, rough: 1 },
  gravel: { drag: .45, grip: .74, rough: .7 },
  earth: { drag: .35, grip: .8, rough: .6 },
  grass: { drag: .6, grip: .78, rough: .7 },
  sand: { drag: 1.3, grip: .64, rough: .4 },
};
const TIRED = 7; // seconds on one wheel

/** Speeds up by the legs, slows down by the brakes, the tires and the air. */
function push(me, dt, { go, brake, boost }, under, wet) {
  me.pedal = towards(me.pedal ?? 0, brake, 7, dt);
  me.throttle = towards(me.throttle ?? 0, brake ? 0 : go, go ? 6 : 11, dt);
  const v = Math.abs(me.v), drag = .1 + under.drag + .0052 * v * v, legs = boost ? STANDING : SEATED;
  if (brake) {
    if (me.v > 0) me.v = Math.max(0, me.v - (me.pedal * (5.8 - 1.3 * wet) * (.3 + .7 * under.grip) + drag) * dt);
  } else if (go && me.v < legs.top) {
    const stroke = 1 - .22 * Math.cos((me.stride ?? 0) * Math.PI * 4) * clamp(1 - v / 8); // a pedal upright gives least
    const force = Math.min(legs.push, legs.power / Math.max(1, v)) * me.throttle * stroke;
    // The last bit of speed comes slowly, and is then held; what lies on the ground takes its share of it.
    me.v = Math.min(legs.top, me.v + Math.min(force - drag, (legs.top - me.v) * 1.6 + .05) * dt);
  } else {
    const over = me.v > legs.top && go ? .5 : 1; // rolling faster than one can pedal
    me.v -= Math.sign(me.v) * Math.min(v, (me.v < 0 ? 3 : .2 * clamp(v) + drag * over) * dt);
  }
}

/** The locked rear wheel: it brakes, and swings out on the side one steers away from. */
function slide(me, dt, turn, rate, skid, under, wet) {
  const v = Math.abs(me.v), sliding = skid && v > 1.8;
  if (skid) me.v -= Math.sign(me.v) * Math.min(v, 3.6 * (1 - .25 * wet) * under.grip * dt);
  me.loose = towards(me.loose ?? 0, sliding ? 1 : 0, sliding ? 9 : 3.2, dt);
  me.lat = (me.lat - me.v * rate * dt * .7 * me.loose) * Math.exp(-lerp(13, 3, me.loose) * dt);
  if (Math.abs(me.lat) < .002) me.lat = 0;
  me.slip = towards(me.slip, sliding ? clamp(turn * .62, -.7, .7) : 0, sliding ? 4.5 : 7, dt);
  if (Math.abs(me.slip) < .002) me.slip = 0;
  return sliding;
}

function balance(tired, v, go, brake) {
  if (brake > .3) return v > 2 ? -.5 : 0;
  return v > 1.2 && tired < TIRED ? .6 + .05 * Math.sin(tired * 2.6) + .07 * go : 0;
}
/** On the rear wheel, or under the front brake on the other one. Arms and balance last only so long. */
function lift(me, dt, { wheel, brake, go }) {
  const v = Math.abs(me.v);
  me.tired = wheel ? me.tired + dt : Math.max(0, me.tired - dt * 3);
  const goal = wheel ? balance(me.tired, v, go, brake) : 0;
  spring(me, 'pitch', goal, goal ? 26 : 70, goal ? 9 : 14, dt);
  if (!goal && me.pitch * me.pitchSpeed < 0 && Math.abs(me.pitch) < .01) me.pitch = me.pitchSpeed = 0;
}

/** In the air there is nothing to push against. The bar can still throw the bicycle round. */
function fly(me, dt, { turn, skid }) {
  const spun = skid ? turn * 6.5 * dt : 0;
  me.spin += spun;
  me.yaw += spun;
  me.bank = me.lean = towards(me.lean, 0, 1.5, dt);
  me.bars = towards(me.bars, 0, 6, dt);
  me.pitch = towards(me.pitch, clamp(me.vy * .045, -.16, .16), 7, dt);
  me.pitchSpeed = me.yawRate = 0;
}
/** To lean one way the bar first goes a little the other; then it follows the turn. */
function turnBar(me, dt, shake) {
  const v = Math.abs(me.v), follows = Math.atan(2 * HALF * me.yawRate / Math.max(1.2, v));
  const to = lerp(me.steer, follows, clamp(v / 2)) - .055 * me.bankSpeed * clamp(v / 4) - me.slip * .8 + shake * .25;
  me.bars = towards(me.bars, clamp(to, -.75, .75), 24, dt);
}
const IDLE = { go: 0, brake: 0, turn: 0, boost: false, skid: false, wheel: false, hands: false };
/** One step of the bicycle. `surface` is a key of UNDER, `skid` the locked rear wheel, `wheel` a pull at the bar. */
export function driveBicycle(me, dt, keys, { air = false, wet = 0, surface = 'road' } = {}) {
  const asked = { ...IDLE, ...keys }, { turn, skid } = asked, under = UNDER[surface] ?? ROAD, before = me.v, v = Math.abs(me.v);
  wet = clamp(wet);
  me.hands = asked.hands && v > 3;
  me.locked = !!skid && !air;
  if (air) return fly(me, dt, asked);
  push(me, dt, asked, under, wet);
  const grip = (8.4 - 2 * wet) * under.grip * (me.pitch > .2 ? .6 : 1);
  const rate = carve(me, dt, turn, { base: 2 * HALF, grip, lock: .72, maxLean: .66, quick: 62 });
  const sliding = slide(me, dt, turn, rate, skid, under, wet);
  lift(me, dt, asked);
  const shake = wobble(me, dt);
  // Nobody rides dead straight: the slower, the more one steers to stay up.
  me.sway += dt;
  const weave = .05 * clamp((v - 1) / 2) * clamp(1 - Math.abs(turn) * 3) * (Math.sin(1.9 * me.sway) + .6 * Math.sin(3.1 * me.sway + .8)) / Math.max(1, v);
  me.yawRate = rate * (sliding ? 1.25 : 1) + weave;
  me.yaw += (me.yawRate + shake * .7) * dt;
  me.lean = me.bank + shake * .16 - me.slip * .15 + weave * .3;
  turnBar(me, dt, shake);
  me.rattle = under.rough * clamp(v / 7);
  spring(me, 'dive', clamp((me.v - before) / Math.max(dt, 1e-5) * .007, -.05, .03), 140, 15, dt);
}

/** Legs, chain and body, whoever steers. `go` is how hard one pedals. */
export function pedal(me, dt, go, stands) {
  const v = Math.abs(me.v);
  me.effort = towards(me.effort, go, go ? 7 : 9, dt);
  me.risen = towards(me.risen, stands && go ? 1 : 0, 4.5, dt);
  me.down = towards(me.down, v < .5 && !go ? 1 : 0, 7, dt);
  if (me.effort > .05 && go) me.stride += clamp(v / 5.2, .35, 1.75) * me.effort * dt; // turns a second; the gears do the rest
  else {
    // At rest the pedals come level, forwards only, as the freewheel lets them.
    const level = Math.ceil(me.stride * 2 - .5 - .08) / 2 + .25;
    me.stride += (level - me.stride) * (1 - Math.exp(-dt * 5)) * (v > .4 ? 1 : .6);
  }
}

// How much higher the rim of a wheel is than its lowest point, a few steps ahead of it and behind.
const RIM = [0, .1, .19, .26].map(d => [d, WHEEL - Math.sqrt(WHEEL * WHEEL - d * d)]);
/** Where the lowest point of a wheel stands that rolls over a ground of this height: it climbs a kerb before it is on it. */
export function rollsAt(height, x, z, ux, uz) {
  let y = height(x, z);
  for (let i = 1; i < RIM.length; i++) {
    const [d, up] = RIM[i];
    y = Math.max(y, height(x + ux * d, z + uz * d) - up, height(x - ux * d, z - uz * d) - up);
  }
  return y;
}

/** One end of the bicycle on its spring: it stays behind when its wheel is thrown up, then follows. Returns how hard that was, in m/s. */
function end(me, key, y, dt, k, c) {
  const last = me[key + 'At'], was = me[key + 'Rise'] ?? 0;
  me[key + 'At'] = y;
  if (last === undefined || Math.abs(y - last) > .5) { me[key + 'Rise'] = 0; return 0; } // somewhere else
  const rise = clamp((y - last) / dt, -2.5, 2.5), blow = rise - was;
  me[key + 'Rise'] = rise;
  me[key + 'Speed'] = (me[key + 'Speed'] ?? 0) - blow * .55;
  spring(me, key, 0, k, c, dt);
  me[key] = clamp(me[key], -.075, .06);
  return Math.abs(blow);
}

/** Both wheels on the ground. Returns the height between them, the slope, how far the saddle moved on its springs and how hard it hit. */
export function stands(me, dt, height) {
  const ux = Math.sin(me.yaw), uz = -Math.cos(me.yaw), step = Math.max(dt, 1e-3);
  const front = rollsAt(height, me.x + ux * HALF, me.z + uz * HALF, ux, uz), rear = rollsAt(height, me.x - ux * HALF, me.z - uz * HALF, ux, uz);
  const hit = Math.max(end(me, 'fork', front, step, 230, 17), end(me, 'seat', rear, step, 420, 26));
  return { y: (front + rear) / 2, slope: Math.atan2(front - rear, 2 * HALF), bob: me.fork * .4 + me.seat * .6, hit };
}
/** The blow of a landing at `speed` m/s goes into both ends. */
export function lands(me, speed) {
  me.forkSpeed = (me.forkSpeed ?? 0) - Math.min(1.6, speed * .4);
  me.seatSpeed = (me.seatSpeed ?? 0) - Math.min(1.3, speed * .3);
}

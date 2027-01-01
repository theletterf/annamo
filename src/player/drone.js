import { CRUISE_VORTEX, MAX_VORTEX } from '../shared/aircraft.js';
import { within } from '../buildings/blocks.js';
import { clamp } from '../shared/numbers.js';
/* The camera drone. It takes off from where one stands, and while it flies `me` is the drone: the city is built and heard
   round it, and the pilot waits at `home` for it to be put away. Speeds are metres a second. */

const CRUISE = 8, FAST = 16, BACK = 6, CLIMB = 4, FAST_CLIMB = 7, TURN = 1.8;
const HIGHEST = 300; // metres over the ground
const BODY = .4; // metres from its middle to the tips of its propellers
const FEET = .12; // its middle over what it stands on
const AROUND = [[0, 0], [BODY, 0], [-BODY, 0], [0, BODY], [0, -BODY]];

export function makeDrone({ me, tiles, flightRoof = () => -Infinity, blocks, solid, limit, sound, say }) {
  const jet = () => me.travel === 'vortex';
  const feet = () => jet() ? 1.2 : FEET;
  const span = [[0,0], [3.4,0], [-3.4,0], [0,3.8], [0,-3.8], [2,0], [-2,0]];
  // A road mask exists before the tile has registered its walls and roofs.
  const ready = (x,z) => tiles.tile(x,z)?.ready === true;
  // Ease up before a low pass reaches an unfinished square. At cruise
  // altitude this needs no lookahead. Stationary pilots may still land.
  function approach(x,z) {
    if (me.h >= 40 || Math.abs(me.v) < 1) return -Infinity;
    const dx = Math.sin(me.yaw) * me.v, dz = -Math.cos(me.yaw) * me.v;
    for (let i=1; i<=12; i++) {
      const a = x + dx*i/6, b = z + dz*i/6;
      if (!ready(a,b) && tiles.open(a,b)) return tiles.height(a,b,me.y) + 40*(1-i/12);
    }
    return -Infinity;
  }
  let home = null, rise = 0, told = -9, time = 0;

  /** The highest surface under `y` at a point, and whether something solid stands in the drone's way there. */
  function probe(x, z, y) {
    let floor = tiles.height(x, z, y), wall = false;
    for (const [dx, dz] of jet() ? span : AROUND) blocks.near(x + dx, z + dz, .05, b => {
      if (!within(b, x + dx, z + dz)) return;
      const top = b.field ? b.field.top(x + dx, z + dz) : b.hi;
      if (top <= y + .35) floor = Math.max(floor, top); // under it: something to stand on
      else if (!b.open && b.lo < y + .2) wall = true;
    });
    return { floor, wall };
  }
  function place(x, z, y) {
    me.x = x; me.z = z; me.y = y;
    me.gy = tiles.height(x, z, y);
    me.h = y - me.gy;
  }

  /** Off the ground, a step ahead of the pilot. */
  function launch() {
    const gy = tiles.height(me.x, me.z, me.gy);
    home = { x: me.x, z: me.z, yaw: me.yaw, gy, y: gy, h: 0, v: 0, travel: 'foot' };
    const x = me.x + Math.sin(me.yaw) * 1.8, z = me.z - Math.cos(me.yaw) * 1.8;
    const free = !probe(x, z, gy + .5).wall && !solid.out({ x, z }, BODY, gy);
    place(free ? x : me.x, free ? z : me.z, gy + feet());
    me.v = me.vy = 0;
    if (jet()) me.clearance = feet();
    rise = jet() ? 9 : 2.6;
  }
  /** Back into the pilot's hands. */
  function leave() {
    if (!home) return;
    const { x, z, yaw, gy } = home;
    home = null;
    Object.assign(me, { x, z, yaw, v: 0, vy: 0, h: 0, pitch: 0, lean: 0 });
    me.gy = me.y = tiles.height(x, z, gy);
    tiles.aloft(false);
  }
  function bump(speed) {
    if (speed > 4) sound.thud(clamp(speed / 16, .2, .7));
  }

  /** ahead, turn, up: -1 to 1, as the sticks of a drone's remote. */
  function step(dt, sticks) {
    // Keep each collision step below half a metre at full boost.
    const steps = jet() ? Math.max(1, Math.ceil(dt * (Math.abs(me.v) + 32*dt) / .5)) : 1;
    for (let i = 0; i < steps; i++) advance(dt / steps, sticks);
  }

  function advance(dt, { ahead = 0, turn = 0, up = 0, fast = false }) {
    time += dt;
    if (jet()) {
      const target = ahead * (ahead < 0 ? 9 : fast ? MAX_VORTEX : CRUISE_VORTEX);
      const acceleration = target < me.v ? 32 : 18;
      me.v += clamp(target - me.v, -acceleration * dt, acceleration * dt);
      me.yaw += turn * dt * 1.65 / (1 + Math.abs(me.v) / 55);
    } else {
      const top = ahead > 0 ? fast ? FAST : CRUISE : BACK;
      me.v += (ahead * top - me.v) * (1 - Math.exp(-dt * (ahead ? 2.2 : 3)));
      if (Math.abs(me.v) < .02) me.v = 0;
      me.yaw += turn * TURN * dt;
    }
    if (up) rise = 0;
    const climb = jet() ? (up ? up * (fast ? 38 : 14) : rise > 0 ? 6 : 0) : up ? up * (fast ? FAST_CLIMB : CLIMB) : rise > 0 ? 2 : 0;
    rise = Math.max(0, rise - (jet() ? 6 : 2) * dt);
    me.vy += (climb - me.vy) * (1 - Math.exp(-dt * 6));
    me.lean += (clamp(turn * me.v / 20, -.45, .45) - me.lean) * (1 - Math.exp(-dt * 6));
    me.pitch += (clamp(ahead * (fast ? .32 : .2), -.2, .32) - me.pitch) * (1 - Math.exp(-dt * 5));

    let { x, z, y } = me, contact;
    const nx = x + Math.sin(me.yaw) * me.v * dt, nz = z - Math.cos(me.yaw) * me.v * dt;
    if (limit.leaves(x, z, nx, nz) || (jet() && !tiles.open(nx,nz))) {
      me.v = 0;
      if (time - told > 4) { told = time; say('The city limit', jet() ? 'Turn back' : 'The drone goes no further'); }
    } else if (jet() || tiles.tile(nx, nz)) {
      // Slide along a wall, but never slide outside the mapped city.
      const clear = (a,b) => {
        if (jet() && !tiles.open(a,b)) return false;
        contact = probe(a,b,y);
        return !contact.wall;
      };
      const way = clear(nx,nz) ? [nx,nz] : clear(nx,z) ? [nx,z] : clear(x,nz) ? [x,nz] : null;
      if (!way) { contact = null; bump(Math.abs(me.v)); me.v = 0; }
      else {
        if (way[0] !== nx || way[1] !== nz) me.v *= Math.exp(-dt * 3);
        [x, z] = way;
      }
    }

    // Trunks, posts and fences count close to the ground.
    if (me.h < 1.5) {
      const at = { x, z };
      if (solid.out(at, BODY, y)) { ({ x, z } = at); me.v *= Math.exp(-dt * 6); }
    }
    let to = y + me.vy * dt;
    // Level or descending flight already probed this position.
    const { floor, wall } = contact && to <= y && me.h >= 1.5 ? contact : probe(x, z, Math.max(y, to));
    if (to > y && wall) { to = y; me.vy = 0; }
    if (to <= floor + feet()) { to = floor + feet(); if (me.vy < -3) bump(-me.vy * 2); me.vy = Math.max(0, me.vy); }
    const ground = tiles.height(x, z, y);
    let surface = floor;
    if (jet() && !ready(x,z)) {
      // The skyline is safe to fly over but cannot support a landing.
      surface = Math.max(floor, flightRoof(x,z));
      const minimum = Math.max(ground + 40, surface + 5);
      if (to < minimum) {
        to = minimum;
        me.vy = Math.max(0, me.vy);
        if (up < 0 && time - told > 4) {
          told = time;
          say('Loading landing area', 'Hold descent to land when ready');
        }
      }
    } else if (jet() && !wall) to = Math.max(to, approach(x,z));
    const highest = ground + HIGHEST;
    if (to > highest && to > y) { to = Math.max(y, highest); me.vy = 0; }
    place(x, z, to);
    if (jet()) me.clearance = to - surface;
    me.deck = false;
    tiles.aloft(me.h > 5);
  }

  /** Where view `m` has the camera: in the drone's own lens, close behind it, or high behind it. */
  function eye(m, look, e, l, back) {
    const yaw = me.yaw + look.x + (back ? Math.PI : 0), s = Math.sin(yaw), c = Math.cos(yaw);
    if (m === 0) {
      const tip = clamp(-.14 - look.y * 1.9, -1.35, .7);
      e.set(me.x + Math.sin(me.yaw) * .3, me.y - .02, me.z - Math.cos(me.yaw) * .3);
      l.set(e.x + s * Math.cos(tip) * 5, e.y + Math.sin(tip) * 5, e.z - c * Math.cos(tip) * 5);
      return;
    }
    const far = jet() ? (m === 1 ? 13 : 24) : (m === 1 ? 3.4 : 13);
    const high = (jet() ? (m === 1 ? 4 : 15) : (m === 1 ? .9 : 9)) + far * look.y * .8;
    let k = 1; // closer where a house is behind
    while (k > .2 && probe(me.x - s * far * k, me.z + c * far * k, me.y + high * k).wall) k -= .1;
    const x = me.x - s * far * k, z = me.z + c * far * k;
    let y = Math.max(me.y + high * k, tiles.height(x, z, me.y) + .5);
    if (m === 1 && probe(x, z, y).floor > me.y + .2) y = me.y + .1; // under the same awning as the drone
    e.set(x, y, z);
    l.set(me.x + s * 3, me.y - (m === 1 ? .1 : 1), me.z - c * 3);
  }

  return {
    launch, leave, step, eye,
    /** Where the pilot stands while the drone is out, else null. */
    get home() { return home; }
  };
}

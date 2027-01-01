import { WORLD } from '../shared/place.js';
import { THREE } from '../shared/util.js';
import { H } from '../shared/land.js';
import { contacts } from '../render/contact.js';
import { travel } from '../player/travel.js';
import { buses } from '../transit/buses.js';
import { trams } from '../transit/tram.js';
import { Drivers } from './drivers.js';
import { Fleet, oneOfEach } from './fleet.js';
import { unlock } from './gridlock.js';
import { along } from './lane.js';
import { Parked } from './parked.js';
import { standing } from './parkedShapes.js';
import { MOBILE } from '../shared/detail.js';
import { RETRO } from '../render/retro.js';
import { advance, wheelGrade } from './rolling.js';
import { beat } from './signals.js';
import { Bodies } from './solid.js';
import { StreetNet } from './streetNet.js';
import { axles, kinds } from './vehicles.js';
import { dockedMat } from './bike.js';
/* The traffic as a whole: cars, buses and trams in their order, and those that drive, drawn. Where cars go is in streetNet.js and
   lane.js, what drivers do in drivers.js, what is parked in parked.js. */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ');

/** The orange of the last van: no other vehicle has it. */
const ORANGE = new THREE.Color('#ff6a00').toArray();

/** Both lights of a crossing `t` seconds into their round of 34: 2 is green, 1 amber, 0 red. */
function lightsAt(t, phase) {
  phase[0] = t < 14 ? 2 : t < 16 ? 1 : 0;
  phase[1] = t >= 17 && t < 31 ? 2 : t >= 31 && t < 33 ? 1 : 0;
}
/** The ground under a vehicle. On a road of the Rondas it asks for the height near its own level; on a street the ground is enough. */
function surface(c, ground) {
  const e = c.e;
  if (!c.board && !e?.ys && !c.prev?.ys && !c.n?.ys) return H;
  const y = c.board ? ground.height(c.x, c.z, c.y) : e.ys ? along(e, c.s) : H(c.x, c.z);
  return (x, z) => ground.height(x, z, y + .3);
}
/** How a vehicle stands on it. */
function stance(c, k, sample) {
  if (!c.board && c.k !== 'moto') return wheelGrade(sample, c.x, c.z, c.yaw, axles(k.base ?? c.m), k.w);
  const h = k.l / 2 - .5, s = Math.sin(c.yaw) * h, q = Math.cos(c.yaw) * h, a = sample(c.x - s, c.z - q), b = sample(c.x + s, c.z + q);
  return { y: (a + b) / 2, pitch: Math.atan2(a - b, h * 2), roll: c.tilt ?? 0 };
}

export function buildTraffic(scene, ground, solid, hi, registerStops) {
  const transit = buses(scene), updateTrams = trams(scene, ground, registerStops, solid);
  const { K, lights } = kinds(hi), light = !!MOBILE && !RETRO, parked = new Parked(scene, K, hi ? [30, 75, 140, 330] : [10, 30, 80, 230], light);
  if (light) standing(K);
  const shade = contacts(scene, 256), fleet = new Fleet(scene, hi ? [30, 75, 140, 520] : [10, 30, 80, 400]);
  const phase = [2, 0], solids = new Bodies(), streets = new StreetNet(), drivers = new Drivers(streets, K, solids, updateTrams, phase, hi);
  fetch(WORLD + 'traffic.json').then(r => r.json()).then(d => { streets.count(d); drivers.recount(); }).catch(() => {}); // a city without counts goes by the lanes

  /** The van of the mode "The last van" (player/lastVan.js), alone in an empty city. */
  const loose = { m: 'van', k: 'van', c: ORANGE, x: 0, z: 0, y: 0, v: 0, yaw: 0, tilt: 0 };
  function drive(van, dt, me) {
    van.step(dt, { rider: me, lane: (...way) => streets.lane(...way) });
    Object.assign(loose, { x: van.x, z: van.z, v: van.v, yaw: van.yaw, flags: van.caught ? 6 : 0 });
  }

  function show(c, at, dt) {
    const k = K[c.m], { y, pitch, roll } = stance(c, k, surface(c, ground)), far = Math.hypot(c.x - at.x, c.z - at.z);
    c.y = y;
    M.compose(V.set(c.x, y, c.z), Q.setFromEuler(E.set(pitch + (c.nod ?? 0), c.yaw, roll)), one);
    if (far < 36 && k.geos[0]?.attributes.cab) (c.seatFrame ??= new THREE.Matrix4()).copy(M);
    if (c.board) {
      c.board.matrix.copy(M);
      c.board.matrixWorldNeedsUpdate = true;
      c.board.visible = !c.inside && far < 135;
    }
    if (c.trailer) {
      const t = c.trailer;
      t.y = ground.height(t.x, t.z, c.y); shade.put(t.x, t.y, t.z, t.yaw, t.w, 2 * t.half, Math.hypot(t.x - at.x, t.z - at.z));
    }
    const angle = advance(c, c.rollStep ?? dt, k.radius);
    shade.put(c.x, y, c.z, c.yaw, k.w, k.l, far);
    if (!c.inside) fleet.put(c.m, k.moving, Math.hypot(c.x - at.x, c.z - at.z, (at.y ?? 0) - y), M.elements, c.c, c.flags, angle, c.bend ?? c.rearAngle, c.steering ?? 0);
  }
  /** The rider's own shadow comes last. */
  function shadeRider(me, player) {
    if (me.h < .3) shade.put(me.x, ground.height(me.x, me.z, me.gy), me.z, -me.yaw, player.width, player.length, me.h * 190);
    shade.end();
  }
  return {
    quiet: false, van: null, rail: [], cars: [...drivers.cars], transit, trams: updateTrams, phase, kinds: K, lights,
    setQuiet(enabled, me) {
      if (this.quiet === enabled) return;
      this.quiet = enabled;
      this.again();
      this.cars = [];
      updateTrams(me, this.rail, enabled);
      fleet.begin(me.x, me.z); fleet.end();
      shade.begin(); shade.end();
    },
    /** Takes what is parked away too, or brings it back: nothing that carries anyone is left. Nothing moves either while
        `setQuiet` is on. `solid`: the walls, those round parked cars among them. */
    desert(on) { this.deserted = on; this.clearKerbs(); },
    /** The debug panel's switch: every vehicle goes, moving or parked, but the city stays lived in. */
    hide(off, me) {
      if (!!this.off === off) return;
      this.off = off;
      this.clearKerbs();
      this.again();
      this.cars = [];
      updateTrams(me, this.rail, off || this.quiet);
      fleet.begin(me.x, me.z); fleet.end();
      shade.begin(); shade.end();
    },
    clearKerbs() {
      const gone = !!(this.deserted || this.off);
      parked.gone = gone; parked.stale(); solid.noCars = gone; dockedMat.visible = !gone;
    },
    cast: () => oneOfEach(K),
    streets: () => streets.all,
    lane: (...way) => streets.lane(...way),
    light: (...way) => streets.light(phase, ...way),
    /** A tile brings its streets and what is parked there. */
    add(t) { parked.add(t, streets.add(t)); },
    drop(t) { streets.drop(t); parked.drop(t); drivers.drop(t); },
    again() { transit.reset(); drivers.again(); },
    allow(n) { drivers.allow(n); },
    update(dt, me, cam) {
      const player = travel[me.travel] ?? travel.scooter, at = cam?.position ?? me;
      this.clock = drivers.time += dt; beat(this.clock); lightsAt(this.clock % 34, phase);
      if (this.quiet || this.off) { // the kerbside fleet stays, and tram tracks, stops and the rider's shadow
        updateTrams(me, this.rail, true);
        shade.begin(); fleet.begin(at.x, at.z);
        if (this.van) {
          drive(this.van, dt, me);
          show(loose, at, dt);
          this.van.y = loose.y;
        }
        fleet.end(); shadeRider(me, player);
        parked.show(cam, at);
        return;
      }
      drivers.fill(me);
      drivers.bodies();
      updateTrams(me, this.rail, false, solids, this.folk);
      for (const o of updateTrams.bodies) solids.add(o);
      this.coaches(me, player);
      const folk = this.folk = [...(this.walkers ?? []), ...(this.cyclists ?? []).map(c => ({ x: c.x, z: c.z, vx: c.dx * c.v, vz: c.dz * c.v, bike: true, wide: .35 }))];
      drivers.drive(dt, me, player, folk);
      this.cars = drivers.cars.concat(drivers.coaches);
      unlock(this.cars.filter(c => c.e || c.board), dt);
      shade.begin(); fleet.begin(at.x, at.z);
      for (const c of this.cars) if (c.e || c.board) show(c, at, dt);
      fleet.end(); shadeRider(me, player);
      parked.show(cam, at);
    },
    /** Buses go before the cars. A rider who gives way lets them squeeze past. */
    coaches(me, player) {
      const riding = this.cyclists?.map(c => ({ x: c.x, z: c.z, yaw: c.yaw, half: .9, w: .6 })) ?? [];
      const rider = me.aboard || me.h > 2.5 ? [] : { x: me.x, y: me.gy, z: me.z, yaw: -me.yaw, half: player.length / 2, w: me.yield ? Math.max(.1, player.width - 1) : player.width };
      drivers.coaches = transit.update(me, drivers.far, streets.all, ground, phase, drivers.cars.filter(c => c.e).concat(riding, rider), this.folk, updateTrams.bodies);
    },
  };
}

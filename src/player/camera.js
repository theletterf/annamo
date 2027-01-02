import { powered } from '../shared/aircraft.js';
import { PEAKS } from '#city/facts';
import { THREE } from '../shared/util.js';
import { clamp, lerp, wrap } from '../shared/numbers.js';
import { H } from '../shared/land.js';
import { arrival } from './arrival.js';
import { driverEye } from './player.js';

const ease = t => t * t * t * (t * (t * 6 - 15) + 10);

/** Where the picture is taken from: the cover, the opening flight and the ride, seen by the rider's eyes, from behind or from above.
    `look` is how far one looks aside, `back()` whether one looks back. */
export function makeCamera({ cam, trip, me, look, back, aranya, lizard, flight, pilot, solid, ground, far, controls, drone, arrived }) {
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const over = { a: new THREE.Vector3(), b: new THREE.Vector3(), to: null, path: null };
  let roll = 0, trail = null, surge = 0, last = 0, nose = 0, glance = 0; // nose: the slope as the neck takes it; glance: into the turn
  const trailing = () => ['bike', 'scooter', 'car'].includes(me.travel);
  /** On wheels the view from behind swings after the vehicle, and drops back as it pulls away. */
  function chase(dt) {
    if (!trailing()) { trail = null; surge = 0; return; }
    const speed = Math.abs(me.v), off = trail === null ? 0 : wrap(me.yaw - trail);
    trail = me.yaw - clamp(off * Math.exp(-dt * (speed < 1 ? 1.2 : 3.4 + Math.min(1.6, speed * .08))), -.7, .7);
    surge = lerp(surge, clamp((speed - last) / Math.max(dt, 1e-3) * .09, -.45, .6), 1 - Math.exp(-dt * 3));
    last = speed;
  }
  const turned = () => back() ? Math.PI : 0;

  function gliding(m, e, l) {
    const yaw = me.yaw + look.x + turned(), s = Math.sin(yaw), c = Math.cos(yaw);
    if (m === 0) {
      const pitch = (me.flight?.angle ?? 0) - look.y;
      e.set(me.x, me.y + 1.25, me.z);
      l.set(me.x + s, e.y + Math.tan(clamp(pitch, -1.35, 1.35)), me.z - c);
      return;
    }
    const d = m === 1 ? 12 : 24, height = (m === 1 ? 4.7 : 16) + d * look.y;
    e.set(me.x - s * d, me.y + height, me.z + c * d);
    e.y = Math.max(e.y, H(e.x, e.z) + 2);
    l.set(me.x + s * 5, me.y + 1 + me.vy * .35, me.z - c * 5);
  }
  /** The rider's eyes: `along` metres ahead of the middle, at height `y`, looking up by `pitch`. */
  function eyes(e, l, yaw, along, y, pitch) {
    e.set(me.x + Math.sin(me.yaw) * along, y, me.z - Math.cos(me.yaw) * along);
    if (me.travel === 'car') driverEye(me, e);
    l.set(e.x + Math.sin(yaw) * Math.cos(pitch) * 5, e.y + Math.sin(pitch) * 5, e.z - Math.cos(yaw) * Math.cos(pitch) * 5);
  }
  function onScooter(e, l, yaw) {
    const bob = (.0015 * Math.sin(me.roll * .57) + .0007 * Math.sin(me.roll * 1.7)) * Math.min(1, Math.abs(me.v) / 6);
    const pitch = -.213 + (me.pitch || (me.dive ?? 0)) * .55 + (me.tilt ?? 0) * .8 - look.y;
    eyes(e, l, yaw, -.405, me.y + 1.425 + bob + Math.max(0, me.pitch) * .25, pitch);
  }
  /** In the saddle: eyes that swing with the pedals, stay level over kerbs, look into the turn and shake on cobbles. */
  function onBicycle(e, l, yaw) {
    const turn = me.stride * 2 * Math.PI, work = (me.effort ?? 0) * (.5 + (me.risen ?? 0)), up = me.risen ?? 0, t = trip.time;
    const shiver = (me.rattle ?? 0) * (me.h > 0 ? 0 : 1) * .0032 * (Math.sin(t * 61) + .6 * Math.sin(t * 97 + 1));
    const aside = .011 * Math.sin(turn) * work, pitch = -.27 + nose * .8 + (me.dive ?? 0) * .6 + me.pitch * .5 - look.y + shiver * .4;
    eyes(e, l, yaw + glance, -.28 + .1 * up, me.y + 1.57 + (me.bob ?? 0) * .6 + .05 * up + .006 * Math.cos(2 * turn) * work + Math.max(0, me.pitch) * .3 + shiver, pitch);
    for (const q of [e, l]) { q.x += Math.cos(me.yaw) * aside; q.z += Math.sin(me.yaw) * aside; }
  }
  function firstPerson(e, l, yaw) {
    if (me.travel === 'scooter') return onScooter(e, l, yaw);
    if (me.travel === 'bike') return onBicycle(e, l, yaw);
    const foot = me.travel === 'foot' || me.travel === 'glider', car = me.travel === 'car';
    const bob = foot ? Math.sin(me.stride * 4 * Math.PI) * Math.min(.038, Math.abs(me.v) * .012) : 0;
    const slope = (car ? me.carGrade?.pitch : null) ?? me.tilt ?? 0;
    const pitch = -.12 + slope * .8 + (car ? (me.dive ?? 0) * .6 : 0) - look.y;
    eyes(e, l, yaw, foot ? 0 : -.28, me.y + (foot ? 1.64 : 1.57) + bob, pitch);
  }
  function outside(m, e, l, yaw) {
    const speed = Math.abs(me.v), car = me.travel === 'car';
    const heading = trailing() && trail !== null ? yaw + wrap(trail - me.yaw) : yaw, s = Math.sin(heading), c = Math.cos(heading);
    let [behind, high] = m !== 1 ? [13, 10] : car ? [5.3 + Math.min(1.3, speed * .04), 2.3] : [4.2 + Math.min(.6, speed * .025), 2.05];
    if (m === 1 && trailing()) behind += surge;
    const h = high + look.y * behind * .7;
    let x = me.x - s * behind, z = me.z + c * behind;
    // In front of a wall rather than behind it.
    const t = Math.max(.12, solid.ray(me.x, me.z, x, z, me.gy) - .06);
    x = lerp(me.x, x, t);
    z = lerp(me.z, z, t);
    const roof = ground.under(me.x, me.z, me.y) || ground.under(x, z, me.y);
    const up = Math.min(roof ? 2.6 : 99, lerp(1.7, Math.max(.4, h), t));
    e.set(x, Math.max(me.y + up, ground.height(x, z, me.y) + .5), z);
    // Looking partly where the vehicle points, so that its turn shows before the view has come round.
    const to = lerp(heading, yaw, .35);
    l.set(me.x + Math.sin(to) * 2.8, me.y + (car ? 1.25 : 1.35), me.z - Math.cos(to) * 2.8);
  }
  /** Puts eye `e` and what it looks at `l` where view `m` has them now. */
  function place(m, e, l) {
    if (m === 0 && me.spill) m = 1; // thrown off: seen from outside until up again
    if (me.travel === 'aranya' && trip.mode !== 'cover' && trip.mode !== 'fly') return aranya.place(m, me, look, e, l, back());
    if (powered(me.travel)) return drone.eye(m, look, e, l, back());
    if (me.travel === 'lizard') return lizard.place(m, me, look, e, l, back());
    if (me.travel === 'glider' && flight.elevated) return gliding(m, e, l);
    const drift = m === 1 && me.v > 2 ? (me.slip ?? 0) * (me.travel === 'car' ? .55 : .35) : 0;
    const yaw = me.yaw + drift + turned() + look.x;
    if (m === 0) firstPerson(e, l, yaw);
    else outside(m, e, l, yaw);
  }

  // Where the opening flight goes: past every roof between here and the rider, and round the landmarks that are not houses.
  function chart() {
    const { a } = over, away = Math.min(170, a.distanceTo(A) * .3), line = [];
    const knee = [me.x - Math.sin(me.yaw) * away, me.z + Math.cos(me.yaw) * away];
    for (let i = 0; i <= 40; i++) {
      const k = i / 40, bend = (from, by, to) => (1 - k) ** 2 * from + 2 * k * (1 - k) * by + k * k * to;
      line.push([bend(a.x, knee[0], A.x), bend(a.z, knee[1], A.z)]);
    }
    const round = (x, z, r, h) => ({ y: H(x, z) + h, ring: Array.from({ length: 10 }, (_, i) => [x + r * Math.cos(i * .628), z + r * Math.sin(i * .628)]) });
    over.to = A.clone();
    over.path = arrival(a.toArray(), A.toArray(), me.yaw, [...far.roofs(line, 20), ...PEAKS.map(p => round(...p))], H);
  }
  function show() {
    cam.position.copy(eye);
    cam.up.set(0, 1, 0);
    cam.lookAt(aim);
  }
  function cover() {
    const a = 2.45 + trip.time * .02, y = H(me.x, me.z);
    eye.set(me.x + Math.sin(a) * 650, y + 300, me.z - Math.cos(a) * 650);
    aim.set(me.x, y + 45, me.z);
    cam.fov = 46;
    show();
  }
  function fly(dt) {
    trip.fly += dt / 7;
    const k = ease(clamp(trip.fly));
    place(trip.view, A, B);
    if (!over.path) chart();
    eye.fromArray(over.path(k)).addScaledVector(eye.clone().subVectors(A, over.to), k);
    aim.lerpVectors(over.b, B, clamp(k * 1.25 - .25));
    cam.fov = lerp(46, trip.view ? 60 : 66, k);
    show();
    if (trip.fly < 1) return;
    trip.mode = 'ride';
    arrived();
  }
  function follow(dt) {
    if (trip.view === 0) {
      eye.copy(A);
      aim.copy(B);
      return;
    }
    if (me.travel === 'aranya') {
      const [x, y, z] = aranya.swing.v;
      for (const q of [eye, aim]) { q.x += x * dt; q.y += y * dt; q.z += z * dt; }
    }
    const haste = trailing() ? 12 : me.travel === 'car' ? 8.5 : me.travel === 'aranya' ? 5 : 7;
    eye.lerp(A, 1 - Math.exp(-dt * haste));
    aim.lerp(B, 1 - Math.exp(-dt * 12));
  }
  /** The autopilot turns the head to what there is to see. */
  function lookAround(dt) {
    if (!pilot.view) return controls.ahead(dt, me.v > 1 && !powered(me.travel)); // the drone's lens stays where it is turned
    const w = 1 - Math.exp(-dt * 1.6), a = Math.atan2(pilot.view.x - me.x, me.z - pilot.view.z) - me.yaw, held = controls.look;
    held.x = lerp(held.x, clamp(Math.atan2(Math.sin(a), Math.cos(a)), -2.2, 2.2), w);
    held.y = lerp(held.y, trip.view === 2 ? 0 : -.2, w);
  }
  function ride(dt) {
    chase(dt);
    nose = lerp(nose, me.tilt ?? 0, 1 - Math.exp(-dt * 5));
    glance = lerp(glance, clamp((me.yawRate ?? 0) * .1, -.13, .13), 1 - Math.exp(-dt * 4));
    place(trip.view, A, B);
    follow(dt);
    if (trip.shake > 0) {
      trip.shake = Math.max(0, trip.shake - dt);
      eye.y += Math.sin(trip.time * 70) * trip.shake * .06;
    }
    cam.fov = lerp(cam.fov, (trip.view ? 58 : 66) + Math.min(11, Math.abs(me.v) * .33), 1 - Math.exp(-dt * 3));
    const leaning = trip.view === 0 ? me.lean * (me.travel === 'car' ? .45 : .31) : trip.view === 1 && trailing() ? me.lean * (me.travel === 'car' ? .3 : .12) : 0;
    roll = lerp(roll, leaning, 1 - Math.exp(-dt * 8));
    show();
    cam.rotateZ(-roll);
    lookAround(dt);
  }
  return {
    eye,
    step(dt) {
      const onCover = trip.mode === 'cover' || trip.coverMenu;
      if (onCover) cover();
      else if (trip.mode === 'fly') fly(dt);
      else ride(dt);
      cam.near = onCover || (trip.mode === 'fly' && trip.fly < .7) ? 3 : .2;
      cam.updateProjectionMatrix();
    },
    /** There at once, without following. */
    snap() { nose = me.tilt ?? 0; glance = 0; trail = null; surge = 0; last = Math.abs(me.v); place(trip.view, eye, aim); },
    /** From the cover down to the rider. */
    leaveCover() {
      eye.copy(cam.position);
      over.path = null;
      over.a.copy(cam.position);
      over.b.set(me.x, H(me.x, me.z) + 45, me.z);
    },
    /** Whether the opening flight is still outside the rider's head. */
    get outside() { return trip.mode === 'fly' && (!over.path || eye.distanceTo(over.to) > 1.7); }
  };
}

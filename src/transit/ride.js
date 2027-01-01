import { THREE, clamp } from '../shared/util.js';
import { drive } from '../player/travel.js';
import { CROWD, Walkers } from '../people/crowd.js';
import { SIT, WAIT, PHONE, variants } from '../people/poses.js';
import { advance } from './transitClock.js';
import { PACE, SHAPES, doorAt, nearest, passengers, place, sidesOf, stopAhead, walkIn } from './rideLogic.js';
import { RideNetwork } from './rideNetwork.js';
import { RidePanels, colorOf } from './ridePanels.js';
import { buildCabin } from './rideCabin.js';
/* On the buses and trams: waiting at a stop, stepping in, the ride itself and stepping out. */
const POSES = { sits: SIT, stands: WAIT, reads: PHONE };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3();

class Ride {
  /** The ride under way: the vehicle, where in it one is (a along it, u across), and how one stands. */
  state = null;
  /** The vehicle that can be boarded now. */
  offer = null;
  listed = false; T = 0; look = 0; gone = 0; walkers = null;
  /** `world` has what makeRide() is given. */
  constructor(world) { this.world = world; this.net = new RideNetwork(world); this.panels = new RidePanels(world.el); }
  get aboard() { return !!this.state; }
  nameOf(on, i) { return this.net.stopName(on.net, on.run.pattern, i); }

  /* ---- waiting ---- */
  /** On foot in the street, `dt` seconds after the last look: what comes at the stop here, and what can be boarded. */
  wait(dt) {
    if (this.world.me.travel === 'lizard' || this.world.traffic.quiet) { this.hide(); return; } // too big for any door, or nothing runs
    const { net, panels, world } = this, here = net.stopHere();
    if (here) panels.arrivals(here, net.arrivals(here), (row, seconds) => { if (seconds > 0) { advance(seconds); world.onSkip(seconds); world.say(`Line ${row.line} is coming`, 'Step in when its doors open'); } });
    else if (net.index()) world.el.stop.hidden = true;
    const v = this.offer = net.offer(!!here, dt);
    panels.board(v && `Get on ${v.line} to ${this.nameOf(v, net.ends(v))}`);
  }
  hide() { this.panels.hideStop(); this.offer = null; }

  /* ---- in and out ---- */
  board(v = this.offer) {
    if (this.state || !v) return false;
    const { me, scene, hi, traffic, say, travelFoot, onBoard } = this.world, { kind, net, run } = v, shape = SHAPES[kind], { dist, path } = this.net.pattern(net, run.pattern);
    let c = v.c; if (net === 'tram') { c = traffic.trams.take(run); Object.assign(c, { dwell: 9, door: c.door || 1, v: 0, nextStop: null, boardTime: 2 }); }
    const { a, side } = this.net.door(v);
    c.ridden = true; c.keepOpen = false; c.terminal = this.net.last(net, run.pattern, stopAhead(dist, c.s)); // the last stop inside the map ends the ride
    travelFoot();
    const on = this.state = { id: v.id, net, kind, line: v.line, run, c, path, a, u: side * (shape.half - .2), side, sit: false, you: { yaw: -side * Math.PI / 2, v: 0, travel: 'foot' }, stride: 0, stopped: true, last: 0, inside: true, cabin: buildCabin(scene, kind), riders: passengers(v.id, shape) };
    me.aboard = true; me.v = 0; this.gone = 0; this.hide();
    if (!this.walkers && CROWD.list.length) this.walkers = new Walkers(scene, hi);
    onBoard(on); say(`Line ${on.line} to ${this.nameOf(on, c.terminal)}`, 'Space to sit down, L for the stops, walk out to get off', 5200);
    return true;
  }
  /** Out: onto the street beside the nearest door, or, with `stay`, wherever one is now. */
  leave(side = 1, stay = false) {
    const on = this.state; if (!on) return false;
    const { me, sound, onLeave } = this.world, v = this.net.current(on), { doors, half } = SHAPES[on.kind];
    if (!stay && v) { const q = place(v.frames, nearest(doors, on.a), side * (half + 1.3)); Object.assign(me, { x: q.x, z: q.z, yaw: -q.yaw + side * Math.PI / 2, v: 0, gy: q.y }); }
    Object.assign(on.c, { ridden: false, inside: false, keepOpen: false, terminal: undefined });
    if (v?.train) v.train.inside = false;
    sound.stopVoice(null); on.cabin.dispose(); this.walkers?.begin(0, 0); this.walkers?.end();
    this.state = null; this.listed = false; me.aboard = false; me.v = 0; this.panels.hideRide(); onLeave();
    return true;
  }

  /* ---- the stops ahead ---- */
  upcoming() { const { run, c } = this.state; return Math.min(stopAhead(run.dist, c.s, 2), c.terminal); }
  /** The stops still ahead; choosing one skips to it. */
  list(show = !this.listed) {
    const on = this.state; this.listed = show && !!on; if (!this.listed) { this.world.el.list.hidden = true; return; }
    const rows = [];
    for (let k = this.upcoming() + (on.stopped ? 1 : 0); k <= on.c.terminal; k++) rows.push([this.nameOf(on, k), Math.max(0, on.run.dist[k] - on.c.s) / PACE, () => this.skipTo(k)]); // a ridden one does not wait for its timetable
    this.panels.stops(rows);
  }
  skipTo(k) {
    if (!this.state) return; this.list(false);
    const { c, run, net } = this.state, seconds = Math.max(0, run.time[k] - run.time[this.upcoming()] - 10);
    advance(seconds); this.world.onSkip(seconds, true);
    Object.assign(c, { s: Math.max(c.s, run.dist[k] - 30), v: 5, nextStop: k, boardTime: 0, door: 0, stuck: 0 });
    if (net === 'bus') { c.target = c.s; c.offset = c.yaw = c.rear = undefined; if (c.trailer) c.trailer.yaw = null; }
  }

  /* ---- aboard ---- */
  sit() {
    const on = this.state; if (!on) return;
    if (on.sit) { on.sit = false; on.u = Math.sign(on.u) * .2; return; }
    const { seats, half } = SHAPES[on.kind];
    on.sit = true; on.a = nearest(seats, on.a); on.u = (Math.sign(on.u) || 1) * (half - .36); on.you.yaw = 0;
    on.riders = on.riders.filter(r => Math.hypot(r.a - on.a, r.u - on.u) > .3); // whoever sat there makes room
  }
  /** Walks about inside. `open` has the sides whose doors stand open. Returns the side one has left by, or 0. */
  walk(dt, input, open) {
    const on = this.state, { you } = on, shape = SHAPES[on.kind];
    if (on.sit) { you.yaw += input.turn * 2 * dt; you.v = 0; if (input.go > .6) on.sit = false; return 0; }
    drive(you, dt, input.go, input.brake, input.turn, false);
    const s = clamp(you.v, -1.2, 1.7) * dt; if (!s) return 0;
    const q = walkIn(shape, on.a, on.u, Math.cos(you.yaw) * s, Math.sin(you.yaw) * s, open);
    on.stride += Math.hypot(q.a - on.a, q.u - on.u) / 1.3; on.a = q.a; on.u = q.u;
    return q.out;
  }
  /** Says what stop this is, or which comes next, when the doors open and close. */
  announce(name, next, stopped, end) {
    const on = this.state, { say, sound, me } = this.world;
    if (stopped && !on.stopped) {
      on.c.waited = 0; const lines = this.net.metroNear(me.x, me.z);
      say(name, end ? 'Last stop. Everybody out' : lines ? 'Change for metro ' + lines : 'Line ' + on.line); sound.bell();
      if (!end) sound.stopVoice(this.nameOf(on, next + 1), false); // fetched while the doors are open
    }
    if (!stopped && on.stopped) { say('Next stop', name); sound.stopVoice(name); }
    on.stopped = stopped;
  }
  /** Everything that happens inside in one step. */
  inside(dt, input) {
    const on = this.state, { c } = on, { half } = SHAPES[on.kind], open = c.door > .75 ? sidesOf(on.kind) : [];
    const out = this.walk(dt, input, open); if (out) return void this.leave(out);
    // Doors closing on whoever stands in one.
    if (!open.length && Math.abs(on.u) > half - .3 && doorAt(SHAPES[on.kind], on.a) !== undefined) on.u = Math.sign(on.u) * (half - .3);
    c.keepOpen = !on.sit && Math.abs(on.u) > .7 && c.door > 0 && (c.waited = (c.waited ?? 0) + dt) < 30;
    const next = this.upcoming(), name = this.nameOf(on, next), end = next >= c.terminal, stopped = c.door > .1;
    this.announce(name, next, stopped, end);
    on.last = end && stopped && c.v < .3 ? on.last + dt : 0;
    on.cabin.show(on.line, name, colorOf(on.net, on.run.op));
    this.panels.bar(`${on.line} · ${stopped ? '' : 'Next: '}${name}`, open.length);
    if (on.last > 9) this.leave(on.side);
  }
  /** The others inside. */
  drawRiders(frames, floor) {
    const { state: on, walkers } = this; if (!walkers) return;
    walkers.begin(0, 0);
    if (on.inside) for (const r of on.riders) {
      const d = Math.hypot(r.a - on.a, r.u - on.u); if (d < .5) continue;
      const p = place(frames, r.a, r.u);
      M.compose(P.set(p.x, p.y + floor, p.z), Q.setFromAxisAngle(UP, p.yaw + r.h), ONE);
      walkers.put(Math.floor(r.seed * variants), d, M.elements, this.T * .1 + r.seed, .8 + .2 * r.seed, POSES[r.does]);
    }
    walkers.end();
  }
  /** One step, after the traffic has moved. `chase` when it is seen from outside. */
  step(dt, input, chase) {
    this.T += dt;
    if (!this.state) { if ((this.look -= dt) < 0) { this.look = .25; this.wait(.25); } return; }
    const v = this.net.current(this.state);
    if (!v) { if ((this.gone += dt) > 4) this.leave(1, true); return; } // e.g. its model is still loading
    this.gone = 0;
    this.inside(dt, input); const on = this.state; if (!on) return;
    const { me, el } = this.world, { floor } = SHAPES[on.kind], { frames, train } = v;
    on.inside = on.c.inside = !chase; if (train) train.inside = !chase;
    on.frames = frames; on.cabin.root.visible = !chase; on.cabin.pose(frames); on.cabin.open(on.c.door ?? 0, sidesOf(on.kind));
    el.bar.hidden = false;
    const q = chase ? place(frames, on.kind === 'bendy' ? -2 : 0, 0) : place(frames, on.a, on.u);
    Object.assign(me, { x: q.x, z: q.z, gy: q.y, y: q.y + floor, yaw: -q.yaw + (chase ? 0 : on.you.yaw), v: on.c.v ?? 0, h: 0, vy: 0, lean: 0, pitch: 0, tilt: 0 });
    this.drawRiders(frames, floor);
  }

  /* ---- what is seen ---- */
  /** The eye: inside (mode 0), behind (1) or high above (2). */
  eye(cam, mode, turned) {
    const on = this.state, { me } = this.world; if (!on?.frames) return false;
    const yaw = me.yaw + turned.x, pitch = -.06 - turned.y;
    if (mode === 0) {
      const bob = on.sit ? 0 : Math.sin(on.stride * 4 * Math.PI) * Math.min(.03, Math.abs(on.you.v) * .012);
      cam.position.set(me.x, me.y + (on.sit ? 1.16 : 1.62) + bob, me.z);
      cam.lookAt(A.set(me.x + Math.sin(yaw) * Math.cos(pitch), cam.position.y + Math.sin(pitch), me.z - Math.cos(yaw) * Math.cos(pitch)));
      cam.fov = 66;
    } else {
      const d = mode === 2 ? 34 : on.kind === 'tram' ? 27 : 15, h = (mode === 2 ? 24 : 6) + turned.y * d * .5;
      cam.position.set(me.x - Math.sin(yaw) * d, me.y - SHAPES[on.kind].floor + Math.max(2, h), me.z + Math.cos(yaw) * d);
      cam.lookAt(A.set(me.x, me.y + 1, me.z));
      cam.fov = 58;
    }
    cam.near = .1; cam.updateProjectionMatrix();
    return true;
  }
  /** Where no rain falls: the pieces of the vehicle one is inside. */
  roofs() {
    const on = this.state; if (!on?.inside) return [];
    return on.cabin.pieces.map(p => { const l = p.mid - (p.from + p.to) / 2; return [p.x + Math.sin(p.yaw) * l, p.z + Math.cos(p.yaw) * l, p.yaw, SHAPES[on.kind].half + .15, (p.to - p.from) / 2 + .05, p.y]; });
  }
}
export const makeRide = world => new Ride(world);

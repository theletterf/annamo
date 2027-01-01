import { MOBILE } from '../shared/detail.js';
import { TILE } from '../shared/land.js';
import { THREE, hash, lerp } from '../shared/util.js';
import { contacts } from '../render/contact.js';
import { today, wet } from '../sky/weather.js';
import { hot } from '../sky/season.js';
import { SIGHTS } from '#city/facts';
import { hurry, marvel, photo, shelter, shelters, skyStop, wipe } from './reactions.js';
import { spot as atKiosk } from '../street/kioskPlaces.js';
import { tramDanger } from '../traffic/solid.js';
import { dodge, walkingPace } from '../traffic/spacing.js';
import { laid, onRails, walksRails } from '../transit/stands.js';
import { Casting } from './casting.js';
import { intention } from './intentions.js';
import { chase } from './chase.js';
import { astray, beside as nextTo, company, facing, fade, follow, meeting, opposite, pause, reason, round } from './company.js';
import { CROWD, Walkers } from './crowd.js';
import { dogs, leftHand, waits } from './dogs.js';
import { pigeons } from './pigeons.js';
import { DODGE, PHONE, SNAP, TALK, WAIT, variants as BODIES } from './poses.js';
import { Rounds } from './rounds.js';
import { streetLife } from './streetLife.js';
import { alongRing } from '../shared/line.js';
/* People, out for a walk. Where walks lead is in rounds.js, who walks in casting.js, how friends keep together and why one stops in
   company.js. A walker `q` is `s` metres along its round `r`, and `w` is its body. Of two friends one leads: `mate` is the other, whose `lead` it is. */
const DOGS = .26; // of all walkers, how many have one
const PAIRS = .17; // of all walkers, how many have a friend beside them
const NONE = [];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(), LEAN = new THREE.Matrix4(), HAND = new THREE.Vector3();
const stride = q => CROWD.list[q.w].stride * q.h;
/** Where along its round a walker is, and which way the round leads there. */
function onRound({ r, s }) {
  const [x, z, dx, dz] = alongRing(r, s);
  return { x, z, dx, dz };
}
/** Sets the matrix M for a body that stands at height y. */
const stand = (q, y) => M.compose(V.set(q.x, y, q.z), Q.setFromAxisAngle(Y, q.yaw), S.setScalar(q.h));

class People {
  P = []; T = 0; zombies = false; deserted = false; off = false;
  #district; #lastRhythm;
  #first = true; #turn = 0; #mixed = false; #tracks = laid;
  #sky = { kind: 'clear', rain: 0, flash: 0 }; #was = this.#sky; #heat = false;
  #things = []; #since = { x: 1e9, z: 0, changed: -1 }; #standing = []; #walking = []; #movers = [];
  constructor(scene, ground, tiles, hi) {
    this.feet = contacts(scene, 1400, true); this.pack = dogs(scene, tiles, ground, hi); this.birds = pigeons(scene, tiles, ground, hi); this.extras = streetLife(scene, ground, tiles, hi);
    this.count = MOBILE?.people ?? (hi ? 380 : 205); this.crowd = new Walkers(scene, hi);
    this.ground = ground; this.tiles = tiles; this.casting = new Casting(); this.rounds = new Rounds(ground, tiles);
    this.open = (x, z) => ground.raised(x, z) && !tiles.world.solid.out({ x, z }, .22);
    this.restable = (x, z) => this.open(x, z) && !onRails(x, z, 1.8); // nobody stops to chat where a tram runs
    this.clear = (x, z) => this.open(x, z) && !this.#standing.some(o => Math.abs(o.x - x) < .5 && Math.abs(o.z - z) < .5);
    this.free = (x, z) => tiles.world.rhythm ? this.restable(x,z) : ground.raised(x, z); this.sniff = (x, z) => this.pack.find(x, z);
  }
  impact() {}
  cast() { return [this.crowd.one(), ...this.extras.cast()]; }
  clearExtras() { this.extras(null, null, null, true); }
  again() { this.#first = true; this.P.length = 0; this.pack.reset(); this.birds.reset(); }

  /** Everybody goes, with their dogs, or comes back. */
  desert(on) {
    if (this.deserted === on) return;
    this.deserted = on; this.again(); this.clearExtras();
  }

  /** The debug panel's switch: the same, whatever the mode says. */
  hide(off) {
    if (this.off === off) return;
    this.off = off; this.again(); this.clearExtras();
  }

  /** Only the pigeons are left. */
  #alone(dt, me, at) {
    this.feet.begin(); this.pack.begin(me); this.pack.end();
    this.birds.update(dt, me, this.#stirring(me), this.feet, at); this.feet.end();
    this.crowd.begin(Math.floor(me.x / TILE) * TILE, Math.floor(me.z / TILE) * TILE); this.crowd.end();
    this.extras(me, this.crowd, this.feet, true);
  }

  update(dt, me, cam) {
    if (this.deserted || this.off) return this.#alone(dt, me, cam?.position ?? me);
    if (this.#first) {
      if (!this.tiles.blocks(me.x, me.z).length) return;
      const target = this.#population(me);
      for (let i = 0; i < target; i++) this.#join(i, me, target);
      this.#first = this.#mixed = false;
    } else this.#adjustPopulation(me);
    this.#recast(me);
    this.#leaveRails();
    const at = cam?.position ?? me, now = { dt, me, at, trains: this.tiles.world.traffic?.trams?.bodies ?? [] };
    this.feet.begin(); this.crowd.begin(Math.floor(me.x / TILE) * TILE, Math.floor(me.z / TILE) * TILE); this.pack.begin(me);
    if (this.#lastRhythm !== this.tiles.world.rhythm) {
      this.#lastRhythm = this.tiles.world.rhythm;
      for (const q of this.P) if (!q.lead) q.intent = intention(this.#lastRhythm, q.intentSeed, q.dog, q.mate);
    }
    this.#lookAround(me);
    this.#was = this.#sky; this.#sky = { kind: today.kind, rain: wet.uRain.value, flash: wet.uFlash.value }; this.#heat = hot(this.tiles.world.hour ?? 17) && today.kind === 'clear' && this.#sky.rain <= 0;
    for (const q of this.P) this.#step(q, now);
    this.T += dt;
    this.extras(me, this.crowd, this.feet, this.zombies, person => this.pack.parks(dt, me, at, this.feet, person));
    this.pack.end(); this.birds.update(dt, me, this.#stirring(me), this.feet, at); this.crowd.end(); this.feet.end();
  }

  // ---- who walks, and where
  #population(me) {
    const rhythm = this.tiles.world.rhythm, last = this.#district;
    if (!rhythm || this.zombies) return this.count;
    if (last?.rhythm === rhythm && Math.hypot(me.x - last.x, me.z - last.z) < 24) return last.target;
    const { footfall, dogs } = rhythm.at(me.x, me.z);
    const target = Math.round(this.count * (.18 + .82 * footfall));
    this.#district = { rhythm, x: me.x, z: me.z, target, dogs };
    return target;
  }
  #adjustPopulation(me) {
    const target = this.#population(me), p = this.P;
    for (let i = 0; i < 3 && p.length < target; i++) this.#join(p.length, me, target);
    if (p.at(-1)?.mate === true) this.#join(p.length, me, target);
    if (p.length > target) {
      // Retire one household at a time, keeping walking companions linked.
      const last = p.at(-1), lead = last.lead;
      p.length -= lead ? 2 : 1;
    }
  }
  /** The `i`th walker comes along. */
  #join(i, me, target) {
    const before = this.P[i - 1], lead = before?.mate === true ? before : null;
    const chance = this.tiles.world.rhythm && !this.zombies ? DOGS * (.45 + .85 * (this.#district?.dogs ?? .65)) : DOGS;
    const dog = !lead && hash(i, 17) < chance ? this.pack.lead(i) : null;
    const two = !lead && !dog && i < target - 1 && hash(i, 23) < PAIRS / (1 - chance), w = this.casting.first(hash(i, 11), { lead, dog, two });
    const q = { dog, w, intentSeed: hash(i, 81), tone: .82 + hash(i, 12) * .3, yaw: null, ph: Math.random(), h: .95 + hash(i, 6) * .1, x: 0, z: 0, side: 0 };
    if (lead) {
      q.lead = lead; lead.mate = q; q.x = null; q.r = null;
      if (q.w === lead.w) q.w = (q.w + 1) % BODIES;
    } else { if (two) q.mate = true; this.#place(q, me); }
    this.P.push(q);
  }
  /** Sends a walker on a new round. */
  #place(q, me, far) {
    q.r = null; q.jump = null; q.hunt = false; q.recoil = 0;
    const others = b => this.P.filter(o => o !== q && o.r && o.block === b), found = this.rounds.find(me, far, b => others(b).length); if (!found) return;
    this.casting.hospital(q, found.round);
    q.r = found.round; q.block = found.block;
    // Try several positions and prefer the largest gap along the same block.
    let best = -1; const peers = others(q.block);
    for (let i = 0; i < 5; i++) {
      const u = Math.random(); let gap = .5;
      for (const o of peers) { const delta = Math.abs(o.s / o.r.L - u); gap = Math.min(gap, delta, 1 - delta); }
      if (gap > best) { best = gap; q.s = u * q.r.L; }
    }
    q.intent = intention(this.tiles.world.rhythm, q.intentSeed, q.dog, q.mate);
    q.yaw = null; q.v = CROWD.list[q.w].pace * (.88 + Math.random() * .24) * (Math.random() < .5 ? -1 : 1);
  }
  /** No two of the same face side by side. */
  #twin(q) { return this.P.some(o => o !== q && o.r && o.w === q.w && Math.abs(o.x - q.x) + Math.abs(o.z - q.z) < 16); }
  /** Three walkers a frame: whoever is far off gets a new round near the rider, and twins another face out of sight. */
  #recast(me) {
    const P = this.P, away = q => Math.hypot(q.x - me.x, q.z - me.z);
    if (!this.#mixed && P[0].x) { this.#mixed = true; for (const q of P) for (let k = 0; k < 6 && q.r && this.#twin(q); k++) q.w = this.casting.again(q); }
    for (let k = 0; k < 3; k++) {
      this.#turn = (this.#turn + 1) % P.length; const q = P[this.#turn];
      if (!q.lead && (!q.r || away(q) > 215)) this.#sendOff(q, me);
      else if (q.x !== null && away(q) > 45 && this.#twin(q)) q.w = this.casting.again(q);
    }
  }
  #sendOff(q, me) {
    this.#place(q, me, true); q.yaw = null; q.stop = null; q.vx = q.vz = 0; q.old = null;
    if (q.mate) { q.mate.x = null; q.mate.r = null; q.mate.jump = null; }
  }
  /** Rails that arrive after the walkers: whoever was sent along them gets another walk. */
  #leaveRails() {
    if (this.#tracks === laid) return; this.#tracks = laid;
    for (const q of this.P) if (!q.lead && q.r && walksRails(q.r)) { q.r = null; q.stop = null; if (q.mate) { q.mate.x = null; q.mate.r = null; } }
  }

  // ---- what is around
  /** Those who stand about near the rider, and tables and kiosks: walkers go round them. */
  #lookAround(me) {
    const standing = this.#standing, walking = this.#walking; standing.length = walking.length = 0; if (this.zombies) return;
    for (const q of this.P) if (q.x !== null && q.yaw !== null) {
      const d = Math.hypot(q.x - me.x, q.z - me.z);
      if (d < 60 && (q.lead ?? q).stop) standing.push(q); else if (d < 45) walking.push(q);
    }
    standing.push(...this.#furniture(me));
  }
  /** Looked up again when the rider has moved on. */
  #furniture(me) {
    const { changed } = this.tiles.world, since = this.#since;
    if (Math.hypot(me.x - since.x, me.z - since.z) < 8 && since.changed === changed) return this.#things;
    this.#since = { x: me.x, z: me.z, changed }; const things = this.#things = [];
    for (const t of this.tiles.ready) {
      const put = (x, z, wide) => { if (Math.hypot(x + t.ox - me.x, z + t.oz - me.z) < 56) things.push({ x: x + t.ox, z: z + t.oz, wide }); };
      for (const q of t.tables) put(q[0], q[2], 1.25);
      for (const q of t.play) put(...q);
      for (const k of t.W.things.kiosk ?? []) for (const u of [-1.1, 0, 1.1]) put(...atKiosk(k, u, .2), 1.75);
    }
    return things;
  }
  /** Whatever a pigeon has to look out for: the rider, walkers, dogs and cars near a flock. */
  #stirring(me) {
    const flocks = [...this.birds.live.values()], movers = this.#movers, world = this.tiles.world; let n = 0;
    const put = (x, z, v) => {
      if (!flocks.some(f => Math.abs(x - f.x) < f.spread + 10 && Math.abs(z - f.z) < f.spread + 10)) return;
      const o = movers[n] ??= { x: 0, z: 0, v: 0 }; n++; o.x = x; o.z = z; o.v = v;
    };
    if (flocks.length) {
      if (me.h < 1.6) put(me.x, me.z, Math.abs(me.v));
      for (const q of this.P) if (q.r && q.x !== null) put(q.x, q.z, this.zombies ? 2.5 : q.stop ? 0 : Math.abs(q.v) * (q.pace ?? 1));
      for (const d of this.pack.all) put(d.x, d.z, d.v * 1.6);
      for (const c of world.traffic.cars) if (c.x < 1e5) put(c.x, c.z, c.v ?? 0);
      for (const c of world.cyclists?.list ?? []) put(c.x, c.z, c.v);
    }
    movers.length = n;
    return movers;
  }

  // ---- one step of one walker
  #step(q, now) {
    if (q.lead) q.r = q.lead.r;
    if (!q.r) return;
    if (this.zombies ? this.#hunts(q, now) : this.#hops(q, now)) return;
    const { dt, me } = now, near = q.x === null ? 1e3 : Math.hypot(q.x - me.x, q.z - me.z); let pose;
    if (this.zombies) { this.#stride(q, now); pose = this.#walk(q, now); }
    else if (q.lead) pose = this.#along(q, dt, near);
    else {
      if (me.travel === 'lizard') this.#film(q, me, dt, near); else { this.#react(q, dt, near); this.#halt(q, dt, near); }
      if (!q.stop) this.#stride(q, now);
      pose = q.stop ? this.#stay(q, dt, me) : this.#walk(q, now);
    }
    this.#draw(q, now, pose);
  }
  #draw(q, { dt, me, at }, pose) {
    const { x, z } = q, y = this.ground.height(x, z), away = Math.hypot(x - at.x, z - at.z, (at.y ?? y) - y), o = q.lead ?? q;
    const phase = pose < 0 ? q.ph : pose === TALK ? this.T * .13 + o.tone * 9 + (q.lead ? .5 : 0) : this.T * .13 + q.tone * 9;
    stand(q, y);
    this.feet.put(x, y, z, q.yaw, .5, .92, Math.hypot(x - me.x, z - me.z));
    this.crowd.put(q.w, away, M.elements, phase, this.zombies ? -q.tone : q.tone, pose, fade(q, pose, phase, dt));
    if (!this.zombies) this.#heel(q, dt, away, at, pose, phase);
  }
  /** The dog of a walker, on its leash. M is where the owner stands, pose and phase how. Only some bodies know how to stand and wait; the dogs of the others keep walking. */
  #heel(q, dt, d, at, pose, phase) {
    if (!q.dog || d > 90) return;
    q.dog.update(dt, q, waits(q.w) ? this.sniff : undefined, this.free);
    const on = this.pack.draw(q.dog, at, this.feet);
    if (on) this.pack.cord(q.dog, HAND.copy(leftHand(q.w, pose, phase)).applyMatrix4(M), on);
  }
  /** Jumps out of the rider's way. False if there is no need. */
  #hops(q, { dt, me, at }) {
    const hop = q.x === null ? undefined : dodge(q, me, dt, this.ground, this.tiles.world.solid, stride(q)); if (hop === undefined) return false;
    const y = this.ground.height(q.x, q.z), d = Math.hypot(q.x - at.x, q.z - at.z), { age } = q.jump, pose = age < .93 ? DODGE : -1;
    const phase = pose === DODGE ? Math.min(1, age / .65) * (CROWD.frames - 1) / CROWD.frames : q.ph;
    stand(q, y + hop);
    this.feet.put(q.x, y, q.z, q.yaw, .5, .92, d);
    this.crowd.put(q.w, d, M.elements, phase, q.tone, pose, fade(q, pose, phase, dt));
    this.#heel(q, dt, d, at, pose, phase);
    return true;
  }
  /** A zombie after the rider. False if it has not noticed anybody; then it walks its round. Medics stay as they are. */
  #hunts(q, { dt, me, at }) {
    q.jump = null;
    if (q.w !== this.casting.medic && q.yaw !== null && chase(q, me, dt, this.tiles.world.solid, this.impact)) {
      const y = this.ground.height(q.x, q.z), d = Math.hypot(q.x - at.x, q.z - at.z);
      stand(q, y + q.lift).multiply(LEAN.makeRotationX(q.recoil ? .48 : -.24));
      this.feet.put(q.x, y, q.z, q.yaw, .5, .92, d);
      this.crowd.put(q.w, d, M.elements, q.ph, -q.tone);
      return true;
    }
    if (q.x === null) { const o = q.lead; Object.assign(q, { x: o.x, z: o.z, yaw: o.yaw, s: (o.s + 1.2) % o.r.L, v: o.v, block: o.block }); }
    return false;
  }
  /** Goes on along the round, as fast as friend, dog, rider and trams allow. */
  #stride(q, { dt, me, trains }) {
    const m = q.mate, behind = m && m.x !== null && !q.stop ? (q.x - m.x) * -Math.sin(q.yaw) + (q.z - m.z) * -Math.cos(q.yaw) : 0; // wait for the friend
    q.pace = lerp(q.pace ?? 1, !this.zombies && q.dog?.holds ? 0 : walkingPace(q, me) * (this.zombies ? 1 : q.intent?.pace ?? 1) * hurry(q, this.#sky.rain, this.#heat, this.#sky.kind) * (behind > 1.5 ? .35 : 1), Math.min(1, dt * (m ? 4 : 8)));
    const go = !this.zombies && this.#waitsForTram(q, trains) ? 0 : q.v * dt * q.pace;
    q.s = (q.s + go + q.r.L) % q.r.L; q.ph = (q.ph + Math.abs(go) / stride(q)) % 1;
  }
  /** Whoever is about to cross waits at the edge for the tram. */
  #waitsForTram(q, trains) {
    const f = Math.sign(q.v); if (!trains.length || q.x === null || !f) return false;
    const ux = -Math.sin(q.yaw ?? 0), uz = -Math.cos(q.yaw ?? 0);
    return tramDanger(trains, q.x + ux * 1.1, q.z + uz * 1.1) && !tramDanger(trains, q.x, q.z);
  }
  /** Walks where the round leads, round the rider and whoever stands in the way. Returns the pose. */
  #walk(q, { dt, me }) {
    let { x, z, dx, dz } = onRound(q);
    const ex = x - me.x, ez = z - me.z, d = Math.hypot(ex, ez), f = Math.sign(q.v);
    q.side = lerp(q.side, d < 2.6 ? 2.6 - d : 0, Math.min(1, dt * 7));
    if (d > .01) { const sx = x + ex / d * q.side, sz = z + ez / d * q.side; if (q.side > .001 && this.ground.raised(sx, sz)) { x = sx; z = sz; } }
    q.slip = (q.slip ?? 0) + (this.#slip(q, x, z, dx * f, dz * f, d) - (q.slip ?? 0)) * Math.min(1, dt * 3.2);
    if (Math.abs(q.slip) > .01) { x -= dz * f * q.slip; z += dx * f * q.slip; }
    const yaw = Math.atan2(-dx * f, -dz * f), go = q.v * q.pace;
    q.vx = dx * go; q.vz = dz * go; q.x = x; q.z = z;
    if (q.yaw === null) q.yaw = yaw;
    q.yaw += Math.atan2(Math.sin(yaw - q.yaw), Math.cos(yaw - q.yaw)) * Math.min(1, dt * 5);
    return q.dog && !this.zombies && waits(q.w) && q.pace < .07 ? WAIT : -1;
  }
  /** How far to step aside: for what stands there, else for whoever comes the other way. */
  #slip(q, x, z, fx, fz, d) {
    if (d >= 60 || !this.#standing.length) return 0;
    return round(x, z, fx, fz, this.#standing, this.open) || (d < 45 && q.yaw !== null ? round(x, z, fx, fz, meeting(q, this.#walking), this.open, .5) : 0);
  }

  // ---- stopping, and friends
  #taken(q) { return (x, z) => this.P.some(o => o !== q && o !== q.mate && o.stop && Math.hypot(o.stop.x - x, o.stop.z - z) < .95); }
  /** Those near the rider who walk alone look up when the sky changes, and whoever has no umbrella waits out a downpour by a shop front. */
  #react(q, dt, d) {
    if (q.dog || q.mate || q.stop || d > 40 || q.yaw === null || !waits(q.w) || !this.restable(q.x, q.z)) return;
    const stop = skyStop(q, this.#was, this.#sky);
    if (stop) { q.stop = stop; return; }
    if (this.#sky.rain < .65 || !shelters(q) || (q.seek = (q.seek ?? 0) - dt) > 0) return;
    q.seek = 1;
    const at = shelter(q, this.tiles.tile(q.x, q.z)?.panes ?? NONE, this.restable, this.#taken(q)); // open or closed, a front is a front
    if (at) q.stop = at;
  }
  /** Now and then a walker finds a reason to stop. First a shop window is looked for, for a while. */
  #halt(q, dt, d) {
    if (q.dog || (q.mate && !waits(q.mate.w)) || q.stop || d > 90 || q.yaw === null || !waits(q.w)) return;
    q.rest = (q.rest ?? 3 + Math.random() * 40) - dt / (q.intent?.rest ?? 1); if (q.rest > 0 || wet.uRain.value > .25) return;
    const wonder = !q.mate && this.restable(q.x, q.z) && marvel(q, this.#sky.kind);
    if (wonder) { q.stop = wonder; return; }
    if (this.#heat && Math.random() < .02) { q.stop = wipe(q); return; }
    if (!q.mate && q.hope === undefined && Math.random() < .3 && this.restable(q.x, q.z) && (q.stop = photo(q, SIGHTS))) return;
    q.hope ??= Math.random() < (q.intent?.browse ?? .75) ? 16 : 0; q.rest = .3; q.hope -= .3;
    const stop = (q.hope > 0 || !q.intent ? reason(q, this.tiles.tile(q.x, q.z)?.panes ?? NONE, this.restable, this.#taken(q)) : null) ?? (q.hope <= 0 && this.restable(q.x, q.z) ? pause(q) : null);
    if (stop) { q.stop = stop; q.hope = undefined; }
  }
  /** A giant lizard is worth a video, from a safe distance. */
  #film(q, me, dt, d) {
    if (q.dog || q.mate || q.stop || q.yaw === null || d < 13 || d > 48 || !waits(q.w) || Math.random() > dt * .3 || !this.restable(q.x, q.z)) return;
    q.stop = { kind: 'film', x: q.x, z: q.z, yaw: q.yaw, left: 4 + Math.random() * 7 };
  }
  /** One who has stopped: goes there, stays, and comes back to where the walk was left. Returns the pose. */
  #stay(q, dt, me) {
    const s = q.stop, long = stride(q), m = q.mate;
    if (s.kind === 'film') { s.yaw = facing(me.x - q.x, me.z - q.z); if (me.travel !== 'lizard' || Math.hypot(me.x - q.x, me.z - q.z) < 9) s.left = 0; }
    if (s.back) { this.#comeBack(q, dt, long); return -1; }
    const talks = s.kind === 'chat' && m?.x != null, there = follow(q, s.x, s.z, dt, { most: 1.2, long, yaw: talks ? facing(m.x - q.x, m.z - q.z) : s.yaw });
    if (!there) return -1;
    if (!m || m.stands || s.kind === 'window') s.left -= dt;
    if (s.left < 0 || (s.kind === 'shelter' ? wet.uRain.value < .35 : !s.weather && wet.uRain.value > .35)) s.back = true;
    if (s.pose !== undefined) return s.back ? WAIT : s.pose;
    if (s.kind === 'phone') return PHONE;
    if (s.kind === 'film') return SNAP;
    return m?.stands && (s.kind === 'chat' || q.tone > .97) ? TALK : WAIT;
  }
  #comeBack(q, dt, long) {
    const { x, z, dx, dz } = onRound(q), m = q.mate; if (!follow(q, x, z, dt, { most: 1.2, long, slack: .14 })) return;
    q.stop = null; q.pace = q.side = q.slip = 0; q.rest = 22 + Math.random() * 50; if (!m) return;
    const way = Math.atan2(-dx * Math.sign(q.v), -dz * Math.sign(q.v));
    m.hand = (m.x - q.x) * Math.cos(way) - (m.z - q.z) * Math.sin(way) < 0 ? -1 : 1; m.look = 1.5; m.file = false;
  }
  /** The friend of a walker keeps beside, or stops along. Returns the pose. */
  #along(q, dt, d) {
    const o = q.lead, s = o.stop, long = stride(q); q.r = o.r; q.s = o.s; q.v = o.v; q.block = o.block;
    if (s) {
      if (astray(q, o.x, o.z)) Object.assign(q, { x: o.x, z: o.z, yaw: o.yaw, vx: 0, vz: 0 });
      const at = s.kind === 'chat' ? opposite(o, q, this.open) : (s.with ??= company(s, o, q.hand ?? 1, this.open) ?? opposite({ x: s.x, z: s.z }, q, this.open));
      q.stands = follow(q, at.x, at.z, dt, { most: 1.6, long, yaw: at.yaw });
      if (!q.stands) return -1;
      return s.kind === 'chat' && !s.back ? TALK : WAIT;
    }
    q.stands = false; if (d > 60) q.look = Math.max(q.look ?? 0, .2); // far off, the side is not looked into
    const at = nextTo(q, o, dt, this.clear);
    if (astray(q, at.x, at.z)) Object.assign(q, { x: at.x, z: at.z, yaw: o.yaw, vx: o.vx ?? 0, vz: o.vz ?? 0 });
    follow(q, at.x, at.z, dt, { ux: o.vx ?? 0, uz: o.vz ?? 0, long, yaw: o.yaw });
    if (d < 40) this.tiles.world.solid.out(q, .2);
    return -1;
  }
}
export const buildPeople = (scene, ground, tiles, hi) => new People(scene, ground, tiles, hi);

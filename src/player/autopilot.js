/* Drives a tour: keeps to the route, slows for bends, stops at red lights and behind traffic, and goes round what is parked in the way. */
import { clamp, wrap } from '../shared/numbers.js';
export const CRUISE = { scooter: 9.5, car: 10, bike: 6, foot: 2.6 }; // m/s
const STEP = 1.2, BASE = { scooter: 1.3, car: 2.3, bike: 1.06 };
/** Points about STEP apart along [x, z, x, z, ...], with the corners rounded. */
export function path(flat) {
  const p = []; for (let i = 0; i + 3 < flat.length; i += 2) { const [x, z, X, Z] = flat.slice(i, i + 4), l = Math.hypot(X - x, Z - z), n = Math.max(1, Math.round(l / STEP)); for (let k = 0; k < n; k++) p.push([x + (X - x) * k / n, z + (Z - z) * k / n]); }
  p.push(flat.slice(-2)); return relax(p, 7);
}
function relax(p, times, push = null) {
  for (let t = 0; t < times; t++) { const q = p.map((a, i) => i && i < p.length - 1 ? [(p[i - 1][0] + a[0] * 2 + p[i + 1][0]) / 4, (p[i - 1][1] + a[1] * 2 + p[i + 1][1]) / 4] : a); p = push ? q.map(push) : q; } return p;
}
const spread = p => { const o = [p[0]]; for (const a of p) { const b = o.at(-1), l = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.floor(l / STEP); for (let k = 1; k <= n; k++) o.push([b[0] + (a[0] - b[0]) * k * STEP / l, b[1] + (a[1] - b[1]) * k * STEP / l]); } if (Math.hypot(o.at(-1)[0] - p.at(-1)[0], o.at(-1)[1] - p.at(-1)[1]) > .3) o.push(p.at(-1)); return o; };
/** The shortest way over free ground on a half-metre grid, or null. */
export function wayRound(a, b, free, room = 16) {
  const h = .5, x0 = Math.min(a[0], b[0]) - room, z0 = Math.min(a[1], b[1]) - room, W = Math.ceil((Math.abs(a[0] - b[0]) + room * 2) / h), D = Math.ceil((Math.abs(a[1] - b[1]) + room * 2) / h); if (W * D > 60000) return null;
  const id = (x, z) => Math.round((z - z0) / h) * W + Math.round((x - x0) / h), S = id(...a), E = id(...b), at = i => [x0 + i % W * h, z0 + Math.floor(i / W) * h], cost = new Float32Array(W * D).fill(Infinity), from = new Int32Array(W * D).fill(-1), done = new Uint8Array(W * D), open = [];
  const put = (f, i) => { let k = open.length; open.push([f, i]); while (k) { const u = k - 1 >> 1; if (open[u][0] <= open[k][0]) break; [open[u], open[k]] = [open[k], open[u]]; k = u; } };
  const take = () => { const t = open[0], l = open.pop(); if (open.length) { open[0] = l; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[k][0] <= open[c][0]) break; [open[k], open[c]] = [open[c], open[k]]; k = c; } } return t; };
  const [ex, ez] = at(E), left = i => { const [x, z] = at(i); return Math.hypot(x - ex, z - ez); }; cost[S] = 0; put(left(S), S);
  while (open.length) {
    const [, i] = take(); if (done[i]) continue; done[i] = 1; if (i === E) { const o = []; for (let k = i; k >= 0; k = from[k]) o.push(at(k)); o.reverse(); o[0] = a; o[o.length - 1] = b; return o; }
    const x = i % W, z = Math.floor(i / W); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v || x + u < 0 || x + u >= W || z + v < 0 || z + v >= D) continue; const j = i + u + v * W; if (done[j]) continue; const c = cost[i] + h * Math.hypot(u, v); if (c < cost[j] && (j === E || free(...at(j)))) { cost[j] = c; from[j] = i; put(c + left(j), j); } }
  }
  return null;
}
/** Whether a point lies in a vehicle's box, grown by `m`; `t` seconds from now. */
export function inside(c, half, wide, x, z, m, t = 0, v = c.v ?? 0) {
  const s = Math.sin(c.yaw), q = Math.cos(c.yaw), rx = x - c.x + s * v * t, rz = z - c.z + q * v * t; return Math.abs(rx * q - rz * s) < wide + m && Math.abs(rx * s + rz * q) < half + m;
}

export class Autopilot {
  on = false; closed = false; clock = 0; ghost = 0; hold = 0; view = null;
  /** solid: walls with out(point, radius); light(x, z, dx, dz): metres to a red light's line, or Infinity; lane(x, z, dx, dz): metres to the right to the middle of a lane, or null. */
  constructor(solid, light = () => Infinity, lane = () => null) { this.solid = solid; this.light = light; this.lane = lane; }
  /** `closed`: the streets are closed for a race. Then no lights and no lanes count, the way starts where the rider is (it may pass there again later), and the rider's own legs set the pace. */
  start(leg, me, closed = false) { this.on = true; this.closed = closed; this.next = null; this.ending = false; this.ghost = this.hold = 0; this.view = null; this.load(leg, me); }
  load(leg, me) { this.p = leg ? path(leg) : null; this.i = 0; this.look = this.idle = this.wait = 0; this.stop = Infinity; if (this.p && me && !this.closed) { let d = Infinity; this.p.forEach(([x, z], i) => { const q = Math.hypot(x - me.x, z - me.z); if (q < d - .01) { d = q; this.i = i; } }); } this.laid = this.i; this.shift = this.bare = 0; }
  /** Bring the next stretch into a lane, gently, a little at a time as the streets come in. */
  lay(far = 36) {
    const p = this.p, end = Math.min(p.length - 1, this.i + far);
    while (this.laid < end) {
      const k = ++this.laid, a = p[k], b = p[Math.min(p.length - 1, k + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .1) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      const w = this.closed ? null : this.lane(...a, dx, dz); this.bare = w === null ? this.bare + 1 : 0; const want = p.length - k < 10 ? 0 : w ?? (this.bare < 24 ? this.shift : 0);
      this.shift += clamp(want - this.shift, -.2, .2); p[k] = [a[0] - dz * this.shift, a[1] + dx * this.shift];
    }
  }
  /** At a stop: stand for a while, looking at the sight, then take the next leg; with none, the ride is over. */
  arrive(leg, view, seconds = 5.5) { this.hold = seconds; this.next = leg; this.view = view; this.ending = !leg; }
  off(me) { if (me) me.yield = false; this.on = this.closed = false; this.p = this.next = this.view = null; this.ghost = 0; }
  /** How fast vehicles really go: a bus gives the speed of its timetable even while it stands. */
  watch(cars, dt) {
    this.seen ??= new WeakMap(); for (const [c] of cars) { const s = Math.sin(c.yaw ?? 0), q = Math.cos(c.yaw ?? 0), o = this.seen.get(c); if (!o) { this.seen.set(c, { x: c.x, z: c.z, v: c.v ?? 0 }); continue; } const go = -((c.x - o.x) * s + (c.z - o.z) * q) / Math.max(dt, 1e-3); if (Math.abs(go) < 40) o.v += (go - o.v) * Math.min(1, dt * 5); o.x = c.x; o.z = c.z; }
  }
  pace(c) { return this.seen?.get(c)?.v ?? c.v ?? 0; }
  free(x, z, r, cars = null) { x += .0013; z += .0017; const o = { x, z }; this.solid.out(o, r); if (Math.hypot(o.x - x, o.z - z) > .01) return false; return !cars?.some(([c, k]) => Math.abs(this.pace(c)) < .6 && inside(c, k.l / 2, k.w / 2, x, z, r)); }
  /** The same for the route from point k halfway to the next. */
  clear(k, r, cars) { const a = this.p[k], b = this.p[k + 1]; return this.free(...a, r, cars) && (!b || this.free((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r, cars)); }
  /** Lead the route round whatever stands in it within the next stretch. */
  repair(r, cars = null, far = 38) {
    const p = this.p, end = Math.min(p.length - 1, this.i + far, this.laid); let a = this.i + 1; while (a <= end && this.clear(a, r, cars)) a++; if (a > end) return false;
    if (!cars && this.lost?.at === p[a] && this.lost.r <= r && this.clock < this.lost.till) return false;
    let s = Math.max(this.i, a - 8); let e = a; while (e < p.length - 1 && !(this.clear(e, r, cars) && this.clear(Math.min(p.length - 1, e + 1), r, cars))) e++; e = Math.min(p.length - 1, e + 5); while (e > a && !this.free(...p[e], r, cars)) e--;
    // A free spot inside a closed box is no way out: try further on.
    for (let k = 0; k < 4 && e < p.length; k++, e += 6) { if (!this.free(...p[e], r, cars)) continue; const w = wayRound(p[s], p[e], (x, z) => this.free(x, z, r, cars), k ? 26 : 14); if (!w) continue; const push = q => { const o = { x: q[0], z: q[1] }; this.solid.out(o, r); return [o.x, o.z]; }; const q = spread(relax(w, 8, push)); p.splice(s, e - s + 1, ...q); this.laid = Math.max(this.laid, e) + q.length - (e - s + 1); return true; }
    if (!cars) this.lost = { at: p[a], r, till: this.clock + 4 }; return false;
  }
  /** One step. cars: [vehicle, {l, w}] near by. Moves the rider's speed and heading; the caller moves the rider. */
  step(me, dt, { width = .7, length = 1.8, radius = .42, cars = [], fast = false } = {}) {
    this.clock += dt; me.yield = false;
    if (this.hold > 0) {
      this.hold -= dt; this.speed(me, 0, dt); this.turn(me, 0, dt);
      if (this.hold <= 0) { this.view = null; if (this.ending) this.off(me); else this.load(this.next, me); } return;
    }
    const p = this.p; if (!p) { this.speed(me, 0, dt); this.turn(me, 0, dt); return; }
    // where we are on the route
    let b = this.i, d = Infinity; for (let k = this.i; k < Math.min(p.length, this.i + 9); k++) { const q = Math.hypot(p[k][0] - me.x, p[k][1] - me.z); if (q <= d) { d = q; b = k; } }
    if (d > 8 && this.look <= dt) p.forEach(([x, z], k) => { if (this.closed && (k < this.i || k > this.i + 30)) return; const q = Math.hypot(x - me.x, z - me.z); if (q < d) { d = q; b = k; } }); this.i = b; this.laid = Math.max(this.laid, b);
    if ((this.look -= dt) < 0) { this.look = .3; this.lay(); if (!this.ghost && !this.repair(radius + .12)) this.repair(radius + .03); const n = this.p[Math.min(this.p.length - 1, b + 4)], c = this.p[b], l = Math.hypot(n[0] - c[0], n[1] - c[1]) || 1; this.stop = this.closed ? Infinity : this.light(me.x, me.z, (n[0] - c[0]) / l, (n[1] - c[1]) / l); }
    const P = this.p, v = Math.max(0, me.v), ahead = 3 + v * v / 4.4; let want = this.closed && me.legs ? fast ? me.legs.run : me.legs.walk : CRUISE[me.travel] * (fast ? 1.6 : 1), s = 0, car = Infinity, lead = 0;
    if (Number.isFinite(this.stop)) { this.stop -= v * dt; const room = this.stop - length / 2; if (room > -1.5 && v * v / 2 / Math.max(room, .1) < 6.5) want = Math.min(want, Math.sqrt(5 * Math.max(0, room - .4))); }
    const red = want < .5, near = cars.filter(([c]) => Math.hypot(c.x - me.x, c.z - me.z) < 48); this.watch(near, dt);
    for (let k = b + 1; k < P.length && s < Math.max(ahead, 26); k++) {
      const [x, z] = P[k]; s += Math.hypot(x - P[k - 1][0], z - P[k - 1][1]);
      if (k + 2 < P.length && k >= 2 && s < ahead) { const u = Math.atan2(x - P[k - 2][0], P[k - 2][1] - z), w = Math.atan2(P[k + 2][0] - x, z - P[k + 2][1]), bend = Math.abs(wrap(w - u)) / (STEP * 2); want = Math.min(want, Math.sqrt(Math.min(CRUISE[me.travel] * 2, Math.sqrt(2.6 / Math.max(bend, 1e-4))) ** 2 + 4.4 * s)); }
      if (car === Infinity && !this.ghost && s > length * .3) for (const [c, q] of near) {
        const along = -(Math.sin(c.yaw) * Math.sin(me.yaw) - Math.cos(c.yaw) * Math.cos(me.yaw)), here = inside(c, q.l / 2, q.w / 2, x, z, width / 2 + .25), soon = !here && Math.abs(along) < .7 && this.pace(c) > 1 && s < 14 && inside(c, q.l / 2, q.w / 2, x, z, width / 2 + .2, 1, this.pace(c));
        if (here || soon) { car = Math.max(0, s - length / 2 - .9); lead = Math.max(0, along * this.pace(c)); break; }
      }
    }
    if (s < ahead && b + 1 >= P.length - 1) want = Math.min(want, .8); else { let rest = 0; for (let k = b + 1; k < P.length && rest < ahead; k++) rest += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if (rest < ahead) want = Math.min(want, Math.max(.8, Math.sqrt(4.4 * rest))); }
    if (car < Infinity) want = Math.min(want, Math.sqrt(lead * lead + 5 * car) * (car < .3 ? .7 : 1));
    // standing behind something that does not move, with no red light: look for a way past it
    const queue = Number.isFinite(this.stop) && me.travel === 'car';
    if (car < 3 && lead < .3 && v < .4 && !red && !queue) { this.wait += dt; me.yield = this.wait > 3; if (this.wait > 1.8 && (this.wait - 1.8) % 2.5 < dt) this.repair(radius + .08, near, 22); if (this.wait > 24) { this.ghost = 9; this.wait = 0; } } else if (v > .8) this.wait = 0;
    // caught on a corner in spite of it all: let go of the walls for a few metres
    if (want > 1 && Math.hypot(me.x - (this.px ?? me.x), me.z - (this.pz ?? me.z)) < want * dt * .12) { this.idle += dt; if (this.idle > .8) { me.yield = true; if ((this.idle - .8) % 2 < dt) this.repair(radius + .08, near, 14); } if (this.idle > 6.5) { this.ghost = 7; this.idle = 0; } } else this.idle = Math.max(0, this.idle - dt * 2);
    this.ghost = Math.max(0, this.ghost - Math.hypot(me.x - (this.px ?? me.x), me.z - (this.pz ?? me.z))); this.px = me.x; this.pz = me.z;
    // aim at a point a little way ahead
    const reach = clamp(1.5 + v * .36, 1.8, 5.2); let k = b, l = 0; while (k < P.length - 1 && l < reach) { k++; l += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); }
    const off = wrap(Math.atan2(P[k][0] - me.x, me.z - P[k][1]) - me.yaw), sharp = Math.abs(off) > .9; if (sharp) want = Math.min(want, 1.2);
    this.speed(me, want, dt); this.turn(me, k === b ? 0 : sharp ? Math.sign(off) * 1.5 : clamp(2 * Math.max(.8, me.v) * Math.sin(off) / Math.max(1.5, Math.min(reach, l || 1.5)), -1.9, 1.9), dt);
  }
  /** At the end of the leg, or within `r` metres of it. */
  ended(me, r = 4) { if (!this.p) return false; const [x, z] = this.p.at(-1); return this.i >= this.p.length - 4 && Math.hypot(x - me.x, z - me.z) < r; }
  speed(me, want, dt) {
    const was = me.v, foot = me.travel === 'foot'; me.v += clamp(want - me.v, -6.5 * dt, (foot ? 5 : 2.5) * dt); if (want === 0 && me.v < .05) me.v = 0; const a = dt > 1e-5 ? (me.v - was) / dt : 0;
    me.braking = a < -1 || me.v < .1; me.stand = me.hands = false; me.lat = 0; me.slip = (me.slip ?? 0) * Math.exp(-dt * 6); me.pitch = (me.pitch ?? 0) * Math.exp(-dt * 7);
    me.dive = foot ? 0 : (me.dive ?? 0) + (clamp(a * .005, -.05, .04) - (me.dive ?? 0)) * (1 - Math.exp(-dt * 6));
  }
  turn(me, rate, dt) {
    this.rate = (this.rate ?? 0) + (rate - (this.rate ?? 0)) * (1 - Math.exp(-dt * 9)); me.yawRate = this.rate; me.yaw += this.rate * dt; if (me.travel === 'foot') return;
    const v = Math.max(me.v, 1.4), steer = clamp(Math.atan(BASE[me.travel] * this.rate / v), -.6, .6), lean = me.travel === 'car' ? clamp(-me.v * this.rate * .008, -.09, .09) : clamp(Math.atan(me.v * this.rate / 9.8), -.6, .6), k = 1 - Math.exp(-dt * 9); me.steer += (steer - me.steer) * k; me.lean += (lean - me.lean) * k;
  }
}

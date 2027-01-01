import { along, measured, nearestAlong } from '../shared/line.js';
import { clamp } from '../shared/numbers.js';
/* The marathon: the city's own course on foot, against the clock, in stages of one length. No page and no drawing in here.
   The course is world/marathon.json, made by tools/world/build_marathon.py. */

/** Metres a second: an even pace, a sprint, and backwards. Whoever has no strength left keeps the even pace. */
export const FRESH = { walk: 3.8, run: 5, back: 1.65, slow: 10, gain: 8, turn: 2.35 }, TIRED = { ...FRESH, run: FRESH.walk };
const WAITING = { ...FRESH, walk: 0, run: 0, back: 0 };
export const COUNT = 3; // seconds before the start
export const WIDE = 25; // metres from the line that still count as on the course
const AHEAD = 40, BEHIND = 15; // metres along the course within which one is looked for, so that nobody jumps to where it passes again
const SPRINT = 75, REST = 110; // seconds until the strength is gone, and until it is back at an even pace
const RESTED = .25; // the strength one needs to sprint again
const DRINK = .35; // what a water table gives back

export class Marathon {
  /** `plan`: world/marathon.json. `saved`: what `record` gave last time. */
  constructor(plan, saved = null) {
    const { line } = plan, points = [];
    for (let i = 0; i < line.length; i += 2) points.push([line[i], line[i + 1]]);
    this.line = measured(points);
    this.length = this.line.at(-1)[2];
    const ends = plan.ends ?? plan.stages.map((_, i, all) => this.length * i / all.length); // where a stage begins; the last one goes to the end of the line
    this.stages = plan.stages.map((name, i, all) => ({ name, from: ends[i], to: i + 1 < all.length ? ends[i + 1] : this.length }));
    // Each start: how far to the right of the line the middle of the arch is, and from there how much room there is to each side.
    this.gates = plan.stages.map((_, i) => {
      const [left, right] = plan.arches?.slice(i * 5 + 3, i * 5 + 5) ?? [5, 5];
      return { mid: (right - left) / 2, reach: (left + right) / 2 - 1 };
    });
    this.tables = [];
    for (let s = plan.water; s < this.length; s += plan.water) this.tables.push(s);
    const best = Array.isArray(saved?.best) ? saved.best : [];
    this.record = { best: this.stages.map((_, i) => best[i] > 0 ? best[i] : null) };
    this.run = null;
  }
  get on() { return !!this.run; }
  get stage() { return this.run && this.stages[this.run.at]; }
  /** How many stages one has finished, and the time of the whole marathon once it is all of them. */
  get finished() { return this.record.best.filter(Boolean).length; }
  get total() { return this.finished === this.stages.length ? this.record.best.reduce((a, b) => a + b, 0) : null; }
  /** The stage to offer first: the first one not yet finished. */
  get next() { return Math.max(0, this.record.best.indexOf(null)); }

  /** A place `s` metres along the course and the heading there. */
  place(s) {
    const [x, z, dx, dz] = along(this.line, clamp(s, 0, this.length));
    return { x, z, yaw: Math.atan2(dx, -dz) };
  }
  /** Where the player waits for the start of a stage, `back` metres behind the line; the course goes on straight before its first metre. */
  grid(at, back) {
    const [x, z, dx, dz] = along(this.line, this.stages[at].from - back);
    const { mid } = this.gates[at];
    return { x: x - dz * mid, z: z + dx * mid, yaw: Math.atan2(dx, -dz) };
  }
  start(at) {
    const stage = this.stages[at];
    this.run = { at, s: stage.from, t: 0, wait: COUNT, energy: 1, spent: false, helped: false, off: 0, near: this.place(stage.from) };
    return this.run.near;
  }
  stop() { this.run = null; }
  get goal() { return this.on ? { ...this.place(this.stage.to), name: 'Finish' } : null; }
  /** The course from where one is to the finish of the stage, [x, z, x, z, ...]. */
  get leg() {
    if (!this.on) return null;
    const { s } = this.run, { to } = this.stage, a = this.place(s), b = this.place(to);
    return [a.x, a.z, ...this.line.filter(p => p[2] > s && p[2] < to).flatMap(([x, z]) => [x, z]), b.x, b.z];
  }
  /** What the autopilot follows: the same, and a little further, so that it does not slow down before the finish. */
  get track() {
    const { to } = this.stage, end = this.place(to), far = 14;
    return [...this.leg, end.x + Math.sin(end.yaw) * far, end.z - Math.cos(end.yaw) * far];
  }
  /** The autopilot runs: such a stage counts for nobody's record. */
  help() { this.run.helped = true; }
  /** Metres run in this stage, and metres left. */
  get done() { return this.run.s - this.stage.from; }
  get left() { return this.stage.to - this.run.s; }
  /** How one runs now. See `drive` in travel.js. */
  get legs() { return !this.on ? null : this.run.wait > 0 ? WAITING : this.run.spent ? TIRED : FRESH; }

  /** Where the course is nearest, not far from where one was: how far along, and how far off. */
  #find(x, z) {
    const { line, run } = this, lo = Math.max(this.stage.from, run.s - BEHIND), hi = Math.min(this.stage.to, run.s + AHEAD);
    let best = { s: run.s, off: Infinity };
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (b[2] < lo || a[2] > hi) continue;
      const l = b[2] - a[2] || 1, dx = b[0] - a[0], dz = b[1] - a[1];
      const t = clamp(nearestAlong(x, z, a[0], a[1], dx, dz), clamp((lo - a[2]) / l), clamp((hi - a[2]) / l));
      const off = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
      if (off < best.off) best = { s: a[2] + l * t, off };
    }
    return best;
  }
  #tire(dt, v) {
    const { run } = this;
    if (v > FRESH.walk + .2) run.energy -= dt / SPRINT;
    else run.energy += dt / REST * (v < 1 ? 1.6 : 1);
    run.energy = clamp(run.energy);
    if (run.energy === 0) run.spent = true;
    else if (run.energy > RESTED) run.spent = false;
  }
  /** Call as time passes and one moves; `v` is the speed. Says what happened, if anything did: { go }, { water }, { tired }, { off },
      { back } or { finish }. */
  step(dt, x, z, v) {
    const { run, stage } = this;
    if (!run) return null;
    if (run.wait > 0) {
      run.wait -= dt;
      return run.wait > 0 ? null : { go: stage };
    }
    run.t += dt;
    const spent = run.spent, was = run.s, lost = run.off > WIDE;
    this.#tire(dt, Math.abs(v));
    const { s, off } = this.#find(x, z);
    run.off = off;
    if (off > WIDE) return lost ? null : { off: true };
    run.s = Math.max(run.s, s);
    if (stage.to - run.s < 1) return this.#finish();
    if (this.tables.some(t => t > was && t <= run.s)) {
      run.energy = Math.min(1, run.energy + DRINK);
      return { water: true };
    }
    if (run.spent && !spent) return { tired: true };
    return lost ? { back: true } : null;
  }
  #finish() {
    const { at, t, helped } = this.run, { best } = this.record, was = best[at], first = this.total === null;
    if (!helped && (!was || t < was)) best[at] = Math.round(t * 10) / 10;
    this.run = null;
    return { finish: { at, stage: this.stages[at], t, helped: !!helped, record: !helped && was !== null && t < was, total: this.total, whole: first && this.total !== null } };
  }
}
/** Minutes and seconds for a kilometre. */
export const perKm = (t, metres) => {
  if (metres < 50) return '';
  const s = Math.round(t / metres * 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} /km`;
};
/** A time with its hours, once there are any. */
export const long = t => {
  const s = Math.floor(t), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = v => String(v).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};

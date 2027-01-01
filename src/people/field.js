import { along } from '../shared/line.js';
import { clamp, turnTo } from '../shared/numbers.js';
import { facing } from './company.js';
/* The field of a marathon round the player. A runner `q` is `s` metres along the course and `w` metres to its right. */
const LANE = 3.6; // metres to each side of the line
const AHEAD = 150, BEHIND = 75; // metres along the course: whoever is further off comes in again at the other end
const ROOM = 1.15;
const WIDE = 5, GAP = 1.5, ROWS = 1.7, FIRST = .8; // runners side by side at the start, and metres from row to row and from the line to the first
/** The player waits in the middle of the third row, this far behind the line. */
export const GRID = FIRST + 2 * ROWS;

/** Who runs where. Draws nothing, so that the tests can run it. `free(q)` pushes a runner out of walls, `lift(q)` is the height of the ground. */
export class Field {
  constructor(line, count, kinds = 1, rnd = Math.random) { Object.assign(this, { line, length: line.at(-1)[2], count, kinds, rnd, list: [] }); }
  #pace(slow, fast) { return slow + (fast - slow) * this.rnd(); }
  #put(q) {
    const [x, z, dx, dz] = along(this.line, Math.min(q.s, this.length)); // before the first metre the line goes on straight
    q.x = x - dz * q.w; q.z = z + dx * q.w; q.yaw = facing(dx, dz); q.y = undefined;
  }
  /** Everybody lines up behind the start at s, no further than `reach` metres to each side of the middle of the arch, `mid` metres to the right of the line, and leaves the player's place free. */
  gather(s, { mid = 0, reach = LANE } = {}) {
    const gap = Math.min(GAP, (reach - .25) / (WIDE >> 1)), mine = 2 * WIDE + (WIDE - 1) / 2;
    this.list = Array.from({ length: this.count }, (_, i) => {
      const place = i < mine ? i : i + 1, row = Math.floor(place / WIDE);
      const q = { kind: this.rnd() * this.kinds | 0, s: s - FIRST - row * ROWS - this.rnd() * .4, w: mid + ((place % WIDE) - (WIDE >> 1)) * gap + (this.rnd() - .5) * .5, v: this.#pace(3.2, 4.5), go: 0, ph: this.rnd(), tone: .9 + this.rnd() * .2, h: .95 + this.rnd() * .09, wait: this.rnd() * .9 + row * .08 };
      q.lane = q.w - mid; // back to the line once they run
      this.#put(q);
      return q;
    });
  }
  /** Out of sight behind: comes in again far ahead, a little slower than the player, and the other way round. */
  #again(q, s) {
    const off = q.s - s;
    if (off > -BEHIND && off < AHEAD && q.s < this.length - 1) return;
    const front = off < 0 && s + AHEAD < this.length;
    q.s = front ? s + AHEAD - 5 - this.rnd() * 25 : Math.max(0, s - BEHIND + 5 + this.rnd() * 15);
    q.v = front ? this.#pace(2.9, 3.6) : this.#pace(4, 4.7);
    q.w = q.lane = (this.rnd() - .5) * 2 * LANE;
    this.#put(q);
  }
  /** Keeps clear of a neighbour: to the side, and not through whoever is just ahead. */
  #room(q, o, dt) {
    const a = o.s - q.s, b = o.w - q.w;
    if (Math.abs(a) > 1.7 || Math.abs(b) > ROOM) return;
    const side = (b > 0 || (b === 0 && q.tone > 1) ? -1 : 1) * (1 - Math.abs(b) / ROOM) * dt * 1.6;
    q.w += side; q.lane = clamp(q.lane + side, -LANE - 1, LANE + 1);
    if (a > .2 && a < 1.2 && Math.abs(b) < .5) q.go = Math.min(q.go, Math.max(1, o.go ?? o.v));
  }
  /** `s`: how far along the player is; `running`: whether the start has been given; `me` the player, with x, z and v. */
  step(dt, s, running, me, { free, lift }) {
    const you = { s, w: this.#side(me, s), v: Math.abs(me.v ?? 0) };
    for (const q of this.list) {
      if (running) {
        this.#again(q, s);
        q.wait -= dt;
      }
      const want = running && q.wait <= 0 ? q.v : 0;
      q.go += clamp(want - q.go, -4 * dt, 2.2 * dt);
      if (q.go > .1) {
        for (const o of this.list) if (o !== q) this.#room(q, o, dt);
        this.#room(q, you, dt);
        q.w += (q.lane - q.w) * Math.min(1, dt * .4);
      }
      q.s += q.go * dt;
      this.#move(q, dt, Math.hypot(q.x - me.x, q.z - me.z) < 70 && free, lift);
    }
  }
  /** How far to the right of the line the player is. */
  #side(me, s) {
    const [x, z, dx, dz] = along(this.line, s);
    return (me.z - z) * dx - (me.x - x) * dz;
  }
  /** The body follows the place on the line, which cuts corners as runners do. */
  #move(q, dt, free, lift) {
    if (q.go > .05) {
      const [x, z, dx, dz] = along(this.line, Math.min(q.s, this.length)), tx = x - dz * q.w, tz = z + dx * q.w, k = 1 - Math.exp(-dt * 3);
      if (Math.hypot(tx - q.x, tz - q.z) > 14) this.#put(q);
      const was = { x: q.x, z: q.z };
      q.x += (tx - q.x) * k; q.z += (tz - q.z) * k;
      if (free) {
        const a = q.x, b = q.z;
        free(q);
        const push = (q.z - b) * dx - (q.x - a) * dz;
        if (push) q.lane = clamp(q.lane + clamp(push * 1.5, -.3, .3), -LANE - 1, LANE + 1);
      }
      if (Math.hypot(q.x - was.x, q.z - was.z) > dt * .5) q.yaw = turnTo(q.yaw, facing(q.x - was.x, q.z - was.z), dt * 4);
    }
    q.y = lift(q);
  }
}

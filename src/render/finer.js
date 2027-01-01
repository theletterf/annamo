import { TOP } from './fullness.js';
/* A finer picture than the usual one, for a device with time to spare: more dots, and on a phone smooth edges. It comes on
   top of what Pace (pace.js) and the fuller street (fullness.js) do, and goes first when pictures fall behind, so nobody gets
   less than before. A screen gives at most 60 pictures a second here, which hides how much time is left: the only way to know
   is to try, go back if it was too much, and wait longer before the next try. */
const KEPT = 'finer';
const LOOK = 1.2, SMOOTH = .0178, FINE = .0195, TRIAL = 12; // seconds: how long to look, how long a frame takes, how long a finer picture is on trial

export class Finer {
  sum = 0; n = 0; still = 0; slow = 0; trial = 0; skip = false;
  constructor(level, top, rest = 10) { this.top = top; this.level = Math.min(top, Math.max(0, level | 0)); this.rest = rest; }
  /** One frame of `raw` seconds. `ready`: everything that comes first is at its best. Says whether the level has changed. */
  step(raw, ready) {
    const was = this.level;
    this.look(raw, ready);
    return this.level !== was;
  }
  look(raw, ready) {
    if (raw > .12) return; // a hitch, or a pause
    this.sum += raw; this.n++;
    if (this.sum < LOOK) return;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    if (this.skip) { this.skip = false; return; } // the moment after a change is not typical
    this.trial -= LOOK;
    if (mean < SMOOTH) {
      this.slow = 0;
      this.still += LOOK;
      if (ready && this.level < this.top && this.still > this.rest) { this.trial = TRIAL; this.set(this.level + 1); }
      return;
    }
    this.still = 0;
    if (mean < FINE || !this.level) return;
    // A finer picture on trial goes at once; one that has proven itself may stumble once.
    if (this.trial > 0) this.rest = Math.min(1800, this.rest * 3);
    else if (++this.slow < 2) return;
    else this.rest = Math.max(this.rest, 60);
    this.trial = 0;
    this.set(this.level - 1);
  }
  set(level) { this.level = level; this.still = this.slow = 0; this.skip = true; }
}

export const forgetFiner = store => store.set(KEPT, 0);

/** Starts at the level this device had last time. It waits for a full street (`full`, fullness.js); `changed()` is told. */
export function finePicture({ store, phone, full, changed }) {
  const finer = new Finer(store.get(KEPT, 0), phone ? 3 : 2, phone ? 20 : 10);
  function keep() { store.set(KEPT, finer.level); changed(); }
  return {
    get level() { return finer.level; },
    /** One frame of `raw` seconds; `sharp`: the picture has all its usual dots. Says whether the level has changed. */
    step(raw, sharp) {
      if (!finer.step(raw, sharp && (!full || full.level === TOP))) return false;
      keep();
      return true;
    },
    /** Back to the usual picture at once: the ride goes down to 30 a second. */
    drop() {
      if (!finer.level) return false;
      finer.set(0);
      keep();
      return true;
    }
  };
}

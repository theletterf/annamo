/* How full the street is, while riding: more people and cars, and small things seen from further off, for as long as the pictures come
   at an even 60 a second. A phone starts with what every phone can draw and may get more, a computer starts a little below everything.
   Nothing here loads more pictures or squares, so a phone that is short of memory is no worse off. Pace (pace.js) comes first: the
   street gets fuller only while the picture is sharp, and emptier only once fewer dots have not been enough. */
export const TOP = 3;
const KEPT = 'fullness';
const LOOK = 1.2, SMOOTH = .0178, FINE = .0195, TRIAL = 12; // seconds: how long to look, how long a frame takes, how long a fuller street is on trial

/** What there is at a level from 0 to TOP. `most` is the usual {cars, people, reach} of a computer, or the budget of a phone. */
export function street(level, most, phone) {
  const t = level / TOP, from = (a, b) => a + (b - a) * t, { cars, people, reach } = most;
  return phone
    ? { cars: Math.round(from(cars, cars + 14)), people: Math.round(from(people, people + 35)), reach: from(reach, reach + .08) }
    : { cars: Math.round(from(cars * .5, cars)), people: Math.round(from(people * .45, people)), reach: from(reach * .7, reach) };
}

export class Fullness {
  sum = 0; n = 0; still = 0; slow = 0; trial = 0; wait = 0; patience = 60; from = null; skip = false;
  /** `rest`: seconds of an even ride before the first try of more. */
  constructor(level, rest) { this.level = Math.min(TOP, Math.max(0, level)); this.rest = rest; }
  /** One frame of `raw` seconds. `sharp`: the picture has all its dots; `spent`: fewer dots were tried. Says whether the level has changed. */
  step(raw, sharp, spent) {
    const was = this.level;
    this.look(raw, sharp, spent);
    return this.level !== was;
  }
  look(raw, sharp, spent) {
    if (raw > .12) return; // a hitch, or a pause
    this.wait -= raw; this.sum += raw; this.n++;
    if (this.sum < LOOK) return;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    if (this.skip) { this.skip = false; return; }
    this.trial -= LOOK;
    if (mean < SMOOTH) return this.even(sharp);
    this.still = 0;
    if (mean >= FINE) this.behind(mean, spent);
  }
  even(sharp) {
    this.slow = 0; this.from = null;
    this.still += LOOK;
    if (!sharp || this.level === TOP || this.still <= this.rest) return;
    this.trial = TRIAL;
    this.set(this.level + 1);
  }
  behind(mean, spent) {
    this.slow++;
    if (this.trial > 0) { // that was too much
      this.trial = 0;
      this.rest = Math.min(1800, this.rest * 3);
      return this.set(this.level - 1);
    }
    if (this.from?.steps === 2 && this.slow >= 3) {
      const { from } = this;
      this.from = null;
      if (mean > from.mean * .93) { // it is not the street that holds it up
        this.wait = this.patience;
        this.patience = Math.min(600, this.patience * 2);
        return this.set(from.level);
      }
    }
    if (!spent || this.slow < 4 || this.wait > 0 || !this.level) return;
    this.from ??= { mean, level: this.level, steps: 0 };
    this.from.steps++;
    this.rest = Math.max(this.rest, 60);
    this.set(this.level - 1);
  }
  set(level) { this.level = level; this.still = this.slow = 0; this.skip = true; }
}

/** Fills the street to the level this device had last time, and follows the speed from there. `see(k)` sets how far
    off small things are drawn. */
export function fillStreet({ traffic, people, see, store, budget, hi = true }) {
  const phone = !!budget, most = budget ?? (hi ? { cars: 180, people: 380, reach: 1 } : { cars: 92, people: 205, reach: .7 });
  const full = new Fullness(store.get(KEPT, phone ? 0 : TOP - 1), phone ? 20 : 8);
  function fill() {
    const { cars, people: walkers, reach } = street(full.level, most, phone);
    traffic.allow(cars);
    people.count = walkers;
    see(reach);
  }
  fill();
  return {
    get level() { return full.level; },
    step(raw, sharp, spent) {
      if (!full.step(raw, sharp, spent)) return;
      store.set(KEPT, full.level);
      fill();
    }
  };
}

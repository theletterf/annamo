import { clamp } from '../shared/numbers.js';
import { tap } from './mixer.js';
/* Playing recordings: what sounds once, and what runs on in a loop. Nothing is made up in code; docs/sounds.md lists
   where each recording comes from. */
export const rnd = (a, b) => a + Math.random() * (b - a);
/** Where a recording is: fx- and motor- files are in audio/, the rest in sfx/. */
export const file = name => `./${/^(fx|motor)-/.test(name) ? 'audio' : 'sfx'}/${name}.mp3`;
const LATE = .4; // seconds after which a sound that had to be fetched first is left out

export class Samples {
  buffers = new Map(); loading = new Map();
  /** `level` is how loud it starts. `silent()` says when no new sound may begin. */
  constructor(c, level, silent) {
    this.c = c; this.silent = silent;
    this.out = this.gain(level); this.out.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.street = this.gain(0); this.street.connect(this.out);
  }
  get now() { return this.c.currentTime; }
  gain(v) { const g = this.c.createGain(); g.gain.value = v; return g; }
  load(name) {
    if (!this.loading.has(name)) this.loading.set(name, fetch(file(name))
      .then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => this.c.decodeAudioData(b))
      .then(b => { this.buffers.set(name, b); return b; }).catch(() => { this.loading.delete(name); return null; }));
    return this.loading.get(name);
  }
  /** A place from left (-1) to right (1). */
  place(pan, to = this.street) { const p = this.c.createStereoPanner(); p.pan.value = clamp(pan, -.9, .9); p.connect(to); p.bus = to; return p; }
  /** Plays `g` into `to` under `name`, so that the debug panel finds it. */
  through(name, g, to) { const bus = to.bus ?? to; return tap(this.c, name, g, to, { level: () => g.gain.value * (bus === this.out ? 1 : bus.gain.value) }); }
  /** Where something in the street is heard from: the way `to` it and how far off it is. */
  from(o, me) { const { d, side } = bearing(o, me); return { d, to: this.place(side * .8) }; }
  /** One recording, once: `v` loud, `rate` faster and higher, `at` seconds from now, cut off after `length` seconds. */
  shot(name, { v = 1, to = this.out, rate = 1, at = 0, length = 0 } = {}) {
    if (this.silent()) return;
    const asked = this.now;
    const start = buffer => {
      const s = this.c.createBufferSource(), g = this.gain(v), t = asked + at;
      s.buffer = buffer; s.playbackRate.value = rate; s.connect(g); s.onended = this.through(name, g, to); s.start(Math.max(t, this.now));
      if (length) { g.gain.setValueAtTime(v, t + length); g.gain.linearRampToValueAtTime(0, t + length + .05); s.stop(t + length + .06); }
    };
    if (this.buffers.has(name)) return start(this.buffers.get(name));
    this.load(name).then(b => { if (b && !this.silent() && this.now - asked < LATE) start(b); });
  }
  /** A loop, silent at first and fetched only when it is first to be heard. `loud` scales what `set` asks for. */
  loop(name, to, loud = 1) {
    let source = null, gain = null, want = 0, speed = 1, waiting = false;
    const begin = buffer => {
      source = this.c.createBufferSource(); gain = this.gain(0); source.buffer = buffer; source.loop = true; source.playbackRate.value = speed;
      source.connect(gain); this.through(name, gain, to); source.start(0, Math.random() * buffer.duration);
      gain.gain.setTargetAtTime(want * loud, this.now, .2);
    };
    return {
      set: (level, k = .1) => {
        want = level;
        if (source) return void gain.gain.setTargetAtTime(level * loud, this.now, k);
        if (level * loud < .002 || waiting) return;
        waiting = true; this.load(name).then(b => { waiting = false; if (b && !source) begin(b); });
      },
      rate: (r, k = .1) => { speed = r; source?.playbackRate.setTargetAtTime(r, this.now, k); }
    };
  }
}
/** Where something is as the rider hears it: how far off, and from left (-1) to right (1). */
export function bearing(o, me) {
  const dx = o.x - me.x, dz = o.z - me.z, d = Math.hypot(dx, dz) || 1;
  return { dx, dz, d, side: (dx * Math.cos(me.yaw) + dz * Math.sin(me.yaw)) / d };
}

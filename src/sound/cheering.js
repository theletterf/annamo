import { bearing, rnd } from './samples.js';
/* A crowd that cheers, heard person by person: every clap comes from the hands one sees, and short pieces of a real crowd,
   picked at random, from where others stand. So nothing comes round again, and nothing fills the air from all sides as in a hall. */
const CLAPS = 12, SLOT = .25; // sfx/claps.mp3: so many single claps, one every quarter of a second
const CROWDS = 14, PIECE = 4.8; // sfx/crowd.mp3: so many pieces of this length, from four recordings at the roadside of marathons
const HEARD = 24; // metres within which one hears single hands, the nearest best
const FAR = 60;

export class Cheering {
  next = 0; last = 0;
  constructor(s) { this.s = s; for (const name of ['claps', 'crowd']) s.load(name); }
  /** `length` seconds of a recording from `from` on, `v` loud, at `o`. Air takes the high notes away over a distance. */
  #piece(name, o, me, { from, length, v, rate, fade }) {
    const { s } = this, buffer = s.buffers.get(name);
    if (!buffer || s.silent()) return;
    const { d, side } = bearing(o, me), { c } = s, source = c.createBufferSource(), air = c.createBiquadFilter(), g = s.gain(0), t = s.now;
    source.buffer = buffer; source.playbackRate.value = rate;
    air.type = 'lowpass'; air.frequency.value = 15000 / (1 + d / 18); air.Q.value = 0;
    source.connect(air).connect(g); source.onended = s.through(name, g, s.place(side * Math.min(.9, .25 + d / 12)));
    g.gain.setValueAtTime(fade ? 0 : v, t);
    if (fade) {
      g.gain.linearRampToValueAtTime(v, t + fade);
      g.gain.setValueAtTime(v, t + length - fade);
      g.gain.linearRampToValueAtTime(0, t + length);
    }
    source.start(t, from, length * rate);
  }
  /** `people`: who cheers, the nearest first, with `d` metres to the player. `hands`: those whose hands meet now. */
  step(people, hands, me) {
    for (const q of hands.filter(q => Math.random() * HEARD > q.d).slice(0, 2))
      this.#piece('claps', q, me, { from: (Math.floor(q.seed * 977 % 4) * 3 + Math.floor(rnd(0, 3))) % CLAPS * SLOT, length: SLOT - .01, v: rnd(.3, .42) / (1 + q.d / 3.5), rate: .86 + .28 * (q.seed * 31 % 1) + rnd(-.03, .03) });
    const { s } = this, around = people.filter(q => q.d < FAR);
    if (s.now < this.next || !around.length) return;
    const many = Math.min(1, around.length / 60), q = around[Math.floor(Math.random() * around.length)], length = rnd(1.6, 3.4), rate = rnd(.9, 1.12);
    const k = this.last = (this.last + 1 + Math.floor(Math.random() * (CROWDS - 1))) % CROWDS; // never the same one twice running
    this.#piece('crowd', q, me, { from: k * PIECE + rnd(.05, PIECE - length * rate - .1), length, v: (.25 + .35 * many) * rnd(.6, 1.2) / (1 + q.d / 22), rate, fade: .5 });
    this.next = s.now + rnd(.35, .9) / (.4 + .6 * many);
  }
}

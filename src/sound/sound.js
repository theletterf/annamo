import { METRO } from '#city/facts';
import { motorClips, nearest } from './motorClips.js';
import { clamp } from '../shared/util.js';
import { masterGain } from './ambience.js';
import { aircraftAudio } from './aircraft.js';
import { streetClips } from './streetClips.js';
import { announcer, LEAD } from '../subway/voice.js';
import { Samples, rnd } from './samples.js';
import { snowSteps } from './snowSteps.js';
import * as calls from './soundCalls.js';
/* Recordings and ambience: samples.js plays it, soundCalls.js what sounds once, motorClips.js what drives. */

/** Loops that run all the time: the recording, how loud it is, and whether it belongs to the street or to the rider. */
const BEDS = {
  falling: ['rain', 2, 'out'], patter: ['patter', 2.6, 'out'], spray: ['spray', 2, 'out'],
  wind: ['wind', 3, 'out'], tyre: ['roll', 2.2, 'out'], scrub: ['scrub', 1.3, 'out'],
  city: ['city', 3, 'street'], murmur: ['murmur', 2.3, 'street'], leaves: ['leaves', 1.7, 'street'], leafRain: ['leafrain', 2.1, 'street'],
  surf: ['sea', 3.5, 'street'], crickets: ['crickets', 1, 'street']
};
/** Travel without a motor, and without wheels. */
const SILENT = new Set(['foot', 'bike', 'aranya', 'lizard', 'drone']), AFOOT = new Set(['foot', 'aranya', 'lizard', 'drone']);

/** How loud everything is: muted, in the background, or in front. A hidden page stops the sound altogether. */
class Master {
  on = true; blurred = false; timer = null; samples = null;
  constructor() {
    const page = typeof document !== 'undefined' ? document : null, isHidden = () => !!page?.hidden; this.hidden = isHidden();
    page?.addEventListener('visibilitychange', () => this.set({ hidden: isHidden() }, true));
    if (typeof addEventListener === 'undefined') return;
    addEventListener('blur', () => this.set({ blurred: true }));
    addEventListener('focus', () => this.set({ blurred: false, hidden: isHidden() }));
  }
  get level() { return masterGain(this); }
  get silent() { return !this.on || this.hidden; }
  set(what, fast) { Object.assign(this, what); this.apply(fast); }
  apply(fast = false) {
    if (!this.samples) return;
    const { c, out } = this.samples, t = c.currentTime; clearTimeout(this.timer);
    if (this.hidden) {
      out.gain.setTargetAtTime(0, t, .035);
      this.timer = setTimeout(() => { if (this.hidden && c.state === 'running') c.suspend().catch(() => {}); }, 150);
    } else {
      if (c.state === 'suspended') c.resume().catch(() => {});
      out.gain.setTargetAtTime(this.level, t, fast ? .04 : .12);
    }
  }
}

/** The steady noises round the rider. */
class Surroundings {
  shower = 0; gusts = 0; timers = {};
  constructor(s) { this.s = s; for (const [k, [name, loud, to]] of Object.entries(BEDS)) this[k] = s.loop(name + '-loop', s[to], loud); }
  /** Rain on the street and the helmet, and water thrown up by the tyres. */
  rain(k, wet, v, gust) {
    this.shower = k; this.gusts = gust;
    this.falling.set(k * (.13 + gust * .04), .4);
    this.patter.set(k * .05, .2);
    this.spray.set(wet * clamp(v / 13) * .16, .12);
  }
  /** Air past the ears, and tyres that roll or slide. */
  ride(v, mode, slip) {
    const car = mode === 'car';
    this.wind.set(clamp(v / 24) ** 2 * .5, .15);
    this.tyre.set(AFOOT.has(mode) ? 0 : clamp(v / 14) * (car ? .11 : .09), .1);
    this.tyre.rate(.8 + clamp(v / 30) * .5);
    const slide = !SILENT.has(mode) && v > 2.5 ? clamp((slip - .1) * 2.4) * clamp(v / 8) : 0;
    this.scrub.set(slide * (car ? .085 : .055) * (1 - this.shower * .35), .06);
    this.scrub.rate(.85 + slide * .25 - this.shower * .15, .08);
  }
  /** The city's hum and the talk at café tables. */
  town(hour, at, quiet) {
    const day = .35 + .65 * clamp((hour - 6) / 2) * clamp((25 - hour) / 3);
    const road = at.activity ? .22 + .78 * at.activity.footfall : day;
    const cafe = at.activity ? at.activity.terraces : day;
    const crowd = Math.max(at.tables * cafe, at.school ? at.activity.school * .38 : 0);
    const occluded = at.cafe && at.through ? at.through(at.cafe) : 1;
    this.city.set((quiet ? .035 : .16) * road * (at.bed?.road ?? 1), .5);
    this.murmur.set(quiet ? 0 : crowd * .12 * (1 - this.shower * .8) * (at.bed?.cafe ?? 1) * occluded, .3);
  }
  /** Leaves, the sea and crickets. */
  nature(trees, sea, park, night, level = 1) {
    const { shower, gusts } = this;
    this.leaves.set(trees * level * (.018 + gusts * .032), .35);
    this.leafRain.set(trees * shower * (.075 + .035 * gusts), .3);
    this.surf.set(sea * level * .1 * (1 + shower * .35 + gusts * .35), .35);
    this.crickets.set(park * level * night * (1 - shower * .85) * .03, .4);
  }
  /** Calls f every a to b seconds, the first time sooner. */
  every(k, a, b, t, f) { this.timers[k] ??= t + rnd(a * .3, b); if (t > this.timers[k]) { this.timers[k] = t + rnd(a, b); f(); } }
  /** What is heard once in a while. */
  sometimes(t, at, me, day, quiet) {
    const { s, shower } = this;
    if (!quiet && at.tables * (at.activity?.terraces ?? 1) > .1 && shower < .5) this.every('clink', 1, 5, t, () => calls.clink(s, at.cafe, me, at.cafe && at.through?.(at.cafe)));
    if (!quiet) this.every('siren', 90, 240, t, () => calls.siren(s));
    if (day > .1) this.every('bells', 100, 220, t, () => calls.churchBells(s, at.bells(me)));
  }
}

/** The hall below ground: the air and echo of a station, and what a train adds to them. */
class Hall {
  next = 0; braking = false;
  constructor(s) { this.s = s; this.air = s.loop('hall-loop', s.out, 2.9); this.wheels = s.loop('motor-rail', s.out); }
  set(air, k) { this.air.set(air, k); }
  /** A train in the station, the squeal as it brakes and the beeps before its doors close. */
  train({ roll, brake, warn }) {
    this.set(.16 + .3 * roll, .15);
    this.wheels.set(.8 * roll, .15); this.wheels.rate(.7 + .5 * roll, .15);
    if (brake > .3 && !this.braking) this.s.shot('fx-brake', { v: .25 });
    this.braking = brake > .3;
    const t = this.s.now; if (warn && t > this.next) { this.next = t + .42; this.s.shot('beep', { v: .1, rate: 1.87, length: .16 }); }
  }
}

export function makeSound() {
  const master = new Master();
  let s = null, around, motors, clips, hall, voice, stops, crunch, planes, heard = 0, wings = 0;
  /** A sound that needs nothing but its recording, once sound has started. */
  const play = f => (...a) => { if (s) f(s, ...a); };
  function begin() {
    try {
      const samples = new Samples(new AudioContext(), master.level, () => master.silent);
      clips = streetClips(samples.c, samples.street); motors = motorClips(samples.c, samples.street);
      planes = aircraftAudio(samples.c, samples.street);
      around = new Surroundings(samples); crunch = snowSteps(samples.c, samples.out);
      // What sounds at a touch is fetched ahead.
      for (const name of ['horn', 'fx-bell', 'thud', 'click', 'beep', 'web', 'wings']) samples.load(name);
      master.samples = s = samples;
    } catch { /* a browser without sound */ }
  }
  /** Names a stop, or only fetches its recording. */
  const speak = (who, name, now) => now ? who.say(name) : who.load(name);
  return {
    start() { if (!s) return begin(); master.apply(true); return s.c.resume(); },
    mute(v) { master.set({ on: !v }, true); }, get level() { return { c: s?.c ?? null }; },
    thunder: play(calls.thunder), gun: play(calls.gun), bell: play(calls.bell), thud: play(calls.thud), honk: play(calls.honk), stomp: play(calls.stomp), roar: play(calls.roar), click: play(calls.click),
    line: play(calls.line), vario: play(calls.vario), horn: play(calls.horn), vanHorn: play(calls.vanHorn), ring: play(calls.ring),
    flutter(o, me) { if (!s || s.now < wings) return; wings = s.now + .8; calls.flutter(s, o, me); },
    below(on) { if (!s) return; if (!on) voice?.hush(); hall ??= new Hall(s); hall.set(on ? .16 : 0, .5); if (!on) hall.wheels.set(0); },
    metro(noise) { hall?.train(noise); },
    /** The voice in the train: names the next stop, or only fetches its recording. */
    announce(name, now = true) { if (s && METRO.voice) speak(voice ??= announcer(s.c, s.out), name, now); },
    /** The same in a bus or a tram. */
    stopVoice(name, now = true) {
      if (!s || !METRO.voice) return;
      if (name === null) return void stops?.hush();
      stops ??= announcer(s.c, s.out, fetch, 'stops', LEAD); if (!now) stops.load(LEAD); speak(stops, name, now);
    },
    footfall(loud) { if (!master.silent) crunch?.step(loud); },
    wheelsInSnow(loud, speed) { crunch?.roll(loud, speed); },
    rain(k, wet, v, gust = 0) { around?.rain(k, wet, v, gust); },
    /** Wind and tyres of the rider's own ride; its engine is mixed with the others, in street(). */
    motor(v, go, brake, boost, mode = 'scooter', slip = 0) { around?.ride(v, mode, slip); },
    /** The street round the rider. at: {trees, tables, sea, park, bells} within earshot, 0..1 */
    street(live, me, cars, hour, at, rail = [], quiet = false, people = [], zombies = false) {
      if (!s) return;
      const t = s.now; s.street.gain.setTargetAtTime(live ? 1 : 0, t, .25);
      if (!live) { clips(false, me, people, at, hour); motors(me, [], false); planes(undefined, me, false); return; }
      if (t - heard < .05) return;
      heard = t;
      const audible = !master.silent && !master.blurred, day = clamp((hour - 6) / 1.5) * clamp((21.5 - hour) / 1.5);
      around.town(hour, at, quiet); around.nature(at.trees, at.sea ?? 0, at.park ?? 0, 1 - day, at.bed?.nature);
      planes(at.aircraft, me, audible);
      const near = quiet || zombies ? [] : nearest(cars.concat(rail), me);
      motors(me, near, audible, (pan, d, through = 1) => { if (audible) s.shot('air-brake', { v: .25 * through / (1 + (d / 6) ** 1.5), to: s.place(pan) }); }, at.through); clips(audible, me, people, at, hour, zombies, near);
      around.sometimes(t, at, me, day, quiet);
    }
  };
}

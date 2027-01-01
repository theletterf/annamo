import { gait } from './biga.js';

/* What one hears of the biga: four hooves for each horse on the stones, the iron of the wheels, and the crack of the whip. All made here, no recordings. */
const LOUD = .5;

function noise(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
/** All that makes a noise, once the browser allows it. */
function instruments(Audio) {
  const ctx = new Audio(), out = ctx.createGain(), hiss = noise(ctx), src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), wheels = ctx.createGain();
  out.connect(ctx.destination);
  wheels.gain.value = 0; low.type = 'bandpass'; low.frequency.value = 210; low.Q.value = .6;
  src.buffer = hiss; src.loop = true; src.connect(low).connect(wheels).connect(out); src.start();
  return {
    ctx, out, wheels,
    /** A short knock: `pitch` of the sound, how long it takes to die away and how loud it is. */
    knock(after, pitch, long, loud, q = 2.2) {
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain(), at = ctx.currentTime + after;
      src.buffer = hiss; band.type = 'bandpass'; band.frequency.value = pitch; band.Q.value = q;
      g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(.001, at + long);
      src.connect(band).connect(g).connect(out); src.start(at, Math.random() * .8, long + .02);
    }
  };
}
/** How many hooves of the two horses touch the ground between two places in the stride. */
export function falls(from, to, steps) {
  if (to - from > 1) return 0;
  let n = 0;
  for (const team of [0, .07]) for (const s of steps) n += Math.floor(to + team + s) > Math.floor(from + team + s) ? 1 : 0;
  return n;
}
export function makeSound() {
  let it = null, last = 0, on = true;
  const volume = () => { if (it) it.out.gain.value = on ? LOUD : 0; };
  return {
    begin() {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (it) it.ctx.resume();
      else if (Audio) { it = instruments(Audio); volume(); }
    },
    set(loud) { on = loud; volume(); },
    /** `phase`: how many strides the team has made. */
    ride(phase, v) {
      const was = last, fast = Math.min(1, Math.abs(v) / 13);
      last = phase;
      if (!it) return;
      it.wheels.gain.setTargetAtTime(fast * .5, it.ctx.currentTime, .1);
      for (let n = falls(Math.min(was, phase), Math.max(was, phase), gait(v).steps); n > 0; n--) it.knock(Math.random() * .012, 900 + Math.random() * 700, .045 + fast * .02, .35 + fast * .5);
    },
    whip() { it?.knock(0, 3200, .09, 1.1, .7); it?.knock(.02, 1700, .16, .5, .8); },
    bump(hard) { it?.knock(0, 170, .22, Math.min(1.6, hard * .3), 1); },
    hush() { it?.ctx.suspend(); }
  };
}

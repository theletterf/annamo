import { cutoff } from './acoustics.js';
import { bearing } from './samples.js';
import { carGearRpm } from '../player/travel.js';
/* What drives: the rider's own motor, and the nearest engines that pass. */
export const motors = ['car', 'electric', 'bus', 'rail', 'moto', 'pedal', 'coast', 'drone'];
const MOST = 6;
/** The nearest vehicles, as many as are heard at once. */
export const nearest = (cars, me) => cars.map(o => [Math.hypot(o.x - me.x, o.z - me.z), o]).filter(a => a[0] < 75).sort((a, b) => a[0] - b[0]).slice(0, MOST).map(a => a[1]);

// A shared decoded loop per engine type. Each nearby source gets its own
// playback rate and a random phase so similar vehicles don't sound in sync.
// `siren` is the loop an ambulance on call adds to its engine.
export function motorClips(ctx, bus) {
  const bank = new Map(), voices = new Map(), stopped = new WeakMap(), sirens = new WeakMap();
  async function load(kind) {
    bank.set(kind, null);
    try {
      const r = await fetch(kind === 'siren' ? './sfx/ambulance.mp3' : './audio/motor-' + kind + '.mp3');
      if (!r.ok) return;
      const buffer = await ctx.decodeAudioData(await r.arrayBuffer());
      const a = buffer.getChannelData(0);
      let power = 0;
      for (const x of a) power += x*x;
      bank.set(kind, { buffer, trim: Math.min(3, .11 / Math.sqrt(power/a.length)) });
    } catch { bank.delete(kind); }
  }
  return (me, near, enabled, sigh, acoustic) => {
    const t = ctx.currentTime;
    function mix(key, kind, level, pan, rate, through = 1) {
      if (!bank.has(kind)) load(kind);
      const sample = bank.get(kind);
      if (!sample) return;
      let v = voices.get(key);
      if (v && v.kind !== kind) return;
      if (!v) {
        const src = ctx.createBufferSource(), gain = ctx.createGain(), stereo = ctx.createStereoPanner();
        gain.gain.value = 0;
        src.buffer = sample.buffer;
        src.loop = true;
        const filter = acoustic && key !== me ? ctx.createBiquadFilter?.() : null;
        if (filter) { filter.type = 'lowpass'; src.connect(filter).connect(gain); }
        else src.connect(gain);
        gain.connect(stereo).connect(bus);
        src.onended = () => { src.disconnect?.(); filter?.disconnect?.(); gain.disconnect?.(); stereo.disconnect?.(); };
        src.start(0, Math.random()*src.buffer.duration);
        voices.set(key, v = { src, gain, stereo, kind, filter });
      }
      v.updated = true;
      v.gain.gain.setTargetAtTime(level*sample.trim*through, t, .09);
      v.filter?.frequency.setTargetAtTime(cutoff(through), t, .16);
      v.stereo.pan.setTargetAtTime(pan, t, .07);
      v.src.playbackRate.setTargetAtTime(rate, t, .13);
    }
    if (enabled) {
      const speed = Math.abs(me.v);
      if (me.travel === 'bike' && speed > .35) {
        const rate = me.pedaling ? Math.max(.48, speed / 11) : .65 + speed / 15;
        mix(me, me.pedaling ? 'pedal' : 'coast', Math.min(1, speed / 3) * (me.pedaling ? .28 : .18), 0, rate);
      }
      if (me.travel === 'car') {
        // Five gears: the note climbs in each and drops at the change.
        const { gear, rpm } = carGearRpm(speed);
        mix(me, 'car', .24 + .3*Math.min(1,speed/9), 0, .75 + .65*rpm + .05*gear);
      }
      if (me.travel === 'scooter' && speed > .4) mix(me, 'electric', .3*Math.min(1,speed/9), 0, .73 + .7*Math.min(1,speed/15));
      if (me.travel === 'drone') {
        // Its propellers work harder, and sing higher, the more is asked of them.
        const effort = Math.min(1, Math.hypot(me.v / 14, (me.vy ?? 0) / 5));
        mix(me, 'drone', .22 + .2*effort, 0, .93 + .25*effort);
      }
      for (const o of near) {
        const { dx, dz, d, side } = bearing(o, me), v = o.v || 0;
        // Lower as it goes away, higher as it comes.
        const away = ((-Math.sin(o.yaw ?? 0) * v - Math.sin(me.yaw) * me.v) * dx + (-Math.cos(o.yaw ?? 0) * v + Math.cos(me.yaw) * me.v) * dz) / d;
        const shift = 343 / (343 + away), pan = .85*side, through = acoustic?.(o) ?? 1;
        if (o.responding) {
          if (!sirens.has(o)) sirens.set(o, {});
          mix(sirens.get(o), 'siren', .3 / (1 + (d/14)**1.5), pan, shift, through);
        }
        // A bus that pulls in lets out its air.
        const before = stopped.get(o);
        stopped.set(o, Math.abs(v) < .6);
        if (o.k === 'bus' && before === false && Math.abs(v) < .6) sigh?.(pan, d, through);
        if (d > 40) continue;
        const kind = o.k === 'tram' ? 'rail' : ['moto','bus'].includes(o.k) ? o.k : 'car';
        const motion = Math.min(1,Math.abs(v)/14);
        const fall = 1/(1+(d/8)**1.7);
        mix(o, kind, fall*((kind === 'rail' ? 0 : .23) + .42*motion), pan, (.72+.65*motion)*shift, through);
      }
    }
    for (const [key,v] of voices) {
      if (v.updated) { v.updated = false; continue; }
      v.gain.gain.setTargetAtTime(0,t,.035);
      v.src.stop(t+.18);
      voices.delete(key);
    }
  };
}

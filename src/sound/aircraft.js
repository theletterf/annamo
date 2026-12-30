import { hash } from '../shared/hash.js';
import { clamp, lerp, smoothstep } from '../shared/numbers.js';

/** One distant pass at a time, independent of frame rate. The game clock
    controls how often a pass occurs; elapsed scene time moves it. */
export function overflight(paths, time, hour) {
  if (!paths?.length) return;
  const period = hour >= 7 && hour < 23 ? 130 : 230, duration = 48;
  const cycle = Math.floor(time / period), age = time % period - 12 - hash(cycle, 71) * 30;
  if (age < 0 || age > duration) return;
  const [a, b] = paths[Math.floor(hash(cycle, 34) * paths.length)];
  const p = age / duration, [x, z, y] = a.map((v, i) => lerp(v, b[i], p));
  return { x, y, z, vx: (b[0] - a[0]) / duration, vz: (b[1] - a[1]) / duration,
    envelope: smoothstep(0, .28, p) * (1 - smoothstep(.72, 1, p)) };
}

export function flightSound(aircraft, me) {
  if (!aircraft) return null;
  const x = aircraft.x - me.x, z = aircraft.z - me.z, y = aircraft.y - (me.y ?? me.gy ?? 0);
  const distance = Math.hypot(x, y, z) || 1, speed = (x * aircraft.vx + z * aircraft.vz) / distance;
  return {
    gain: aircraft.envelope * .30 / (1 + (distance / 820) ** 2),
    pan: clamp((x * Math.cos(me.yaw) + z * Math.sin(me.yaw)) / distance, -.78, .78),
    speed: clamp(343 / (343 + speed), .77, 1.28),
    filter: 240 + 440 / (1 + (distance / 1250) ** 2),
  };
}

/** A few seconds of repeatable turbine rumble from filtered noise, with a loop crossfade. */
export function jetNoise(samples) {
  const blend = Math.floor(samples.length / 16);
  let low = 0;
  for (let i = 0; i < samples.length + blend; i++) {
    low = .89 * low + .11 * (2 * hash(i, 197) - 1);
    if (i < samples.length) samples[i] = low;
    else samples[i - samples.length] = lerp(low, samples[i - samples.length], (i - samples.length) / blend);
  }
  return samples;
}

export function aircraftAudio(ctx, bus) {
  let voice, buffer;
  return (flight, me, enabled) => {
    const mix = enabled && flightSound(flight, me), now = ctx.currentTime;
    if (!mix || mix.gain < .0015) {
      if (voice) {
        voice.gain.gain.setTargetAtTime(0, now, .11);
        voice.source.stop(now + .5);
        voice = null;
      }
      return;
    }
    if (!voice) {
      if (!buffer) {
        buffer = ctx.createBuffer(1, 55125, 22050);
        jetNoise(buffer.getChannelData(0));
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner(), filter = ctx.createBiquadFilter();
      source.buffer = buffer; source.loop = true; gain.gain.value = 0;
      filter.type = 'lowpass'; filter.frequency.value = mix.filter;
      source.connect(filter).connect(gain).connect(pan).connect(bus);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect(); };
      source.start();
      voice = { source, gain, pan, filter };
    }
    voice.gain.gain.setTargetAtTime(mix.gain, now, .4);
    voice.pan.pan.setTargetAtTime(mix.pan, now, .4);
    voice.filter.frequency.setTargetAtTime(mix.filter, now, .4);
    voice.source.playbackRate.setTargetAtTime(mix.speed, now, .5);
  };
}

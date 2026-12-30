import { cutoff } from './acoustics.js';
import { VOICES } from '#city/facts';
import { today, wet } from '../sky/weather.js';
import { remarks, fits, placeTopic, weatherTopic, weatherShare } from './remarks.js';
const series = (prefix, count, start = 1) =>
  Array.from({ length: count }, (_, i) => prefix + '-' + String(start + i).padStart(2, '0'));

/** What people say, by occasion. A city's own public/audio/ can hold the same names in its own language. */
export const sayings = voices => ({
  chat: [...series('chat', 16), ...voices.flatMap(([l, n, only]) => only ? [] : series(l, n))],
  warn: [...series('warn', 4, 17), ...series('alert', 4), ...voices.flatMap(([l, n, only]) => only === 'warn' ? series(l, n) : [])],
  terrace: series('terrace', 8), coast: series('coast', 4), park: series('park', 4),
});
export const lines = { ...sayings(VOICES), ...remarks };
export const undead = {
  groan: Array.from({length: 4}, (_,i) => 'fx-zombie-' + (i+1)),
  growl: Array.from({length: 4}, (_,i) => 'fx-zombie-' + (i+5)),
};
const terraceSounds = ['cafe', 'cups', 'chairs'];

export function surroundings(at, hour, near) {
  const day = hour >= 7 && hour < 22;
  const effects = ['dog'];
  let topic = 'chat';
  if (day && at.trees > .1) effects.push('pigeons', 'leaves', 'sparrows', 'parakeets', 'blackbird', 'swift');
  if (!day && at.park > .3) effects.push('cricket');
  if (at.sea > .25) {
    topic = 'coast';
    effects.push('surf');
    if (day) effects.push('gulls');
  } else if (at.park > .3) {
    topic = 'park';
    if (day) effects.push('boules');
  } else {
    effects.push('keys');
    if (day) effects.push('shutter', 'skate', 'bell');
  }
  if (near) effects.push('steps');
  if (at.activity) {
    if (!at.dog) effects.splice(effects.indexOf('dog'), 1);
    // Opening and closing sounds come from a nearby shop, never a guess on a side street.
    if (!at.shutter && effects.includes('shutter')) effects.splice(effects.indexOf('shutter'), 1);
    if (at.shutter) effects.push('shutter', 'shutter');
    if (at.school) effects.push('cafe', 'steps');
  }
  if (at.cafe && (at.activity ? at.activity.terraces > .17 : hour >= 7)) {
    effects.push(...terraceSounds);
    if (near && Math.hypot(near.x - at.cafe.x, near.z - at.cafe.z) < 6) topic = 'terrace';
  }
  return { effects, topic };
}

// One voice and one environmental effect at most. Keep loading off the startup path.
export function streetClips(ctx, bus) {
  const buffers = new Map(), bags = {}, active = new Map();
  let nextCall = 0, nextTraffic = 6, wasZombie = false;
  let speech = 2, warning = 0, effect = 5, previous = '', lastSpeaker;
  let weather = 'clear', changedAt = -1e9, flashed = false, thunder = 0;
  const skyNow = () => ({ kind: today.kind, rain: wet.uRain.value, ground: wet.uWet.value, gust: wet.uGust.value });
  /** What this one says now: about the weather or the place if there is something to say, else what was on their mind. */
  function line(q, me, hour, topic, sky) {
    const t = ctx.currentTime, soaked = q.stop?.kind === 'shelter';
    let about = thunder && t > thunder ? 'thunder' : soaked ? 'shelter' : null;
    about ??= Math.random() < weatherShare(t - changedAt) ? weatherTopic(sky, hour, Math.random()) : null;
    about ??= placeTopic(q, me, Math.random());
    if (about === 'thunder') thunder = 0;
    if (about && lines[about]) return pick(about);
    let name, tries = 6;
    do name = pick(Math.random() < .4 ? topic : 'chat'); while (!fits(name, sky, hour) && --tries);
    return name;
  }
  function pick(kind) {
    const bag = bags[kind] ??= [];
    if (!bag.length) {
      bag.push(...(lines[kind] ?? undead[kind]));
      const last = bag.last;
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === last) bag.reverse();
    }
    return bag.last = bag.pop();
  }
  async function play(slot, name, point, volume, through) {
    const clip = { point, volume, start: ctx.currentTime };
    active.set(slot, clip);
    try {
      if (!buffers.has(name)) {
        const response = await fetch('./audio/' + name + '.mp3');
        if (!response.ok) throw Error();
        const data = await ctx.decodeAudioData(await response.arrayBuffer());
        if (buffers.size >= 8) buffers.delete(buffers.keys().next().value);
        // Match levels once per decode, with a cap for quiet recordings.
        const samples = data.getChannelData(0);
        let power = 0;
        for (const x of samples) power += x * x;
        const rms = Math.sqrt(power / samples.length);
        const trim = Math.min(2, (slot === 'voice' || slot === 'monster' ? .11 : .045) / Math.max(.001, rms));
        buffers.set(name, { data, trim });
      }
      if (active.get(slot) !== clip) return;
      const src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
      const { data, trim } = buffers.get(name);
      src.buffer = data;
      clip.volume *= trim;
      gain.gain.value = 0;
      const filter = through && ctx.createBiquadFilter?.();
      if (filter) { filter.type = 'lowpass'; src.connect(filter).connect(gain); }
      else src.connect(gain);
      gain.connect(pan).connect(bus);
      Object.assign(clip, { src, gain, pan, filter });
      src.onended = () => {
        if (active.get(slot) === clip) active.delete(slot);
        src.disconnect?.(); filter?.disconnect?.(); gain.disconnect?.(); pan.disconnect?.();
      };
      src.start();
    } catch {
      if (active.get(slot) === clip) active.delete(slot);
    }
  }
  return (enabled, me, people, at, hour, zombies = false, traffic = []) => {
    const t = ctx.currentTime;
    const changed = zombies !== wasZombie;
    wasZombie = zombies;
    if (changed) nextCall = t;
    for (const [slot, clip] of active) {
      const { point, src, gain, pan, filter } = clip;
      const x = point.x - me.x, z = point.z - me.z, d = Math.hypot(x, z);
      if (!enabled || changed || d > 30 || (!src && t - clip.start > 3)) {
        active.delete(slot);
        if (src) {
          gain.gain.setTargetAtTime(0, t, .015);
          src.stop(t + .08);
        }
      } else if (src) {
        const through = at.through?.(point) ?? 1;
        filter?.frequency.setTargetAtTime(cutoff(through), t, .12);
        gain.gain.setTargetAtTime(through * clip.volume / (1 + (d / 5) ** 2), t, .05);
        pan.pan.setTargetAtTime(.9 * (x * Math.cos(me.yaw) + z * Math.sin(me.yaw)) / Math.max(1, d), t, .05);
      }
    }
    if (!enabled) return;
    const sky = skyNow(), family = sky.kind !== 'clear' ? sky.kind : sky.ground > .25 ? 'after' : 'clear';
    if (family !== weather) { weather = family; changedAt = t; speech = Math.min(speech, t + 2); }
    const flash = wet.uFlash.value > .3;
    if (flash && !flashed) { thunder = t + 1.2; speech = Math.min(speech, thunder); }
    flashed = flash;
    if (thunder && t > thunder + 6) thunder = 0;
    if (zombies) {
      if (t < nextCall || active.has('monster')) return;
      let target, d = 21;
      for (const p of people) {
        if (!p.hunt || !p.r) continue;
        const range = Math.hypot(p.x-me.x,p.z-me.z);
        if (range < d) { target = p; d = range; }
      }
      if (target) {
        play('monster', pick(d < 5 ? 'growl' : 'groan'), target, d < 5 ? .68 : .55, at.through);
        nextCall = t + 2.7 + Math.random()*(d < 5 ? 1 : 4);
      }
      return;
    }
    if (t >= nextTraffic && !active.has('traffic')) {
      const o = traffic.find(v => Math.hypot(v.x-me.x,v.z-me.z) < 17 &&
        (v.k === 'bus' ? v.v < .6 : v.v > 1));
      if (o) {
        const sound = o.k === 'bus' ? 'brake' : o.k === 'tram' ? 'tram' : Math.random() < .5 ? 'horn' : 'beep';
        play('traffic', 'fx-' + sound, o, .62, at.through);
        nextTraffic = t + 14 + Math.random()*28;
      }
    }
    if (t < effect && t < speech && t < warning) return;
    let near, danger, distance = 10;
    for (const p of people) {
      if (!p.r || p.yaw == null) continue;
      if (p.jump && p.jump.age < .4 && t >= warning) danger = p;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < distance) { distance = d; near = p; }
    }
    if (danger) {
      const old = active.get('voice');
      if (old?.src) {
        old.gain.gain.setTargetAtTime(0,t,.015);
        old.src.stop(t+.08);
      }
      play('voice', pick('warn'), danger, .68, at.through);
      lastSpeaker = danger;
      warning = t + 2.1;
      speech = t + 6;
      return;
    }
    if (t < effect && (t < speech || !near || active.has('voice'))) return;
    const { effects, topic } = surroundings(at, hour, near);
    if (near && !active.has('voice') && t >= speech && near !== lastSpeaker) {
      play('voice', line(near, me, hour, topic, sky), near, .38, at.through);
      lastSpeaker = near;
      speech = t + (hour >= 7 && hour < 22 ? 8 : 15) + Math.random() * 12;
    }
    if (t >= effect && !active.has('fx')) {
      const options = effects.filter(k => k !== previous);
      effect = t + 14 + Math.random() * 24 - (at.activity?.footfall ?? 0) * 5;
      if (!options.length) return;
      previous = options[Math.floor(Math.random() * options.length)];
      const a = Math.random() * Math.PI * 2;
      // A bark and the cooing come from a dog and a flock in view, if there are any.
      const anchored = previous === 'steps' ? near ?? at.school : previous === 'dog' ? at.dog : previous === 'pigeons' ? at.flock :
        previous === 'shutter' ? at.shutter : previous === 'cafe' ? at.cafe ?? at.school : terraceSounds.includes(previous) ? at.cafe : null;
      const point = anchored ?? { x: me.x + 7 * Math.cos(a), z: me.z + 7 * Math.sin(a) };
      play('fx', 'fx-' + previous, point, .32, at.through);
    }
  };
}

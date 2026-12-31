import { CRUISE_VORTEX, MAX_VORTEX } from '../shared/aircraft.js';
import { tap } from './mixer.js';

const loops = ['hover', 'cruise', 'boost'];
export const vortexClips = [...loops, 'startup', 'lift', 'tilt', 'land'];
const unit = x => Math.max(0, Math.min(1, x));

// Load only when selected. Keep decoded samples across view changes and pauses.
export function vortexSound(ctx, bus, url = name => './audio/vortex-' + name + '.mp3') {
  const buffers = new Map(), active = new Set(), layers = new Map();
  let loading, selected = false, tilted = false, airborne = false, ignition = false;
  const filter = ctx.createBiquadFilter(), pan = ctx.createStereoPanner();
  filter.type = 'lowpass';
  filter.Q.value = -.5;
  filter.connect(pan).connect(bus);
  function play(name, level, loop = false) {
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = level;
    source.connect(gain);
    const release = tap(ctx, 'vortex-' + name, gain, filter, { level: () => gain.gain.value * bus.gain.value });
    active.add(source);
    source.onended = () => { release(); active.delete(source); };
    source.start();
    if (loop) layers.set(name, {source,gain});
  }
  return (me, live, inside = false, side = 0) => {
    const t = ctx.currentTime;
    if (me.travel !== 'vortex' || !live) {
      if (me.travel !== 'vortex') selected = false;
      for (const source of active) source.stop(t + .04);
      active.clear();
      layers.clear();
      return;
    }
    if (!selected) {
      selected = ignition = true;
      tilted = airborne = false;
    }
    loading ??= Promise.allSettled(vortexClips.map(async name => {
      const r = await fetch(url(name));
      if (r.ok) buffers.set(name, await ctx.decodeAudioData(await r.arrayBuffer()));
    }));
    if (!buffers.size) return;
    if (ignition && buffers.has('startup')) {
      play('startup', .41);
      ignition = false;
    }
    const speed = Math.abs(me.v), cruise = unit(speed / CRUISE_VORTEX);
    const boost = unit((speed - CRUISE_VORTEX) / (MAX_VORTEX - CRUISE_VORTEX));
    const climb = unit(Math.abs(me.vy || 0) / 14), height = me.clearance ?? me.h;
    const next = cruise > (tilted ? .26 : .55);
    if (next !== tilted) play('tilt', .38);
    tilted = next;
    if (!airborne && height > 2.8) {
      if (buffers.has('lift')) { play('lift', .29); airborne = true; }
    } else if (airborne && height <= 1.25 && me.vy <= 0) {
      play('land', .44);
      airborne = false;
    }
    filter.frequency.setTargetAtTime(inside ? 1650 : 15500, t, .12);
    pan.pan.setTargetAtTime(inside ? 0 : .4 * side, t, .09);
    function layer(name, volume, rate) {
      if (!layers.has(name)) play(name, 0, true);
      const v = layers.get(name);
      if (!v) return;
      v.gain.gain.setTargetAtTime(volume * (inside ? .62 : 1), t, .14);
      v.source.playbackRate.setTargetAtTime(rate, t, .18);
    }
    layer('hover', (.26 + .08*climb) * (1 - .78*cruise), .92 + .16*climb + .19*cruise);
    layer('cruise', .31 * cruise * (1 - .46*boost), .8 + .2*cruise + .12*boost);
    layer('boost', .39 * boost, .85 + .21*boost);
  };
}

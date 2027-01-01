import { CRUISE_VORTEX, MAX_VORTEX } from '../shared/aircraft.js';
import { tap } from './mixer.js';

const loops = ['hover', 'cruise', 'boost'];
export const vortexClips = [...loops, 'startup', 'lift', 'tilt', 'land'];
const unit = x => Math.max(0, Math.min(1, x));

/** Plays the clips: each on top of the others, the loops with a volume and a speed that change. */
class Clips {
  buffers = new Map(); active = new Set(); layers = new Map();
  constructor(ctx, bus, into, url) { Object.assign(this, { ctx, bus, into, url }); }
  // Load only when selected. Keep decoded samples across view changes and pauses.
  load() {
    this.loading ??= Promise.allSettled(vortexClips.map(async name => {
      const r = await fetch(this.url(name));
      if (r.ok) this.buffers.set(name, await this.ctx.decodeAudioData(await r.arrayBuffer()));
    }));
    return this.buffers.size > 0;
  }
  play(name, level, loop = false) {
    const { ctx, bus, active } = this, buffer = this.buffers.get(name);
    if (!buffer) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = level;
    source.connect(gain);
    const release = tap(ctx, 'vortex-' + name, gain, this.into, { level: () => gain.gain.value * bus.gain.value });
    active.add(source);
    source.onended = () => { release(); active.delete(source); };
    source.start();
    if (loop) this.layers.set(name, { source, gain });
  }
  layer(name, volume, rate) {
    if (!this.layers.has(name)) this.play(name, 0, true);
    const v = this.layers.get(name), t = this.ctx.currentTime;
    if (!v) return;
    v.gain.gain.setTargetAtTime(volume, t, .14);
    v.source.playbackRate.setTargetAtTime(rate, t, .18);
  }
  stop() {
    for (const source of this.active) source.stop(this.ctx.currentTime + .04);
    this.active.clear();
    this.layers.clear();
  }
}
/** What is heard once, when it happens: the engines start, the wings tilt, it takes off or lands. */
class Moments {
  selected = false; tilted = false; airborne = false; ignition = false;
  constructor(clips) { this.clips = clips; }
  select() {
    if (this.selected) return;
    this.selected = this.ignition = true;
    this.tilted = this.airborne = false;
  }
  follow(me, cruise) {
    const { clips } = this;
    if (this.ignition && clips.buffers.has('startup')) { clips.play('startup', .41); this.ignition = false; }
    const next = cruise > (this.tilted ? .26 : .55);
    if (next !== this.tilted) clips.play('tilt', .38);
    this.tilted = next;
    this.leaveGround(me, me.clearance ?? me.h);
  }
  leaveGround(me, height) {
    const { clips } = this;
    if (!this.airborne && height > 2.8) {
      if (clips.buffers.has('lift')) { clips.play('lift', .29); this.airborne = true; }
    } else if (this.airborne && height <= 1.25 && me.vy <= 0) { clips.play('land', .44); this.airborne = false; }
  }
}
function hum(clips, me, cruise, inside) {
  const boost = unit((Math.abs(me.v) - CRUISE_VORTEX) / (MAX_VORTEX - CRUISE_VORTEX)), climb = unit(Math.abs(me.vy || 0) / 14), far = inside ? .62 : 1;
  clips.layer('hover', (.26 + .08*climb) * (1 - .78*cruise) * far, .92 + .16*climb + .19*cruise);
  clips.layer('cruise', .31 * cruise * (1 - .46*boost) * far, .8 + .2*cruise + .12*boost);
  clips.layer('boost', .39 * boost * far, .85 + .21*boost);
}
export function vortexSound(ctx, bus, url = name => './audio/vortex-' + name + '.mp3') {
  const filter = ctx.createBiquadFilter(), pan = ctx.createStereoPanner();
  filter.type = 'lowpass';
  filter.Q.value = -.5;
  filter.connect(pan).connect(bus);
  const clips = new Clips(ctx, bus, filter, url), moments = new Moments(clips);
  return (me, live, inside = false, side = 0) => {
    if (me.travel !== 'vortex') moments.selected = false;
    if (me.travel !== 'vortex' || !live) { clips.stop(); return; }
    moments.select();
    if (!clips.load()) return;
    const t = ctx.currentTime, cruise = unit(Math.abs(me.v) / CRUISE_VORTEX);
    moments.follow(me, cruise);
    filter.frequency.setTargetAtTime(inside ? 1650 : 15500, t, .12);
    pan.pan.setTargetAtTime(inside ? 0 : .4 * side, t, .09);
    hum(clips, me, cruise, inside);
  };
}

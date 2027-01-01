/* Snow underfoot: six recorded steps in one short file, half a second each. Under wheels the same crunch runs on. */
import { clamp } from '../shared/numbers.js';
import { tap } from './mixer.js';

export function snowSteps(c, out) {
  let buffer = null, loading = null, wheels = null, last = 0;
  const load = () => loading ??= fetch('./audio/fx-snow.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(b => { buffer = b; }).catch(() => {});
  const source = (name, rate) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = buffer; s.playbackRate.value = rate; s.connect(g); s.onended = tap(c, name, g, out); return { s, g: g.gain }; };
  return {
    /** One footfall. `loud` 0 to 1. */
    step(loud) {
      load(); if (!buffer) return;
      const i = last = (last + 1 + Math.floor(Math.random() * 5)) % 6, v = source('snow-steps', .92 + Math.random() * .16);
      v.g.value = .55 * loud; v.s.start(0, i * .5, .48);
    },
    /** What the wheels do, by speed in m/s. */
    roll(loud, speed) {
      if (!wheels) {
        if (loud <= 0) return;
        load(); if (!buffer) return;
        wheels = source('snow-wheels', 1); wheels.g.value = 0; wheels.s.loop = true; wheels.s.start();
      }
      wheels.g.setTargetAtTime(.3 * loud * clamp(speed / 7), c.currentTime, .1);
      wheels.s.playbackRate.setTargetAtTime(1.1 + clamp(speed / 14) * .7, c.currentTime, .15);
    }
  };
}

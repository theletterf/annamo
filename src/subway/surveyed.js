/* Stations somebody has described: what their walls, floors and ceilings are made of and how large the platforms are
   (SURVEY in a city's facts.js). The rest of such a station is that of a generic one. No drawing here. */
import { light, shade } from './tones.js';
import { TRAIN } from './service.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DOORS = { high: 2.1, head: .6, frame: '#b4b8b6', box: '#c3c6c5' };
/** The generic look `spec`, with everything the description knows in its place. */
export function surveyed(spec, s) {
  const over = s.ceiling ?? ['concrete', '#8f8e89', null, 0, 0], color = light(over[1]) < .3 ? shade(over[1], 1.5) : over[1], // little light reaches a dark ceiling, and it must not turn black
    w = s.wall[0][5] / 100, dark = s.lid && light(s.lid) < .4;
  return {
    ...spec, bay: w ? Math.max(1, Math.round(4.8 / w)) * w : 4.8, band: s.band ?? spec.band, beam: '#3a3c3e', bench: s.bench ?? spec.bench, slab: s.slab,
    size: { half: clamp((s.long ?? 0) / 2, TRAIN.long / 2 + 1, 60), wide: s.wide && clamp(s.wide, 3.6, 6) },
    wall: s.wall[0][3], clad: { wall: s.wall, other: s.other, slope: s.flat ? 0 : .18 }, joints: [],
    vault: { spring: 2.95, crown: s.flat ? clamp(s.high ?? 4.4, 4.3, 5.5) : clamp(s.high ?? 5.2, 4.7, 5.8), flat: s.flat, pitch: 2.4, plain: color, clad: [over[0], color, ...over.slice(2)] },
    ...(s.floor ? { floor: { laid: s.floor, gloss: s.gloss ?? .4 } } : {}), ...(s.doors ? { doors: DOORS } : {}),
    room: { ...spec.room, ...(s.hall ? { clad: s.hall, trim: '#4d5254' } : {}), ground: s.ground ?? s.floor, ...(s.lid ? { roof: dark ? 'black' : 'slats' } : {}) }
  };
}

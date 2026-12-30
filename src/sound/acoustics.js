import { clamp, lerp } from '../shared/numbers.js';

export function soundscape(profiles, activity) {
  const scale = profiles?.[activity?.district];
  if (!scale) return { road: 1, cafe: 1, nature: 1 };
  const [road, cafe, nature] = scale.map(level => lerp(1, level, activity.influence));
  return { road, cafe, nature };
}

/** A building muffles the source more than it reduces its low-frequency level. */
export function transmission(raycast, listener, point) {
  const distance = Math.hypot(listener.x - point.x, listener.z - point.z);
  if (!raycast || distance < 1.4 || distance > 80 || listener.h > 6) return 1;
  const first = raycast(listener.x, listener.z, point.x, point.z,
    (listener.y ?? listener.gy ?? 0) + 1.4, true);
  return first < .98 ? .32 : 1;
}
export const cutoff = through => lerp(660, 15000, clamp((through - .32) / .68));

/** Amortize wall queries over the audio mixer and discard moved/unloaded sources automatically. */
export function occlusion(raycast, listener) {
  const cache = new WeakMap();
  let tick = 0;
  return {
    refresh() { tick++; },
    at(point) {
      const was = cache.get(point);
      if (was?.tick === tick) return was.through;
      const through = transmission(raycast, listener, point);
      cache.set(point, { tick, through });
      return through;
    },
  };
}

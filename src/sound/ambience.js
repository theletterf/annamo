import { PARKS } from '#city/facts';
import * as FACTS from '#city/facts';

import { clamp } from '../shared/numbers.js';
import { nearestAlong } from '../shared/line.js';

function pointSegDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = nearestAlong(x, z, ax, az, dx, dz);
  const px = ax + dx * t, pz = az + dz * t;
  const dist = Math.hypot(x - px, z - pz);
  // Coastline runs SW -> NE; cross > 0 is seaward (SE).
  const seaward = (x - ax) * dz - (z - az) * dx < 0;
  return { dist, seaward };
}

/** Proximity (0..1) to the city's beaches, port and sea. */
export function seaProximity(x, z, range = 550) {
  if (!FACTS.COAST) return 0;
  const { line } = FACTS.COAST; let best = 1e9, isSea = false;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const r = pointSegDist(x, z, ax, az, bx, bz);
    if (r.dist < best) { best = r.dist; isSea = r.seaward; }
  }
  if (isSea && best < 1800) return 1;
  return clamp(1 - best / range);
}

/** Proximity (0..1) to parks, green hills and wooded avenues for nocturnal crickets. */
export function parkProximity(x, z, y = 0, trees = 0) {
  let park = 0;
  for (const [px, pz, r] of PARKS) {
    const k = clamp(1 - Math.hypot(x - px, z - pz) / r);
    if (k > park) park = k;
  }
  const hill = clamp((y - 55) / 80);
  return clamp(Math.max(park, hill, trees * .65));
}

/** Master output gain accounting for mute, the map view, hidden tab, and unfocused window ducking. */
export function masterGain({ on, map = false, hidden = false, blurred = false }) {
  if (!on || map || hidden) return 0;
  return blurred ? .2 : .8;
}

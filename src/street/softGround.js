import { bounds, within } from '../shared/ring.js';
/* What lies on a square besides roads and pavements, as far as wheels feel it. */
const FEEL = {
  cobbles: ['setts', 'settsup'], sand: ['beach', 'sand'], gravel: ['gravel'], earth: ['earth', 'bed'], boards: ['boards'],
  grass: ['grass', 'garden', 'park', 'flowerbed', 'meadow', 'forest', 'scrub', 'cemetery', 'grave_yard'],
};
const feels = new Map(Object.entries(FEEL).flatMap(([name, kinds]) => kinds.map(k => [k, name])));

/** Kept for each square, from its list of [kind, outlines]. Courts and smooth pavers ride like a pavement and are left out. */
export const softGround = green => green.filter(([kind]) => feels.has(kind)).map(([kind, rings]) => ({ name: feels.get(kind), rings, box: bounds(rings[0]) }));
/** What is uppermost at a place, or nothing. */
export function softAt(soft, x, z) {
  for (let i = (soft?.length ?? 0) - 1; i >= 0; i--) {
    const { name, rings, box: [x0, z0, x1, z1] } = soft[i];
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && within(rings, x, z)) return name;
  }
  return null;
}

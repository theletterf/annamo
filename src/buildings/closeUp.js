import { H } from '../shared/land.js';
import { inside } from '../shared/ring.js';
import { gaps } from './gaps.js';
import { Wall } from './wall.js';
import { LAY } from './facadeSheets.js';
/* Every house is a closed body that stands on the ground. The map lists only the walls that are meant to show, and leaves one out, or
   starts it high up, wherever a neighbour was thought to hide it. Where no neighbour does, one looked into the house, or saw it hang in
   the air. Here each stretch of the outline without a wall gets a plain one, from the ground to the roof or to the wall that begins above. */
const IN = -.03; // metres: the new wall stands this far behind the outline, so that it never fights with a neighbour's
/** A house drawn by hand gets no walls here, only the ground under its floor closed, where the street lies lower. */
export function underpin(site, house) { closeUp(site, house, true); }
export function closeUp(site, house, below = false) {
  const { u } = house, { ox, oz, t } = site, top = below ? 0 : u.roofSteps ? u.top : house.h, ground = (x, z) => H(x + ox, z + oz);
  u.rings.forEach((ring, k) => {
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length; let ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
      const len = Math.hypot(bx - ax, bz - az); if (len < .15) continue;
      // turn the edge so that (dz, -dx) points out of the house, as it does for the walls of the map
      const px = (ax + bx) / 2 + (bz - az) / len * .05, pz = (az + bz) / 2 - (bx - ax) / len * .05;
      if (inside(ring, px, pz) !== !!k) [ax, az, bx, bz] = [bx, bz, ax, az];
      const missing = gaps(u, t.W.units, [ax, az, bx, bz], top, ground, below ? [] : u.walls, below ? .45 : .15); if (!missing.length) continue;
      const w = new Wall(site, house, [ax, az, bx, bz, 0, 3], len);
      // a Wall counts `s` from its end
      for (const [s, e, from, to] of missing) w.quad(len - e, len - s, from, to, 0, from / 5, (e - s) / 5, to / 5, LAY.party, 1, w.color, IN);
    }
  });
}

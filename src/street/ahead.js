/* What of a tile can be worked out away from the page, besides its pavements: who lives on its flat roofs, and what its ground
   leaves to the woods. Only arithmetic. Whatever has not come in time, the page works out for itself, with the same result. */
import { planOf } from '../buildings/roofPlan.js';
import { area } from '../shared/ring.js';
import { landUse } from '../nature/forestRules.js';
import { abs, readUnit } from './readUnit.js';

/* In lots, so that the page has the first roofs while the rest are still being planned. */
const LOT = 48;
export function* ahead({ units = [], setbacks, hoods = [], land }) {
  const read = units.map((row, i) => readUnit(row, setbacks?.[i], hoods));
  let roofs = [];
  for (const [i, u] of read.entries()) {
    // house.js furnishes the roofs of houses of some size that are not public; a plan too many does no harm.
    if (u.pub || u.n < 2 || Math.abs(area(u.rings[0])) <= 50) continue;
    roofs.push([i, planOf(u, i)]);
    if (roofs.length === LOT) { yield { roofs }; roofs = []; }
  }
  if (roofs.length) yield { roofs };
  if (!land) return;
  const P = p => p.map(r => abs(r));
  // The same shapes as tiles.js reads them.
  yield { land: landUse({ units: read, edges: (land.edges ?? []).map(([, , , w, , p]) => [0, 0, 0, w * .1, 0, abs(p)]),
    pond: (land.pond ?? []).map(([p]) => [P(p)]), green: (land.green ?? []).map(([c, p]) => [c, P(p)]), slabs: land.slabs, floor: land.floor?.map(P) }) };
}

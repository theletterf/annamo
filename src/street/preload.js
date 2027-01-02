/* On a fast line the neighborhoods round the rider are fetched ahead of need, nearest first, and only read to the end: nothing of them
   is kept in memory. The browser keeps the files, so later, on this visit or another, they need only be asked whether they still hold. */
import { MOBILE } from '../shared/detail.js';
import { fastLine } from '../shared/network.js';
import { WORLD } from '../shared/place.js';

const EVERY = 400, AT_ONCE = 2, LOOK = 5000; // ms between two files, how many at once, and between two looks at an unsure line

export function preloader(tiles, {
  reach = MOBILE ? 1200 : 2400, enabled = true,
  fast = () => fastLine(performance.getEntriesByType('resource'), navigator.connection),
  get = url => fetch(url, { priority: 'low' }).then(r => r.ok && r.arrayBuffer())
} = {}) {
  const had = new Set();
  let next = 0, busy = 0, sure = false;
  /** What lies round a place and was not fetched yet, nearest first. */
  const missing = (x, z, lead) => {
    const wanted = tiles.wanted(x, z, reach);
    rankAhead(tiles, wanted, x, z, lead);
    for (const [, i, j] of wanted) {
      const id = (i >> 1) + '_' + (j >> 1);
      if (!had.has(id) && !tiles.files.has(id)) return { id, url: `${WORLD}${id}.json` };
    }
    return null;
  };
  return {
    /** Called with every picture. It waits while the streets still wait for a file of their own. */
    step(x, z, now = performance.now(), lead) {
      if (!enabled || now < next || busy >= AT_ONCE || [...tiles.files.values()].some(f => !f.d)) return false;
      if (!sure && !(sure = fast())) { next = now + LOOK; return false; }
      next = now + EVERY;
      const file = missing(x, z, lead);
      if (!file) { next = now + LOOK; return false; }
      had.add(file.id); busy++;
      get(file.url).catch(() => had.delete(file.id)).finally(() => busy--);
      return true;
    },
    get fetched() { return had.size; }
  };
}


// The candidates cover the same area around the rider, including turnoffs.
function rankAhead(tiles, wanted, x, z, lead) {
  if (!lead || (!lead[0] && !lead[1])) return;
  const px = x + lead[0], pz = z + lead[1];
  const rank = ([distance, i, j]) => Math.min(distance, tiles.far(i, j, px, pz));
  wanted.sort((a, b) => rank(a) - rank(b));
}

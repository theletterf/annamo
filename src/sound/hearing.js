import { BELLS } from '#city/facts';
import { clamp } from '../shared/numbers.js';
import { parkProximity, seaProximity } from './ambience.js';
import { listenPlaces, bellsFrom } from './places.js';

/** What there is to hear around the rider. `heard` keeps the last answer of `listen`. */
export function makeHearing(me, tiles, people) {
  const heard = {
    trees: 0, tables: 0, sea: 0, park: 0,
    bells: m => bellsFrom(m, BELLS)
  };
  function listen() {
    let nearest = 16, trees = 0, tables = 0;
    heard.cafe = null;
    for (const t of tiles.ready) {
      if (tiles.far(t.i, t.j, me.x, me.z) > 28) continue;
      const x = me.x - t.ox, z = me.z - t.oz;
      for (const q of t.W.trees) if (Math.abs(q[0] - x) < 22 && Math.abs(q[1] - z) < 22) trees++;
      for (const q of people.deserted ? [] : t.tables) {
        const d = Math.hypot(q[0] - x, q[2] - z);
        if (d < nearest) { nearest = d; heard.cafe = { x: t.ox + q[0], z: t.oz + q[2] }; }
        if (d < 28) tables += 1 - d / 28;
      }
    }
    heard.trees = clamp(trees / 10);
    heard.tables = clamp(tables / 3);
    heard.sea = seaProximity(me.x, me.z);
    heard.park = parkProximity(me.x, me.z, me.y, heard.trees);
    const away = d => Math.hypot(d.x - me.x, d.z - me.z);
    heard.dog = people.pack.all.reduce((b, d) => !b || away(d) < away(b) ? d : b, null);
    heard.flock = people.birds.nearest(me);
    heard.deserted = !!people.deserted;
    listenPlaces(heard, me, tiles);
  }
  return { heard, listen };
}

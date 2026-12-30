import * as city from '#city/facts';
import { openness } from '../buildings/business.js';
import { occlusion, soundscape } from './acoustics.js';
import { overflight } from './aircraft.js';
import { clamp } from '../shared/numbers.js';
import { parkProximity, seaProximity } from './ambience.js';

/** What there is to hear around the rider. `heard` keeps the last answer of `listen`. */
export function makeHearing(me, tiles, people) {
  const heard = {
    trees: 0, tables: 0, sea: 0, park: 0,
    bells: m => Math.max(.08, ...city.BELLS.map(b => clamp(1.15 - Math.hypot(m.x - b[0], m.z - b[1]) / 450)))
  };
  const acoustic = city.SOUNDSCAPE && occlusion(tiles.world.solid.ray.bind(tiles.world.solid), me);
  if (acoustic) heard.through = point => acoustic.at(point);
  function listen(time) {
    const rhythm = tiles.world.rhythm, active = rhythm?.at(me.x, me.z);
    const hour = rhythm?.hour ?? 17;
    heard.activity = active;
    heard.bed = soundscape(city.SOUNDSCAPE?.districts, active);
    heard.aircraft = overflight(city.SOUNDSCAPE?.aircraft, time, hour);
    acoustic?.refresh();
    let school = 23, door = 18;
    heard.school = heard.shutter = null;
    let nearest = 16, trees = 0, tables = 0;
    heard.cafe = null;
    for (const t of tiles.ready) {
      if (tiles.far(t.i, t.j, me.x, me.z) > 28) continue;
      const x = me.x - t.ox, z = me.z - t.oz;
      if (active && !people.deserted) {
        if (active.school > .35) for (const [a, b, yaw] of t.schools ?? []) {
          const X = a + Math.sin(yaw) * 2.4, Z = b + Math.cos(yaw) * 2.4;
          const d = Math.hypot(X - me.x, Z - me.z);
          if (d < school) { school = d; heard.school = { x: X, z: Z }; }
        }
        for (const pane of t.panes) {
          if (pane.door == null) continue;
          const d = Math.hypot(pane.x - me.x, pane.z - me.z);
          if (d >= door || openness(pane.code,(hour+23.55)%24) === openness(pane.code,(hour+.45)%24)) continue;
          door = d;
          heard.shutter = { x: pane.x + pane.nx*.8, z: pane.z + pane.nz*.8 };
        }
      }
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
  }
  return { heard, listen };
}

/* What a spot sounds like: the kind of street the rider is in, and the things nearby that make a noise of their own.
   Everything is read from what is already built round the rider; nothing is placed for the ear alone. */
import pitches from '#city/pitches';
import { basinsAt } from '../nature/water.js';
import { churches } from '../buildings/places.js';
import { clamp } from '../shared/numbers.js';
import { nearestAlong } from '../shared/line.js';
import { bearing } from './samples.js';

const RAYS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]), SIGHT = 40;

/** How far one sees from x, z before a city block stands in the way, on average over eight directions. */
export function openness(x, z, blocks) {
  const far = RAYS.map(() => SIGHT);
  for (const b of blocks) for (let i = 0; i < b.length; i += 2) {
    const ax = b[i] - x, az = b[i + 1] - z, ex = b[(i + 2) % b.length] - b[i], ez = b[(i + 3) % b.length] - b[i + 1];
    if (Math.hypot(ax, az) - Math.hypot(ex, ez) > SIGHT) continue;
    for (let k = 0; k < RAYS.length; k++) {
      const [dx, dz] = RAYS[k], den = dx * ez - dz * ex;
      if (!den) continue;
      const t = (ax * ez - az * ex) / den, u = (ax * dz - az * dx) / den;
      if (t >= 0 && t < far[k] && u >= 0 && u <= 1) far[k] = t;
    }
  }
  return far.reduce((a, b) => a + b) / RAYS.length;
}

/** The share of each kind of street, 0 to 1. `roads` are [metres wide, metres away]; `open` as openness() gives it. */
export function streetKind(roads, open) {
  let avenue = 0, wide = 0;
  for (const [w, d] of roads) {
    avenue = Math.max(avenue, clamp((w - 8) / 5) * clamp(1 - (d - 8) / 30));
    if (d < 12) wide = Math.max(wide, w);
  }
  const room = clamp((open - 14) / 14);
  return { avenue, square: room * (1 - avenue), lane: (1 - avenue) * (1 - room) * clamp(1 - (wide - 4) / 5) };
}

/** A thing that makes a noise: the nearest of `spots` [x, z, its own radius], and how much of it reaches the rider. */
export function nearestSound(spots, me, reach) {
  let best = null, level = 0;
  for (const [x, z, r = 0] of spots) {
    const k = clamp(1 - (Math.hypot(x - me.x, z - me.z) - r) / reach);
    if (k > level) { level = k; best = { x, z }; }
  }
  return best && { ...best, level: level * level };
}

/** Looks round the rider and writes what it finds into `heard`. */
export function listenPlaces(heard, me, tiles) {
  const roads = [], blocks = [], plays = [], fountains = [];
  for (const t of tiles.ready) {
    if (tiles.far(t.i, t.j, me.x, me.z) > 60) continue;
    const x = me.x - t.ox, z = me.z - t.oz;
    for (const [, , , w, , p] of t.W.edges ?? []) {
      let d = 1e9;
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], k = nearestAlong(x, z, p[i - 2], p[i - 1], dx, dz);
        d = Math.min(d, Math.hypot(x - p[i - 2] - dx * k, z - p[i - 1] - dz * k));
      }
      if (d < 40) roads.push([w, d]);
    }
    blocks.push(...t.W.blocks ?? []);
    for (const [px, pz] of t.play ?? []) plays.push([t.ox + px, t.oz + pz]);
    const own = basinsAt(t.i, t.j);
    for (const [bx, bz, r] of own.b ?? []) fountains.push([t.ox + bx / 10, t.oz + bz / 10, r / 10]);
    for (const [jx, jz] of own.j ?? []) fountains.push([t.ox + jx / 10, t.oz + jz / 10]);
  }
  Object.assign(heard, streetKind(roads, openness(me.x, me.z, blocks)));
  heard.playground = nearestSound(plays, me, 45);
  heard.fountain = nearestSound(fountains, me, 35);
  heard.pitch = nearestSound(pitches.map(([x, z, , length]) => [x, z, length / 2]), me, 60);
}

/** The church whose bells are heard: the nearest of the map's churches and the city's `known` bell towers. */
export function bellsFrom(me, known) {
  let at = null, least = 1e9;
  for (const [x, z] of [...known, ...churches()]) {
    const d = Math.hypot(me.x - x, me.z - z);
    if (d < least) { least = d; at = { x, z }; }
  }
  return { ...at, level: Math.max(.08, clamp(1.15 - least / 450)) };
}

/** What a kind of street sounds like by day: the recording and how loud. */
const STREETS = { avenue: ['avenue', .5], square: ['square', .45], lane: ['lane', .45] };
/** What is heard from where it stands: the recording, how loud close by, and from which hour to which. */
const SPOTS = { playground: ['playground', .55, 9, 20.5], fountain: ['fountain', .5, 0, 24], pitch: ['pitch', .5, 10, 22] };

/** Plays what listenPlaces() found, in a city that has the recordings (`own`). `empty`: nobody is about.
    Returns how much of the day's sound is on, 0 to 1, so that the city's hum can make room. */
export function placeSounds(s, own) {
  const streets = Object.entries(STREETS).map(([k, [name, loud]]) => [k, s.loop(name + '-loop', s.street, loud)]);
  const spots = Object.entries(SPOTS).map(([k, [name, loud, from, to]]) => { const side = s.place(0); return { k, side: side.pan, from, to, loop: s.loop(name + '-loop', side, loud) }; });
  return (at, me, hour, empty, shower = 0) => {
    const day = own && !empty ? clamp((hour - 6.5) * 2) * clamp((22 - hour) * 2) : 0, dry = 1 - shower * .8, low = clamp(1 - (me.h ?? 0) / 60);
    for (const [k, loop] of streets) loop.set(day * low * (at[k] ?? 0) * dry, .8);
    for (const p of spots) {
      const water = p.k === 'fountain', found = at[p.k], here = own && found && hour >= p.from && hour < p.to && (water || !empty);
      p.loop.set(here ? found.level * low * (water ? 1 : dry) : 0, .4);
      if (here) p.side.setTargetAtTime(.8 * bearing(found, me).side, s.now, .1);
    }
    return day;
  };
}

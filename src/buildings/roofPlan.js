import { hash } from '../shared/hash.js';
import { area, within } from '../shared/ring.js';
import { nearestAlong } from '../shared/line.js';
/* Who lives on a flat roof and what they keep there: an azotea. Where the municipal survey has no penthouse, some get one.
   Nothing in here draws (rooftops.js does), and everything comes by fixed chance, the same on every visit. All of it is invented:
   nobody has surveyed what stands on Barcelona's roofs.
   Places are in metres of the tile, heights over the floor of the roof. `yaw` turns a thing's front, its +z, to the way it looks. */

// The poses of people/poses.js.
const SIT = 0, WAIT = 2, TALK = 4, PHONE = 5, SNAP = 6, CHAT = 7;
export const ROOM = 2.9, STAIR = 2.5;
const STEP = .8, CHAIR = .72;
const CANVAS = ['#e9e2d0', '#c96f4a', '#5f7d68', '#d8b25a', '#56759a', '#efece4', '#a94f45'];
const CUSHION = ['#e8e4da', '#7f9fb5', '#d98e62', '#c9c2a6', '#8ea37d'];
const LINEN = ['#dfe7ec', '#f3eee2', '#a9c0d6', '#d8a58c', '#b7c7a4', '#e2cf8f'];
const BOARDS = ['#b8875a', '#a5764d', '#c9b08a', '#d8d2c4', '#8f9a8c'];
/** What a roof is mostly for, and the share of roofs that are. */
const USES = [['terrace', .4], ['garden', .16], ['washing', .27], ['solar', .09], ['bare', .08]];

/** The sides of an outline with its holes: [x0, z0, x1, z1]. */
const sides = rings => rings.flatMap(r => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1], r[(i * 2 + 2) % r.length], r[(i * 2 + 3) % r.length]]));
const gap = (s, x, z) => { const [a, b, c, d] = s, t = nearestAlong(x, z, a, b, c - a, d - b); return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t); };
const nearest = (list, x, z) => list.reduce((m, s) => Math.min(m, gap(s, x, z)), 1e9);

/** A roof with its free places. */
class Roof {
  constructor({ rings, walls, setback, seed }) {
    this.rings = setback ? [...rings, setback] : rings; this.seed = seed; this.drawn = 0;
    this.sides = sides(this.rings); this.street = walls.filter(w => w[5] === 0 && Math.hypot(w[2] - w[0], w[3] - w[1]) > 2.5).map(w => w.slice(0, 4));
    const long = [...this.street.length ? this.street : sides([rings[0]])].sort((a, b) => Math.hypot(b[2] - b[0], b[3] - b[1]) - Math.hypot(a[2] - a[0], a[3] - a[1]))[0];
    const len = Math.hypot(long[2] - long[0], long[3] - long[1]) || 1; this.e = [(long[2] - long[0]) / len, (long[3] - long[1]) / len];
    this.taken = []; this.spots = [];
    const xs = rings[0].filter((v, i) => !(i % 2)), zs = rings[0].filter((v, i) => i % 2);
    for (let x = Math.min(...xs) + STEP / 2; x < Math.max(...xs); x += STEP) for (let z = Math.min(...zs) + STEP / 2; z < Math.max(...zs); z += STEP) {
      if (!within(this.rings, x, z)) continue; const room = nearest(this.sides, x, z); if (room > .35) this.spots.push({ x, z, room, front: nearest(this.street, x, z) });
    }
    this.out = { sheds: [], items: [], folk: [] };
  }
  /** The next number by chance. */
  r() { return this.seed(100 + this.drawn++); }
  one(list) { return list[Math.floor(this.r() * list.length)]; }
  clear(x, z, r) { return this.taken.every(t => t.ring ? !within([t.ring], x, z) && nearest(t.sides, x, z) > r : Math.hypot(x - t.x, z - t.z) > r + t.r); }
  /** A free place `r` metres wide each way, and takes it. `like` says which places are liked better (less is better). */
  find(r, like) {
    let best = null, least = 1e9; const turn = this.r() * 97;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]; if (s.room < r + .2) continue;
      const score = (like ? like(s) : 0) + ((i * .618034 + turn) % 1) * 3; if (score >= least || !this.clear(s.x, s.z, r)) continue;
      best = s; least = score;
    }
    if (best) this.taken.push({ x: best.x, z: best.z, r });
    return best;
  }
  add(kind, x, y, z, yaw, scale = 1, color = '#fff') { this.out.items.push({ kind, x, y, z, yaw, scale, color }); }
  person(x, z, yaw, pose, y = 0) { this.out.folk.push({ x, y, z, yaw, pose, seed: this.r() }); }
  /** A room or stair house `w` along the street and `d` back from it, `margin` metres from the edges, `front` from the street. */
  shed(w, d, high, margin, front, like, kind) {
    const [ex, ez] = this.e, corners = (x, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [x + ex * a * w / 2 - ez * b * d / 2, z + ez * a * w / 2 + ex * b * d / 2]);
    let best = null, least = 1e9; const turn = this.r() * 97;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]; if (s.room < Math.min(w, d) / 2 + margin) continue;
      const score = like(s) + ((i * .618034 + turn) % 1) * 2; if (score >= least) continue;
      const ring = corners(s.x, s.z), edge = [...[0, 2, 4, 6].map(k => [ring[k], ring[k + 1]]), ...[0, 2, 4, 6].map(k => [(ring[k] + ring[(k + 2) % 8]) / 2, (ring[k + 1] + ring[(k + 3) % 8]) / 2])];
      if (!edge.every(([x, z]) => within(this.rings, x, z) && nearest(this.sides, x, z) >= margin && nearest(this.street, x, z) >= front && this.clear(x, z, .2))) continue;
      // Nothing of the outline, such as a small court, may stand up inside it.
      if (this.sides.some(([x, z]) => within([ring], x, z))) continue;
      best = ring; least = score;
    }
    if (!best) return null;
    this.taken.push({ ring: best, sides: sides([best]) });
    const shed = { ring: best, high, kind }; this.out.sheds.push(shed); return shed;
  }
  /** Glass doors in the sides of a penthouse that look onto the terrace, an awning over some, somebody at a door now and then. */
  doors(ring) {
    const own = Math.sign(area(ring)) || 1, awning = this.one(CANVAS);
    for (const [a, b, c, d] of sides([ring])) {
      const len = Math.hypot(c - a, d - b); if (len < 1.8) continue;
      const nx = (d - b) / len * own, nz = (a - c) / len * own, yaw = Math.atan2(nx, nz), n = Math.max(1, Math.floor(len / 2.6)), shade = this.r() < .4;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = a + (c - a) * t, z = b + (d - b) * t;
        if (!within(this.rings, x + nx * .9, z + nz * .9) || nearest(this.sides, x + nx * .9, z + nz * .9) < .4) continue;
        this.add('door', x + nx * .03, 0, z + nz * .03, yaw);
        if (shade && nearest(this.sides, x + nx * 1.4, z + nz * 1.4) > .3) this.add('canopy', x, 2.45, z, yaw, [Math.min(2.2, len / n - .2), 1, 1], awning);
        this.taken.push({ x: x + nx * .5, z: z + nz * .5, r: .45 });
      }
    }
  }
}

/** A table with its chairs, a parasol over some, and who sits there. */
function table(roof) {
  const s = roof.find(1.15, q => q.front * .3); if (!s) return false;
  const yaw = roof.r() * 6.283;
  roof.add('deck', s.x, 0, s.z, Math.atan2(-roof.e[1], roof.e[0]), [2.3, 1, 2.3], roof.one(BOARDS));
  roof.add('table', s.x, .04, s.z, yaw);
  if (roof.r() < .6) roof.add('parasol', s.x, .04, s.z, yaw, .9 + roof.r() * .25, roof.one(CANVAS));
  const n = roof.r() < .35 ? 0 : 1 + Math.floor(roof.r() * 3), talks = n > 1;
  for (let i = 0; i < n; i++) {
    const a = i * 2.1 - yaw;
    roof.person(s.x + CHAIR * Math.cos(a), s.z + CHAIR * Math.sin(a), Math.PI / 2 - a, talks && i < 2 ? CHAT : SIT, .04);
  }
  return true;
}
/** Sun beds side by side, somebody sitting on one now and then. */
function loungers(roof) {
  const s = roof.find(1.15, q => q.front * .2); if (!s) return;
  const [ex, ez] = roof.e, yaw = Math.atan2(ez, -ex) + (roof.r() < .5 ? Math.PI : 0), color = roof.one(CUSHION);
  for (const k of [-.5, .5]) roof.add('lounger', s.x + ex * k * .95, 0, s.z + ez * k * .95, yaw, 1, color);
}
/** Pots and troughs along the edges. */
function planting(roof, n) {
  for (let i = 0; i < n; i++) {
    const tall = roof.r(), s = roof.find(tall < .15 ? .55 : .38, q => q.room * 4); if (!s) return;
    const side = roof.sides.reduce((m, p) => gap(p, s.x, s.z) < gap(m, s.x, s.z) ? p : m), yaw = Math.atan2(side[1] - side[3], side[2] - side[0]);
    roof.add(tall < .08 ? 'palm' : tall < .15 ? 'lemon' : tall < .55 ? 'trough' : tall < .8 ? 'blooms' : 'pot', s.x, 0, s.z, yaw, .8 + roof.r() * .45);
  }
}
/** A wooden frame for shade, with a vine or lamps on a wire, and a table below. */
function pergola(roof, vine) {
  const s = roof.find(1.7, q => q.front * .25); if (!s) return;
  const [ex, ez] = roof.e, yaw = Math.atan2(-ez, ex);
  roof.add('deck', s.x, 0, s.z, yaw, [3.1, 1, 2.5], roof.one(BOARDS)); roof.add('pergola', s.x, 0, s.z, yaw); if (vine) roof.add('vine', s.x, 0, s.z, yaw);
  roof.add('bulbs', s.x, 0, s.z, yaw);
  roof.add('table', s.x, .04, s.z, yaw);
  if (roof.r() < .6) for (let i = 0; i < 2; i++) { const a = i * 2.1 - yaw; roof.person(s.x + CHAIR * Math.cos(a), s.z + CHAIR * Math.sin(a), Math.PI / 2 - a, CHAT, .04); }
}
/** Washing on the line, and sometimes whoever hangs it. */
function washing(roof) {
  const s = roof.find(1.3); if (!s) return;
  const [ex, ez] = roof.e, yaw = Math.atan2(-ez, ex);
  roof.add('line', s.x, 0, s.z, yaw, 1, roof.one(LINEN));
  if (roof.r() < .3) { const x = s.x + Math.sin(yaw) * .95, z = s.z + Math.cos(yaw) * .95; if (within(roof.rings, x, z) && nearest(roof.sides, x, z) > .4) roof.person(x, z, yaw, WAIT); }
}
function panels(roof) {
  const [ex, ez] = roof.e, south = ex > 0 ? Math.atan2(-ez, ex) : Math.atan2(ez, -ex); // along the house, tilted to the side nearer the sun at noon (+z)
  for (let i = 0, n = 3 + Math.floor(roof.r() * 6); i < n; i++) { const s = roof.find(.95, q => q.front * .1); if (!s) return; roof.add('panel', s.x, 0, s.z, south); }
}
/** Somebody at the parapet, looking over the street. */
function lookers(roof, n) {
  for (let i = 0; i < n && roof.street.length; i++) {
    const [a, b, c, d] = roof.one(roof.street), len = Math.hypot(c - a, d - b), t = .15 + roof.r() * .7;
    const nx = (d - b) / len, nz = (a - c) / len; // out, as for a wall of house.js
    const x = a + (c - a) * t - nx * .55, z = b + (d - b) * t - nz * .55;
    if (!within(roof.rings, x, z) || !roof.clear(x, z, .3)) continue;
    roof.taken.push({ x, z, r: .4 });
    const r = roof.r(), pose = r < .5 ? WAIT : r < .7 ? PHONE : r < .85 ? SNAP : TALK;
    roof.person(x, z, Math.atan2(-nx, -nz), pose);
  }
}
/** What any roof has: chimneys, the machines of the air conditioning, dishes, masts. */
function services(roof, many) {
  for (let i = 0, n = 1 + Math.floor(roof.r() * 3); i < n; i++) { const s = roof.find(.35, q => q.front); if (s) roof.add('chimney', s.x, 0, s.z, Math.atan2(-roof.e[1], roof.e[0]), .85 + roof.r() * .35); }
  for (let i = 0, n = Math.floor(roof.r() * (many ? 4 : 2)); i < n; i++) { const s = roof.find(.55, q => q.front); if (s) roof.add('cooler', s.x, 0, s.z, Math.atan2(-roof.e[1], roof.e[0])); }
  if (roof.r() < .25) { const s = roof.find(.45); if (s) roof.add('dish', s.x, 0, s.z, -.4 + roof.r() * .8); }
  if (roof.r() < .6) { const s = roof.find(.4, q => q.front * -.2); if (s) roof.add('aerial', s.x, 0, s.z, roof.r() * 6.283); }
  if (roof.r() < .3) { const s = roof.find(.85, q => q.front * -.3); if (s) roof.add('tank', s.x, 0, s.z, 0); }
}

/** What one part of a roof, `size` square metres, is used for. */
function furnish(roof, use, size) {
  const room = Math.floor(size / 45);
  if (use === 'terrace') {
    if (roof.r() < .35) pergola(roof, roof.r() < .5);
    for (let i = 0, n = 1 + Math.floor(roof.r() * Math.min(3, 1 + room / 2)); i < n; i++) if (!table(roof)) break;
    if (roof.r() < .45) loungers(roof);
    lookers(roof, roof.r() < .5 ? 1 + Math.floor(roof.r() * 2) : 0);
    planting(roof, 4 + Math.floor(roof.r() * Math.min(12, 3 + room)));
  } else if (use === 'garden') {
    pergola(roof, true);
    if (roof.r() < .5) table(roof);
    planting(roof, 9 + Math.floor(roof.r() * Math.min(22, 5 + room * 2)));
    lookers(roof, roof.r() < .25 ? 1 : 0);
  } else if (use === 'washing') {
    washing(roof); if (size > 100 && roof.r() < .5) washing(roof);
    lookers(roof, roof.r() < .12 ? 1 : 0);
    planting(roof, Math.floor(roof.r() * 4));
  } else if (use === 'solar') panels(roof);
}
/** Plans one flat roof. `rings`: its outline and courts; `walls`: [x0, z0, x1, z1, from, kind]; `setback`: the penthouse the survey
    knows, four corners; `seed(k)`: the chance of this house. */
export function planRoof({ rings, walls, setback = null, seed = k => hash(k, 1) }) {
  const roof = new Roof({ rings, walls, setback, seed }); if (roof.spots.length < 8) return roof.out;
  const size = Math.abs(area(rings[0])) - (setback ? Math.abs(area(setback)) : 0);
  let chance = roof.r(), use = USES.find(([, share]) => (chance -= share) < 0)?.[0] ?? 'bare';
  if (setback) { roof.taken.push({ ring: setback, sides: sides([setback]) }); roof.doors(setback); if (use !== 'garden') use = roof.r() < .75 ? 'terrace' : use; }
  else {
    // A penthouse with its terrace towards the street, or just the head of the stairs at the back.
    let loft = null;
    if (size > 120 && roof.r() < .42) {
      for (const [w, d] of [[8, 5.5], [6.5, 5], [5, 4]]) if (loft = roof.shed(w, d, ROOM, .6, 2.6, s => s.front * .4, 'loft')) break;
      if (loft) { roof.rings = [...roof.rings, loft.ring]; roof.doors(loft.ring); roof.rings = roof.rings.slice(0, -1); if (use !== 'garden' && roof.r() < .7) use = 'terrace'; }
    }
    if (!loft) {
      const stairs = roof.shed(2.6, 2.3, STAIR, .25, 3, s => -s.front * .4, 'stairs');
      if (stairs) { roof.rings = [...roof.rings, stairs.ring]; roof.doors(stairs.ring); roof.rings = roof.rings.slice(0, -1); }
    }
  }
  // A large roof is shared: each part of it has its own use.
  furnish(roof, use, size);
  for (let i = 0, n = Math.min(3, Math.floor(size / 170)); i < n; i++) furnish(roof, chance = roof.one(['terrace', 'terrace', 'washing', 'garden', 'solar']), size / 2);
  for (let i = 0, n = 1 + Math.min(2, Math.floor(size / 220)); i < n; i++) services(roof, use !== 'terrace' && use !== 'garden');
  return roof.out;
}
/** The plan of a house's flat roof, the `ui`th of its tile. The page and its worker must draw the same lots. */
export const planOf = (u, ui) => planRoof({ rings: u.rings, walls: u.walls, seed: k => hash(u.b, ui, k),
  setback: u.setback && Array.from({ length: 8 }, (_, i) => u.setback[i + 1] * .1) });

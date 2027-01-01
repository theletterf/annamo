import * as THREE from 'three';
import { MOBILE } from '../shared/detail.js';
import { HOUSE, WALLS } from './houses.js';
import { LOOK, Part, Mesher } from './mesher.js';
import { inside } from './plan.js';

/* What stands out from the fronts of the houses near the rider: lean-to roofs, balconies, awnings, shutters, washing and pots. Worked out when one comes near and
   thrown away behind, so that a phone never holds more than a few streets of it. What there is, and how, follows the houses of "Roma · AD 180" (github.com/res-publicae/roma, MIT). */
const CELL = 48, NEAR = MOBILE ? 75 : 120, KEEP = NEAR + 40; // metres
const SHOPS = 3.6, STOREY = 3.1; // as in surface.js, which draws the openings
const WOOD = '#6f4c30', DARK = '#4b3120', CLOTHS = ['#d8c08c', '#b4553a', '#c9b48e', '#8b5a3c', '#a9a27c'], WASHING = ['#e4dac2', '#a8503a', '#d2a85a', '#7f8a5a', '#8aa0ad'];

/** A number from 0 to 1 for a bay and a row of a house: to the last digit the one that surface.js draws by. */
export function dice(bay, row, seed) {
  const mix = x => (34 * x + 1) * x % 289;
  return mix(mix(mix(seed % 289) + bay) + row) / 289;
}

/** One wall to build on: places along it in metres, up from the street, and out from it. */
class Front {
  base = 0; // what stands on the street is counted from there, all else from the floor of the house
  constructor(house, wall, out, tools) {
    const { p, q } = wall, l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    Object.assign(this, { house, wall, l, step: l / wall.n, ux: (q[0] - p[0]) / l, uz: (q[1] - p[1]) / l, seed: house.seed, ...tools });
    this.nx = -this.uz * out; this.nz = this.ux * out;
  }
  at([u, y, w]) { const { p } = this.wall; return [p[0] + this.ux * u + this.nx * w, this.house.street + this.base + y, p[1] + this.uz * u + this.nz * w]; }
  face(corners, color, look = 0, uv = null) { this.mesh.face(this.part, corners.map(c => this.at(c)), color, look, uv); }
  /** A box without the side against the wall. */
  box([u0, u1], [y0, y1], [w0, w1], color) {
    this.face([[u0, y0, w1], [u1, y0, w1], [u1, y1, w1], [u0, y1, w1]], color);
    this.face([[u0, y0, w0], [u0, y0, w1], [u0, y1, w1], [u0, y1, w0]], color);
    this.face([[u1, y0, w1], [u1, y0, w0], [u1, y1, w0], [u1, y1, w1]], color);
    this.face([[u0, y1, w1], [u1, y1, w1], [u1, y1, w0], [u0, y1, w0]], color);
    this.face([[u0, y0, w0], [u1, y0, w0], [u1, y0, w1], [u0, y0, w1]], color);
  }
  dice(i, row) { return dice(this.wall.bay + i, row, this.seed); }
  /** How high the street lies before a bay, from the floor of the house. */
  street(i) { return this.wall.street(this.wall.bay + i); }
  /** Is there a street before this bay? */
  open(i) {
    const [x, , z] = this.at([(i + .5) * this.step, 0, 1.3]);
    if (this.around.some(r => inside(r, x, z))) return false; // the wall of a neighbour
    return this.solid.free(x, z, .85);
  }
}

/** A tiled roof on brackets along some bays, over the shops. */
function leanTo(f, from, to) {
  const u0 = from * f.step + .1, u1 = to * f.step - .1, high = 3.52, low = 3.02, out = 1.15;
  f.face([[u0, low, out], [u1, low, out], [u1, high, .02], [u0, high, .02]], '#a9644a', LOOK.tiles, [[0, 0], [u1 - u0, 0], [u1 - u0, 1.25], [0, 1.25]]);
  f.box([u0, u1], [low - .13, low - .02], [out - .16, out - .05], WOOD);
  for (let i = from; i <= to; i++) {
    const u = Math.min(u1 - .1, Math.max(u0, i * f.step - .05));
    f.face([[u, 2.35, .02], [u, 2.5, .02], [u, low - .04, out - .1], [u, low - .15, out - .1]], DARK); f.face([[u + .1, 2.35, .02], [u + .1, 2.5, .02], [u + .1, low - .04, out - .1], [u + .1, low - .15, out - .1]], DARK);
    f.face([[u, 2.35, .02], [u + .1, 2.35, .02], [u + .1, low - .15, out - .1], [u, low - .15, out - .1]], DARK);
  }
}
/** A balcony of timber before the windows of the first floor. */
function balcony(f, from, to) {
  const u0 = from * f.step + .25, u1 = to * f.step - .25, y = SHOPS + .1, out = 1.05, rail = y + 1.02;
  f.box([u0, u1], [y - .1, y], [.02, out], WOOD);
  for (let u = u0 + .1; u < u1; u += 1.1) f.box([u, u + .12], [y - .26, y - .1], [.02, out + .08], DARK);
  const n = Math.max(1, Math.round((u1 - u0) / 1.1)), post = .07;
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0 - post) * i / n; f.box([u, u + post], [y, rail], [out - post, out], DARK); }
  for (const h of [rail - .06, y + .5]) {
    f.box([u0, u1], [h, h + .06], [out - .06, out], WOOD);
    for (const u of [u0, u1 - .06]) f.box([u, u + .06], [h, h + .06], [.02, out], WOOD);
  }
  for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * (i + .5) / n, c = y + .28; f.face([[u - .5, y + .05, out - .03], [u - .44, y + .02, out - .03], [u + .5, c * 2 - y - .05, out - .03], [u + .44, c * 2 - y - .02, out - .03]], DARK); }
  if (f.dice(from, 64) < .5) for (const u of [u0 + .3, u1 - .7]) pot(f, u, y, out - .42);
}
function pot(f, u, y, w) {
  f.box([u, u + .24], [y, y + .22], [w, w + .24], '#a7603f');
  f.box([u - .07, u + .31], [y + .22, y + .52], [w - .05, w + .3], '#5c7238');
}
/** A cloth over a shop, out to two poles; it sags, and its edge hangs down. */
function awning(f, i) {
  const u0 = (i + .1) * f.step, u1 = (i + .9) * f.step, color = CLOTHS[Math.floor(f.dice(i, 65) * 289) % CLOTHS.length], n = MOBILE ? 2 : 4, out = 1.35;
  const line = k => { const t = k / n, sag = .16 * (1 - (2 * t - 1) ** 2), u = u0 + (u1 - u0) * t; return [[u, 3.35, .03], [u, 2.96 - sag * .7, out * .55], [u, 2.62 - sag, out], [u, 2.4 - sag, out + .02]]; };
  for (let k = 0, a = line(0); k < n; k++) {
    const b = line(k + 1);
    for (let j = 0; j < 3; j++) f.face([a[j + 1], b[j + 1], b[j], a[j]], color, LOOK.cloth, [[a[0][0], 1], [b[0][0], 1], [b[0][0], 1], [a[0][0], 1]]);
    a = b;
  }
  for (const u of [u0, u1 - .05]) f.box([u, u + .05], [2.25, 2.68], [.03, out], DARK);
}
/** Jars for wine and oil by the door of a shop. */
function jars(f, i) {
  const u = (i + .06) * f.step;
  for (let k = 0; k < 3; k++) {
    const x = u + (k % 2) * .34, w = .3 + k * .3, ring = (r, y) => [0, 1, 2, 3, 4, 5].map(a => [x + Math.cos(a * 1.0472) * r, y, w + Math.sin(a * 1.0472) * r]), rings = [ring(.09, -.1), ring(.19, .5), ring(.07, .8), ring(.1, .92)];
    for (let j = 0; j < 3; j++) for (let a = 0; a < 6; a++) { const b = (a + 1) % 6; f.face([rings[j][a], rings[j][b], rings[j + 1][b], rings[j + 1][a]], '#b06a44'); }
  }
}
/** What a window has outside: open shutters, and now and then washing or a pot. */
function dressWindow(f, i, row, kind) {
  const u = k => (i + k) * f.step, y = SHOPS + row * STOREY + .93, h = y + 1.24, odd = f.dice(i, row + 70);
  if (kind < .62) for (const [a, b] of [[.2, .34], [.66, .8]]) f.box([u(a), u(b)], [y, h], [.01, .06], f.dice(2 - f.wall.bay, 97) > .6 ? '#77806a' : '#775238');
  if (odd < .07) {
    const c = WASHING[Math.floor(odd * 289 * 7) % WASHING.length], a = u(.37), b = u(.63), low = y - .5 - odd * 5;
    f.face([[a, low, .1], [b, low + .07, .12], [b, y + .04, .1], [a, y + .04, .1]], c); f.face([[a, y + .04, .1], [b, y + .04, .1], [b, y + .04, -.1], [a, y + .04, -.1]], c);
  } else if (odd < .15) pot(f, u(.44), y - .02, .0);
}
/** The ends of the rafters under the roof. */
function rafters(f) {
  const n = Math.round(f.l / (MOBILE ? 1.1 : .75)), { high } = f.house;
  for (let i = 0; i < n; i++) { const u = (i + .5) / n * f.l; f.box([u - .05, u + .05], [high - .17, high - .04], [0, .3], DARK); }
}
/** Goes along the bays: each row of neighbours that is open gets one thing for all of it. */
function runs(open, use) {
  for (let i = 0; i < open.length; i++) {
    let to = i;
    while (to < open.length && open[to]) to++;
    if (to > i) use(i, to);
    i = to;
  }
}
/** Does something counted from `base` metres over the floor. */
function on(f, base, work) { f.base = base; work(); f.base = 0; }
/** The first floor: a lean-to, a balcony, or an awning here and there. */
function overShops(f, open, floors) {
  runs(open.map((o, i) => o && f.street(i) <= .7), (from, to) => {
    const pick = f.dice(from, 60), low = f.street(from), high = f.street(to - 1);
    if (pick < .26 && Math.abs(high - low) < .5) { on(f, Math.min(.05, (low + high) / 2), () => leanTo(f, from, to)); return; }
    for (let i = from; i < to; i++) on(f, f.street(i), () => { if (f.dice(i, 50) >= .3 && f.dice(i, 62) < .3) awning(f, i); else if (f.dice(i, 50) >= .3 && f.dice(i, 63) < .16) jars(f, i); });
    if (pick < .6 && floors > 1) { const wide = Math.min(to - from, 2 + Math.floor(f.dice(from, 61) * 3)), at = from + Math.floor((to - from - wide) / 2); balcony(f, at, at + wide); }
  });
}
/** All that stands out from one house. */
export function fit(house, tools) {
  if (house.kind !== HOUSE.flats) return;
  const { ring, walls, high } = house, turn = Math.sign(ring.reduce((s, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * z; }, 0));
  for (const wall of walls) {
    const f = new Front(house, wall, -turn, tools), open = Array.from({ length: wall.n }, (_, i) => f.open(i));
    if (!open.some(Boolean)) continue;
    const floors = Math.floor((high + .9 - SHOPS) / STOREY);
    overShops(f, open, floors); rafters(f);
    f.box([0, f.l], [SHOPS - .1, SHOPS + .08], [0, .1], WALLS[house.tint]);
    for (let row = 0; row < floors; row++) open.forEach((o, i) => { const kind = f.dice(i, row); if (o && kind >= .25) dressWindow(f, i, row, kind); });
  }
}

const span = (ring, k) => { const all = ring.map(p => p[k]); return [Math.min(...all), Math.max(...all)]; };
/** Are two outlines less than two metres apart? Their boxes tell. */
const near = (r, q) => [0, 1].every(k => { const [a, b] = span(r, k), [c, d] = span(q, k); return a < d + 2 && c < b + 2; });

/** Keeps the fronts round the rider. */
export class Fronts {
  cells = new Map(); made = new Map(); group = new THREE.Group();
  constructor(houses, world, material) {
    Object.assign(this, { world, material });
    for (const h of houses) {
      const [x, z] = h.ring[0], k = Math.floor(x / CELL) + '_' + Math.floor(z / CELL);
      if (!this.cells.has(k)) this.cells.set(k, { k, x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, houses: [] });
      this.cells.get(k).houses.push(h);
    }
  }
  /** Lets go of what is far, and builds the nearest `most` cells that are missing. */
  update({ x, z }, most = 1) {
    const far = c => Math.hypot(c.x - x, c.z - z);
    for (const [k, mesh] of this.made) if (far(this.cells.get(k)) > KEEP) { this.made.delete(k); if (mesh) { this.group.remove(mesh); mesh.geometry.dispose(); } }
    const wanted = [], i = Math.floor(x / CELL), j = Math.floor(z / CELL), n = Math.ceil(NEAR / CELL);
    for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) { const c = this.cells.get(a + '_' + b); if (c && !this.made.has(c.k) && far(c) < NEAR) wanted.push(c); }
    for (const c of wanted.sort((a, b) => far(a) - far(b)).slice(0, most)) this.raise(c);
  }
  /** The outlines of the houses in a cell and next to it. */
  #around({ x, z }) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), rings = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const h of this.cells.get(a + '_' + b)?.houses ?? []) rings.push(h.ring);
    return rings;
  }
  raise(cell) {
    const part = new Part(), tools = { mesh: new Mesher(), part, solid: this.world.solid }, rings = this.#around(cell);
    for (const h of cell.houses) fit(h, { ...tools, around: rings.filter(r => r !== h.ring && near(r, h.ring)) });
    const mesh = part.count ? part.mesh(this.material) : null;
    this.made.set(cell.k, mesh);
    if (mesh) this.group.add(mesh);
  }
}

import { PIT } from './plan.js';
import { pair } from './light.js';
import { field } from './cladding.js';
import { bench, bin, fire } from './fittings.js';
/* A platform with a band of color over jointed panels, the usual kind. For the others see platforms.js. `c` is the station, see station.js. */
const D = [1, -1];
export function drawDecks(c) { for (const d of D) new Deck(c, d).draw(); }
class Deck {
  /** d: which side of the tracks. */
  constructor(c, d) { const { half, edge, wall, bay, bays, lamp, line } = c.p; Object.assign(this, c, { half, edge, wall, bay, bays, lamp, line, d, inn: [0, 1, 0], up: [0, 9, d * 5] }); }
  z(v) { return this.d * v; }
  /** A bar along the platform, between two distances from the tracks. */
  bar(mat, x0, y0, a, x1, y1, b, o) { const [z0, z1] = pair(this.z(a), this.z(b)); this.K.block(mat, x0, y0, z0, x1, y1, z1, o); }
  /** An upright strip over the whole length, seen from the tracks. */
  face(mat, y, z, high, o) { this.K.sheet(mat, [-this.half, y, this.z(z)], [2 * this.half, 0, 0], [0, high, 0], { to: this.inn, ...o }); }
  draw() {
    this.K.under(this.rows, .13); this.floor(); this.wallPanels();
    if (this.tiles) { this.ledge(); this.slimPilasters(); } else if (!this.spec.clad) this.pilasters();
    this.overhead(); this.lights();
  }
  /** Floor between two distances from the tracks, its pattern laid in tx by tz metres. */
  strip(mat, a, b, tx, tz, x0 = -this.half, x1 = this.half) { this.K.sheet(mat, [x0, 0, this.z(a)], [x1 - x0, 0, 0], [0, 0, this.z(b - a)], { to: this.up, uv: [x0 / tx, a / tz, x1 / tx, b / tz] }); }
  floor() {
    const { M, spec, edge, wall, half, tiles, line, d } = this, size = tiles?.size, G = edge + 1.8, N = edge + 1.35;
    const [w, deep] = spec.floor.laid ? field(spec.floor.laid, 1.2) : tiles ? [7.6 * size, 4 * size] : spec.floor.map ? [Math.sqrt(3) * spec.cube, 3 * spec.cube] : [1.2, 1.2];
    const mat = spec.mat && line.ways[spec.mat.way] && (d > 0 ? 0 : 1) === spec.mat.way ? spec.mat : null;
    if (tiles) { const k = edge + 2 * size; this.strip(M.edge, edge - .06, k, 2 * size, 2 * size + .06); this.strip(M.floor, k, G, w, deep); }
    else this.strip(M.edge, edge - .06, edge + .34, .5, .4);
    if (!tiles && mat) {
      this.strip(M.tread, edge + .34, N, .5, .5, mat.from, mat.to); this.strip(M.floor, N, G, w, deep, mat.from, mat.to);
      for (const [a, b] of [[-half, mat.from], [mat.to, half]]) this.strip(M.floor, edge + .34, G, w, deep, a, b);
    } else if (!tiles) this.strip(M.floor, edge + .34, G, w, deep);
    this.strip(M.grooves, G, G + .5, tiles ? size : .4, .5); this.strip(M.floor, G + .5, wall, w, deep);
    this.face(M.low, -.16, edge - .06, .16, { color: '#a7a392' }); this.face(M.low, -PIT - .2, edge, PIT + .04, { color: '#57534b' });
  }
  /** Panels, and over them the band with the station's name. */
  wallPanels() {
    const { K, M, spec, half, wall, bay, bays, high, inn, d } = this;
    for (let i = 0; i < bays; i++) {
      const x = -half + i * bay, R = d > 0 ? [x + bay, -bay] : [x, bay]; // reading direction of whoever faces the wall
      if (spec.clad) K.sheet(M.other && i % 4 === 2 ? M.other : M.wall, [R[0], 0, this.z(wall)], [R[1], 0, 0], [0, high, this.z(-spec.clad.slope)], { to: inn, step: .7 }); else if (spec.seams) K.patch(M.wall, (u, v) => [R[0] + R[1] * u, high * v, this.z(wall - .38 * v * v)], 5, 8, { to: [x, 1, 0] }); else K.sheet(M.wall, [R[0], 0, this.z(wall)], [R[1], 0, 0], [0, high, this.z(-.32)], { to: inn, step: .7 });
      K.sheet(M.bands[d > 0 ? 0 : 1], [R[0], high, this.z(wall - .4)], [R[1], 0, 0], [0, .56, this.z(-.2)], { to: inn, uv: [i % 3 / 3, 0, i % 3 / 3 + 1 / 3, 1] });
    }
  }
  /** Where the pilaster before bay i begins and ends. */
  pilaster(i, w) { const c = -this.half + i * this.bay; return [Math.max(-this.half, c - w), Math.min(this.half, c + w)]; }
  /** A ledge of tiles to sit on. */
  ledge() {
    const { K, M, half, wall, tiles, up } = this, f = wall - .5, n = 2 * half / tiles.size;
    this.face(M.relief, .1, f, .34, { uv: [0, 0, n / 4, .25] }); K.sheet(M.relief, [-half, .44, this.z(f)], [2 * half, 0, 0], [0, 0, this.z(.5)], { to: up, uv: [0, 0, n / 4, .25] }); this.face(M.plain, 0, f + .05, .1, { color: '#111213' });
  }
  /** Slim pilasters of the same tiles. */
  slimPilasters() {
    const { K, M, high, inn, bays } = this, g = this.wall - .42;
    for (let i = 0; i <= bays; i++) {
      const [x0, x1] = this.pilaster(i, .16); K.sheet(M.relief, [x0, .44, this.z(g)], [x1 - x0, 0, 0], [0, high - .44, 0], { to: inn, uv: [0, 0, .25, 1.375], step: .5 });
      for (const [q, s] of [[x0, 1], [x1, -1]]) K.sheet(M.relief, [q, .44, this.z(g)], [0, 0, this.z(.42)], [0, high - .44, 0], { to: [q - s * 9, 1, this.z(g)], uv: [0, 0, .33, 1.375], step: .5 });
    }
  }
  /** A pilaster between two bays, jointed like the wall. */
  pilasters() {
    const { K, M, spec, high, inn, bays } = this, f = this.wall - .42, cut = .035;
    for (let i = 0; i <= bays; i++) {
      const [x0, x1] = this.pilaster(i, .27), sides = [[x0, 1], [x1, -1]], look = { color: spec.pillar, step: .5 }, front = [x1 - x0 - 2 * cut, 0, 0];
      K.sheet(M.plain, [x0 + cut, 0, this.z(f)], front, [0, high, 0], { to: inn, ...look });
      for (const [q, s] of sides) { K.sheet(M.plain, [q, 0, this.z(f + cut)], [s * cut, 0, this.z(-cut)], [0, high, 0], { to: [q - s * .5, 1, 0], ...look }); K.sheet(M.plain, [q, 0, this.z(f + cut)], [0, 0, this.z(.42)], [0, high, 0], { to: [q - s * 9, 1, this.z(f)], ...look }); }
      for (const y of spec.joints) { K.sheet(M.plain, [x0 + cut, y - .011, this.z(f - .001)], front, [0, .022, 0], { to: inn, color: '#1d1e20' }); for (const [q, s] of sides) K.sheet(M.plain, [q - s * .001, y - .011, this.z(f + cut)], [0, 0, this.z(.42)], [0, .022, 0], { to: [q - s * 9, 1, this.z(f)], color: '#1d1e20' }); }
    }
  }
  /** What lies over the band, and the beam with the tubes. */
  overhead() {
    const { K, M, half, wall, high, lamp, beam } = this;
    K.sheet(M.plain, [-half, high, this.z(wall)], [2 * half, 0, 0], [0, 0, this.z(-.42)], { to: [0, -9, 0], color: '#1a1b1c' });
    this.face(M.plain, high + .56, wall - .6, .36, { color: '#141414' }); K.sheet(M.plain, [-half, 2.98, this.z(wall - .6)], [2 * half, 0, 0], [0, 0, this.z(-1.1)], { to: [0, -9, this.z(wall)], color: '#2a251d' });
    this.bar(M.plain, -half, 2.72, lamp - .3, half, 3.02, lamp - .12, { color: beam, step: 3 });
  }
  lights() {
    const { K, M, half, wall, bay, lamp } = this, tube = (y, z0, x, r, color, Y = y) => K.tube(M.plain, [[x[0], y, this.z(z0)], [x[1], Y, this.z(z0)]], r, { sides: 5, color });
    for (let x = -half + .1; x < half - 1; x += 1.6) this.bar(M.glow, x, 2.69, lamp - .1, Math.min(half, x + 1.54), 2.73, lamp + .1, { glow: .8, step: 9, skip: '+y' });
    this.bar(M.plain, -half, 2.73, lamp - .13, half, 2.84, lamp + .13, { color: '#3d3f41', step: 3 }); for (const [o, y] of [[-.34, 2.93], [-.34, 2.86], [.2, 2.92]]) tube(y, lamp + o, [-half, half], .022, '#1c1d1e');
    for (let x = -half + 7; x < half; x += 14.7) { this.bar(M.plain, x - .11, 2.5, lamp + .22, x + .11, 2.66, lamp + .42, { color: '#c9ccca' }); tube(2.66, lamp + .32, [x, x], .015, '#55585a', 2.98); } // loudspeakers
    for (let x = -half + 2.45; x < half; x += bay) this.bar(M.plain, x - .03, 2.8, lamp - .2, x + .03, 2.86, wall - .6, { color: '#2b2a28', step: 9 });
  }
}
// ---- what stands along the wall: benches, bins, fire boxes, maps, the lift
/** A sheet of the signs, read by whoever faces the wall. */
const sign = ({ K, M, S }, d, key, [x, y, z], w, h, o) => K.sheet(M.signs, [x, y, z], [-d * w, 0, 0], [0, h, 0], { uv: S.at[key], ...o });
/** A low bench of one piece along the wall. */
const slab = ({ K, M, p: { wall }, spec }, x, d) => { const [a, b] = pair(d * (wall - .5), d * wall), [e, f] = pair(d * (wall - .42), d * wall); K.block(M.plain, x - 1.2, .34, a, x + 1.2, .45, b, { color: spec.bench, step: .5 }); K.block(M.plain, x - 1.15, 0, e, x + 1.15, .34, f, { color: '#3a3b3c', skip: '-y+y', step: .7 }); };
const THINGS = {
  bench(c, x, d) { if (c.spec.slab) slab(c, x, d); else if (!c.tiles) bench(c.K, c.M, x, d * (c.p.wall - .14), d, c.spec.bench); },
  bin(c, x, d) {
    const { K, M, p, tiles } = c, f = p.wall - (tiles ? .54 : .3), [a, b] = pair(d * f, d * (f + .06)); K.block(M.plain, x - .24, 0, a, x + .24, 1.28, b, { color: '#1f6b3f' });
    sign(c, d, 'bin', [x + d * .46 / 2, .02, d * (f - .003)], .46, 1.24, { to: [x, 1, 0], glow: 0, step: .6 }); bin(K, M, x, d * f, d);
  },
  fire(c, x, d) { fire(c.K, c.M, x, 1.0, d * (c.p.wall - (c.spec.clad ? .02 + c.spec.clad.slope * .7 : .42)), d, c.S.at.fire); },
  way(c, x, d) { sign(c, d, (x > 0) === (d > 0) ? 'wayL' : 'wayR', [x + d * .5 / 2, 1.72, d * (c.p.wall - (c.spec.clad ? .02 + c.spec.clad.slope : .34))], .5, .25, { to: [x, 1, 0], glow: .9, step: .6 }); },
  maps(c, x, d) {
    const { K, M, p } = c, w = p.bay / 2 - .16, f = p.wall - .56, to = [x, 1, 0], [a, b] = pair(d * f, d * p.wall), [g, h] = pair(d * (f - .06), d * f);
    K.block(M.plain, x - w, 0, a, x + w, 2.1, b, { color: '#e4e6e4', skip: '-y+y' + (d > 0 ? '+z' : '-z'), step: .6 }); K.block(M.glow, x - w, 2.02, g, x + w, 2.09, h, { glow: 1, step: 9 });
    for (const [key, at] of [['net', -.62], ['near', .62]]) sign(c, d, key, [x + d * (at + .58), 1.05, d * (f - .004)], 1.16, .9, { to, glow: 1 });
    K.sheet(M.plain, [x - w, .95, d * (f - .003)], [2 * w, 0, 0], [0, .02, 0], { to, color: '#3c4748' }); sign(c, d, 'totem', [x - d * 1.28 + d * .11, .1, d * (f - .005)], .22, 1.9, { to });
  },
  lift(c, x, d) {
    const { K, M, S, spec, p: { wall } } = c, [a, b] = pair(d * (wall - 1.45), d * wall), [g, h] = pair(d * (wall - 1.62), d * (wall - 1.4)), t = x + 1.86;
    K.block(M.plain, x - 1.7, 0, a, x + 1.7, 2.62, b, { color: spec.shaft ?? '#eceded', skip: '-y' + (d > 0 ? '+z' : '-z'), step: .7 });
    for (const [key, at] of [['net', -.82], ['near', .82]]) sign(c, d, key, [x + at + d * .76, 1.05, d * (wall - 1.47)], 1.52, 1.08, { to: [x, 1, 0] });
    K.block(M.plain, t - .12, 0, g, t + .12, 2.62, h, { color: '#e0c000', skip: '-y' }); sign(c, d, 'totem', [t + d * .12, 0, d * (wall - 1.63)], .24, 2.6, { to: [t, 1, 0] });
    K.sheet(M.signs, [x - 1.71, 0, d * (wall - .72) + .62], [0, 0, -1.24], [0, 2.15, 0], { to: [x - 9, 1, d * wall], uv: S.at.doors });
  }
};
export function drawThings(c) { for (const { kind, x, d } of c.p.things) if (Object.hasOwn(THINGS, kind)) THINGS[kind](c, x, d); }

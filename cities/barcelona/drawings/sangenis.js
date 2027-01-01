import { Sheet, THREE, Work, box, hash, rod } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/once.js';
import { H } from '../../../src/shared/land.js';
import { STAIRS, at, rise, steps, taken } from './sangenisPlan.js';
import { beam } from './seafront.js';
/* What stands on the wall of Carrer de Josep Sangenís: the stairs in front of it, the oleanders on top and the ivy that hangs down. The wall itself
   is built with those of the harbor (river.js). After photographs. */
const BRICK = '#6e4335', CAP = '#7d5040', TREAD = '#8c7a6c';
function paintBrick() { const s = new Sheet(6, 6, 90); s.stone(BRICK, .28, .075, 'rgba(34,20,16,.55)', 0, 0, 6, 6, .12).stains(22, .09); return s; }
export const brick = once(paintBrick);
/** Beside the stairs every other course stands out. */
function paintRibbed() { const s = new Sheet(6, 6, 90); s.stone(BRICK, .28, .075, 'rgba(34,20,16,.4)', 0, 0, 6, 6, .1); for (let y = 0; y < 6; y += .15) s.r(0, y, 6, .05, 'rgba(18,10,8,.5)').r(0, y + .125, 6, .025, 'rgba(226,178,150,.22)'); return s.stains(14, .07); }
const ribbed = once(paintRibbed);
const HALF = STAIRS.w / 2, THICK = .3;

function flight(w, from, to, n) {
  for (let i = 0; i < n; i++) { const d = from + (to - from) * i / n, l = (to - from) / n, y = rise(d + l * .999) + (rise(d) - rise(to)) / n, [x, z] = at(0, d + l / 2); w.put({ x, z, yaw: STAIRS.yaw }, [box(STAIRS.w, .6, l, 0, y - .3, 0, TREAD), box(STAIRS.w, .03, .04, 0, y - .015, l / 2, '#a69584')]); }
}
/** The parapet on the street's side, sloping with the steps. */
function parapet(w, solid) {
  const top = d => rise(d) + .85, face = (a, side) => {
    const P = [0, STAIRS.head, ...STAIRS.rest, STAIRS.foot]; for (let i = 1; i < P.length; i++) { const q = P.slice(i - 1, i + 1), p = q.map(d => at(a, d)), low = p.map(c => H(...c, true) - .4), high = q.map(top), n = [Math.cos(STAIRS.yaw) * side, 0, -Math.sin(STAIRS.yaw) * side];
      w.tri(ribbed(), [[p[0][0], low[0], p[0][1]], [p[1][0], low[1], p[1][1]], [p[1][0], high[1], p[1][1]], [p[0][0], high[0], p[0][1]]], [[q[0] / 6, 0], [q[1] / 6, 0], [q[1] / 6, (high[1] - low[1]) / 6], [q[0] / 6, (high[0] - low[0]) / 6]], n);
      if (side < 0) { const m = p.map((c, k) => at(-HALF - THICK / 2, q[k])); w.solid.push(beam([m[0][0], high[0], m[0][1]], [m[1][0], high[1], m[1][1]], THICK + .06, .08, CAP)); solid.push(Object.assign([...m[0], ...m[1]], { lo: Math.min(...low), hi: Math.max(...high) })); } }
  };
  face(-HALF - THICK, -1); face(-HALF, 1);
  const [x, z] = at(-HALF - THICK / 2, STAIRS.foot), y = H(x, z, true); w.put({ x, z, yaw: STAIRS.yaw }, [box(THICK, top(STAIRS.foot) - y + .3, .06, 0, (top(STAIRS.foot) + y - .3) / 2, 0, BRICK)]);
}
/** A low brick edge between the steps and the wall. */
function edge(w) { const P = [0, STAIRS.head, ...STAIRS.rest, STAIRS.foot].map(d => { const [x, z] = at(HALF - .1, d); return [x, rise(d) + .2, z]; }); for (let i = 1; i < P.length; i++) w.add(beam(P[i - 1], P[i], .2, .3, CAP)); }
function handrail(w) { const P = [.2, STAIRS.head, ...STAIRS.rest, STAIRS.foot].map(d => { const [x, z] = at(HALF - .16, d); return [x, rise(d) + .95, z]; }); for (let i = 1; i < P.length; i++) w.add(rod(P[i - 1], P[i], .025, '#c9c9c4')); }

/* The beds on top of the wall, from the stairs to where the wall gets low on either side. */
const BEDS = [[[-973, -4692.4], [-1003.5, -4661]], [[-1013.8, -4650.5], [-1035.4, -4628.1], [-1039.3, -4624.6], [-1047.8, -4617.6], [-1057.5, -4610.4], [-1063.9, -4606.7], [-1070, -4603.7]]];
const shade = (c, k) => new THREE.Color(...c).multiplyScalar(k);
/** Oleanders shoulder to shoulder, leaning out over the wall, and ivy in strands below them. Rows as t.many takes them. */
export function planting(ox = 0, oz = 0) {
  const bushes = [], ivy = []; let n = 0;
  for (const BED of BEDS) for (let i = 1; i < BED.length; i++) { const [a, b] = BED[i - 1], [c, d] = BED[i], l = Math.hypot(c - a, d - b), ux = (c - a) / l, uz = (d - b) / l, turn = Math.atan2(uz, -ux), m = Math.round(l / .6);
    for (let k = 0; k < m; k++, n++) {
      const s = (k + .5) / m * l, x = a + ux * s, z = b + uz * s, top = H(x + uz * .6, z - ux * .6, false), fall = top - H(x - uz * .6, z + ux * .6, true), q = hash(n, 5), e = (q - .5) * .7 + (BED === BEDS[0] ? -.35 : .25), wide = 1.9 + q * .7;
      bushes.push([x + uz * e - ox, top - .5, z - ux * e - oz, hash(n, 6) * 6.3, [wide, 2 + hash(n, 7) * .7, wide], shade([.5, .66, .4], .8 + .4 * hash(n, 8))]);
      if (hash(Math.floor(n / 4), 9) < .35 || fall < 1.4) continue;
      const h = Math.min(fall - .2, .9 + 2.1 * hash(Math.floor(n / 3), 10) + .5 * hash(n, 11));
      for (let y = 0; y < h; y += .28) ivy.push([x - uz * .08 + ux * (hash(n, y, 13) - .5) * .5 - ox, top - y - .5, z + ux * .08 + uz * (hash(n, y, 13) - .5) * .5 - oz, turn, [.62 - .2 * y / h, .55, .34], shade([.34, .5, .26], .75 + .4 * hash(n, y, 12))]);
    } }
  return [bushes, ivy];
}
function street(g, t) { const w = new Work([], 0); flight(w, STAIRS.head, STAIRS.rest[0], 15); flight(w, STAIRS.rest[0], STAIRS.rest[1], 1); flight(w, STAIRS.rest[1], STAIRS.foot, 3); flight(w, 0, STAIRS.head, 1); parapet(w, t.solid); edge(w); handrail(w); w.done(g); const [bushes, ivy] = planting(t.ox, t.oz); t.hedge(bushes); t.climber(ivy); }
export const PIECE = { tiles: new Set(['-3_-12']), street, steps, taken };

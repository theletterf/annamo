import { H } from '../../../src/shared/land.js';
import { frame } from './steps.js';
/* Carrer de Josep Sangenís in el Carmel, two roads with a brick wall between them, and the stairs from one to the other. No graphics here. The
   two grounds are cities/barcelona/tools/split_street.py's. The stairs run down from their head along `d`; `a` < 0 is the side of the street.
   Where they lie is OpenStreetMap's; how the steps are divided up is estimated after photographs. */
export const STAIRS = { x: -1004.6, z: -4658.7, yaw: Math.atan2(-8.6, 8.8), w: 1.7, l: 12.3, head: .5, rest: [8.4, 9.9], foot: 10.9 };
const KERB = .15, LOW = .5;
export const here = (x, z) => { const c = Math.cos(STAIRS.yaw), s = Math.sin(STAIRS.yaw), X = x - STAIRS.x, Z = z - STAIRS.z; return [X * c - Z * s, X * s + Z * c]; };
export const at = (a, d) => { const p = frame(STAIRS, a, d); return [p.x, p.z]; };
/** The heights at the head and at the foot. */
export const ends = () => [H(...at(0, -.6), false) + KERB, H(...at(0, STAIRS.l - .7), true) + KERB];
/** How high the stairs are `d` metres from their head: one flight, a landing, and three steps to the pavement. */
export function rise(d) {
  const { head, rest: [a, b], foot } = STAIRS, [top, low] = ends(), mid = low + LOW, k = (p, q) => Math.min(1, Math.max(0, (d - p) / (q - p)));
  return d < b ? top + (mid - top) * k(head, a) : mid + (low - mid) * k(b, foot);
}
const on = (x, z, m = 0) => { const [a, d] = here(x, z); return Math.abs(a) < STAIRS.w / 2 + m && d > -.3 - m && d < STAIRS.l + m; };
export const steps = (x, z) => x > -1020 && x < -1000 && z > -4664 && z < -4644 && on(x, z) ? rise(here(x, z)[1]) : -Infinity;
/** The wall is open where the stairs come out on top. */
export const way = m => on(...m, .2) && here(...m)[1] < .3;
export const taken = (x, z) => on(x, z, 1);

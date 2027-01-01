import { inside, within } from '../shared/ring.js';
/* The ground plans of one period (world/history-<id>.json, from tools/fetch/fetch_history.py), sorted into squares. */
export const CELL = 200;
export const SURVEYED = 0, SUPPOSED = 1, ROAD = 2, MARBLE = 3;
/** A ring of the file, in metres. */
function unpack(r, [x, z]) {
  const out = new Array(r.length);
  for (let i = 0; i < r.length; i += 2) { x += r[i] / 10; z += r[i + 1] / 10; out[i] = x; out[i + 1] = z; }
  return out;
}
/** `squares`: by their key, `{ x, z, plans, path }`, `x` and `z` being the corner. A plan is `{ place, kind, from, to, drawn, shapes }`, a shape its outline and its holes. */
export function readPlans(d) {
  const squares = new Map();
  const put = plan => {
    const [x, z] = plan.shapes[0][0], i = Math.floor(x / CELL), j = Math.floor(z / CELL), key = i + ',' + j;
    let s = squares.get(key);
    if (!s) squares.set(key, s = { x: i * CELL, z: j * CELL, plans: [] });
    s.plans.push(plan);
  };
  const shape = rings => rings.map(r => unpack(r, d.origin));
  for (const [place, kind, from, to, drawn, shapes] of d.plans) {
    const plan = { place: d.places[place] ?? null, kind: d.kinds[kind], from, to, drawn };
    for (const s of shapes) put({ ...plan, shapes: [shape(s)] });
  }
  for (const s of d.marble ?? []) put({ place: null, kind: '', drawn: MARBLE, shapes: [shape(s)] });
  return { places: d.places, squares };
}
/** What of a period one stands on: a place with a name, else a find by its kind, else null. */
export function standingOn({ places, squares }, x, z) {
  // where one lies within another, the smaller one is meant
  let best = null, size = Infinity;
  for (const p of places) if (p.hull && inside(p.hull, x, z)) { const m = span(p); if (m < size) { best = p; size = m; } }
  if (best) return best;
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const q of squares.get(a + ',' + b)?.plans ?? []) {
    if (q.drawn !== MARBLE && q.shapes.some(rings => within(rings, x, z))) { if (q.place) return q.place; best ??= q; }
  }
  return best;
}
const span = p => { let m = 0; for (let i = 0; i < p.hull.length; i += 2) m = Math.max(m, Math.hypot(p.hull[i] - p.x, p.hull[i + 1] - p.z)); return m; };
const year = y => y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : `${y}`;
const THIS_DAY = 2000; // the survey ends what still stands in one of the last years
/** The years of a place or a find, in words. */
export function dates({ from, to }) {
  if (from === undefined) return 'Roman, no closer date';
  if (to > THIS_DAY) return `${year(from)} to today`;
  return from === to ? year(from) : from < 0 && to < 0 ? `${-from} to ${-to} BC` : from > 0 && to < 1000 ? `AD ${from} to ${to}` : `${year(from)} to ${year(to)}`;
}
/** How far the drawing of a place can be trusted. */
export const basis = p => p.sure && p.guess ? 'part surveyed, part supposed' : p.sure ? 'surveyed' : p.guess ? 'supposed' : 'a road';

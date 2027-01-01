/* House fronts read by eye from street photographs: which openings they have, where their balconies are, their color and
   what stands out on them. The city's fronts.json holds, tile by tile, one front a line:
   [house, x0, z0, x1, z1, top, lowered, floors, bays, openings, balconies, color, flags, glazed]
   x0..z1: the front from its left end to its right as seen from the street, in decimetres.
   top: how high it reaches, and lowered: by how much the house is lower than the map has it, both in decimetres.
   floors over the ground floor, and bays side by side. openings: a code as in tools/world/facades.md.
   balconies: one word a floor from the top down, parted by "/", one letter a bay. "." none; i iron, c continuous iron,
   s solid, r rail or glass, u balusters. Capitals side by side are one long balcony.
   flags: b brick, s stone; h moulding over the windows, c along the floors, q stone corners, k slab edges, P piers;
   B balustrade, G gable, A mansard on top. glazed: the bays with a glazed column. */
let DATA = null;
export const setFronts = d => { DATA = d; };
/** The fronts of one tile, by house. */
export function frontsOf(i, j) {
  const o = new Map();
  for (const [b, x0, z0, x1, z1, top, drop, floors, bays, open, rows, color, flags, glazed] of DATA?.[i + '_' + j] ?? []) {
    if (!o.has(b)) o.set(b, []);
    o.get(b).push({ x0: x0 / 10, z0: z0 / 10, x1: x1 / 10, z1: z1 / 10, L: Math.hypot(x1 - x0, z1 - z0) / 10,
      top: top / 10, drop: drop / 10, floors, bays, open, rows: rows.split('/'), color, flags, glazed });
  }
  return o.size ? o : null;
}
/** The front on a wall from (ax, az), its left end, to (bx, bz), with the part of it that the wall shows, or null.
    A wall may reach 40 cm past its front. */
export function onFront(list, ax, az, bx, bz) {
  let best = null, most = .3; // metres shared; less is a neighbour's corner
  for (const f of list) {
    const ex = (f.x1 - f.x0) / f.L, ez = (f.z1 - f.z0) / f.L;
    const along = (x, z) => (x - f.x0) * ex + (z - f.z0) * ez, off = (x, z) => Math.abs((x - f.x0) * ez - (z - f.z0) * ex);
    const a = along(ax, az), b = along(bx, bz);
    if (b <= a || a <= -.4 || b >= f.L + .4 || off(ax, az) >= .7 || off(bx, bz) >= .7) continue;
    const u0 = Math.max(0, a / f.L), u1 = Math.min(1, b / f.L);
    if ((u1 - u0) * f.L > most) { most = (u1 - u0) * f.L; best = { f, u0, u1 }; }
  }
  return best;
}
const STUFF = { b: 1, s: 2 }, CROWN = { B: 'b', G: 'g', A: 'm' };
/** How a house with a read front looks, over what `look` would have been without it. */
export function lookOf(look, f, color) {
  const flag = table => [...f.flags].map(c => table[c]).find(v => v !== undefined);
  return { ...look, open: f.open, col: color, known: true, old: !f.flags.includes('k') && !'gWw'.includes(f.open),
    stuff: flag(STUFF) ?? 0, crown: flag(CROWN) ?? 'f', trib: f.glazed.length ? 99 : 0 };
}
/** The bays of a front that a wall shows: the first, and how many. */
export function baysOf({ f, u0, u1 }) {
  const count = Math.max(1, Math.min(f.bays, Math.round((u1 - u0) * f.bays)));
  return { first: Math.max(0, Math.min(f.bays - count, Math.round(u0 * f.bays))), count };
}
const KIND = { I: 'c', C: 'c', S: 'S', R: 'r', U: 'u', i: 'i', c: 'c', s: 's', r: 'r', u: 'u' };
/** The balconies of one floor, as [first bay, past the last, kind, share of the depth]. */
function spans(row) {
  const out = [];
  for (let j = 0; j < row.length; j++) {
    const c = row[j];
    if (!KIND[c]) continue;
    const last = out.at(-1);
    if (c !== c.toLowerCase() && last && last[1] === j && row[j - 1] === c) last[1]++; else out.push([j, j + 1, KIND[c], 1]);
  }
  return out;
}
/** Which floor of the photograph floor `f` of `floors` is, counted from its top. A house with more floors than were seen repeats those between. */
export function rowOf(seen, f, floors) {
  if (f === 0) return seen - 1;
  if (f === floors - 1) return 0;
  return Math.max(0, Math.min(seen - 1, Math.round((floors - 1 - f) * (seen - 1) / (floors - 1))));
}
/** What compose() in fronts.js would plan, for the `count` bays from `first` of a read front. `doors`: what an opening is where one steps out. */
export function planOf(f, first, count, floors, doors) {
  const balconies = [], rects = [], door = doors?.[f.open] ?? ('wsRP'.includes(f.open) ? 'd' : f.open);
  for (let n = 0; n < floors; n++) {
    const list = spans(f.rows[rowOf(f.rows.length, n, floors)].slice(first, first + count));
    balconies.push(list);
    const opening = j => list.some(([a, e]) => j >= a && j < e) ? door : f.open;
    for (let a = 0, e = 1; e <= count; e++) if (e === count || opening(e) !== opening(a)) { rects.push([a, e, n, n + 1, opening(a)]); a = e; }
  }
  const has = c => f.flags.includes(c);
  return { rects, balconies, glazed: f.glazed.map(j => j - first).filter(j => j >= 0 && j < count), heads: Array(floors).fill(has('h')),
    courses: has('c'), quoins: has('q'), slabs: has('k'), piers: has('P') ? Array.from({ length: count + 1 }, (_, j) => j) : [], canvas: null };
}

import { streetEdges } from './edges.js';
import { lampField } from './lamps.js';
import { laneWear } from './wear.js';
import { drawShelter } from './roadFields.js';
import { tileBotany } from '../nature/nature.js';
import { masked } from '../render/tileMask.js';
import { gutterIndex } from './gutters.js';
import { THREE } from '../shared/util.js';
import { soilAt, brine } from '../buildings/far.js';
import { basinsAt, level, offshore, panOf } from '../nature/water.js';
import { levelAt, river } from '../shared/river.js';
import { H, TILE, Drape } from '../shared/land.js';
import { area, within } from '../shared/ring.js';
import { F, SIDE, fill } from './pavement.js';
import { grounds, spread } from './groundMaterials.js';
import { layKerbs, layQuays } from './kerbs.js';
import { RoadPaint } from './roadPaint.js';
import { portGround, portTile } from './portGround.js';
export { F, SIDE };
export { grassMaterial, soak } from './groundMaterials.js';
/* Streets, pavements, parks and water, one tile at a time. Kerbs and paint have files of their own. */
const KIND = { setts: 'setts', settsup: 'settsup', grass: 'grass', garden: 'grass', park: 'grass', flowerbed: 'grass', meadow: 'grass', forest: 'grass', scrub: 'grass', cemetery: 'grass', grave_yard: 'grass', pitch: 'hard', court: 'court', hard: 'hard', padel: 'padel', turf: 'turf', playground: 'play', beach: 'beach', pavers: 'pavers', smooth: 'smooth', band: 'band', bed: 'bed', earth: 'earth', boards: 'boards', gravel: 'gravel', rubberred: 'rubberred', rubbergreen: 'rubbergreen' }, LIFT = { setts: .006, settsup: .146, pavers: .145, smooth: .145, band: .149, bed: .16, earth: .147, boards: .15, gravel: .155, rubberred: .186, rubbergreen: .186, beach: .17, sand: .15, grass: .17, court: .18, hard: .18, padel: .18, turf: .18, play: .18, water: .2 };
/** These lie in the light of the street lamps too. */
const LIT = new Set(['beach', 'slab', 'pavers', 'smooth', 'band', 'earth', 'boards', 'setts', 'settsup']);

function shelterField(tile) {
  const size = 256;
  const data = drawShelter(tile.W.trees ?? [], tile.W.things?.bus ?? [], tileBotany(tile.i, tile.j), tile.seed, size);
  return masked(tile, data, size, 'uShelter', 'uShOrigin');
}
/** A flat list of an outline as points. `way` -1 turns it over, for shapes that are laid down afterwards. */
const points = (r, way = 1) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], way * r[i + 1])); return o; };
/** A drape over several outlines, or over the whole tile where there are none. */
function draped(t, outlines, lift) {
  const d = new Drape(t.ox, t.oz);
  if (outlines) for (const p of outlines) d.poly(p, lift); else d.square(lift);
  return d;
}

/* Ponds, fountains and pools. Each stands level in its rim; one on a slope too steep for that lies along the ground. */
/** Adds one that lies along the ground. */
function pondOnSlope(t, rings, d) {
  const s = new Drape(t.ox, t.oz), k = d.p.length / 3; s.poly(rings, LIFT.water);
  for (const v of s.p) d.p.push(v);
  for (let i = 0; i < s.p.length; i += 3) d.n.push(0, 1, 0);
  for (const v of s.i) d.i.push(v + k);
}
/** Adds a level one. */
function pondInRim(rings, y, d) {
  const [o, ...holes] = rings.map(r => points(r)), all = [o, ...holes].flat(), k = d.p.length / 3;
  for (const v of all) { d.p.push(v.x, y, v.y); d.n.push(0, 1, 0); }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o, holes)) {
    const [A, B, C] = [all[a], all[b], all[c]], up = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0;
    d.i.push(k + a, k + (up ? b : c), k + (up ? c : b));
  }
}
function* fillPonds(t, ponds) {
  const by = {}, h = (x, z) => H(x + t.ox, z + t.oz); t.pans = [];
  for (const [rings, kind] of ponds) {
    const o = rings[0], y = level(o, h), d = by[kind] ??= { p: [], n: [], i: [] };
    t.pans.push([rings, y ?? h(o[0], o[1]) + LIFT.water]);
    if (y === null) pondOnSlope(t, rings, d); else pondInRim(rings, y, d);
  }
  yield;
  for (const [kind, d] of Object.entries(by)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(d.n), 3)); g.setIndex(d.i);
    spread(t, g, panOf(kind));
  }
}

/** A river: gravel along its banks and under it, and the water over that, falling with the river. It knows at every corner how deep it is. */
function* flow(t, at, gravel) {
  if (river.bank[at]) { spread(t, draped(t, river.bank[at], .19).geo(), gravel); yield; }
  const bank = draped(t, river.water[at], .19);
  const n = bank.p.length / 3, deep = new Float32Array(n), up = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const y = levelAt(bank.p[i * 3] + t.ox, bank.p[i * 3 + 2] + t.oz); deep[i] = y - bank.p[i * 3 + 1]; bank.p[i * 3 + 1] = y; up[i * 3 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bank.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3)); g.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); g.setIndex(bank.i);
  spread(t, g, panOf('river')); yield;
}
/** The bed under a tile that is partly sea, and the harbour's water over it. */
function* seabed(t, harbour) {
  const bed = draped(t, t.W.cut?.[1], -.3);
  for (let i = 0; i < bed.p.length; i += 3) if (offshore(bed.p[i] + t.ox, bed.p[i + 2] + t.oz) > -4) bed.p[i + 1] = Math.min(bed.p[i + 1], -1); // heights are measured far apart: beside a quay those of the land reach out over the water
  if (harbour.length) {
    const wet = (x, z) => harbour.some(([p]) => within(p, x, z)), near = [0, -17, 17];
    for (let i = 0; i < bed.p.length; i += 3) { const x = bed.p[i], z = bed.p[i + 2]; if (near.some(a => near.some(b => wet(x + a, z + b)))) bed.p[i + 1] = -1; }
    yield;
    // in the port the wide sea, which lies under it all, shows as it is: a pane over it would stand out in paler patches
    for (const [p] of portTile(t.i, t.j) ? [] : harbour) spread(t, new THREE.ShapeGeometry(new THREE.Shape(points(p[0], -1)), 1).rotateX(-Math.PI / 2).translate(0, .32, 0), brine);
  }
  spread(t, bed.geo(), soilAt(t.ox + TILE / 2, t.oz + TILE / 2)); yield;
}
/** Earth far down under a tile's roads: a crack between two of them shows it, and not the sea that lies under everything. */
function* underlay(t) {
  const v = t.W.road?.v;
  if (!v?.length) return;
  let low = 0; for (let i = 0; i < v.length; i += 3) low = Math.min(low, v[i + 2] / 100 - H(t.ox + v[i] / 100, t.oz + v[i + 1] / 100));
  spread(t, draped(t, null, low - 2).geo(), soilAt(t.ox + TILE / 2, t.oz + TILE / 2)); yield;
}
/** The pavements, a few at a time. */
function* pavements(t) {
  const d = new Drape(t.ox, t.oz); let n = 0;
  for (const p of t.W.raised) { d.poly(p, .14); if (d.p.length > n + 4000) { n = d.p.length; yield; } }
  return d;
}
/** The same as a worker has prepared them. */
function ready({ positions, normals, indices }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normals, 4, true)); g.setIndex(new THREE.BufferAttribute(indices, 1));
  return { i: indices, geo: () => g };
}
/** Parks, squares, courts and beaches: one mesh for each kind of ground. */
function* greens(t, show) {
  const soft = {};
  for (const [c, p] of t.W.green) { const k = KIND[c] ?? 'sand'; (soft[k] ??= new Drape(t.ox, t.oz)).poly(p, LIFT[k]); yield; }
  for (const [k, d] of Object.entries(soft)) { show(d, k); yield; }
}

export function* pave(t, high, prepared) {
  const kit = grounds(), { W } = t;
  t.lit = lampField(t, prepared?.lights); yield;
  const worn = laneWear(t, high, prepared?.tracks), shelter = shelterField(t); yield;
  /** A material with all that the street does to it. */
  const dressed = k => k === 'street' ? t.lit(shelter(worn(kit[k]))) : k === 'pave' ? t.lit(shelter(kit[k])) : LIT.has(k) ? t.lit(kit[k]) : kit[k];
  const port = portGround(t.i, t.j, TILE);
  const show = (d, k) => { if (d.i.length) spread(t, d.geo(), k === 'pave' && port ? port : dressed(k)); };
  t.mask = prepared?.mask ?? new Uint8Array(SIDE * SIDE);
  if (!prepared) for (const p of W.raised) { fill(t.mask, p); yield; }
  const kinds = basinsAt(t.i, t.j).k; // what each pond is, where the city knows it
  const at = t.i + '_' + t.j, gone = river.ponds[at] ?? []; // the river's own ground takes the place of these
  const harbour = W.floor ? W.pond.filter(([p, y], i) => !gone.includes(i) && (kinds ? kinds[i] === 3 : y < 10 && Math.abs(area(p[0])) > 400)) : []; // as against a pond in a park

  show(draped(t, W.cut?.[0] ?? W.floor, 0), 'street'); yield;
  if (W.floor) yield* seabed(t, harbour);
  yield* underlay(t);
  if (!prepared) show(yield* pavements(t), 'pave'); else if (prepared.positions) show(ready(prepared), 'pave');
  prepared = null; yield;
  yield* greens(t, show);
  if (W.slabs) { show(draped(t, W.slabs, .143), 'slab'); yield; }
  yield* fillPonds(t, W.pond.map(([p], i) => [p, kinds?.[i] ?? 0]).filter(([p], i) => !harbour.some(q => q[0] === p) && !gone.includes(i)));
  if (river.water[at]) yield* flow(t, at, kit.shingle);
  if (river.paths[at]) { show(draped(t, river.paths[at], .185), 'smooth'); yield; }

  const edges = streetEdges(t, (x, z) => H(x + t.ox, z + t.oz)), gutters = gutterIndex();
  layKerbs(t, edges, gutters); yield;
  if (W.floor) { layQuays(t, LIFT.beach); yield; }
  edges.finish(); yield;
  yield* new RoadPaint(t).lay(gutters, m => t.lit(worn(m)));
}

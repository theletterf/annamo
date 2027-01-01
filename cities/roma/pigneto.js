/* What is drawn by hand from Tiburtina to the Tuscolano and Centocelle: the viaducts of the Tangenziale, the station that spans the tracks at Tiburtina,
   the arches of the Aqua Alexandrina and the Aqua Felice, the tombs along the Prenestina and the Casilina. Where things stand, and how high each corner of a
   viaduct lies, comes from the regional map and OpenStreetMap (tools/decks.py); ruins, pillars, fronts and all detail are by eye. */
import { THREE, Sheet, box, drum, rod, tint, flat } from '../../src/landmarks/kit.js';
import { PALE, TRAVERTINE, WATER, all, church, facing, front, gable, once, place, street, tower } from './centro.js';
import { aqueduct, footings, grouped, pierced, ruined, slab, spansOf } from './east.js';
import RIVER from './river.json';
import { trait } from '../../src/shared/hash.js';
import { circle, insidePoints, sidesOf } from '../../src/shared/ring.js';

// ---- viaducts: a slab as the map outlines it, a wall along its edge, pillars under it
const CONCRETE = '#b3aea3', SHADE = '#8d897f', THICK = 1.4, RAIL = 1;
const corners = l => Array.from({ length: l.length / 3 }, (_, i) => l.slice(i * 3, i * 3 + 3)); // x, z, height above the sea
const DECKS = RIVER.decks.map(l => { const rings = l.map(corners), [x, z] = rings[0].reduce(([a, b], [c, d], _, { length: n }) => [a + c / n, b + d / n], [0, 0]); return { rings, x, z }; });
const lane = once(() => { const s = new Sheet(16, 16, 24); s.r(0, 0, 16, 16, '#5a5b5c').stains(40, .1); s.tall = true; return s; });
const flatten = r => r.map(([x, z]) => new THREE.Vector2(x, z));
/** The triangles of a deck, each with its three corners. */
const faces = d => d.faces ??= THREE.ShapeUtils.triangulateShape(flatten(d.rings[0]), d.rings.slice(1).map(flatten)).map(f => f.map(i => d.rings.flat()[i]));
/** How high the deck over a point lies, that nearest to `y` where one crosses another. */
function deckAt(x, z, y) {
  let best = y, off = Infinity;
  for (const d of DECKS) for (const [a, b, c] of faces(d)) {
    const k = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]), u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / k, v = ((b[0] - a[0]) * (z - a[1]) - (x - a[0]) * (b[1] - a[1])) / k;
    if (!(u >= 0 && v >= 0 && u + v <= 1)) continue; const h = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]); if (Math.abs(h - y) < off) { off = Math.abs(h - y); best = h; }
  }
  return best;
}
function deck(w, d) {
  const { rings } = d, top = lane(), under = [];
  for (const [a, b, c] of faces(d)) {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0 ? [a, b, c] : [a, c, b];
    w.tri(top, up.map(([x, z, y]) => [x, y, z]), up.map(([x, z]) => [x / 16, z / 16]), [0, 1, 0]);
    under.push(flat([...up].reverse().map(([x, z, y]) => [x, y - THICK, z]), [0, -1, 0], SHADE));
  }
  w.add(...under);
  for (const r of rings) r.forEach(([a, b, h], i) => {
    const [c, d, k] = r[(i + 1) % r.length], L = Math.hypot(c - a, d - b); if (L < .1) return;
    const n = [(d - b) / L, 0, -(c - a) / L], wall = [[a, h - THICK, b], [c, k - THICK, d], [c, k + RAIL, d], [a, h + RAIL, b]];
    if (L > 5 && L < 32 && ends(r, i)) return; // where the road goes on there is no wall
    w.add(flat(wall, n, CONCRETE), flat([...wall].reverse(), n.map(v => -v), CONCRETE));
  });
}
/** Whether a side of an outline is the end of a road: its neighbours turn off squarely, the same way. */
function ends(r, i) {
  const n = r.length, [p, a, b, q] = [-1, 0, 1, 2].map(k => r[(i + k + n) % n]), u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u), turn = (x, y) => (x[0] * y[1] - x[1] * y[0]) / Math.hypot(...x) / Math.hypot(...y) || 0;
  const s = turn([a[0] - p[0], a[1] - p[1]], u), t = turn(u, [q[0] - b[0], q[1] - b[1]]); return l > 5 && s * t > 0 && Math.abs(s) > .8 && Math.abs(t) > .8;
}
const pillar = (w, [x, z, h]) => { const g = street(x, z) - 1, y = Math.min(...[-1.7, 1.7].flatMap(a => [-1.7, 1.7].map(b => deckAt(x + a, z + b, h)))); w.add(box(1.9, y - THICK - g, 1.9, x, (y - THICK + g) / 2, z, CONCRETE), box(3.4, .9, 3.4, x, y - THICK - .45, z, SHADE)); };

// ---- aqueducts: what stands of them is some 7 m high here
const ARCADES = spansOf(RIVER.arcades.map(l => [l, 7.6, 6.4]));

// ---- tombs
const GRASS = '#7d8a55';
/** A round wall of old brick, higher on one side than on the other, with niches inside. */
function drumRuin(w, x, z, r, low, high, turn) {
  const n = 20, y = street(x, z) - .5; for (let i = 0; i < n; i++) {
    const a = turn + (i + .5) / n * Math.PI * 2, L = 2 * r * Math.tan(Math.PI / n) + .3, h = low + (high - low) * (.5 + .5 * Math.cos(a - turn)) ** 1.5 + trait(i, r) * 1.4, F = facing(x + r * Math.cos(a), z + r * Math.sin(a), Math.cos(a), Math.sin(a));
    w.put(F, [pierced([[-L / 2, 0], [L / 2, 0], [L / 2, h - trait(i, 3)], [L * .1, h], [-L / 2, h - trait(i, 7)]], h > 9 && i % 3 === 0 ? [[0, L * .24, h * .8, h * .55]] : [], 2.6, -2.6, i % 2 ? '#a9765a' : '#b17d60')], y);
  }
}
/** A mound of earth over a tomb. */
const mound = (w, x, z, r, h) => { const y = street(x, z) - .6; w.add(tint(new THREE.SphereGeometry(1, 24, 7, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed().scale(r, h, r).translate(x, y, z), GRASS)); };
const HELENA = [6871.5, 3276.5, 13.4], GORDIANI = [7391, 1471, 11.4], HALL = [7223, 1488, 8.6], TORRIONE = [5229, 1831, 18], GRANO = [6969.3, 4787, 21];
function tombs(w) {
  drumRuin(w, ...HELENA, 9, 17, 2.2); // of the mother of Constantine, called Torpignattara for the jars in its vault
  drumRuin(w, ...GORDIANI, 8, 14, .8); drumRuin(w, ...HALL, 4, 12, 2.6); // in the villa of the Gordians, with the hall that was made a watchtower
  mound(w, ...GRANO, 11);
  const [x, z, r] = TORRIONE, y = street(x, z); w.block(circle(x, z, r), y - 1, y + 4.6, '#8f7a58', ruined(), GRASS); mound(w, x, z, r * .92, 8.4);
}

// ---- the lake that rose in the building pit of the old Snia factory, when the diggers struck the water below
const LAKE = [[6023.2, 1453.6], [6016.7, 1461], [6020.4, 1533], [6030.3, 1539.2], [6071.1, 1528.5], [6076.4, 1520.4], [6076.3, 1497.1], [6080.6, 1488.5], [6124.4, 1482.2], [6129.4, 1477.1], [6129, 1465.3], [6123.7, 1461.3], [6118, 1443], [6110.7, 1429.2], [6090.3, 1422.5], [6077.8, 1423.3], [6068.1, 1427.4]];
function lake(w) { let y = -99; for (let x = 6016; x <= 6130; x += 6) for (let z = 1422; z <= 1540; z += 6) if (insidePoints(LAKE, x, z)) y = Math.max(y, street(x, z)); w.cap(LAKE, y + .2, '#4c6b5c'); w.block(LAKE, y - 6, y + .15, '#6f6a55'); }

// ---- Porta Furba: the Aqua Felice crosses the Tuscolana on an arch, beside it a fountain
const FURBA = facing(6325, 4664, .5, .87), CLEMENT = facing(6311, 4617, .87, -.5);
function furba(w) {
  w.put(FURBA, [pierced([[-7, -1], [7, -1], [7, 9.4], [-7, 9.4]], [[0, 3.1, 7]], 2.6, -1.3, '#b08163'), box(14.4, .5, 3.2, 0, 9.5, 0, PALE), box(6.9, .5, 3, 0, 7.4, 0, TRAVERTINE)], street(FURBA.x, FURBA.z));
  w.put(CLEMENT, [box(5.4, 6.4, 1.2, 0, 3.2, 0, '#cbb48c'), box(6, .5, 1.7, 0, 6.4, 0, PALE), gable(5.4, 1.5, 1.2, 6.6, .6, PALE), box(2.4, 1.1, .3, 0, 5, .6, PALE), drum(1.5, 1.7, .8, 0, 0, 1.4, TRAVERTINE, 14), drum(1.35, 1.35, .05, 0, .78, 1.4, WATER, 14), rod([0, 1.8, .6], [0, .9, 1.2], .06, '#cfe0e2')], street(CLEMENT.x, CLEMENT.z));
}

// ---- Tiburtina: a box of glass on pillars, across all the tracks, with a hall on the ground at either end
const LOW = 8.6, HIGH = 19;
const glass = once(() => { const s = new Sheet(12, HIGH, 34); s.r(0, 0, 12, HIGH, '#4d6470'); for (let x = 0; x < 8; x++) for (let y = 0; y < 7; y++) s.r(x * 1.5 + .06, y * 2.7 + .06, 1.38, 2.58, trait(x, y) > .5 ? '#6f8b99' : '#5b7683'); s.tall = true; return s.r(0, HIGH - 1, 12, 1, '#c9cdce').r(0, LOW, 12, .8, '#c9cdce'); });
const bridge = { open: true, build(w, units) {
  const top = () => HIGH; w.clad(units, glass(), top, { from: () => LOW }).roofs(units, top, '#c4c8c8');
  for (const u of units) {
    w.cap(u.ring, LOW, '#8f9496', u.holes); const X = u.ring.map(p => p[0]), Z = u.ring.map(p => p[1]);
    for (let x = Math.min(...X); x < Math.max(...X); x += 17) for (let z = Math.min(...Z); z < Math.max(...Z); z += 17) if (insidePoints(u.ring, x, z)) w.add(drum(.7, .7, LOW + 2, x, -2, z, '#d9dcda', 8));
  }
} }, atrium = { build(w, units) { const top = () => HIGH - 3; w.clad(units, glass(), top).roofs(units, top, '#c4c8c8'); } };

/** The map has a low block here; the ruin stands by itself, see `tombs`. */
const nothing = { open: true, build() {} };

export const BARRIERS = [
  ...RIVER.pillars.flatMap(([x, z]) => sidesOf([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a, z + b]))), ...ARCADES.flatMap(({ F, L, arches }) => footings(F, L, arches, 1.2)),
  ...sidesOf(LAKE), ...[HELENA, GORDIANI, HALL, TORRIONE].flatMap(q => sidesOf(circle(...q))), ...footings(FURBA, 14, [[0, 3.1]], 1.3), ...sidesOf([[-3, .8], [3, .8], [3, -.8], [-3, -.8]].map(p => place(CLEMENT, p))),
];
export const PIGNETO = Object.fromEntries([
  [4379360, bridge], [650886, bridge], [1143146, atrium],
  ...[6409300, 339319, 1599112, 1245672, 4671585].map(b => [b, nothing]),
  [5979248, church(5979248, { color: 1, look: [.62, .78], wide: 34 })], ...all([7113242, 7086264, 4853915, 2664104, 362059, 6950817, 6897514], tower),
  front(8476450, [-.95, .32], 24, 0), front(4372956, [.67, .75], 24, 1), front(401018, [0, 1], 22, 2), front(7247392, [0, 1], 24, 0), front(6985335, [.43, -.9], 20, 1), front(4308549, [.2, .98], 22, 0),
]);

export function pigneto(stand) {
  for (const d of DECKS) stand(w => deck(w, d), 1100);
  for (const l of grouped(RIVER.pillars, p => p)) stand(w => { for (const p of l) pillar(w, p); }, 700);
  for (const l of grouped(ARCADES, s => [s.F.x, s.F.z])) stand(w => aqueduct(w, l), 700);
  stand(tombs, 800); stand(furba, 600); stand(lake, 900);
}
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: PIGNETO, stands: pigneto };

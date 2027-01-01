/* The monuments that are not drawn by hand but come from Offlined Landmarks 3D by Álvaro C. Chulvi (CC BY 4.0), made light by tools/monuments.mjs, which also says
   which part of each is used, two basilicas from Codriver's library (CC BY 4.0), and seven scans of statues and fountains, by other people (see credits.html). Places follow from the coordinates given there, moved onto the outlines of the regional map. */
import { placeModels } from '../../src/landmarks/models.js';
import { Sheet, box, drum, rod } from '../../src/landmarks/kit.js';
import { MARBLE, PALE, TRAVERTINE, facing, figure, once, street } from './centro.js';
import { modern } from './east.js';

/** x, z: the middle of the model; `y`: how high above the sea its own ground lies; `front`: where it looks, in degrees from north; `house`: its number on the map, if it has one;
    `plot`: how far that reaches to either side, to the back and to the front; `reach`: from how near the fine shape is seen;
    `stop`: for a small one, what a wheel bumps into, metres to either side, to the back and to the front;
    `was`: where the map has a plain drinking fountain for it. */
export const MONUMENTS = {
  vittoriano: { x: 1420.5, z: 1530, y: 20.3, front: 342.4, house: 4194007, plot: [76, -46, 90], reach: 420 },
  trevi: { x: 1443, z: 827.5, y: 19.9, front: 160.5, reach: 160 },
  constantine: { x: 2052, z: 2070.6, y: 21.3, front: 12.9, house: 7258720, plot: [16, -10, 10], reach: 200 },
  pantheon: { x: 906.2, z: 1092.6, y: 14.5, front: 356.4, house: 3594186, plot: [32, -36, 52], reach: 230 },
  colosseum: { x: 2190, z: 2019, y: 23, front: 19.7, reach: 420 },
  castle: { x: 38.2, z: 596, y: 14.4, front: 175.5, house: 5440529, plot: [68, -68, 68], reach: 300 },
  basilica: { x: -1037.4, z: 689, y: 23.5, front: 89.2, house: 5846594, plot: [30, -40, 40], reach: 480 },
  // Santa Maria Maggiore and San Giovanni in Laterano, whose palace is in east.js
  liberiana: { x: 2703, z: 1203, y: 52.2, front: 130, house: 7315921, plot: [45, -60, 66], reach: 300 },
  lateran: { x: 3288.3, z: 2506, y: 47.6, front: 77.5, plot: [42, -74, 76], reach: 300 },
  // the scans; where the statue of Caesar stands is by eye, all others are where OpenStreetMap has them
  neptune: { x: 590, z: 956.1, y: 16.5, front: 180, reach: 70, gone: 500 },
  marcus: { x: 1411.2, z: 1675.7, y: 41.75, front: 303, reach: 80, gone: 500, stop: [1.5, -2.4, 2.4] },
  caesar: { x: 1632, z: 1614, y: 21.86, front: 36.2, reach: 70, gone: 500, stop: [.9, -.9, .9] },
  bees: { x: 1894.6, z: 455.9, y: 35.1, front: 200, reach: 50, gone: 350, stop: [1.3, -1.3, 1.4] },
  pigna: { x: 1298.4, z: 1448.5, y: 19.52, front: 30, reach: 50, gone: 350, stop: [1.2, -1.5, 1.5] },
  mascherone: { x: 1185.4, z: 2660.4, y: 45.25, front: 221, reach: 60, gone: 350, stop: [2, -.4, 1.8] },
  paolina: { x: 2637.75, z: 1234.75, y: 51.3, front: 136.6, reach: 50, gone: 350, stop: [1.4, 0, 1.2], was: [2640.1, 1231.6] },
};
/** A place seen from the middle of a monument: metres to its left, as it looks, and to its front. */
const from = ({ x, z, front }, X, Z) => { const a = front * Math.PI / 180, dx = X - x, dz = Z - z; return [dx * Math.cos(a) + dz * Math.sin(a), dx * Math.sin(a) - dz * Math.cos(a)]; };
/** The other way round. */
export const spot = ({ x, z, front }, [u, v]) => { const a = front * Math.PI / 180; return [x + u * Math.cos(a) + v * Math.sin(a), z + u * Math.sin(a) - v * Math.cos(a)]; };
const all = Object.values(MONUMENTS);
/** Palazzo Poli behind the Trevi Fountain, all but its end wall: that comes with the fountain, whose attic hides the roof. */
const poli = { build(w, units) {
  const top = u => Math.min(u.h, 44 - u.base), end = F => { const [u, v] = from(MONUMENTS.trevi, F.x, F.z); return Math.abs(u) < 26.5 && v > -16; };
  w.clad(units, modern[1](), top, { only: F => !end(F) }).roofs(units, top, '#a5674a');
} };
/** Their houses on the map leave only walls to bump into. Under the arch one can walk, and the great flight of the Vittoriano leads through its front. */
const OPEN = { constantine: true, vittoriano: (x, z) => { const [u, v] = from(MONUMENTS.vittoriano, x, z); return Math.abs(u) < 19.6 && v > 50; } };
export const HOUSES = { 2074428: poli, ...Object.fromEntries(Object.entries(MONUMENTS).filter(([, m]) => m.house).map(([name, m]) => [m.house, { build() {}, open: OPEN[name] }])) };
/** Far blocks that would stand inside one. */
export const replaced = (x, z) => all.some(m => { if (!m.plot) return false; const [u, v] = from(m, x, z); return Math.abs(u) < m.plot[0] && v > m.plot[1] && v < m.plot[2]; });
const round = (m, corners) => corners.map(p => spot(m, p)).map((p, i, l) => [...p, ...l[(i + 1) % l.length]]);
/** The railing round the arch, the rim of the fountain. */
export const BARRIERS = [...round(MONUMENTS.trevi, [[23.5, -12], [23.5, 1], [19, 9], [16, 14], [8, 17], [-8, 17], [-15, 15], [-20, 12], [-23.5, 1], [-23.5, -12]]), ...round(MONUMENTS.constantine, [[17, 10], [-17, 10], [-17, -10], [17, -10]])];
/** The old wall of the garden, which the fountain with the great face leans on: from so far to its left to so far to its right. */
const GARDEN = [-7.6, 5.2];
const small = all.filter(m => m.stop);
BARRIERS.push(...small.flatMap(m => { const [u, a, b] = m.stop; return round(m, [[u, a], [-u, a], [-u, b], [u, b]]); }), [...spot(MONUMENTS.mascherone, [GARDEN[0], -.4]), ...spot(MONUMENTS.mascherone, [GARDEN[1], -.4])]);
const bricks = once(() => new Sheet(6, 6, 60).stone('#a58a72', .34, .1, 'rgba(70,50,35,.3)', 0, 0, 6, 6, .2).stains(12, .1));
/** The front of the Lateran: the words over it, and on its roof Christ with the cross and fourteen saints, seven metres high with what they stand on. */
const LATERAN = facing(3359.4, 2490.2, .9763, -.2164), clemens = once(() => { const s = new Sheet(63, 1.4, 34); s.r(0, 0, 63, 1.4, '#d8d0bf'); return s.text('CLEMENS·XII·PONT·MAX·ANNO·V·CHRISTO·SALVATORI·IN·HON·SS·IOAN·BAPT·ET·EVANG', 31.5, .4, 1.1, '#5e5140', '600 1px Georgia, serif', 58); });
function saints(w) {
  const { y } = MONUMENTS.lateran, P = [rod([1.5, 42.5, -2.9], [1.5, 51, -2.9], .16, MARBLE), rod([.4, 49.2, -2.9], [2.6, 49.2, -2.9], .16, MARBLE)];
  for (let i = -7; i <= 7; i++) P.push(...figure(i * 30 / 7, i ? Math.abs(i) < 2 ? 39 : 36.3 : 42.5, -2.9, 3.1, MARBLE)); w.put(LATERAN, P, y); w.hang(LATERAN, clemens(), -31.5, 31.5, y + 31.8, y + 33.2, .05);
}
/** What the models lack and is drawn by hand: a pedestal, water, the wall behind, statues. */
export function settings(stand) {
  const frame = m => ({ x: m.x, z: m.z, yaw: Math.PI - m.front * Math.PI / 180 }), on = (w, m, parts) => w.put(frame(m), parts, street(m.x, m.z));
  stand(w => {
    const block = (r, long, y, h, c) => [box(r * 2, h, long, 0, y + h / 2, 0, c), ...[-1, 1].map(s => drum(r, r, h, 0, y, s * long / 2, c, 14))];
    on(w, MONUMENTS.marcus, [...block(1.2, 2.5, -.1, .55, TRAVERTINE), ...block(.98, 2.4, .4, .3, PALE), ...block(.82, 2.3, .7, 1.5, PALE), ...block(.98, 2.4, 2.2, .4, PALE)]);
    on(w, MONUMENTS.bees, [drum(1, 1, .03, 0, .27, .2, '#3f5f60', 20)]);
    const [a, b] = GARDEN, m = MONUMENTS.mascherone, y = street(m.x, m.z), part = (l, r, low, top, back = -.7, face = .12) => { w.hang(frame(m), bricks(), l, r, y + low, y + top, face + .01, [l / 6, low / 6, r / 6, top / 6]); return box(r - l, top - low, face - back, (l + r) / 2, (low + top) / 2, (face + back) / 2, '#8f7863'); }; // it leaves a gap for the niche
    on(w, m, [part(a, -1.6, -.2, 5.4), part(1.6, b, -.2, 5.4), part(-1.6, 1.6, 3.5, 5.4), part(-1.6, 1.6, -.2, 3.5, -.7, -.45), box(b - a + .2, .25, 1, (a + b) / 2, 5.5, -.3, '#a3937d')]);
    on(w, MONUMENTS.paolina, [box(2.5, 4.2, .05, 0, 2.1, -.15, '#8f8375')]); // else one would look through the niche into the house
  }, 400);
  stand(saints, 1000);
}
/** Flights one can climb. `top(u, v)` is how high one stands above the monument's own ground, as its model has it, -Infinity beside the flight; the steps are walked as a slope.
    `sides`: what one cannot fall from, in lines of corners. The front stays open. */
const both = l => [l, l.map(([u, v]) => [-u, v])];
const FLIGHTS = {
  basilica: { reach: 230, sides: both([[42, 132], [38, 196], [38, 224]]), top(u, v) {
    const a = Math.abs(u); if (v < 131 || a > (v < 196 ? 42 - (v - 132) / 16 : 38)) return -Infinity;
    const head = 195.8 + Math.sqrt(Math.max(0, 144 - u * u)), foot = 221 + Math.max(0, a - 20) * .25; return v > foot ? -Infinity : -.3 - 2.5 * Math.max(0, (v - head) / (foot - head)); // half a circle of steps bulges out in the middle
  } },
  vittoriano: { reach: 100, sides: [...both([[18.8, 89], [18.8, 57], [26, 54], [37, 48], [37, 23], [15.5, 23], [12, 28.5], [8, 31], [3, 32], [3, 35]]), [[-3, 35], [3, 35]]], top(u, v) {
    const a = Math.abs(u); if (v > 90.5 || v < 22 || a > (v > 57 ? 19 : 37.5)) return -Infinity;
    return v > 89 ? 1 - (v - 89) / 1.5 : v > 82 ? 1 : 1 + 5 * Math.min(1, (82 - v) / 24);
  } },
};
const flights = Object.entries(FLIGHTS).map(([name, f]) => ({ ...f, m: MONUMENTS[name] }));
/** How high the steps are at a place, in metres above the sea, or -Infinity beside them. */
export function steps(x, z) { for (const { m, reach, top } of flights) if (Math.abs(x - m.x) < reach && Math.abs(z - m.z) < reach) return m.y + top(...from(m, x, z)); return -Infinity; }
/** Trees, lamps and benches make room for them. */
export const taken = (x, z) => steps(x, z) > -Infinity || small.some(m => { if (Math.abs(x - m.x) + Math.abs(z - m.z) > 12) return false; if (m.was && Math.hypot(x - m.was[0], z - m.was[1]) < 1) return true; const [u, v] = from(m, x, z); return Math.abs(u) < m.stop[0] + 1 && v > m.stop[1] - 1 && v < m.stop[2] + 1.5; });
/** The sides of the flights, which count however high one stands on them. */
export const SIDES = flights.flatMap(({ m, sides }) => sides.flatMap(l => l.slice(1).map((q, i) => Object.assign([...spot(m, l[i]), ...spot(m, q)], { lo: m.y - 4, hi: m.y + 12 }))));
export const monuments = scene => placeModels(scene, MONUMENTS);
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: HOUSES, steps, taken, gone: replaced, skyline: monuments, stands: settings };

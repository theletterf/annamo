/* Landmarks that come as finished shapes: where each stands, in the city's metres, which houses of the map it takes the place of,
   and the outlines nothing passes through. No drawing tools here, so that the plan can be tested on its own. */

/** These stand over the harbour, at the height of the quay rather than of the bed below. */
export const QUAY = 2.45;
/** name: x, z of the model's own middle, `reach`: how near one has to be for the fine shape, and `y` where it does not stand on the ground. */
export const PLACES = {
  casa_fuster: { x: -255.5, z: -1751.5, reach: 160 }, casa_comalat: { x: -25.9, z: -1683.6, reach: 140 }, casa_calvet: { x: 1018.9, z: -974.4, reach: 140 },
  maremagnum: { x: 1746.7, z: 788.5, reach: 220, y: QUAY }, rambla_de_mar: { x: 1582.1, z: 760.4, reach: 220, y: QUAY }, font_magica: { x: -773.6, z: 1204.4, reach: 220 },
  poble_espanyol: { x: -1082.7, z: 1448.8, reach: 180 }, dona_i_ocell: { x: -1170.1, z: 472.8, reach: 160 }, estacio_nord: { x: 1823.9, z: -1328.8, reach: 240 },
  pont_bac_de_roda: { x: 2630.5, z: -3793.7, reach: 240 }, monument_doctor_robert: { x: 1222.6, z: -1432.2, reach: 110 }, monument_rafael_casanova: { x: 1378.8, z: -983.3, reach: 100 },
};

const inside = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [d, e] = ring[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const CALVET = [[998.4, -983], [1009.8, -994.3], [1029.7, -974.4], [1018.5, -963.1], [1005.1, -976.4]];
const NORD = [[1749.1, -1296.2], [1831.5, -1390.9], [1871.4, -1413.3], [1906.5, -1378.6], [1890.8, -1333.5], [1819.9, -1261.7], [1798.9, -1247.6], [1761.3, -1284.1]];
const MAREMAGNUM = [[1811.4, 678.4], [1907.1, 735.6], [1841, 846.1], [1745.3, 788.9]];
/** Houses of the map, by their numbers, and which of their parts give way. Their walls still stop the wheel. */
export const TAKEN = {
  4684575: null, 3554557: null, 3079706: CALVET, 6117525: NORD, 6752421: NORD, 2088035: NORD, 2506592: MAREMAGNUM, 921191: MAREMAGNUM,
};
export const takes = ring => ring ? u => inside(ring, u.x, u.z) : () => true;

const box = (x, z, a) => [[x - a, z - a], [x + a, z - a], [x + a, z + a], [x - a, z + a]];
const round = (x, z, r) => Array.from({ length: 12 }, (_, i) => [x + Math.cos(i / 12 * Math.PI * 2) * r, z + Math.sin(i / 12 * Math.PI * 2) * r]);
const oval = (x, z, a, b) => Array.from({ length: 24 }, (_, i) => { const t = i / 24 * Math.PI * 2, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x - .8904 * u - .4552 * v, z + .4552 * u - .8904 * v]; });
/** What stands where the map has no house. */
const SOLID = [
  box(-1170.1, 472.8, 2.1), round(1222.6, -1432.2, 5.9), round(1378.8, -983.3, 2.9),
  oval(-770.4, 1209.1, 30.4, 23.6), box(-750, 1269, 1.5), box(-744.6, 1266.5, 1.5), box(-739.4, 1263.7, 1.5), box(-734.2, 1261, 1.5),
];
export const WALLS = SOLID.flatMap(r => r.map((p, i) => [...p, ...r[(i + 1) % r.length]]));
// Asked for every tree, lamp and bench of the city, so most are turned away by the box round each outline.
const BOXES = SOLID.map(r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]);
export const taken = (x, z) => BOXES.some(([a, b, c, d], i) => x >= a && x <= c && z >= b && z <= d && inside(SOLID[i], x, z));

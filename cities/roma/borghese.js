/* Villa Borghese Pinciana, the home of the Galleria Borghese. Its outline and the heights of roofs and towers come from the regional map, the rest is drawn by eye after open
   photographs of the front, the side and the back on Wikimedia Commons. Metres from the middle of the house, x to the right as one leaves it, z to the front. */
import { Sheet, THREE, box, drum, flat, tint } from '../../src/landmarks/kit.js';
import { once } from '../../src/landmarks/once.js';
import { PALE, TILE, TRAVERTINE, figure, place } from './centro.js';

const AT = { x: 2177.62, z: -644.11, yaw: -.6726 };
const WALL = '#e9e2d2', TRIM = '#d8cfba', SHADE = '#c9bfa8', DARK = '#2b2a28', EAVES = 21.5, TOWER = 33.5, FLOOR = 1.9, TERRACE = 12.9;
/** Where a point of the house is in the city. */
const spot = p => place(AT, p);

// ---- the painted walls
/** Stucco with the bands that run round the house, and what light and rain did to it. */
function stucco(w, h = EAVES) {
  const s = new Sheet(w, h, 40); s.stone(WALL, 1.6, .8, 'rgba(90,75,50,.05)', 0, 0, w, h, .05);
  if (h === EAVES) { s.r(0, 0, w, 2, TRIM); s.band(2, .25, '#efe8d8'); s.band(9.7, .4, '#f0eadb'); s.band(12.9, .35, '#f0eadb'); s.band(20.2, 1.3, TRIM, .55); }
  return s;
}
const bars = (s, x, y, w, h) => { for (let i = 1; i * .28 < w; i++) s.r(x + i * .28, y, .04, h, '#4f4a42'); for (let j = 1; j * .34 < h; j++) s.r(x, y + j * .34, w, .04, '#4f4a42'); };
/** One bay: a grated window below, a tall one above with a bust in a round frame over it. */
function bay(s, m) {
  s.win(m - .8, 4.1, 1.6, 2.9, { edge: '#f2ecde', rim: .28, bar: null }).r(m - 1.25, 7.5, 2.5, .28, '#f2ecde'); bars(s, m - .8, 4.1, 1.6, 2.9);
  s.r(m - .9, .6, 1.8, .9, DARK); bars(s, m - .9, .6, 1.8, .9);
  s.win(m - .75, 14.2, 1.5, 3.1, { edge: '#f2ecde', rim: .22, bar: '#e8e2d4' });
  s.disc(m, 18.75, .95, '#f4eee1').disc(m, 18.75, .68, '#a89c84').disc(m, 18.95, .26, '#efe8d8').r(m - .38, 18.2, .76, .5, '#efe8d8');
}
const quoins = (s, x, w = .9) => { for (let y = 2.3; y < 20; y += 1.1) s.r(x, y, w, .95, y % 2.2 < 1.1 ? '#f1ebdc' : '#e2dac7'); };
const wing = once(() => { const s = stucco(13.4); bay(s, 3.7); bay(s, 9.7); quoins(s, 0); quoins(s, 12.5); return s.stains(18, .06); });
const side = once(() => { const s = stucco(5.4); bay(s, 2.7); return s.stains(10, .06); });
/** The back of the gallery: five arched windows that were an open loggia once. */
const loggia = once(() => { const s = stucco(20.2); for (let i = 0; i < 5; i++) { const m = 2.02 + i * 4.04;
  s.win(m - 1.1, 13.5, 2.2, 5.2, { top: 'round', edge: '#f2ecde', rim: .2, bar: '#efe9dc', rows: 4 }); s.win(m - .75, 4, 1.5, 2.6, { edge: '#f2ecde', bar: null }); bars(s, m - .75, 4, 1.5, 2.6); s.win(m - .7, 7.6, 1.4, 1, { edge: '#f2ecde', bar: null }); } return s.stains(20, .06); });
const tower = once(() => { const s = stucco(8, 12); s.win(2, 7.2, 1.1, 1.9, { edge: '#f2ecde', bar: '#e8e2d4' }).win(2, 2.2, 1.1, 1.9, { edge: '#f2ecde', bar: '#e8e2d4' }).r(5.4, 7.7, .5, .6, DARK).r(5.4, 2.8, .5, .6, DARK).band(10.8, 1.2, TRIM, .5); return s.stains(10, .06); });
/** The wall over the terrace, full of reliefs: three pedimented frames below, niches with statues and busts above. */
const reliefs = once(() => {
  const s = new Sheet(17.5, 11.3, 60); s.r(0, 0, 17.5, 11.3, '#e6dfce');
  for (const m of [2.9, 8.75, 14.6]) { s.win(m - .7, 0, 1.4, 2.6, { edge: '#f2ecde', sill: 0, bar: '#8a8375' }).r(m - 1.5, 2.9, 3, .35, '#f6f1e5'); s.shape([[m - 1.7, 3.3], [m + 1.7, 3.3], [m, 4.5]], '#bdb299').shape([[m - 1.1, 3.4], [m + 1.1, 3.4], [m, 4.15]], '#f2ecde'); }
  const statue = (x, y, h) => s.fill(x - .5, y, 1, h, 'round', '#f4eee1').fill(x - .36, y + .1, .72, h - .25, 'round', '#94897a').r(x - .17, y + .15, .34, h - .75, '#efe8da').disc(x, y + h - .5, .15, '#efe8da');
  for (const x of [5.1, 6.6, 10.9, 12.4]) statue(x, .7, 2.5);
  s.band(4.75, .3, '#f4eee1');
  for (let i = 0; i < 5; i++) { const m = 1.75 + i * 3.5; s.win(m - .5, 5.3, 1, 1.5, { edge: '#f2ecde', bar: '#e8e2d4' }).disc(m, 8.1, .85, '#f4eee1').disc(m, 8.1, .58, '#9c917d').disc(m, 8.25, .22, '#efe8da').r(m - .3, 7.7, .6, .4, '#efe8da'); if (i < 4) statue(m + 1.75, 5.2, 2.2); }
  return s.band(10, 1.3, TRIM, .5).stains(14, .06);
});
/** What one sees through the arches: the front of the hall, in the shade of the portico. */
const inner = once(() => { const s = new Sheet(18.5, 8, 30); s.r(0, 0, 18.5, 8, '#8d8270'); for (let i = 0; i < 5; i++) { const m = 9.25 + (i - 2) * 3.5; s.fill(m - .9, 0, 1.8, i === 2 ? 4.6 : 3.6, 'flat', '#b5aa92').fill(m - .65, 0, 1.3, i === 2 ? 4.3 : 3.3, 'flat', i === 2 ? '#3a2b20' : '#4b4338'); } return s; });

// ---- the solid parts
const ring = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(spot);
/** A hipped roof of tiles over a box, its eaves out over the walls. */
function hip([a, b, c, d], y, rise) {
  const o = 1, [x0, z0, x1, z1] = [a - o, b - o, c + o, d + o], r = Math.min(x1 - x0, z1 - z0) / 2, wide = x1 - x0 > z1 - z0, m = (x0 + x1) / 2, n = (z0 + z1) / 2;
  const [p, q] = wide ? [[x0 + r, y + rise, n], [x1 - r, y + rise, n]] : [[m, y + rise, z0 + r], [m, y + rise, z1 - r]], A = [x0, y, z0], B = [x1, y, z0], C = [x1, y, z1], D = [x0, y, z1];
  const up = (pts, nx, nz) => { const l = Math.hypot(rise, r); return flat(pts, [nx * rise / l, r / l, nz * rise / l], TILE); };
  const sides = wide ? [[[B, A, p, q], 0, -1], [[D, C, q, p], 0, 1], [[A, D, p], -1, 0], [[C, B, q], 1, 0]] : [[[A, D, q, p], -1, 0], [[C, B, p, q], 1, 0], [[B, A, p], 0, -1], [[D, C, q], 0, 1]];
  return [...sides.map(s => up(...s)), box(x1 - x0, .25, z1 - z0, m, y - .12, n, SHADE)];
}
const baluster = (x0, x1, y, z) => { const n = Math.round((x1 - x0) / .45), all = [box(x1 - x0, .16, .34, (x0 + x1) / 2, y + .95, z, PALE), box(x1 - x0, .14, .34, (x0 + x1) / 2, y + .07, z, PALE)]; for (let i = 0; i < n; i++) all.push(box(.16, .8, .16, x0 + (i + .5) * (x1 - x0) / n, y + .5, z, PALE)); return all; };
/** Five arches before the hall, and a terrace on top. */
function portico() {
  const S = new THREE.Shape([[-8.6, 0], [9, 0], [9, 7.2], [-8.6, 7.2]].map(p => new THREE.Vector2(...p)));
  for (let i = -2; i <= 2; i++) { const m = .2 + i * 3.45, p = new THREE.Path(); p.moveTo(m - 1.35, .9); p.lineTo(m - 1.35, 4.6); p.absarc(m, 4.6, 1.35, Math.PI, 0, true); p.lineTo(m + 1.35, .9); p.closePath(); S.holes.push(p); }
  const arches = tint(new THREE.ExtrudeGeometry(S, { depth: .9, bevelEnabled: false, curveSegments: 10 }).translate(0, FLOOR, 15.9), WALL);
  const parts = [arches, box(17.6, FLOOR, 5.7, .2, FLOOR / 2, 13.95, TRIM), box(17.6, .5, 5.8, .2, 9.1, 14, SHADE), box(17.6, TERRACE - 9.3, .8, .2, (TERRACE + 9.3) / 2, 16.3, WALL), box(17.6, .3, 6, .2, TERRACE - .15, 14.1, TRIM), box(18, .35, 1.4, .2, 9.75, 16.4, PALE)];
  for (let i = -2; i <= 2; i++) parts.push(...(i ? baluster(.2 + i * 3.45 - 1.35, .2 + i * 3.45 + 1.35, FLOOR, 16.6) : []));
  for (let i = -2.5; i <= 2.5; i++) parts.push(box(.55, 5.2, .25, .2 + i * 3.45, FLOOR + 2.6, 16.9, PALE), box(.75, .3, .35, .2 + i * 3.45, FLOOR + 5.3, 16.9, PALE));
  return [...parts, ...baluster(-8.5, 8.9, TERRACE, 16.5), box(2.6, 2.3, .3, .2, 11.4, 16.8, PALE), ...[-5, -1.6, 2, 5.4].flatMap(x => figure(x, TERRACE + 1, 16.5, 1.7, PALE))];
}
/** The double flight of steps before the middle arch. */
function stairs() {
  const parts = [box(5, FLOOR, 2.9, .2, FLOOR / 2, 18.3, TRIM), box(1.2, 1.5, .2, .2, .75, 19.72, DARK), ...baluster(-2.2, 2.6, FLOOR, 19.6)], n = 12;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const h = FLOOR * (1 - (i + .5) / n), x = .2 + s * (2.5 + (i + .5) * .52); parts.push(box(.53, h, 2.4, x, h / 2, 18.4, i % 2 ? TRIM : PALE), box(.53, .16, .3, x, h + .95, 19.5, PALE), box(.16, .9, .16, x, h + .45, 19.5, PALE)); }
  return parts;
}
/** The low walls at either side with their obelisks, and the chimneys. */
function about() {
  const parts = [];
  for (const s of [-1, 1]) { const x = s * 25.4; parts.push(box(6, 4.6, .7, x, 2.3, 15.8, WALL), box(6.3, .3, 1, x, 4.7, 15.8, PALE), box(1.1, 5.2, 1.1, s * 28.6, 2.6, 15.8, TRIM), drum(.42, .1, 3.2, s * 28.6, 5.2, 15.8, PALE, 4, Math.PI / 4)); }
  for (const s of [-1, 1]) parts.push(box(1, 3.4, 1, s * 15.4, EAVES + 2.6, 8, WALL), box(1.35, .3, 1.35, s * 15.4, EAVES + 4.4, 8, TRIM), drum(.5, .25, .9, s * 15.4, EAVES + 4.5, 8, TRIM, 8));
  return parts;
}
const WINGS = [[-21.7, -17.8, -8.6, 17.6], [9, -17.8, 22.4, 17.6]], ENDS = [[-28.1, -17.8, -21.7, -4.3], [22.4, -17.8, 28.1, -4.3]], TOWERS = [[-17.9, -17.8, -9.8, -4.7], [10.2, -17.8, 18.3, -4.7]], MIDDLE = [-8.6, -17.8, 9, 11.1];

function villa(w) {
  for (const b of [...WINGS, ...ENDS]) w.block(ring(b), 0, EAVES, WALL, side(), TILE);
  w.block(ring(MIDDLE), 0, 24.2, WALL);
  for (const b of TOWERS) w.block(ring(b), EAVES, TOWER, WALL);
  const front = { ...AT, x: spot([0, 0])[0], z: spot([0, 0])[1] }, back = { ...front, yaw: AT.yaw + Math.PI };
  for (const [x0, , x1, z1] of WINGS) w.hang(front, wing(), x0, x1, 0, EAVES, z1 + .04);
  w.hang(front, reliefs(), -8.6, 9, TERRACE, 24.2, 11.15).hang(front, inner(), -8.6, 9, FLOOR, 9.9, 11.15);
  w.hang(back, loggia(), -10.1, 10.1, 0, EAVES, 17.86);
  for (const [x0, z0, x1, z1] of TOWERS) { w.hang(back, tower(), -x1, -x0, EAVES, TOWER, -z0 + .04).hang(front, tower(), x0, x1, EAVES, TOWER, z1 + .04); for (const [s, x] of [[1, x1], [-1, -x0]]) w.hang({ ...front, yaw: AT.yaw + s * Math.PI / 2 }, tower(), s > 0 ? -z1 : z0, s > 0 ? -z0 : z1, EAVES, TOWER, x + .04, [0, 0, 1.6, 1]); }
  w.put(AT, [...WINGS.flatMap(b => hip(b, EAVES, 2.4)), ...ENDS.flatMap(b => hip(b, EAVES, 1.3)), ...hip(MIDDLE, 24.2, 2), ...TOWERS.flatMap(b => hip(b, TOWER, 1.4)), ...portico(), ...stairs(), ...about()]);
}
const drawn = { build() {} }; // the villa is four houses on the map, all drawn with the first

/** Sides of a box in the city, for what stops a wheel. */
const walled = b => ring(b).map((p, i, all) => [...p, ...all[(i + 1) % 4]]);
export const PIECE = {
  houses: { 5314384: { build: villa }, 8764153: drawn, 3483000: drawn, 7120641: drawn },
  walls: [[-8.6, 11.2, 9, 16.8], [-8.6, 16.8, 9, 19.8], [-28.4, 15.4, -22, 16.2], [22.6, 15.4, 29, 16.2]].flatMap(walled)
};

import * as THREE from 'three';
import { LOOK } from './mesher.js';
import { TILES } from './site.js';

/* The houses between the monuments, all made up: blocks of flats, town houses round a court, and flat roofs where an outline is too odd for tiles. */
export const HOUSE = { flats: 0, town: 1, terrace: 2 };
export const WALLS = ['#d9bd9c', '#cba683', '#e3d2b4', '#c2937a', '#dccbab', '#b58e75', '#e6dcc8', '#cfae95'], ROOFS = [TILES, '#a0634a', '#b87a58', '#a67150'];
const FOOT = .6, EAVES = .38, BAY = 3.3, PITCH = .42;
const SEEDS = 251;

/** A row of the file: its kind, height in metres, colour, and the outline in metres. */
export function readHouse([kind, high, tint, x, z, ...more]) {
  const ring = [[x / 10, z / 10]];
  for (let i = 0; i < more.length; i += 2) ring.push([(x += more[i]) / 10, (z += more[i + 1]) / 10]);
  return { kind, high: high / 10, tint, ring };
}
const middle = ring => ring.reduce((m, [x, z]) => [m[0] + x / ring.length, m[1] + z / ring.length], [0, 0]);

/** The two ends of the ridge: along the longest wall, and as far from the ends as from the sides. */
function ridge(ring, [mx, mz]) {
  let most = 0, ux = 1, uz = 0;
  ring.forEach(([x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length], l = Math.hypot(a - x, b - z);
    if (l > most) { most = l; ux = (a - x) / l; uz = (b - z) / l; }
  });
  let long = 0, wide = 0;
  for (const [x, z] of ring) { long = Math.max(long, Math.abs((x - mx) * ux + (z - mz) * uz)); wide = Math.max(wide, Math.abs((z - mz) * ux - (x - mx) * uz)); }
  const d = Math.max(0, long - wide);
  return { ends: [[mx - ux * d, mz - uz * d], [mx + ux * d, mz + uz * d]], ux, uz, wide, d };
}
/** The edge of the roof, a little outside the walls. */
const eaves = (ring, [mx, mz]) => ring.map(([x, z]) => { const l = Math.hypot(x - mx, z - mz); return [x + (x - mx) / l * EAVES * 1.4, z + (z - mz) / l * EAVES * 1.4]; });
/** Tiles that rise from every wall to the ridge. */
function hip(mesh, part, { ring: walls, tint }, y, mid) {
  const ring = eaves(walls, mid), { ends, ux, uz, wide, d } = ridge(ring, mid), top = y + wide * PITCH, skin = ROOFS[tint % ROOFS.length];
  // the corner belongs to the end of the ridge it is nearer to
  const own = ([x, z]) => { const a = (x - mid[0]) * ux + (z - mid[1]) * uz; return ends[d && a > 0 ? 1 : 0]; };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], a = own(p), b = own(q), l = Math.hypot(q[0] - p[0], q[1] - p[1]), up = wide * 1.08;
    const corners = [[q[0], y, q[1]], [p[0], y, p[1]], [a[0], top, a[1]]], uv = [[l, 0], [0, 0], [0, up]];
    if (a !== b) { corners.push([b[0], top, b[1]]); uv.push([l, up]); }
    mesh.face(part, corners, skin, LOOK.tiles, uv);
  });
}
/** Roofs that slope inwards to an open court, with something green in it. */
function atrium(mesh, part, { ring, tint }, y, [mx, mz], street) {
  const inner = ring.map(([x, z]) => [mx + (x - mx) * .36, mz + (z - mz) * .36]), low = y - .9, top = y + 1.1, skin = ROOFS[tint % ROOFS.length];
  const crest = ring.map(([x, z]) => [mx + (x - mx) * .82, mz + (z - mz) * .82]);
  ring.forEach((p, i) => {
    const k = (i + 1) % ring.length, q = ring[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), v = [[l, 0], [0, 0], [0, 3], [l, 3]];
    mesh.face(part, [[q[0], y, q[1]], [p[0], y, p[1]], [crest[i][0], top, crest[i][1]], [crest[k][0], top, crest[k][1]]], skin, LOOK.tiles, v);
    mesh.face(part, [[crest[k][0], top, crest[k][1]], [crest[i][0], top, crest[i][1]], [inner[i][0], low, inner[i][1]], [inner[k][0], low, inner[k][1]]], skin, LOOK.tiles, v);
    mesh.face(part, [[inner[k][0], low, inner[k][1]], [inner[i][0], low, inner[i][1]], [inner[i][0], street, inner[i][1]], [inner[k][0], street, inner[k][1]]], '#c9a27c');
  });
  mesh.face(part, [...inner].reverse().map(([x, z]) => [x, street + .4, z]), '#6f8c4b');
}
function terrace(mesh, part, { ring }, y) {
  const v = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const t of THREE.ShapeUtils.triangulateShape(v, [])) mesh.face(part, [t[0], t[2], t[1]].map(i => [ring[i][0], y, ring[i][1]]), '#b8a184');
}

/** The height of a wall and how the street before it runs, as one whole number that a float keeps: tenths of a metre of height, then twentieths of a metre that the street
    climbs with each bay, then tenths of a metre from the floor of the house to the street at bay 0. */
export function packWall(high, lift, climb, bay) {
  const clip = (v, n) => Math.min(n - 1, Math.max(-n, Math.round(v))), b = clip(climb * 20, 32), a = clip((lift - b / 20 * bay) * 10, 256);
  return { pack: Math.min(511, Math.round(high * 10)) + 512 * (b + 32 + 64 * (a + 256)), street: i => a / 10 + b / 20 * (i + .5) };
}
/** The walls of an outline from corner to corner: how many bays wide, and the number of the first. */
function sides(ring) {
  let bay = 0;
  return ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / BAY));
    bay += n;
    return { p, q, n, bay: bay - n };
  });
}
/** Puts up one house on the ground. `seed` tells it from the others, so that no two have the same windows. */
export function raiseHouse(house, ground, { mesh, solid }, seed = 0) {
  const { kind, high, tint, ring } = house, mid = middle(ring), part = mesh.part(...mid), heights = ring.map(([x, z]) => ground.land(x, z));
  const low = Math.min(...heights), street = heights.reduce((a, b) => a + b) / heights.length, y = street + high, look = kind === HOUSE.town ? LOOK.town : LOOK.flats;
  const foot = low - FOOT - street;
  Object.assign(house, { street, seed: seed % SEEDS, walls: [] });
  sides(ring).forEach(({ p, q, n, bay }, i) => {
    const at = heights[i], { pack, street: step } = packWall(high, at - street, (heights[(i + 1) % ring.length] - at) / n, bay);
    house.walls.push({ p, q, n, bay, street: step });
    mesh.face(part, [[q[0], low - FOOT, q[1]], [p[0], low - FOOT, p[1]], [p[0], y, p[1]], [q[0], y, q[1]]], WALLS[tint], look, [[bay + n, foot], [bay, foot], [bay, high], [bay + n, high]], kind === HOUSE.town ? high : pack, house.seed);
  });
  solid.ring(ring);
  if (kind === HOUSE.town) atrium(mesh, part, house, y, mid, street);
  else if (kind === HOUSE.terrace) terrace(mesh, part, house, y);
  else hip(mesh, part, house, y, mid);
}

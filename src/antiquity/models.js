import { bytes } from '../shared/packed.js';
import { LOOK } from './mesher.js';

/* Ten of the great buildings as open models: cities/roma/tools/ancient_models.mjs says where they come from. They stand in the place of our own shapes, which still say what one bumps into. */
const CM = .01;

/** Which way a face looks, or null if it has no width. */
function facing(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
  return l > 1e-7 ? [x / l, y / l, z / l] : null;
}
/** Where the joints and tiles run on a face: level along it, and up it, in metres. */
export function grain([nx, ny, nz]) {
  const flat = Math.hypot(nx, nz);
  if (flat < .05) return [[1, 0, 0], [0, 0, 1]];
  const a = [nz / flat, 0, -nx / flat];
  return [a, [ny * a[2], nz * a[0] - nx * a[2], -ny * a[0]]];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Reads the file once it is unpacked: {name: {corners, triangles, stuff, columns, statues}}. */
export function readModels({ stuff, shafts, models }) {
  const skins = stuff.map(([color, look]) => ({ color, look: LOOK[look] })), out = {};
  for (const name in models) {
    const { i, p, k, wide, columns, statues } = models[name];
    out[name] = { triangles: bytes(i, wide ? Uint32Array : Uint16Array), corners: bytes(p, Int16Array), stuff: bytes(k), skins, statues, columns: columns.map(c => [...c.slice(0, 5), shafts[c[5]] ?? shafts[0]]) };
  }
  return out;
}
/** Puts a model where the building `s` stands. */
export function place(model, s, { columns, statues }) {
  const { corners, triangles, stuff, skins } = model, n = corners.length / 3, at = new Array(n);
  for (let i = 0; i < n; i++) at[i] = s.p(corners[i * 3] * CM, corners[i * 3 + 2] * CM, corners[i * 3 + 1] * CM);
  for (let i = 0; i < triangles.length; i += 3) {
    const three = [at[triangles[i]], at[triangles[i + 1]], at[triangles[i + 2]]], normal = facing(...three);
    if (!normal) continue;
    const { color, look } = skins[stuff[triangles[i]]], [along, up] = look ? grain(normal) : [], [x, , z] = three[0];
    s.mesh.face(s.mesh.part(x, z), three, color, look, look ? three.map(q => [dot(q, along), dot(q, up)]) : null);
  }
  for (const [u, y, v, h, r, color] of model.columns) { const [x, z] = s.on(u, v); columns.push([x, s.floor + y, z, r, h, color]); }
  for (const [u, y, v, h, face] of model.statues) { const [x, z] = s.on(u, v); statues.push([x, s.floor + y, z, h, Math.atan2(s.s, s.c) - face]); }
}

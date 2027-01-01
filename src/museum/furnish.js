import { THREE } from '../shared/util.js';
import { smoothstep } from '../shared/numbers.js';
/* What gives the rooms of a museum their shape: vaults, stairs, and what the sculptures stand on. */
const CELLS = 20, STEPS = 5, DOOR = 2.7;

/** A vault over a room: it climbs from the walls and is flat in the middle, so that one photograph taken from below covers it. With `inset`, only the picture in the
    middle of a flat ceiling, that part of the room long and wide. */
export function vault({ box: [x0, z0, x1, z1], high }, inset, gilt) {
  const w = x1 - x0, d = z1 - z0, short = Math.min(w, d), p = [], uv = [], i = [], k = inset ?? 1, X = u => x0 + w * (.5 + (u - .5) * k), Z = v => z0 + d * (.5 + (v - .5) * k);
  const rise = (x, z) => inset ? -.03 : .2 * short * smoothstep(0, .3 * short, Math.min(x - x0, x1 - x, z - z0, z1 - z));
  for (let b = 0; b <= CELLS; b++) for (let a = 0; a <= CELLS; a++) { const x = X(a / CELLS), z = Z(b / CELLS); p.push(x, high + rise(x, z), z); uv.push(a / CELLS, b / CELLS); }
  for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) { const q = b * (CELLS + 1) + a, r = q + CELLS + 1; i.push(q, q + 1, r + 1, q, r + 1, r); }
  if (inset) for (const [cx, cz, l, n] of [[.5, 0, w * k, .2], [.5, 1, w * k, .2], [0, .5, .2, d * k], [1, .5, .2, d * k]]) gilt.push(new THREE.BoxGeometry(l + .2, .12, n + .001).translate(X(cx), high - .06, Z(cz)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(i); g.computeVertexNormals(); return g;
}
/** A flight of stairs that leaves through the wall, up or down, as far as one sees of it. */
export function steps({ x, z, dx, dz, down, deep, half }, sides, stone) {
  const tread = deep / STEPS, at = (a, b) => [x + dx * a - dz * b, z + dz * a + dx * b], yaw = Math.atan2(dx, dz), low = down ? -1.2 : 0;
  for (let n = 0; n < STEPS; n++) { const top = down ? -.17 * (n + 1) : .17 * (n + 1), [cx, cz] = at((n + .5) * tread, 0); stone.push(new THREE.BoxGeometry(2 * half, top - low + .1, tread).rotateY(yaw).translate(cx, (top + low - .1) / 2, cz)); }
  const wall = (a, b) => sides.wall(...a, ...b, low, DOOR, 1);
  wall(at(0, -half), at(deep, -half)); wall(at(deep, -half), at(deep, half)); wall(at(deep, half), at(0, half));
  const [ax, az] = at(0, -half), [bx, bz] = at(deep, half); sides.level([Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)], DOOR, false, 1);
}
/** A block with a foot and a rim. `plinth`: how wide, deep and high. */
export function plinth({ at: [x, z], plinth: [w, d, h] }, stone) {
  for (const [grow, lo, hi] of [[0, 0, .12], [-.08, .12, h - .07], [0, h - .07, h]]) stone.push(new THREE.BoxGeometry(w + grow, hi - lo, d + grow).translate(x, (lo + hi) / 2, z));
}

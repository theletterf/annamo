import * as THREE from 'three';
import { H, TILE } from '../shared/land.js';

/* The ground of the far town. Its squares are drawn in blocks, because every mesh in view costs the phone a call of its own and the city has
   some two thousand squares. A square whose streets stand is left out of its block. */
const SIDE = 4; // squares along a block

const N = 5, STEP = TILE / N; // steps along a square
const along = f => [...Array(N).keys()].map(f), RIM = [...along(a => [a, 0]), ...along(a => [N, a]), ...along(a => [N - a, N]), ...along(a => [0, N - a])];
const CORNERS = (N + 1) ** 2 + RIM.length;

/** The triangles of a square, with a hem that hides the joint to its neighbors. The same for all of them. */
const TRIANGLES = (() => {
  const I = [], at = (a, b) => b * (N + 1) + a, low = (N + 1) ** 2;
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) I.push(at(a, b), at(a + 1, b + 1), at(a + 1, b), at(a, b), at(a, b + 1), at(a + 1, b + 1));
  RIM.forEach((p, k) => { const q = (k + 1) % RIM.length, A = at(...p), B = at(...RIM[q]); I.push(A, B, low + q, A, low + q, low + k); });
  return I;
})();

/** The corners of a square in the order of TRIANGLES, seen from `x0`, `z0`. */
function corners(i, j, x0, z0, P, normals) {
  const up = (a, b, d) => {
    const x = i * TILE + a * STEP, z = j * TILE + b * STEP;
    P.push(x - x0, H(x, z) - .35 - d, z - z0);
    const u = (H(x + 30, z) - H(x - 30, z)) / 60, v = (H(x, z + 30) - H(x, z - 30)) / 60, l = 127 / Math.hypot(u, 1, v);
    normals.push(-u * l, l, -v * l, 0);
  };
  for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) up(a, b, 0);
  for (const [a, b] of RIM) up(a, b, 7);
}

/** Writes the triangles of the squares that are not in `off` into the index. Returns how many numbers that are. */
export function fill(index, count, off) {
  let n = 0;
  for (let k = 0; k < count; k++) if (!off.has(k)) for (const t of TRIANGLES) index[n++] = k * CORNERS + t;
  return n;
}

/** Squares by block: those of one block lie side by side and wear the same photograph. One that is `alone` has a block to itself. */
export function blocksOf(tiles, pieceOf, alone = () => false) {
  const out = new Map();
  for (const [i, j] of tiles) {
    const key = alone(i, j) ? `${i},${j}` : [pieceOf(i, j), Math.floor(i / SIDE), Math.floor(j / SIDE), ''].join();
    if (!out.has(key)) out.set(key, []);
    out.get(key).push([i, j]);
  }
  return [...out.values()];
}

/** One block as a mesh, and `hide(k, off)` for its square number k. */
export function soilBlock(squares, material) {
  const P = [], normals = [], [x0, z0] = [0, 1].map(k => Math.min(...squares.map(s => s[k])) * TILE);
  for (const [i, j] of squares) corners(i, j, x0, z0, P, normals);
  const index = new Uint16Array(squares.length * TRIANGLES.length), off = new Set(), g = new THREE.BufferGeometry();
  fill(index, squares.length, off);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(normals), 4, true));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(g, material); mesh.position.set(x0, 0, z0);
  return { mesh, hide(k, gone) {
    if (off.has(k) === gone) return;
    if (gone) off.add(k); else off.delete(k);
    g.setDrawRange(0, fill(index, squares.length, off)); g.index.needsUpdate = true; mesh.visible = off.size < squares.length;
  } };
}

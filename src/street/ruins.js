import { THREE, hash } from '../shared/util.js';
import { H } from '../shared/land.js';
import { once } from '../landmarks/once.js';
import { Sheet } from '../landmarks/kit.js';
/* Walls without a roof, as the squares have them in `ruins`: an outline and how high the wall may stand. Their broken top edge is made up. */
const brick = once(() => { const s = new Sheet(8, 8, 64); s.stone('#a87558', .5, .1, 'rgba(70,35,20,.25)', 0, 0, 8, 8, .24); for (const [x, y, a, b] of [[.6, 1, 2.2, 1.1], [4.4, 3.6, 2.6, .9], [1.8, 6, 2.4, 1]]) s.r(x, y, a, b, 'rgba(206,180,142,.4)'); return s.stains(30, .14); });
const material = once(() => { const map = new THREE.CanvasTexture(brick().c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1 }); });
const smooth = t => t * t * (3 - 2 * t);
/** Changes slowly from place to place, 0 to 1. */
function rough(x, z, size) { x /= size; z /= size; const i = Math.floor(x), j = Math.floor(z), a = smooth(x - i), b = smooth(z - j); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
/** How high a wall still stands at a place, in metres: `high` at most, in parts only a course or two. */
export const standing = (x, z, high) => .35 + (high - .35) * Math.min(1, .12 + rough(x, z, 23) * .75 + rough(x, z, 3.1) * .28);
/** A ring with points no more than `step` metres apart, so that its top can go up and down. */
function parted(r, step) {
  const o = [];
  for (let i = 0; i < r.length; i += 2) { const a = r[i], b = r[i + 1], c = r[(i + 2) % r.length], d = r[(i + 3) % r.length], n = Math.ceil(Math.hypot(c - a, d - b) / step) || 1; for (let k = 0; k < n; k++) o.push([a + (c - a) * k / n, b + (d - b) * k / n]); }
  return o;
}
const area = r => r.reduce((s, [a, b], i) => { const [c, d] = r[(i + 1) % r.length]; return s + a * d - c * b; }, 0);

/** Builds a square's ruins, and lets nobody drive through them. */
export function* raiseRuins(t) {
  const P = [], N = [], U = [], C = [], I = []; let n = 0;
  const point = (x, y, z, nx, ny, nz, u, v, c) => { P.push(x, y, z); N.push(nx, ny, nz); U.push(u, v); C.push(c, c * .98, c * .95); return P.length / 3 - 1; };
  for (const [high, rings] of t.W.ruins) {
    const X = t.ox, Z = t.oz, parts = rings.map((r, k) => { const q = parted(r, 3.2); return area(q) > 0 === !k ? q : q.reverse(); }), shade = .8 + hash(parts[0][0][0], parts[0][0][1]) * .35;
    const top = (x, z) => H(x + X, z + Z) + standing(x + X, z + Z, high);
    for (const q of parts) {
      let run = 0;
      q.forEach(([a, b], i) => {
        const [c, d] = q[(i + 1) % q.length], L = Math.hypot(c - a, d - b); if (L < .01) return;
        const nx = (d - b) / L, nz = -(c - a) / L, y0 = H(a + X, b + Z) - .3, y1 = H(c + X, d + Z) - .3, h0 = top(a, b), h1 = top(c, d), u0 = run / 8, u1 = (run + L) / 8; run += L;
        const k = point(a, y0, b, nx, 0, nz, u0, 0, shade * .8); point(c, y1, d, nx, 0, nz, u1, 0, shade * .8); point(c, h1, d, nx, 0, nz, u1, (h1 - y1) / 8, shade); point(a, h0, b, nx, 0, nz, u0, (h0 - y0) / 8, shade);
        I.push(k, k + 2, k + 1, k, k + 3, k + 2); if (L > .5) t.solid.push([a + X, b + Z, c + X, d + Z]);
      });
    }
    const V = parts.map(q => q.map(p => new THREE.Vector2(...p))), at = P.length / 3; for (const [a, b] of parts.flat()) point(a, top(a, b), b, 0, 1, 0, a / 8, b / 8, shade * 1.12);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(V[0], V.slice(1))) I.push(at + a, at + c, at + b);
    if (++n % 12 === 0) yield;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, material()); m.receiveShadow = true; m.castShadow = true; t.own(m); yield;
}

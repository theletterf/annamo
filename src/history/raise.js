import { Drape, H, drops } from '../shared/land.js';
import * as THREE from 'three';
import { MARBLE, ROAD, SUPPOSED, SURVEYED } from './plans.js';
/* Plans on the ground as low walls. No source says how high anything stood, so all walls have one height. */
/** Metres above the ground, and the color: brick for what was surveyed, sand for what is supposed, basalt for roads, white for the marble plan. */
export const DRAWN = { [SURVEYED]: [1.1, '#c4452a'], [SUPPOSED]: [.8, '#e0b04a'], [ROAD]: [.12, '#4d5f78'], [MARBLE]: [.16, '#f7f3ea'] };
const SIDE = .62; // how much darker the sides are than the tops
/** What is built up piece by piece: points, their colors and the triangles between them. */
class Heap {
  P = []; C = []; I = [];
  /** Adds a point, `k` being how light it is, and gives its number. */
  put(x, y, z, { r, g, b }, k) { this.P.push(x, y, z); this.C.push(r * k, g * k, b * k); return this.P.length / 3 - 1; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.C), 3));
    g.setIndex(this.I); g.computeBoundingSphere();
    return g;
  }
}
/** The top of a wall, or what lies flat. */
function lid(heap, rings, high, paint, ox, oz) {
  const top = new Drape(ox, oz), first = heap.P.length / 3;
  top.poly(rings, high);
  for (let i = 0; i < top.p.length; i += 3) heap.put(top.p[i], top.p[i + 1], top.p[i + 2], paint, 1);
  for (const i of top.i) heap.I.push(first + i);
}
/** One straight side, cut where the ground folds. */
function side(heap, [x0, z0, x1, z1], high, paint, ox, oz) {
  const cuts = drops(x0, z0, x1, z1, ox, oz), at = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
  const k = SIDE + .2 * Math.abs(x1 - x0) / (Math.hypot(x1 - x0, z1 - z0) || 1); // sides that face north or south are a little lighter
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = at(cuts[c]), b = at(cuts[c + 1]), ya = H(a[0] + ox, a[1] + oz), yb = H(b[0] + ox, b[1] + oz);
    const q = [heap.put(a[0], ya - .2, a[1], paint, k), heap.put(b[0], yb - .2, b[1], paint, k), heap.put(b[0], yb + high, b[1], paint, k), heap.put(a[0], ya + high, a[1], paint, k)];
    heap.I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
}
/** The plans of one square as one piece; its points count from the corner of the square. */
export function raise({ x: ox, z: oz, plans }) {
  const heap = new Heap();
  for (const { drawn, shapes } of plans) {
    const [high, color] = DRAWN[drawn], paint = new THREE.Color(color);
    for (const rings of shapes) {
      const own = rings.map(line => line.map((v, i) => v - (i % 2 ? oz : ox)));
      lid(heap, own, high, paint, ox, oz);
      if (drawn === MARBLE) continue; // lines cut into a stone: nothing stands up
      for (const line of own) for (let i = 0; i < line.length; i += 2) side(heap, [line[i], line[i + 1], line[(i + 2) % line.length], line[(i + 3) % line.length]], high, paint, ox, oz);
    }
  }
  return heap.geometry();
}

import { Drape, H, drops } from '../shared/land.js';
import * as THREE from 'three';
import { MARBLE, ROAD, SUPPOSED, SURVEYED } from './plans.js';
/* Plans on the ground as low walls. No source says how high anything stood, so all walls have one height. */
/** Metres above the ground, and the color: brick for what was surveyed, sand for what is supposed, basalt for roads, white for the marble plan. */
export const DRAWN = { [SURVEYED]: [1.1, '#c4452a'], [SUPPOSED]: [.8, '#e0b04a'], [ROAD]: [.12, '#4d5f78'], [MARBLE]: [.16, '#f7f3ea'] };
const SIDE = .62; // how much darker the sides are than the tops
/** The plans of one square as one piece; its points count from the corner of the square. */
export function raise({ x: ox, z: oz, plans }) {
  const P = [], C = [], I = [], color = new THREE.Color();
  for (const { drawn, shapes } of plans) {
    const [high, paint] = DRAWN[drawn], { r, g, b } = color.set(paint);
    const put = (x, y, z, k) => { P.push(x, y, z); C.push(r * k, g * k, b * k); return P.length / 3 - 1; };
    for (const rings of shapes) {
      const own = rings.map(line => line.map((v, i) => v - (i % 2 ? oz : ox))), top = new Drape(ox, oz);
      top.poly(own, high);
      const first = P.length / 3;
      for (let i = 0; i < top.p.length; i += 3) put(top.p[i], top.p[i + 1], top.p[i + 2], 1);
      for (const i of top.i) I.push(first + i);
      if (drawn === MARBLE) continue; // lines cut into a stone: nothing stands up
      for (const line of own) for (let i = 0; i < line.length; i += 2) {
        const x0 = line[i], z0 = line[i + 1], x1 = line[(i + 2) % line.length], z1 = line[(i + 3) % line.length], cuts = drops(x0, z0, x1, z1, ox, oz);
        const k = SIDE + .2 * Math.abs(x1 - x0) / (Math.hypot(x1 - x0, z1 - z0) || 1); // sides that face north or south are a little lighter
        for (let c = 0; c + 1 < cuts.length; c++) {
          const a = [x0 + (x1 - x0) * cuts[c], z0 + (z1 - z0) * cuts[c]], b = [x0 + (x1 - x0) * cuts[c + 1], z0 + (z1 - z0) * cuts[c + 1]];
          const ya = H(a[0] + ox, a[1] + oz), yb = H(b[0] + ox, b[1] + oz);
          const q = [put(a[0], ya - .2, a[1], k), put(b[0], yb - .2, b[1], k), put(b[0], yb + high, b[1], k), put(a[0], ya + high, a[1], k)];
          I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setIndex(I); g.computeBoundingSphere();
  return g;
}

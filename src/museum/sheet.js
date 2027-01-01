import { THREE } from '../shared/util.js';
/** Flat pieces gathered for one material. */
export class Sheet {
  p = []; n = []; uv = []; i = [];
  /** Four corners, left to right and then up, as seen from the side the normal points to. */
  quad(a, b, c, d, n, [u0, v0, u1, v1]) {
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let t = 0; t < 4; t++) this.n.push(...n);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A piece of wall from (x0, z0) to (x1, z1), left to right for who stands before it. */
  wall(x0, z0, x1, z1, y0, y1, size, uv) { const l = Math.hypot(x1 - x0, z1 - z0), u = (x0 + z0) / size; this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [(z0 - z1) / l, 0, (x1 - x0) / l], uv || [u, y0 / size, u + l / size, y1 / size]); }
  /** A level piece, seen from above or from below. */
  level([x0, z0, x1, z1], y, up, size) { const uv = [x0 / size, -z1 / size, x1 / size, -z0 / size]; if (up) this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], uv); else this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], uv); }
  mesh(material) {
    const g = new THREE.BufferGeometry(), set = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2); g.setIndex(this.i);
    return new THREE.Mesh(g, material);
  }
}

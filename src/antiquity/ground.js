import * as THREE from 'three';
import { Solid } from './solid.js';

/* The ground of the old city: heights on a grid, with the decks of the bridges above it. Between two heights the ground is flat triangles, as it is drawn. */
const RAMP = 4; // metres at either end of a bridge that reach into the bank
const PATCH = 16; // squares of the grid along the side of one mesh

/** Heights in metres from the steps in the file. */
export function readHeights({ nx, nz, d }) {
  const h = new Float32Array(nx * nz);
  for (let j = 0, i = 0, first = 0; j < nz; j++) {
    first += d[i];
    let v = first;
    h[i++] = v / 10;
    for (let k = 1; k < nx; k++, i++) { v += d[i]; h[i] = v / 10; }
  }
  return h;
}
/** How a bridge runs: `along(x, z)` says how far one is on it, from 0 to 1, and how far beside its middle. */
function deck(b, land, water) {
  const [ax, az] = b.from, [bx, bz] = b.to, long = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / long, uz = (bz - az) / long;
  const ends = [land(ax, az), land(bx, bz)], rise = Math.max(.8, water + 7 - Math.min(...ends));
  return {
    ...b, long, ux, uz,
    along: (x, z) => [((x - ax) * ux + (z - az) * uz) / long, (z - az) * ux - (x - ax) * uz],
    high: t => ends[0] + (ends[1] - ends[0]) * t + rise * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** .8
  };
}

export class Ground {
  constructor({ heights, water, bridges, box, edge }) {
    Object.assign(this, { grid: heights, h: readHeights(heights), water, box, edge });
    this.bridges = bridges.map(b => deck(b, (x, z) => this.land(x, z), water));
  }
  /** The height of the land, whatever bridge runs above. */
  land(x, z) {
    const { x: x0, z: z0, nx, nz, step } = this.grid, h = this.h;
    const a = Math.min(nx - 1.001, Math.max(0, (x - x0) / step)), b = Math.min(nz - 1.001, Math.max(0, (z - z0) / step));
    const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * nx + i, p = h[k], t = h[k + nx + 1];
    return u >= v ? p + u * (h[k + 1] - p) + v * (t - h[k + 1]) : p + v * (h[k + nx] - p) + u * (t - h[k + nx]);
  }
  bridge(x, z) {
    for (const b of this.bridges) {
      const [t, side] = b.along(x, z);
      if (Math.abs(side) <= b.wide / 2 + .2 && t * b.long > -RAMP && (t - 1) * b.long < RAMP) return b.high(t);
    }
    return -Infinity;
  }
  height(x, z) { return Math.max(this.land(x, z), this.bridge(x, z)); }
  /** Which way is up, over the length of a cart. */
  slope(x, z, ux, uz, d = 1.5) { return (this.height(x + ux * d, z + uz * d) - this.height(x - ux * d, z - uz * d)) / (2 * d); }
  wet(x, z) { return this.land(x, z) < this.water + .5 && this.bridge(x, z) < this.water; }
  /** Back from the water and from the edge of this world. Returns the direction, or null. */
  out(p, r) {
    const [a, b, c, d] = this.box, e = this.edge + r, x = Math.min(c - e, Math.max(a + e, p.x)), z = Math.min(d - e, Math.max(b + e, p.z));
    if (x !== p.x || z !== p.z) {
      const n = [Math.sign(x - p.x), Math.sign(z - p.z)], l = Math.hypot(...n);
      Object.assign(p, { x, z });
      return [n[0] / l, n[1] / l];
    }
    if (!this.wet(p.x, p.z)) return null;
    const gx = this.land(p.x + 2, p.z) - this.land(p.x - 2, p.z), gz = this.land(p.x, p.z + 2) - this.land(p.x, p.z - 2), l = Math.hypot(gx, gz) || 1;
    for (let i = 0; i < 12 && this.wet(p.x, p.z); i++) { p.x += gx / l * .15; p.z += gz / l * .15; }
    return [gx / l, gz / l];
  }
  /** The parapets of the bridges. */
  rails(solid = new Solid()) {
    for (const b of this.bridges) for (const s of [-1, 1]) {
      const o = s * (b.wide / 2), at = d => [b.from[0] + b.ux * d - b.uz * o, b.from[1] + b.uz * d + b.ux * o];
      solid.wall(...at(0), ...at(b.long));
    }
    return solid;
  }
  /** The land as meshes of `material`, whose pictures lie over the whole of it. */
  build(material) {
    const { x: x0, z: z0, nx, nz, step } = this.grid, group = new THREE.Group();
    for (let j = 0; j < nz - 1; j += PATCH) for (let i = 0; i < nx - 1; i += PATCH) group.add(this.#patch(i, j, Math.min(PATCH, nx - 1 - i), Math.min(PATCH, nz - 1 - j), { x0, z0, nx, nz, step }, material));
    return group;
  }
  #patch(i0, j0, w, l, { x0, z0, nx, nz, step }, material) {
    const at = [], normal = [], index = [], h = (i, j) => this.h[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
    for (let j = j0; j <= j0 + l; j++) for (let i = i0; i <= i0 + w; i++) {
      at.push(x0 + i * step, h(i, j), z0 + j * step);
      const gx = h(i - 1, j) - h(i + 1, j), gz = h(i, j - 1) - h(i, j + 1), n = Math.hypot(gx, 2 * step, gz);
      normal.push(gx / n, 2 * step / n, gz / n);
    }
    for (let j = 0; j < l; j++) for (let i = 0; i < w; i++) { const k = j * (w + 1) + i; index.push(k, k + w + 2, k + 1, k, k + w + 1, k + w + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

import * as THREE from 'three';

/* Gathers flat faces of one look into meshes of a few hundred metres, so that what is out of sight is not drawn. */
const CELL = 220;
/** What a face shows; surface.js draws it. */
export const LOOK = { plain: 0, flats: 1, town: 2, tiles: 3, ashlar: 4, arches: 5, brick: 6, seats: 7, relief: 8, cloth: 9 };
const shade = new THREE.Color();
const known = new Map();
/** A colour as three bytes, the way the graphics card wants it. */
function bytes(color) {
  if (!known.has(color)) known.set(color, shade.set(color).toArray().map(v => Math.round(Math.sqrt(v) * 255)));
  return known.get(color);
}

/** Faces that become one mesh. */
export class Part {
  at = []; normal = []; color = []; face = []; index = [];
  get count() { return this.at.length / 3; }
  /** What has been gathered, as one mesh that never moves. */
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.normal), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.color), 4, true));
    g.setAttribute('aFace', new THREE.Float32BufferAttribute(this.face, 4));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

export class Mesher {
  parts = new Map();
  /** The part of the city that what stands at (x, z) belongs to. */
  part(x, z) {
    const key = Math.floor(x / CELL) + '_' + Math.floor(z / CELL);
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, p = new Part());
    return p;
  }
  /** A flat face with corners [x, y, z], anticlockwise as seen; `uv` has a pair for each corner `top` is how high the wall goes, and `seed`, under 255, tells a house from the others. */
  face(part, corners, color, look = 0, uv = null, top = 0, seed = 255) {
    const k = part.count, [a, b] = corners, c = corners.at(-1), rgb = bytes(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    corners.forEach((p, i) => {
      part.at.push(p[0], p[1], p[2]);
      part.normal.push(nx / l * 127, ny / l * 127, nz / l * 127, 0);
      part.color.push(rgb[0], rgb[1], rgb[2], seed);
      part.face.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, look, top);
    });
    for (let i = 1; i < corners.length - 1; i++) part.index.push(k, k + i, k + i + 1);
  }
  /** The meshes, all with one material. */
  build(material) {
    const group = new THREE.Group();
    for (const p of this.parts.values()) group.add(p.mesh(material));
    this.parts.clear();
    return group;
  }
}

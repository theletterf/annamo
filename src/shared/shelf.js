import * as THREE from 'three';
/* Before every picture three.js goes through all that stands in the scene, the hidden things too. A square of the city holds a few
   thousand small batches of which a rider sees a hundred or two, and on a phone going past the rest took longer than drawing some of
   them. So they lie on a shelf: `children` are only those that show, `all` is everything. */
export class Shelf extends THREE.Group {
  all = []; #stale = false;
  constructor() { super(); this.matrixAutoUpdate = false; }
  /** Takes in a mesh that never moves. */
  add(mesh) {
    this.all.push(mesh); mesh.parent = this; mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.multiplyMatrices(this.matrixWorld, mesh.matrix);
    if (mesh.visible) this.children.push(mesh);
    return this;
  }
  /** Shows a mesh of its own or hides it, from the next `settle` on. */
  show(mesh, on) { if (mesh.visible !== on) { mesh.visible = on; this.#stale = true; } }
  settle() {
    if (!this.#stale) return;
    this.#stale = false; let n = 0;
    for (const m of this.all) if (m.visible) this.children[n++] = m;
    this.children.length = n;
  }
  /** Whoever loads, hides or frees things needs them all. */
  traverse(callback) { callback(this); for (const m of this.all) m.traverse(callback); }
}

/** A group in which nothing ever moves: its places are worked out once, not again for every picture. */
export function still(group) {
  const work = group.updateMatrixWorld;
  group.updateMatrixWorld(true);
  group.updateMatrixWorld = function (force) { if (force) work.call(this, true); };
  return group;
}

/** Low things all over town, each drawn only for who is within its own reach: from further off, houses hide it. One object looks after all
   of them, because three.js goes through every switch by itself for every picture. The renderer calls `update` as for any LOD. */
const STRIDE = 8; // metres the camera goes before they are looked through again
export class Sights extends THREE.LOD {
  all = []; #seen = new THREE.Vector3(Infinity); #here = new THREE.Vector3();
  constructor() { super(); this.matrixAutoUpdate = false; }
  /** Takes in a mesh that never moves. Until the first picture all of them count as near, so that their shaders are made ready. */
  take(mesh, reach) {
    mesh.geometry.computeBoundingBox();
    const at = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    mesh.geometry.translate(-at.x, -at.y, -at.z); mesh.position.copy(at); mesh.updateMatrix(); mesh.matrixWorld.copy(mesh.matrix);
    mesh.matrixAutoUpdate = false; mesh.parent = this;
    this.all.push({ mesh, at, reach }); this.children.push(mesh); this.#seen.setScalar(Infinity);
  }
  update(camera) {
    const here = this.#here.setFromMatrixPosition(camera.matrixWorld);
    if (here.distanceToSquared(this.#seen) < STRIDE ** 2) return;
    this.#seen.copy(here); let n = 0;
    for (const { mesh, at, reach } of this.all) if (at.distanceToSquared(here) < reach ** 2) this.children[n++] = mesh;
    this.children.length = n;
  }
  /** Nothing in here ever moves. */
  updateMatrixWorld() {}
  /** Whoever loads, hides or frees things needs them all. */
  traverse(callback) { callback(this); for (const { mesh } of this.all) mesh.traverse(callback); }
}

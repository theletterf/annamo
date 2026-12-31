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

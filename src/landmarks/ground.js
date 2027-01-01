import { THREE } from '../shared/util.js';
/* A drawing is made on a level floor, at the height of the ground in one place. Where the street falls away from there, its foot hung in
   the air. Here what stands on the floor is pulled down to the ground under it. */
const FOOT = .1, DEEP = .4, ROUND = 6; // metres: what counts as standing on the floor, how far into the ground, and how far round to look

/** `group` is placed and in the scene. Meshes with `userData.follow` go up and down with the ground as a whole, as a fence does. */
export function ground(group, H) {
  group.updateMatrixWorld(true);
  const level = group.position.y, p = new THREE.Vector3(), back = new THREE.Matrix4(), done = new Set();
  const lowest = (x, z) => Math.min(H(x, z), H(x - ROUND, z), H(x + ROUND, z), H(x, z - ROUND), H(x, z + ROUND)) - level - DEEP;
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || done.has(o.geometry)) return;
    done.add(o.geometry); back.copy(o.matrixWorld).invert();
    const at = o.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      const y = p.y - level;
      if (o.userData.follow) p.y += H(p.x, p.z) - level;
      else if (y <= FOOT && lowest(p.x, p.z) < y) p.y = level + lowest(p.x, p.z);
      else continue;
      p.applyMatrix4(back); at.setXYZ(i, p.x, p.y, p.z);
    }
    at.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
}

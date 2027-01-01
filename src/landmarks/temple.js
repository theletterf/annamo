import { TEMPLE } from '#city/scenery';
import { H } from '../shared/land.js';
import { THREE } from '../shared/util.js';
import { ground } from './ground.js';

/** The one building that is seen from everywhere, drawn from the start. Null for a city without one. */
export function raiseTemple(scene, solid) {
  if (!TEMPLE) return null;
  const [x, z] = TEMPLE.at, group = new THREE.Group();
  group.position.set(x, H(x, z), z);
  group.userData.at = [x, z];
  scene.add(group);
  const lights = TEMPLE.build(group, { push: ([a, b, c, d]) => solid.push([a + x, b + z, c + x, d + z]) });
  ground(group, H);
  return { group, lights };
}

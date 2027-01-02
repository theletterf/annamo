import * as THREE from 'three';
import { Fronts } from './fronts.js';
import { Ground } from './ground.js';
import { raiseHouse, readHouse } from './houses.js';
import { Mesher } from './mesher.js';
import { aqueduct, raise, raiseBridge } from './monuments.js';
import { Solid } from './solid.js';
import { groundMaterial, wallMaterial, waterMaterial } from './surface.js';
import { plant, standColumns, standStatues } from './trees.js';

/* The whole old city, put up once: it is small enough to stay. */
const BATCH = 900; // houses between two looks at the clock

/** What one bumps into, without any drawing but the shapes: also for the tests. `models`: open models for some of the buildings (models.js). Yields how far it is, from 0 to 1. */
export function* gather(city, models = {}) {
  const solid = new Solid(), ground = new Ground(city), mesh = new Mesher(), columns = [], statues = [], tools = { mesh, solid, columns, statues, models };
  ground.rails(solid);
  for (const m of city.monuments) raise(m, ground, tools);
  for (const b of ground.bridges) raiseBridge(b, ground, tools);
  if (city.aqueduct) aqueduct(city.aqueduct, ground, tools);
  yield .1;
  const houses = city.houses.map(readHouse);
  for (let i = 0; i < houses.length; i++) { raiseHouse(houses[i], ground, tools, i); if (i % BATCH === BATCH - 1) yield .1 + .9 * i / houses.length; }
  return { solid, ground, mesh, columns, statues, houses };
}

const SKY = new THREE.Color('#a9c0d2');
function river(city, { time }) {
  const shape = ring => Array.from({ length: ring.length / 2 }, (_, i) => new THREE.Vector2(ring[i * 2], -ring[i * 2 + 1])), group = new THREE.Group(), mat = waterMaterial(time, SKY);
  for (const r of city.river) {
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shape(r))).rotateX(-Math.PI / 2), mat);
    m.position.y = city.water; m.receiveShadow = true; group.add(m);
  }
  return group;
}
/** Hazy land beyond the edge, so that the world does not end in the air. */
function beyond(city, haze) {
  const [a, b, c, d] = city.box, m = new THREE.Mesh(new THREE.RingGeometry(1, 3200, 48, 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: new THREE.Color(haze).multiplyScalar(.45) }));
  m.position.set((a + c) / 2, city.water - 3, (b + d) / 2);
  return m;
}
/** Builds everything into `scene`. `tell(part)` is awaited now and then, so that the page can show how far it is. */
export async function build(scene, { city, picture, models }, air, tell) {
  const work = gather(city, models);
  let step = work.next();
  while (!step.done) { await tell(step.value); step = work.next(); }
  const { solid, ground, mesh, columns, statues, houses } = step.value;
  const walls = wallMaterial(), fronts = new Fronts(houses, { solid, ground }, walls), many = [...plant(city.trees, ground, solid), standColumns(columns), standStatues(statues)];
  scene.add(mesh.build(walls), fronts.group, ground.build(groundMaterial(picture, city.box)), river(city, air), beyond(city, air.haze), ...many);
  return { solid, ground, houses, many, fronts };
}

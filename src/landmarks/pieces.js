/* A city's drawings say where they go, and this puts them there. A drawing that stands in the city exports `PIECE`, with what it has of:
     houses: {number: drawing}            houses by their number on the map, as in LANDMARKS
     spots: [{x, z, build, …}]            monuments at a spot, as in SPOTS
     walls: [[x0, z0, x1, z1]]            what stops a wheel
     steps: (x, z, y) => height           steps outdoors
     taken: (x, z) => boolean             where nothing else may stand
     gone: (x, z, h) => boolean           far blocks that would stand inside it
     tiles: Set of 'i_j' and street(g, t, at)   street furniture of these tiles: `g` stands in the city's own metres, `at.street(x, z)` and
                                          `at.height(x, z)` are the ground there, `at.season` the season
     skyline(scene)                       what can be made out from all over town, adding itself
     stands(stand)                        the same from parts: `stand(w => …, reach)` draws one, seen only within `reach` metres if given
     moving(t, gone)                      what moves by itself, by the second
   The city's scenery.js lists its pieces, in the order they are drawn, and exports what `assemble` makes of them. */
import { THREE, Work } from './kit.js';
import { still } from '../shared/shelf.js';

/** Low things are drawn only for who is within `reach` metres: from further off, houses hide them. */
function within(mesh, reach) { const c = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()), l = new THREE.LOD(); mesh.geometry.translate(-c.x, -c.y, -c.z); l.position.copy(c); l.addLevel(mesh, 0); l.addLevel(new THREE.Object3D(), reach); return l; }
function standIn(scene, draw, reach = 0) { const g = new THREE.Group(), w = new Work([], 0); draw(w); w.done(g); if (reach) for (const m of [...g.children]) g.add(within(m, reach)); g.userData.loose = true; scene.add(g); still(g); }

export function assemble(pieces) {
  const all = key => pieces.flatMap(p => p[key] ?? []), having = key => pieces.filter(p => p[key]);
  const taking = having('taken'), stepped = having('steps'), hiding = having('gone'), furnishing = having('street'), moved = having('moving');
  return {
    LANDMARKS: Object.assign({}, ...pieces.map(p => p.houses)),
    SPOTS: all('spots'),
    WALLS: all('walls'),
    taken: (x, z) => taking.some(p => p.taken(x, z)),
    steps: (x, z, y) => stepped.reduce((h, p) => Math.max(h, p.steps(x, z, y)), -Infinity),
    gone: (x, z, h) => hiding.some(p => p.gone(x, z, h)),
    moving: (t, gone) => { for (const p of moved) p.moving(t, gone); },
    /** `stand` gives a group in the city's own metres. */
    *street(t, stand, season) {
      for (const p of furnishing) {
        if (!p.tiles.has(t.i + '_' + t.j)) continue;
        const g = stand(0); p.street(g, t, { street: (x, z) => t.street(x - t.ox, z - t.oz), height: (x, z) => t.height(x - t.ox, z - t.oz), season }); g.updateMatrixWorld(true); yield 1;
      }
    },
    skyline(scene) { for (const p of pieces) { p.skyline?.(scene); p.stands?.((draw, reach) => standIn(scene, draw, reach)); } },
  };
}

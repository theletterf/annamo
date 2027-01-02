import { MOBILE } from '../shared/detail.js';
import { clamp } from '../shared/numbers.js';
import { night } from '../render/night.js';
import { fromSquare } from '../shared/ring.js';
import { THREE } from '../shared/util.js';
import { makeLabels } from './labels.js';
import { CELL, readPlans, standingOn } from './plans.js';
import { raise } from './raise.js';
/* The city of another time over today's: the ground plans of a period as low walls in the streets, faint where a house of today hides them, and the names of places. */
const REACH = MOBILE ? 260 : 420, FAINT = .2, CLEAR = 1;
/** The square to raise next: the nearest one that is not up yet, or null. */
function nextSquare(squares, up, far, reach) {
  let next = null, least = reach;
  for (const [key, s] of squares) if (!up.has(key) && far(s) < least) { least = far(s); next = key; }
  return next;
}
/** `load(id)` brings the file of a period. */
export function makeHistory({ scene, load }) {
  const plain = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const through = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: FAINT, depthWrite: false, depthFunc: THREE.GreaterDepth });
  const group = new THREE.Group(), labels = makeLabels(scene), up = new Map(), known = new Map();
  group.name = 'history'; group.matrixAutoUpdate = false; scene.add(group);
  let plans = null, wanted = '';
  function down(key) { const s = up.get(key); s.removeFromParent(); s.children[0].geometry.dispose(); up.delete(key); }
  function clear() { for (const key of [...up.keys()]) down(key); labels.clear(); plans = null; }
  function stand(s) {
    const box = new THREE.Group(), geometry = raise(s); box.position.set(s.x, 0, s.z);
    const seen = new THREE.Mesh(geometry, plain), hidden = new THREE.Mesh(geometry, through); hidden.renderOrder = 4;
    for (const o of [seen, hidden, box]) o.matrixAutoUpdate = false;
    box.add(seen, hidden); box.updateMatrix(); group.add(box); box.updateMatrixWorld(true);
    return box;
  }
  return {
    /** Shows a period, or none. The last one asked for wins, whichever file comes first. Says whether it is this one that now shows. */
    async show(id) {
      wanted = id;
      if (!id) { clear(); return false; }
      if (!known.has(id)) known.set(id, readPlans(await load(id)));
      if (wanted !== id) return false;
      clear(); plans = known.get(id);
      return true;
    },
    get on() { return !!plans; },
    get plans() { return plans; },
    get places() { return plans?.places ?? []; },
    at: (x, z) => plans && standingOn(plans, x, z),
    /** Call now and then: raises what is near, one square at a time, and takes down what is far. `up`: the height of the eye over the street. */
    step(eye, height = 0) {
      if (!plans) return;
      const reach = REACH + Math.min(900, Math.max(0, height - 10) * 5), far = s => fromSquare(eye.x, eye.z, s.x, s.z, CELL);
      for (const key of [...up.keys()]) if (far(plans.squares.get(key)) > reach + CELL) down(key);
      const next = nextSquare(plans.squares, up, far, reach);
      if (next) up.set(next, stand(plans.squares.get(next)));
      through.opacity = FAINT + (CLEAR - FAINT) * clamp((height - 12) / 50); // from above the roofs hide nearly all, and the plan is what one looks for
      const bright = 1 - .6 * night.value; // they make no light of their own, but can still be read in the dark
      plain.color.setScalar(bright); through.color.setScalar(bright);
      labels.step(plans.places, eye, 1 - .35 * night.value);
    }
  };
}

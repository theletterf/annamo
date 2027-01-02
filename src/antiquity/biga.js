import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blob, loft } from '../shared/creature.js';
import { clamp } from '../shared/numbers.js';

/* The biga: a light racing chariot with two horses and its driver. Ahead is -z, the ground y = 0 and the axle stands over the middle. */
const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), rope = new THREE.LineBasicMaterial({ color: '#2a1a10' });
export const TEAM = 2.75; // metres from the axle to the middle of the horses
const WHEEL = .5, FLOOR = .6, TURN = 2 * Math.PI;
const mesh = (g, into) => { const m = new THREE.Mesh(g, paint); m.castShadow = true; into?.add(m); return m; };
const joint = (into, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); into.add(g); return g; };

/** A plain shape in one colour, ready to be merged with the lofted ones. */
function dyed(g, color) {
  const flat = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]), n = flat.attributes.position.count, c = new THREE.Color(color);
  flat.deleteAttribute('uv');
  flat.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return flat;
}
const box = (w, h, l, x, y, z, color) => dyed(new THREE.BoxGeometry(w, h, l).translate(x, y, z), color);
const rod = (r, l, color, n = 8) => dyed(new THREE.CylinderGeometry(r, r, l, n), color);

const COATS = [['#6b3d22', '#1d120c'], ['#c9bfb0', '#8d8376']];
/** A horse whose legs, neck and tail move. */
function horse([coat, dark]) {
  const all = new THREE.Group(), trunk = joint(all, 0, 0, 0);
  mesh(mergeGeometries([
    loft([[0, 1.2, .86, .1, .12, coat], [0, 1.2, .74, .25, .28, coat], [0, 1.18, .45, .3, .33, coat], [0, 1.12, .05, .29, .32, coat], [0, 1.12, -.35, .27, .33, coat], [0, 1.16, -.62, .22, .29, coat], [0, 1.2, -.76, .1, .15, coat]], 12),
    dyed(new THREE.TorusGeometry(.3, .035, 5, 16).scale(1, 1.1, 1).translate(0, 1.13, -.3), '#8a1f17'),
    box(.5, .05, .36, 0, 1.44, -.2, '#8a1f17')
  ]), trunk);
  const neck = joint(trunk, 0, 1.28, -.6);
  mesh(mergeGeometries([
    loft([[0, -.16, .06, .15, .27, coat], [0, .12, -.18, .12, .22, coat], [0, .4, -.4, .095, .17, coat], [0, .56, -.52, .09, .14, coat]], 10),
    loft([[0, .62, -.44, .08, .09, coat], [0, .55, -.62, .095, .13, coat], [0, .36, -.84, .07, .09, coat], [0, .2, -1.0, .055, .07, dark]], 10),
    loft([[0, .7, -.5, .03, .07, dark], [0, .5, -.28, .035, .1, dark], [0, .2, -.02, .035, .1, dark], [0, -.0, .16, .02, .05, dark]], 6),
    ...[-1, 1].map(s => blob([s * .06, .72, -.47], [.022, .075, .03], coat, 6)),
    ...[-1, 1].map(s => blob([s * .085, .53, -.66], [.014, .022, .024], '#0b0705', 6)),
    dyed(new THREE.TorusGeometry(.105, .012, 4, 12).rotateX(.7).translate(0, .33, -.86), '#4a1a10')
  ]), neck);
  const tail = joint(trunk, 0, 1.32, .84);
  mesh(loft([[0, 0, 0, .04, .04, dark], [0, -.1, .16, .07, .07, dark], [0, -.45, .26, .075, .07, dark], [0, -.8, .24, .02, .02, dark]], 7), tail);
  const legs = [[-.15, .58, 0], [.15, .58, 0], [-.14, -.5, 1], [.14, -.5, 1]].map(([x, z, front]) => {
    const hip = joint(trunk, x, 1.0, z), up = front ? .1 : .13;
    mesh(loft([[0, .12, 0, up, up * 1.5, coat], [0, -.15, 0, up * .8, up * 1.1, coat], [0, -.47, 0, .055, .065, coat]], 8), hip);
    const knee = joint(hip, 0, -.47, 0);
    mesh(loft([[0, .03, 0, .055, .062, coat], [0, -.2, 0, .038, .045, dark], [0, -.4, 0, .04, .046, dark], [0, -.45, -.02, .055, .065, '#17100b'], [0, -.53, -.03, .065, .08, '#17100b']], 7), knee);
    return { hip, knee, front };
  });
  return { all, trunk, neck, tail, legs };
}
/** When each leg comes forward, as parts of a stride: left and right behind, left and right in front. */
const STEPS = { walk: [0, .5, .25, .75], trot: [0, .5, .5, 0], gallop: [0, .12, .5, .62] };
/** The steps, the length of a stride and how far the legs swing at a speed in metres a second. */
export function gait(v) {
  const s = Math.abs(v);
  if (s < 2.4) return { steps: STEPS.walk, stride: 1.9, swing: .36 * clamp(s / .6), bob: .02 };
  if (s < 7) return { steps: STEPS.trot, stride: 2.7 + (s - 2.4) * .2, swing: .5, bob: .05 };
  return { steps: STEPS.gallop, stride: 4.4 + (s - 7) * .24, swing: .78, bob: .1 };
}
function move(h, phase, v, t) {
  const { steps, swing, bob } = gait(v), fast = Math.abs(v) >= 7;
  h.legs.forEach(({ hip, knee, front }, i) => {
    const a = (phase + steps[i]) * TURN, lift = Math.max(0, Math.cos(a));
    hip.rotation.x = Math.sin(a) * swing + (fast ? (front ? .12 : -.08) : 0);
    knee.rotation.x = -lift * swing * (front ? 1.9 : 1.2); // a hoof folds back as the leg comes forward
  });
  h.trunk.position.y = Math.abs(Math.sin(phase * TURN)) * bob;
  h.trunk.rotation.x = fast ? Math.sin(phase * TURN + .8) * .07 : 0;
  h.neck.rotation.x = Math.sin(phase * TURN * (fast ? 1 : 2)) * (fast ? .12 : .04) - (fast ? .42 : .24) + Math.sin(t * .7) * .02;
  h.tail.rotation.x = -clamp(Math.abs(v) / 11) * .85;
  h.tail.rotation.z = Math.sin(t * 1.9) * .1;
}

function wheel(side) {
  const parts = [dyed(new THREE.TorusGeometry(WHEEL - .035, .035, 6, 28).rotateY(Math.PI / 2), '#4b2a16'), rod(.07, .2, '#c79a3b', 10).rotateZ(Math.PI / 2)];
  for (let i = 0; i < 4; i++) parts.push(rod(.02, WHEEL * 1.9, '#9c241a', 6).rotateX(i * Math.PI / 4));
  const g = joint(new THREE.Group(), side * .8, WHEEL, 0);
  mesh(mergeGeometries(parts), g);
  return g;
}
/** The car: a floor, a rounded front with a rail, the axle and the pole to the yoke. */
function car() {
  const parts = [box(1.02, .05, .95, 0, FLOOR, .08, '#5a3620'), rod(.035, 1.55, '#4b2a16').rotateZ(Math.PI / 2).translate(0, WHEEL, 0), box(.1, .12, .8, 0, FLOOR - .08, .05, '#4b2a16')];
  const n = 14, at = i => { const a = Math.PI * (i / n); return [-Math.cos(a) * .52, .3 - Math.sin(a) * .78]; };
  for (let i = 0; i < n; i++) {
    const [ax, az] = at(i), [bx, bz] = at(i + 1), long = Math.hypot(bx - ax, bz - az) + .015, turn = -Math.atan2(bz - az, bx - ax), high = .78 * Math.sin(Math.PI * (i + .5) / n) ** .35;
    const put = g => g.rotateY(turn).translate((ax + bx) / 2, 0, (az + bz) / 2);
    parts.push(put(box(long, high, .03, 0, FLOOR + high / 2, 0, '#9c241a')), put(box(long, .05, .05, 0, FLOOR + high, 0, '#d9ae45')), put(box(long, .05, .045, 0, FLOOR + .12, 0, '#d9ae45')));
  }
  parts.push(dyed(new THREE.CylinderGeometry(.13, .13, .03, 16).rotateX(Math.PI / 2).translate(0, FLOOR + .45, -.5), '#d9ae45'));
  const pole = new THREE.CylinderGeometry(.035, .045, 3.0, 8).rotateX(Math.PI / 2 - .25).translate(0, .98, -1.7);
  parts.push(dyed(pole, '#4b2a16'), rod(.04, 1.25, '#4b2a16').rotateZ(Math.PI / 2).translate(0, 1.5, -2.98));
  return mergeGeometries(parts);
}
/** The driver, in the red of one of the four racing teams. */
function driver() {
  const all = new THREE.Group(), SKIN = '#b9805a', RED = '#a8281c';
  const legs = [-1, 1].map(s => loft([[s * .12, 0, .05 * s, .05, .09, '#5b3a22'], [s * .12, .1, .05 * s, .05, .055, '#5b3a22'], [s * .11, .42, .03 * s, .065, .065, SKIN], [s * .1, .7, 0, .085, .09, SKIN]], 8));
  const arms = [-1, 1].map(s => loft([[s * .2, 1.36, 0, .065, .065, RED], [s * .26, 1.14, -.08, .05, .05, SKIN], [s * .17, 1.08, -.36, .038, .038, SKIN], [s * .15, 1.09, -.42, .045, .03, SKIN]], 7));
  mesh(mergeGeometries([...legs, ...arms,
    loft([[0, .52, 0, .24, .19, RED], [0, .82, 0, .19, .145, RED], [0, 1.0, 0, .175, .135, '#5b3a22'], [0, 1.06, 0, .185, .14, RED], [0, 1.34, 0, .21, .14, RED], [0, 1.44, 0, .08, .08, SKIN], [0, 1.5, 0, .06, .065, SKIN]], 12),
    blob([0, 1.64, -.01], [.09, .12, .105], SKIN, 12), blob([0, 1.69, .015], [.105, .1, .118], '#6e4020', 12), blob([0, 1.62, -.115], [.018, .025, .025], SKIN, 6)
  ]), all);
  return all;
}

export function makeBiga() {
  const all = new THREE.Group(), cart = joint(all, 0, 0, 0), team = joint(all, 0, 0, 0), man = driver();
  mesh(car(), cart);
  const wheels = [-1, 1].map(s => { const w = wheel(s); cart.add(w); return w; });
  man.position.set(0, FLOOR + .02, .12); cart.add(man);
  const horses = COATS.map((c, i) => { const h = horse(c); h.all.position.set(i ? .46 : -.46, 0, -TEAM); team.add(h.all); return h; });
  const reins = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)), rope);
  reins.frustumCulled = false; all.add(reins);
  const a = new THREE.Vector3();
  let phase = 0, rolled = 0, t = 0;
  function pull() {
    const p = reins.geometry.attributes.position;
    horses.forEach((h, i) => {
      a.set(i ? .15 : -.15, 1.09 + FLOOR, -.3); p.setXYZ(i * 2, a.x, a.y, a.z);
      h.neck.updateWorldMatrix(true, false); all.worldToLocal(h.neck.localToWorld(a.set(0, .3, -.84))); p.setXYZ(i * 2 + 1, a.x, a.y, a.z);
    });
    p.needsUpdate = true;
  }
  return {
    all, man,
    /** How far into a stride the team is, for the sound of the hooves. */
    get phase() { return phase; },
    /** `me`: {x, y, z, yaw, v, bend: how far the team is turned, pitch and roll of the car, lift: how much higher the team stands}. */
    update(me, dt) {
      t += dt;
      phase += me.v * dt / gait(me.v).stride;
      rolled += me.v * dt / WHEEL;
      all.position.set(me.x, me.y, me.z);
      all.rotation.y = -me.yaw;
      cart.rotation.set(me.pitch, 0, me.roll);
      team.rotation.y = -me.bend;
      team.position.y = me.lift;
      wheels.forEach(w => { w.rotation.x = -rolled; });
      man.rotation.set(-clamp(me.v / 14) * .16 + Math.sin(phase * TURN) * .02, 0, -me.bend * .35);
      horses.forEach((h, i) => move(h, phase + i * .07, me.v, t + i * 3));
      all.updateMatrixWorld(true);
      pull();
    }
  };
}

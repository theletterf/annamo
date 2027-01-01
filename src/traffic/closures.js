import { THREE, aside } from '../shared/util.js';
import { H, TILE } from '../shared/land.js';
import { box, merge, tint } from '../shared/propGeometry.js';
import { contacts } from '../render/contact.js';
import { sharing } from '../render/warm.js';
import { Fleet } from './fleet.js';
import { wheelGrade } from './rolling.js';
import { WIDE, fences, patrols, walls } from './closed.js';
/* What closes the streets round a race: steel crowd barriers, and police cars with their blue lights on. */
const TAG = 'closures', HIGH = 1.1, FAR = 170, ALARM = 8;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ');

/** One barrier: a frame of steel tube, upright bars, two flat feet and a plate in red and white. It stands along x. */
function barrier(sides) {
  const parts = [], steel = '#c3c8cb';
  const tube = (a, b, r) => {
    const g = new THREE.CylinderGeometry(r, r, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), sides, 1, true);
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    g.applyQuaternion(Q.setFromUnitVectors(V.set(0, 1, 0), way)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    parts.push(tint(g, steel));
  };
  const x = WIDE / 2 - .06, low = .2, bars = 15;
  for (const y of [low, HIGH]) tube([-x, y, 0], [x, y, 0], .03);
  for (const s of [-1, 1]) {
    tube([s * x, .02, 0], [s * x, HIGH, 0], .03);
    tube([s * (x - .22), .025, -.32], [s * (x - .22), .025, .32], .026);
    tube([s * (x - .22), .02, 0], [s * (x - .22), low, 0], .021);
  }
  for (let i = 1; i < bars; i++) tube([-x + 2 * x * i / bars, low, 0], [-x + 2 * x * i / bars, HIGH, 0], .012);
  for (let i = 0; i < 6; i++) parts.push(box(.26, .24, .05, (i - 2.5) * .26, .9, 0, i % 2 ? '#f2f1ec' : '#c8231d'));
  return merge(parts);
}

export class Closures {
  #stale = true; #last = { x: 1e9, z: 1e9 };
  /** `plan`: the city's marathon.json. `kinds`: those of the traffic, for the police car. */
  constructor({ scene, hi, ground, tiles }, kinds, plan) {
    this.fences = fences(plan); this.patrols = patrols(plan); this.ground = ground; this.solid = tiles.world.solid; this.on = false;
    const car = this.car = { ...kinds.guardia, ...kinds.guardia.moving };
    car.geos = car.geos.map(sharing); // the wheels of those in the traffic turn on their own
    this.fleet = new Fleet(scene, hi ? [30, 75, 140, 260] : [10, 30, 80, 260]); this.shade = contacts(scene, 24);
    this.steel = aside(new THREE.InstancedMesh(barrier(hi ? 6 : 4), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .45 }), 320));
    this.steel.count = 0; this.steel.frustumCulled = false; this.steel.castShadow = this.steel.receiveShadow = true;
    this.steel.name = 'crowd barriers'; scene.add(this.steel);
  }
  /** Closes the streets, or opens them again. */
  set(on) {
    if (this.on === on) return;
    this.on = on; this.#stale = true;
    if (on) for (const s of walls(this.fences, this.patrols, this.car)) this.solid.push(s, TAG);
    else { this.solid.drop(TAG); this.show({ x: 0, z: 0 }); }
  }
  /** Sorted anew when the view has moved on; the squares under it may have come meanwhile, so also now and then. */
  show(at, dt = 0) {
    this.wait = (this.wait ?? 0) - dt;
    if (!this.#stale && this.wait > 0 && Math.hypot(at.x - this.#last.x, at.z - this.#last.z) < 4) return;
    this.#stale = false; this.wait = 1.5; this.#last = { x: at.x, z: at.z };
    const X = Math.floor(at.x / TILE) * TILE, Z = Math.floor(at.z / TILE) * TILE, { steel } = this;
    let n = 0;
    steel.position.set(X, 0, Z); this.shade.begin(); this.fleet.begin(at.x, at.z);
    for (const f of this.on ? this.fences : []) if (Math.hypot(f.x - at.x, f.z - at.z) < FAR) for (let i = 0; i < f.n && n < steel.instanceMatrix.count; i++) {
      const k = (i - (f.n - 1) / 2) * WIDE, x = f.x + f.ux * k, z = f.z + f.uz * k, r = WIDE / 2;
      const slope = Math.atan2(H(x + f.ux * r, z + f.uz * r) - H(x - f.ux * r, z - f.uz * r), WIDE);
      steel.setMatrixAt(n++, M.compose(V.set(x - X, this.ground.height(x, z), z - Z), Q.setFromEuler(E.set(0, Math.atan2(-f.uz, f.ux), slope)), one));
    }
    steel.count = n; steel.visible = n > 0; steel.instanceMatrix.needsUpdate = true;
    for (const p of this.on ? this.patrols : []) {
      const d = Math.hypot(p.x - at.x, p.z - at.z), { car } = this;
      if (d > FAR * 1.5) continue;
      const { y, pitch, roll } = wheelGrade(H, p.x, p.z, p.yaw, 'alto', car.w), top = this.ground.height(p.x, p.z);
      this.fleet.put('guardia', car, d, M.compose(V.set(p.x, top + y - H(p.x, p.z), p.z), Q.setFromEuler(E.set(pitch, p.yaw, roll)), one).elements, [1, 1, 1], ALARM);
      this.shade.put(p.x, top, p.z, p.yaw, car.w, car.l, d);
    }
    this.fleet.end(); this.shade.end();
  }
}

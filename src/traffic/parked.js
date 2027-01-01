import { THREE, hash } from '../shared/util.js';
import { H, TILE } from '../shared/land.js';
import { contacts } from '../render/contact.js';
import { bays } from '../street/kerb.js';
import { Fleet } from './fleet.js';
import { SHADED, STANDING } from './parkedShapes.js';
import { wheelGrade } from './rolling.js';
import { hilliness, model } from './vehicleMix.js';
import { axles, shade } from './vehicles.js';
/* What is parked, each in its own bay: the map has them all. */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ'), F = new THREE.Vector3();

/** Four walls round a car, so that nobody goes through it. */
function fence(t, x, z, yaw, l, w) {
  const s = Math.sin(yaw), c = Math.cos(yaw), k = (a, b) => [x + s * a + c * b, z + c * a - s * b], q = [k(-l, -w), k(l, -w), k(l, w), k(-l, w)];
  const low = { x, z, yaw, l: l * 2, w: w * 2 };
  q.forEach((p, i) => t.solid.push(Object.assign([...p, ...q[(i + 1) % 4]], { low, car: true })));
}
export class Parked {
  gone = false; #rows = new Map(); #stale = true; #last = { x: 1e9, y: 0, z: 0, fx: 0, fz: 0 };
  /** `light`: the kinds have shapes of their own while they stand, for a phone. */
  constructor(scene, kinds, reach, light) {
    this.kinds = kinds; this.reach = light ? STANDING : reach; this.shade = contacts(scene, 640);
    this.fleet = new Fleet(scene, this.reach, light ? 'none' : 'near');
    if (light) this.shadows = new Fleet(scene, [SHADED], 'only');
  }
  /** `streets` are the tile's own: nobody parks where a bus stops. */
  add(t, streets) {
    const reserved = bays(streets, t.W.park, t.ox, t.oz), rows = [];
    for (const [k, list] of Object.entries(t.W.park)) for (const row of list) if (!reserved.has(row)) rows.push(this.#car(t, k, row));
    this.#rows.set(t, rows); this.#stale = true;
  }
  drop(t) { this.#rows.delete(t); this.#stale = true; }
  stale() { this.#stale = true; }
  #car(t, k, [x, z, yaw]) {
    const X = x + t.ox, Z = z + t.oz, n = model(k, hash(x * 10, z * 10, 5), hilliness(H, X, Z)), car = this.kinds[n];
    fence(t, X, Z, yaw, car.l / 2, car.w / 2);
    const { y, pitch, roll } = wheelGrade(H, X, Z, yaw, axles(car.base ?? n), car.w);
    // Keep the bay's kerb height without treating a kerb lip as road camber.
    const surface = t.height(x, z), height = surface + y - H(X, Z);
    const m = M.compose(V.set(X, height, Z), Q.setFromEuler(E.set(pitch, yaw, roll)), one).toArray();
    const c = shade(n, hash(x * 10, z * 10, 2));
    c[0] += Math.floor(hash(x * 10, z * 10, 7) * 997) / 57000;
    return { n, x: X, z: Z, yaw, surface, m, c };
  }
  /** Sorted anew when the view has moved on; far off, only what lies ahead is drawn. */
  show(cam, at) {
    if (cam) cam.getWorldDirection(F); else F.set(0, 0, 0);
    const fl = Math.hypot(F.x, F.z) || 1, fx = F.x / fl, fz = F.z / fl, y = at.y ?? 0, last = this.#last;
    if (!this.#stale && Math.hypot(at.x - last.x, at.z - last.z, y - last.y) < 3 && fx * last.fx + fz * last.fz > .985) return;
    this.#stale = false; Object.assign(last, { x: at.x, y, z: at.z, fx, fz });
    const everywhere = !cam || Math.abs(F.y) > .75; // looking down there is no ahead
    this.shade.begin(); this.fleet.begin(at.x, at.z); this.shadows?.begin(at.x, at.z);
    for (const l of this.gone ? [] : this.#rows.values()) for (const p of l) {
      const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz), k = this.kinds[p.n];
      if (d > this.reach.at(-1) || d > 45 && !everywhere && (dx * fx + dz * fz) / d < .3) continue;
      this.shade.put(p.x, p.surface, p.z, p.yaw, k.w, k.l, d); const off = Math.hypot(d, y - p.m[13]);
      this.fleet.put(p.n, this.shadows ? k.standing : k, off, p.m, p.c); this.shadows?.put(p.n, k.standing.shade, off, p.m, p.c);
    }
    this.fleet.end(); this.shadows?.end();
    for (const t of this.#rows.keys()) this.#bases(t, at);
    this.shade.end();
  }
  /** The shadows under what else stands on a tile. */
  #bases(t, at) {
    const x = at.x - t.ox, z = at.z - t.oz;
    if (x < -58 || z < -58 || x > TILE + 58 || z > TILE + 58) return;
    for (const [u, y, v, yaw, w, l] of t.bases ?? []) this.shade.put(u + t.ox, y, v + t.oz, yaw, w, l, Math.hypot(u - x, v - z));
  }
}

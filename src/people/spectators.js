import { MOBILE } from '../shared/detail.js';
import { TILE } from '../shared/land.js';
import { THREE, aside } from '../shared/util.js';
import { turnTo } from '../shared/numbers.js';
import { tint } from '../shared/propGeometry.js';
import { contacts } from '../render/contact.js';
import { CLAP, CLAPS, OFFER, cheerPoses, cupOf } from './cheer.js';
import { facing, fade } from './company.js';
import { CROWD, Walkers } from './crowd.js';
import { Fans, mood } from './fans.js';
/* Those who cheer along the course of a marathon, in place of the people who walk about. Where they stand is in fans.js. */
const FRAMES = 32, MOST = MOBILE ? 120 : 260, CLOSE = 14, HANDING = 3;
const M = new THREE.Matrix4(), C = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();

/** The bodies of the crowd, without the medic, and how they cheer. */
function cast() {
  const list = CROWD.list.filter(p => !p.name.startsWith('Medical_')), data = cheerPoses(list, FRAMES);
  const bones = new THREE.DataTexture(data, 132, data.length / (132 * 4), THREE.RGBAFormat, THREE.FloatType);
  bones.needsUpdate = true;
  return { list, frames: FRAMES, bones, map: CROWD.map, row: (pose, w) => pose * list.length + w };
}
class Spectators {
  /** Who is seen, the nearest first, and those whose hands meet in a clap just now. */
  near = []; hands = [];
  time = 0; wait = 0; helpers = [];
  constructor({ scene, hi, ground, tiles, cam }, line, ends, rows) {
    const crew = cast();
    this.cam = cam; this.walkers = new Walkers(scene, hi, crew); this.feet = contacts(scene, MOST, true); this.list = crew.list;
    this.cups = aside(new THREE.InstancedMesh(tint(new THREE.CylinderGeometry(.04, .028, .11, 8, 1), '#f4f6f5'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), HANDING));
    this.cups.count = 0; this.cups.frustumCulled = false; scene.add(this.cups);
    this.fans = new Fans(line, ends, rows, { ready: (x, z) => !!tiles.tile(x, z)?.ready, raised: (x, z) => ground.raised(x, z), height: (x, z) => ground.height(x, z), solid: tiles.world.solid }, crew.list.length);
  }
  clear() { this.fans.clear(); this.near = []; this.helpers = []; this.#draw(0, { x: 0, z: 0 }); }
  /** `s`: how far along the course the player is. `helpers`: those who hand out water near there. */
  step(dt, s, me, helpers = []) {
    if (helpers !== this.helpers) { this.helpers = helpers; this.wait = -1; }
    this.time += dt; this.wait -= dt;
    if (this.fans.step(s) || this.wait < 0) { // whom one sees, the nearest first
      this.wait = .5;
      const away = q => Math.hypot(q.x - me.x, q.z - me.z);
      this.near = [...helpers.map(q => this.#dress(q)), ...this.fans.list].sort((a, b) => away(a) - away(b)).slice(0, MOST);
    }
    this.#draw(dt, me);
  }
  /** A body for somebody behind a table. */
  #dress(q) { q.kind ??= (q.pick * 5 + 2) % this.list.length; return q; }
  #draw(dt, me) {
    const at = this.cam.position;
    this.hands = []; this.cups.count = 0;
    this.walkers.begin(Math.floor(me.x / TILE) * TILE, Math.floor(me.z / TILE) * TILE); this.feet.begin();
    for (const q of this.near) {
      const d = q.d = Math.hypot(q.x - me.x, q.z - me.z), pose = q.helps ? OFFER : mood(q.seed, this.time, d < CLOSE), phase = (this.time * (.44 + .12 * q.seed) + q.seed * 9) % 1;
      const clap = Math.floor(phase * CLAPS + .5);
      if (pose === CLAP && q.clap !== undefined && clap !== q.clap && clap) this.hands.push(q);
      q.clap = clap;
      q.yaw = turnTo(q.yaw, d < CLOSE * 1.5 ? facing(me.x - q.x, me.z - q.z) : q.home, dt * 2);
      M.compose(V.set(q.x, q.y, q.z), Q.setFromAxisAngle(Y, q.yaw), S.setScalar(q.h));
      if (q.helps) this.#cup(q);
      this.feet.put(q.x, q.y, q.z, q.yaw, .5, .6, d);
      this.walkers.put(q.kind, Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z), M.elements, phase, q.tone, pose, fade(q, pose, phase, dt));
    }
    this.walkers.end(); this.feet.end();
  }
  /** The cup in the hand of somebody whose place M says. */
  #cup(q) {
    const { cups } = this, { x, y, z } = cupOf(this.list[q.kind]);
    if (cups.count === HANDING) return;
    cups.setMatrixAt(cups.count++, C.makeTranslation(x, y, z).premultiply(M)); cups.instanceMatrix.needsUpdate = true;
  }
}
/** Those who cheer along a race, or nothing while the bodies of the crowd are not here yet. */
export const spectators = (stage, { line, stages }, closed) => CROWD.list.length ? new Spectators(stage, line, [0, ...stages.map(s => s.to)], closed.fences) : null;

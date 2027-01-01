import { MOBILE } from '../shared/detail.js';
import { TILE } from '../shared/land.js';
import { THREE, canvas, clamp } from '../shared/util.js';
import { bytes, fetchModel } from '../shared/packed.js';
import { contacts } from '../render/contact.js';
import { Gait, mix } from '../player/gait.js';
import { CROWD, Walkers, shaped } from './crowd.js';
import { KITS, MINE, shoes, tailor } from './kit.js';
import { Field } from './field.js';
/* The other runners of a marathon, and what the player wears in one. Who runs where is in field.js. */
const BODIES = ['Sports_Female_01', 'Sports_Male_04'];
const PACE = 3.7; // the stride they are all seen in
const FRAMES = 32, RUN = 0, STAND = 1;
export const FIELD = MOBILE ? 28 : 64;

/** Where the bones of each body are, moment by moment, running and standing: rows as in crowd.js. */
function moves(bodies) {
  const data = new Float32Array(2 * bodies.length * FRAMES * 22 * 12), m = new THREE.Matrix4(), shift = new THREE.Matrix4();
  bodies.forEach(({ joints }, w) => {
    const gait = new Gait(CROWD.clips, joints);
    for (const pose of [RUN, STAND]) {
      gait.reset();
      if (pose === RUN) for (let i = 0; i < 60; i++) gait.step(.05, { v: PACE });
      for (let f = 0; f < FRAMES; f++) {
        gait.phase = f / FRAMES;
        gait.time = f / FRAMES * CROWD.clips.list[0].time;
        gait.pose();
        for (let j = 0; j < 22; j++) {
          m.makeRotationFromQuaternion(gait.turns[j]).setPosition(gait.places[j]).multiply(shift.makeTranslation(-joints[j][0], -joints[j][1], -joints[j][2]));
          const at = (((pose * bodies.length + w) * FRAMES + f) * 22 + j) * 12;
          for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[at + r * 4 + c] = m.elements[c * 4 + r];
        }
      }
    }
  });
  const t = new THREE.DataTexture(data, 132, data.length / (132 * 4), THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
function picture(c) {
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** Fetches the two bodies and dresses them. Gives the cast for Walkers and the player's own clothes: { cast, mine }. */
export async function dressRunners() {
  const bodies = await Promise.all(BODIES.map(async name => {
    const body = await fetchModel(`./models/neighbours/${name}.mesh`);
    return { ...body, tile: await createImageBitmap(new Blob([bytes(body.image)], { type: 'image/webp' })) };
  }));
  const [W, H] = [bodies[0].tile.width, bodies[0].tile.height], sheet = canvas(W * KITS.length, H * bodies.length), ctx = sheet.getContext('2d');
  const list = [];
  bodies.forEach((body, row) => {
    const paint = tailor(body, body.tile, W, H), bare = body.lods.map(l => shaped(l, bytes(l.u, Uint16Array)));
    if (body.name.includes('Female')) bare.forEach(shoes);
    KITS.forEach((kit, col) => {
      ctx.drawImage(paint(kit), col * W, row * H);
      const lods = bare.map(g => {
        const own = new THREE.BufferGeometry(), uv = g.attributes.uv.array;
        for (const k in g.attributes) own.setAttribute(k, g.attributes[k]);
        own.setIndex(g.index);
        own.setAttribute('uv', new THREE.BufferAttribute(uv.map((v, i) => Math.round(i % 2 ? (row * 65535 + v) / bodies.length : (col * 65535 + v) / KITS.length)), 2, true));
        return own;
      });
      list.push({ joints: body.joints, lods, body: row });
    });
  });
  const [her] = bodies, big = tailor(her, her.tile, W * 2, H * 2)(MINE), geometry = shaped(her.lods[0], bytes(her.lods[0].u, Uint16Array));
  shoes(geometry);
  const mine = { joints: her.joints, lods: [geometry], map: picture(big) };
  const cast = { list, frames: FRAMES, bones: moves(bodies), map: picture(sheet), row: (pose, w) => pose * bodies.length + list[w].body };
  for (const body of bodies) body.tile.close();
  return { cast, mine };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();
/** The runners in the street. */
export class Runners {
  constructor({ scene, hi, ground, tiles, cam }, cast, line) {
    this.walkers = new Walkers(scene, hi, cast); this.feet = contacts(scene, FIELD, true);
    this.cam = cam; this.field = new Field(line, FIELD, cast.list.length); this.time = 0;
    const w = mix(PACE);
    this.stride = w.reduce((sum, v, i) => sum + v * CROWD.clips.list[i].stride, 0);
    this.world = { free: q => tiles.world.solid.out(q, .28), lift: q => ground.height(q.x, q.z, q.y) };
  }
  gather(s, reach) { this.field.gather(s, reach); }
  /** Nobody is left in the street. */
  clear() { this.field.list = []; this.#draw(0, { x: 0, z: 0 }); }
  step(dt, s, running, me) {
    this.time += dt;
    this.field.step(dt, s, running, me, this.world);
    this.#draw(dt, me);
  }
  #draw(dt, me) {
    const at = this.cam.position;
    this.walkers.begin(Math.floor(me.x / TILE) * TILE, Math.floor(me.z / TILE) * TILE); this.feet.begin();
    for (const q of this.field.list) {
      q.ph = (q.ph + q.go * dt / (this.stride * q.h)) % 1;
      q.runs = clamp((q.runs ?? 0) + (q.go > .4 ? dt : -dt) * 3);
      M.compose(V.set(q.x, q.y, q.z), Q.setFromAxisAngle(Y, q.yaw), S.setScalar(q.h));
      this.feet.put(q.x, q.y, q.z, q.yaw, .5, .92, Math.hypot(q.x - me.x, q.z - me.z));
      const still = (this.time * .2 + q.tone * 9) % 1;
      this.walkers.put(q.kind, Math.hypot(q.x - at.x, q.y - at.y, q.z - at.z), M.elements, q.ph, q.tone, RUN, q.runs < 1 ? [STAND, still, 1 - q.runs] : null);
    }
    this.walkers.end(); this.feet.end();
  }
}

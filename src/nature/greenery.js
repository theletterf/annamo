/* Grass and shrubs in parks: tufts on the lawns, clipped and flowering shrubs in gardens, and a rough undergrowth where the park
   is woodland. Where they grow is worked out in greeneryRules.js. They can be ridden through. */
import { THREE, canvas } from '../shared/util.js';
import { MOBILE } from '../shared/detail.js';
import { photo, tex } from '../buildings/textures.js';
import { trait as roll, noise } from '../shared/hash.js';
import { soil, sow, SOWN_ROWS, DECORATIVE } from './greeneryRules.js';
import { woodsOf } from './forest.js';
import { carpet } from './blades.js';
import { sway } from '../sky/breeze.js';
import { H, TILE } from '../shared/land.js';
import { river } from '../shared/river.js';
import { inPark } from '#city/scenery';

/* The shrubs of a garden, then those of the wild: leaf color, how high against its width, and the color of its flowers. */
const SHRUBS = [
  { leaf: [.62, .8, .58], high: .95 },                        // laurel, dark
  { leaf: [1.02, 1.05, 1.0], high: .72, flower: '#8f86c8' },  // rosemary and lavender
  { leaf: [1.35, .72, .55], high: 1.05 },                     // photinia, red at the tips
  { leaf: [.82, 1.0, .66], high: 1.2, flower: '#e27a98' },    // oleander
  { leaf: [1.12, 1.14, .66], high: .8 },                      // golden euonymus
  { leaf: [.72, .76, .5], high: .85 },                        // lentisk
  { leaf: [.85, .9, .52], high: 1.25, flower: '#e8c440' }     // broom
];
const TUFT = [[.8, .9, .6], [.98, 1, .7]], TALL = [[1.05, .9, .55], [.82, .86, .5], [1.2, 1, .66]], REEDS = [[.34, .42, .24], [.46, .48, .28], [.62, .55, .38]];

/** Small pictures of leaves all over a low dome, and a dark heart so that nothing shows through. 1 m wide, 1 m high. */
function bush(count, size, heart = .2, round = 1) {
  const P = [], N = [], U = [], C = [], I = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), turn = new THREE.Euler();
  const point = (p, n, u, w, r, g = r, b = r) => { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); U.push(u, w); C.push(r, g, b); return P.length / 3 - 1; };
  for (let k = 0; k < count; k++) {
    const y = 1 - (k + .5) / count, r = Math.sqrt(1 - y * y), a = k * 2.39996, R = (k % 3 ? .38 : .22) + .1 * roll(k, 41), s = size * (.8 + .4 * roll(k, 45)) / 2;
    const at = new THREE.Vector3(Math.cos(a) * r * R, .08 + y * .78, Math.sin(a) * r * R);
    q.setFromEuler(turn.set((roll(k, 42) - .5) * 1.8, roll(k, 43) * 6.3, (roll(k, 44) - .5) * 1.8));
    const b = P.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(i * s, j * s, 0).applyQuaternion(q).add(at); v.y = Math.max(0, v.y);
      point(v, new THREE.Vector3(v.x * 2, v.y * .8 + .35, v.z * 2).normalize(), .5 + (i + 1) * .249 + .001, .5 + (j + 1) * .249 + .001, .62 + .55 * Math.min(1, v.y));
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  // the heart takes its color from the strip of bark at the foot of the picture, which has no gaps
  const core = new THREE.OctahedronGeometry(1, round).scale(heart, heart * 1.3, heart).translate(0, .28, 0), p = core.attributes.position, b = P.length / 3;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); point(v, new THREE.Vector3(v.x, v.y - .1, v.z).normalize(), .75, .01, .42, .72, .36); I.push(b + i); }
  const g = new THREE.BufferGeometry(); for (const [name, val, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(val, n)); g.setIndex(I); return g;
}
/** Specks of blossom on the outside of a bush. */
function blossom(color) {
  const P = [], N = [], c = new THREE.Color(color), C = [];
  for (let k = 0; k < 46; k++) {
    const y = .15 + .8 * roll(k, 51), r = .5 * Math.sqrt(Math.max(.12, 1 - ((y - .2) / .8) ** 2)), a = k * 2.39996, x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (const [dx, dy, dz] of [[-.035, 0, 0], [.035, 0, .01], [0, .065, -.01]]) { P.push(x + dx, y + dy, z + dz); N.push(x, .8, z); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry(); for (const [name, val] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new THREE.Float32BufferAttribute(val, 3)); return g;
}
/** Blades of grass, painted once. */
function blades() {
  const c = canvas(256), g = c.getContext('2d');
  for (let i = 0; i < 130; i++) {
    const x = 128 + (roll(i, 61) - .5) * 80, a = (roll(i, 62) - .5) * 1.5, l = 120 + roll(i, 63) * 120, X = x + Math.sin(a) * l * .8, Y = 256 - Math.cos(a * .7) * l, v = 120 + roll(i, 64) * 105 | 0;
    g.fillStyle = `rgb(${v * .86 | 0},${v},${v * .5 | 0})`; g.beginPath(); g.moveTo(x - 2.2, 256); g.quadraticCurveTo(x - 1, 256 - l * .7, X, Y); g.quadraticCurveTo(x + 2.2, 256 - l * .6, x + 2.2, 256); g.fill();
  }
  return tex(c, { rep: false });
}
/** Three cards through one another, 1 m wide and high, lit from above on both sides. */
function crossed() {
  const P = [], N = [], U = [], I = [];
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI, c = Math.cos(a) / 2, s = Math.sin(a) / 2, b = P.length / 3; P.push(-c, -.03, -s, c, -.03, s, c, 1, s, -c, 1, -s); for (let i = 0; i < 4; i++) N.push(0, 1, 0); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
/** Lit as one round mass from either side, or every other card would be black. */
const soft = m => { m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => 'greenery'; return m; };
let kit = null;
function wares() {
  const leaves = soft(new THREE.MeshStandardMaterial({ map: photo('foliage'), alphaTest: .42, side: THREE.DoubleSide, roughness: .9, vertexColors: true }));
  const grass = sway(new THREE.MeshStandardMaterial({ map: blades(), alphaTest: .4, side: THREE.DoubleSide, roughness: .95 }), 'blade', { more: q => {
    q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  } });
  // Bushes are blobs in the 1990s look, and tufts and flowers are left out.
  leaves.userData.retro = 'crown'; grass.userData.retro = 'none';
  const petals = soft(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8, userData: { retro: 'none' } }));
  const near = bush(MOBILE ? 26 : 34, .44), far = bush(7, .72, .26, 0), tuft = crossed();
  // a wild bush is two to three times as big, so it takes more and relatively smaller leaves
  const rough = bush(MOBILE ? 52 : 72, .33, .15), roughFar = bush(12, .6, .24, 0);
  return {
    shrub: [near, leaves, { cell: 40, far: 30, lod: { geo: far, far: 190 } }],
    wild: [rough, leaves, { cell: 40, far: 28, lod: { geo: roughFar, far: 260 } }],
    climber: [bush(MOBILE ? 9 : 14, .5, 0, 0), leaves, { cell: 40, far: 160 }],
    flowers: SHRUBS.map(s => s.flower && blossom(s.flower)),
    petals: f => [f, petals, { cell: 40, far: 50, shadow: false }],
    tuft: [tuft, grass, { cell: 40, far: 45, shadow: false }], tall: [tuft, grass, { cell: 50, far: 110, shadow: false }]
  };
}
/** Big bushes side by side where a drawing wants them, as rows for `t.many`. */
export const hedge = (t, rows) => t.many((kit ??= wares()).wild, rows);
/** Leaves without a heart, for what climbs or hangs on a wall. */
export const climber = (t, rows) => t.many((kit ??= wares()).climber, rows);
/** The planting of a tile that is being built, after its woods. */
export function* dressParks(t, free = () => true) {
  const paved = (x, z) => t.paved(x, z) && !t.bridged(x, z), woods = woodsOf(t.i, t.j);
  // grass grows right up to a trunk and under a bench; nothing else does
  const turf = soil({ ...t.W, trees: [], things: {} }, paved, free, woods, true); yield;
  if (turf) carpet(t, turf);
  // a park that the city plants by hand keeps to its own shrubs
  const at = turf && soil(t.W, paved, (x, z) => free(x, z) && !inPark(x + t.ox, z + t.oz), woods);
  const water = river.bed[t.i + '_' + t.j];
  if (!at && !t.scrub?.length && !water) return;
  kit ??= wares(); yield;
  const shrubs = [], wild = [], flowers = SHRUBS.map(() => []), tufts = [], tall = [];
  // the bushes of the woodland map
  for (const [x, z, size, q] of t.scrub ?? []) { if (t.bridged(x, z)) continue; const s = SHRUBS[DECORATIVE], wide = 2.3 * size; wild.push([x, t.height(x, z) - .1, z, q * 6.3, [wide, 1.5 * size * s.high, wide], new THREE.Color(...s.leaf).multiplyScalar(.85 + .3 * q)]); }
  t.scrub = null;
  for (let from = 0; at && from < SOWN_ROWS; from += 24) {
    for (const [x, z, what, kind, size, turn] of sow(at, t.i, t.j, from, Math.min(SOWN_ROWS, from + 24))) {
      const y = t.height(x, z), v = noise(x + t.ox, z + t.oz, 71);
      if (what === 'shrub') {
        const s = SHRUBS[kind], wide = size * (.85 + .3 * v), row = [x, y, z, turn, [wide, size * s.high, wide]];
        (kind < DECORATIVE ? shrubs : wild).push([...row, new THREE.Color(...s.leaf).multiplyScalar(.85 + .3 * v)]);
        if (s.flower && (kind < DECORATIVE || v < .6)) flowers[kind].push(row);
      } else if (what === 'tuft') tufts.push([x, y, z, turn, [.6 * size, .26 * size, .6 * size], new THREE.Color(...TUFT[v * TUFT.length | 0])]);
      else tall.push([x, y, z, turn, [.85 * size, .65 * size, .85 * size], new THREE.Color(...TALL[v * TALL.length | 0])]);
    }
    yield;
  }
  t.many(kit.shrub, shrubs); yield;
  t.many(kit.wild, wild); yield;
  // reeds on both sides of a river, in stands with gaps between them
  for (const rings of water ?? []) for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    const [a, b, c, d] = [r[i], r[i + 1], r[(i + 2) % r.length], r[(i + 3) % r.length]], l = Math.hypot(c - a, d - b); if (l < .1 || a === c && !(a % TILE) || b === d && !(b % TILE)) continue;
    for (let s = 0; s < l; s += .55) {
      const x0 = a + (c - a) * s / l, z0 = b + (d - b) * s / l; if (noise(Math.floor((x0 + t.ox) / 11), Math.floor((z0 + t.oz) / 11), 47) < .3) continue;
      const v = noise(x0 + t.ox, z0 + t.oz, 53), q = noise(x0 + t.ox, z0 + t.oz, 59), e = (v - .35) * 5, x = x0 + (d - b) / l * e, z = z0 - (c - a) / l * e; if (x < 0 || z < 0 || x >= TILE || z >= TILE || t.bridged(x, z) || !free(x, z) && v > .5) continue;
      tall.push([x, H(x + t.ox, z + t.oz), z, v * 6.3, [1.5 + q, 1.7 + 1.5 * q, 1.5 + q], new THREE.Color(...REEDS[q * REEDS.length | 0])]);
    }
  }
  flowers.forEach((rows, k) => rows.length && t.many(kit.petals(kit.flowers[k]), rows));
  t.many(kit.tuft, tufts); yield;
  t.many(kit.tall, tall); yield;
}

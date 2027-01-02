/* Runs in the page that tools/assets/models/ancient.mjs opens, among the files of res-publicae/roma: builds one monument with that
   project's own code, and keeps of it what can be seen from the streets around. */
import * as THREE from 'three';
import { BUILDERS, Ctx } from '/src/builders.js';
import { GeoBuf } from '/src/geobuf.js';
import { SITES } from '/src/sites.js';
import { Solids } from '/src/terrain.js';

const DOTS = 900, WIDE = 80, LARGE = .3, GLIMPSE = 3; // the pictures in which one looks for each triangle; of a large one (square metres) a few dots are enough, or walls would have holes
const nothing = new Proxy({}, { get: () => () => {} }), stuff = new THREE.MeshBasicMaterial();
const named = (all, k) => typeof k === 'string' ? all[k] ??= Object.assign(new THREE.MeshBasicMaterial(), { name: k }) : undefined;

/** The monument round (0, 0), turned by `turn` degrees: {at, kind: the stuff of each triangle, columns, statues}. */
function raise(id, turn) {
  const site = SITES.find(s => s.id === id), bufs = {};
  const ctx = new Ctx({ M: new Proxy({}, { get: named }), plasterCount: 6, bufs: {} }, new Solids());
  ctx.bufs = new Proxy(bufs, { get: (all, k) => typeof k === 'string' ? all[k] ??= new GeoBuf(ctx, stuff, 1) : undefined });
  Object.assign(ctx, { terrain: { h: () => 0 }, hidden: nothing, nearby: nothing });
  ctx.begin(0, 0, 0, turn * Math.PI / 180);
  BUILDERS[site.type](ctx, site.p);
  const at = [], kind = [];
  for (const k in bufs) for (const { pos, idx } of bufs[k].seal()) for (let i = 0; i < idx.length; i += 3) {
    for (const c of idx.subarray(i, i + 3)) at.push(pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]);
    kind.push(k);
  }
  // round things, such as a column's base or a whole round temple, come as meshes of their own
  for (const whole of ctx.extras) { whole.updateMatrixWorld(true); whole.traverse(m => { if (m.isMesh && m.geometry.attributes.position) spread(m, at, kind); }); }
  return { at, kind, columns: ctx.columns, statues: ctx.statues };
}

/** Adds the triangles of a mesh. Its material without "Flat", which is the same stone with no joints, says the stuff. */
function spread(m, at, kind) {
  const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld).attributes.position, name = (m.material.name || 'fine').replace(/Flat$/, '').replace(/^marble$/, 'fine');
  for (let i = 0; i < g.array.length; i++) at.push(g.array[i]);
  for (let i = 0; i < g.count / 3; i++) kind.push(name);
}

/** A box in the place of a column or a statue, as triangles. */
function stand([x, y, z], r, h) {
  const g = new THREE.BoxGeometry(r * 2, h, r * 2).toNonIndexed();
  return g.translate(x, y + h / 2, z).attributes.position.array;
}
/** Along one side of a ring: places from `p` to `q`, each looking in, `n` the way in, a little to both sides or straight. */
function* oneSide([p, q, [nx, nz]], { heights, every, sides, up }) {
  const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / every);
  for (let i = 0; i <= n; i++) {
    const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n;
    for (const y of heights) for (const side of sides) yield [x, y, z, x + nx - nz * side, y + up, z + nz + nx * side];
  }
}
// metres off the walls, how high the eyes are, metres from one look to the next
const RINGS = [
  { off: 7, heights: [2.5, 6], every: 11, sides: [-.7, .7], up: .35 },
  { off: 28, heights: [3, 15], every: 24, sides: [-.7, .7], up: .05 },
  { off: 90, heights: [5, 38, 75], every: 60, sides: [0], up: .05 }
];
/** From where one looks: [x, y, z, towards x, y, z]. Round the walls, near and far, and from the places named in `inside`. */
function* looks([hw, hl], inside) {
  for (const ring of RINGS) {
    const a = hw + ring.off, b = hl + ring.off;
    for (const side of [[[-a, -b], [a, -b], [0, 1]], [[a, -b], [a, b], [-1, 0]], [[a, b], [-a, b], [0, -1]], [[-a, b], [-a, -b], [1, 0]]]) yield* oneSide(side, ring);
  }
  for (const [x, z] of inside) for (let i = 0; i < 6; i++) yield [x, 3, z, x + Math.cos(i * 1.047), 3.15, z + Math.sin(i * 1.047)];
}

/** How many dots each triangle has at best, over all looks. */
function seen(at, places) {
  const n = at.length / 9, id = new Float32Array(n * 9), best = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) id.set([(i + 1 & 255) / 255, (i + 1 >> 8 & 255) / 255, (i + 1 >> 16) / 255], i * 9 + c * 3);
  const g = new THREE.BufferGeometry(), scene = new THREE.Scene(), target = new THREE.WebGLRenderTarget(DOTS, DOTS), renderer = new THREE.WebGLRenderer(), cam = new THREE.PerspectiveCamera(WIDE, 1, .5, 1500), dots = new Uint8Array(DOTS * DOTS * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 3));
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute vec3 id; flat varying vec3 v; void main(){ v=id; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'flat varying vec3 v; void main(){ gl_FragColor=vec4(v,1.); }' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2).translate(0, -2.5, 0), new THREE.MeshBasicMaterial({ color: 0 })), mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; scene.add(mesh, floor);
  for (const [x, y, z, tx, ty, tz] of places) {
    cam.position.set(x, y, z); cam.lookAt(tx, ty, tz);
    renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.readRenderTargetPixels(target, 0, 0, DOTS, DOTS, dots);
    const now = new Map();
    for (let i = 0; i < dots.length; i += 4) { const k = dots[i] | dots[i + 1] << 8 | dots[i + 2] << 16; if (k) now.set(k, (now.get(k) ?? 0) + 1); }
    for (const [k, v] of now) if (v > best[k]) best[k] = v;
  }
  renderer.dispose();
  return best;
}

/** Square metres of a triangle. */
function area(at, i) {
  const [a, b, c] = [0, 3, 6].map(k => new THREE.Vector3(at[i + k], at[i + k + 1], at[i + k + 2]));
  return b.sub(a).cross(c.sub(a)).length() / 2;
}
/** `small`: how many dots a triangle must have in some picture to stay. `cut`: names of stuff that is left out. */
export function take({ id, turn = 0, inside = [], small, cut = [] }) {
  const all = raise(id, turn), stands = [...all.columns.map(([x, y, z, h, dia]) => stand([x, y, z], dia / 2, h)), ...all.statues.map(s => stand([s.x, s.y, s.z], s.h * .15, s.h))];
  const n = all.kind.length, whole = new Float32Array(all.at.length + stands.length * 108), half = [0, 0];
  whole.set(all.at); stands.forEach((s, i) => whole.set(s, all.at.length + i * 108));
  for (let i = 0; i < all.at.length; i += 3) if (all.at[i + 1] > 1) { half[0] = Math.max(half[0], Math.abs(all.at[i])); half[1] = Math.max(half[1], Math.abs(all.at[i + 2])); }
  const best = seen(whole, looks(half, inside)), stays = i => (best[i + 1] >= small || best[i + 1] >= GLIMPSE && area(all.at, i * 9) > LARGE) && !cut.includes(all.kind[i]);
  const visible = k => { for (let i = 0; i < 12; i++) if (best[n + k * 12 + i + 1] >= small) return true; return false; };
  const keep = all.kind.map((_, i) => i).filter(stays);
  return {
    before: n, half, at: keep.flatMap(i => all.at.slice(i * 9, i * 9 + 9)), kind: keep.map(i => all.kind[i]),
    columns: all.columns.filter((_, i) => visible(i)).map(c => c.slice(0, 7)),
    statues: all.statues.filter((_, i) => visible(all.columns.length + i)).map(s => [s.x, s.y, s.z, s.h, s.face, s.role])
  };
}

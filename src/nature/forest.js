import { THREE, merge, tint, rod } from '../shared/util.js';
import { MOBILE } from '../shared/detail.js';
import { H, Drape } from '../shared/land.js';
import { grassMaterial } from '../street/ground.js';
import { photo } from '../buildings/textures.js';
import { trait as roll } from '../shared/hash.js';
import { TILE, CELL, N, decode, spots, ground, forestStrips, farGround } from './forestRules.js';
import * as FACTS from '#city/facts';
import { listAt } from '../shared/lists.js';
import { fromSquare } from '../shared/ring.js';
/* The woods. public/world/forest.json (tools/world/forest.py) says which 8 m cells carry trees. Round the rider every tree stands, as cards of
   leaves close by and as a rounded lump further off; beyond that one lump covers 32 m of wood. In a tile that is built the trees belong to
   the tile and keep off its roadway, pavement and houses; elsewhere they stand on the far ground. */
const BLOCK = 1200, SPLIT = 3; // lumps far off are drawn by the square kilometre; trees close by by the ninth of a tile
const data = { tiles: null, cells: new Map() };
const cellsOf = k => { let c = data.cells.get(k); if (c === undefined) data.cells.set(k, c = data.tiles?.[k] ? decode(data.tiles[k]) : null); return c; };
let kit = null;
function wares(hi) {
  // a lump of leaves: 20 faces, pushed in and out, darker below
  const lump = g => {
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const s = 1 + .32 * Math.sin(v.x * 7.1 + v.y * 3.3 + v.z * 5.7), y = v.y;
      v.normalize(); n.setXYZ(i, v.x, v.y * .6 + .4, v.z); p.setXYZ(i, v.x * s, v.y * s, v.z * s); c.fill(.72 + .38 * y, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g;
  };
  // the crown seen close by: small cards of leaves all through it, lit as one round mass from either side
  const cards = (wide, high, count, size, u0 = .5, v0 = .5, rise = .249) => {
    const P = [], Nn = [], U = [], Cc = [], I = [], at = new THREE.Vector3(), turn = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (let k = 0; k < count; k++) {
      const y = 1 - 2 * (k + .5) / count, r = Math.sqrt(1 - y * y), a = k * 2.39996, R = .45 + .45 * roll(k, 1), s = size * (.8 + .4 * roll(k, 5)) / 2;
      at.set(Math.cos(a) * r * wide * R, y * high * R, Math.sin(a) * r * wide * R); q.setFromEuler(turn.set((roll(k, 2) - .5) * 1.8, roll(k, 3) * 6.3, (roll(k, 4) - .5) * 1.8));
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        v.set(i * s, j * s, 0).applyQuaternion(q).add(at); P.push(v.x, v.y, v.z); U.push(u0 + (i + 1) * .249 + .001, v0 + (j + 1) * rise + .001);
        const n = v.clone().set(v.x / wide, v.y / high + .35, v.z / wide).normalize(); Nn.push(n.x, n.y, n.z); const c = .78 + .3 * (y * .5 + .5) * (.6 + R * .5); Cc.push(c, c, c);
      }
      const b = k * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry(); for (const [name, val, n] of [['position', P, 3], ['normal', Nn, 3], ['uv', U, 2], ['color', Cc, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(val, n)); g.setIndex(I); return g;
  };
  const leaves = new THREE.MeshStandardMaterial({ map: photo('foliage'), alphaTest: .42, side: THREE.DoubleSide, roughness: .9, vertexColors: true });
  leaves.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  leaves.customProgramCacheKey = () => 'forestLeaves';
  const needles = leaves.clone(); needles.map = photo('needles'); needles.onBeforeCompile = leaves.onBeforeCompile; leaves.userData.retro = needles.userData.retro = 'crown'; needles.customProgramCacheKey = leaves.customProgramCacheKey;
  const fine = hi && !MOBILE, few = fine ? 1 : .7;
  return {
    crowns: [cards(2.9, 2.6, 48 * few, 2 / Math.sqrt(few)), cards(3.9, 1.3, 40 * few, 2.1 / Math.sqrt(few), 0, .035, .232)], leaves, needles,
    trunk: merge([rod([0, -.6, 0], [0, 1, 0], .2, '#6b5848', .13, 5)]),
    lump: lump(fine ? new THREE.IcosahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1)), clump: lump(new THREE.OctahedronGeometry(1)), dull: new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
    near: MOBILE ? 25 : hi ? 90 : 45
  };
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
/** One InstancedMesh of rows [x, y, z, yaw, wide, high, color]. */
function many(group, geo, mat, rows, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, rows.length);
  rows.forEach(([x, y, z, yaw, w, h, color], i) => { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, yaw), S.set(w, h, w))); if (color) m.setColorAt(i, C.setRGB(...color, THREE.SRGBColorSpace)); });
  m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'forest'; group.add(m); m.updateMatrixWorld(true); return m;
}
// foliage tints of holm oak, stone pine and scrub
const TONES = [[138, 165, 137], [142, 164, 104], [150, 160, 112]], FLAT = [[62, 82, 48], [82, 100, 50], [98, 104, 62]];
const shade = (c, q) => c.map(v => v / 255 * (.85 + .3 * q));
/** Trees as meshes in `group`, split into squares. trees: [x, ground, z, kind, size, q, r] from the group's corner.
    Gives back a function of the rider's place, in the same frame, that picks what is drawn. */
function stand(group, trees) {
  const squares = new Map(), out = [], w = TILE / SPLIT;
  for (const t of trees) { const k = Math.min(SPLIT - 1, t[0] / w | 0) + SPLIT * Math.min(SPLIT - 1, t[2] / w | 0); listAt(squares, k).push(t); }
  for (const [k, list] of squares) {
    const crowns = [[], []], trunks = [], lumps = [];
    for (const [x, y, z, kind, s, q, r] of list) {
      const yaw = q * 6.3, pine = kind === 1;
      if (kind < 2) {
        // a pine carries its flat crown high on a bare stem; an oak is round to near the ground
        const mid = s * (pine ? 7.6 : 3.8);
        crowns[kind].push([x, y + mid, z, yaw, s, s, shade(TONES[kind], r)]);
        trunks.push([x, y, z, yaw, s, mid]);
        lumps.push([x, y + mid, z, yaw, s * (pine ? 3.6 : 3.1), s * (pine ? 1.6 : 2.7), shade(FLAT[kind], r)]);
      } else lumps.push([x, y + .6 * s, z, yaw, 1.9 * s, 1.3 * s, shade(FLAT[2], r)]);
    }
    const near = [...crowns.map((rows, i) => rows.length && many(group, kit.crowns[i], i ? kit.needles : kit.leaves, rows, !MOBILE)), trunks.length && many(group, kit.trunk, kit.dull, trunks, false)].filter(Boolean);
    const all = many(group, kit.lump, kit.dull, lumps, false), bushes = lumps.length > trunks.length;
    // scrub has no nearer shape, so where a square is drawn in leaves its bushes stay lumps
    const low = bushes && near.length ? many(group, kit.lump, kit.dull, lumps.filter((_, i) => list[i][3] === 2), false) : null;
    for (const m of [...near, all, low]) if (m) m.visible = false;
    out.push({ near, all, low, x: (k % SPLIT) * w, z: (k / SPLIT | 0) * w });
  }
  return (x, z) => { for (const c of out) { const close = c.near.length > 0 && fromSquare(x, z, c.x, c.z, w) < kit.near; for (const m of c.near) m.visible = close; c.all.visible = !close; if (c.low) c.low.visible = close; } };
}
/** Which of a tile's ground is woodland or scrub, by a place from its corner. Nothing where the tile has none. */
export function woodsOf(i, j) {
  const c = data.tiles && cellsOf(i + '_' + j);
  return c ? (x, z) => c[Math.min(N - 1, Math.max(0, z / CELL | 0)) * N + Math.min(N - 1, Math.max(0, x / CELL | 0))] > 0 : null;
}
/** Whether a tile or one beside it has woods. */
export const hasWoods = (i, j) => [-1, 0, 1].some(b => [-1, 0, 1].some(a => data.tiles?.[(i + a) + '_' + (j + b)]));
/** The trees of a tile that is being built, after its ground and houses. */
export function* growForest(t, hi, free = () => true) {
  if (!t.mask || !data.tiles) return;
  const cells = cellsOf(t.i + '_' + t.j);
  const neighbour = (i, j) => cellsOf((t.i + i) + '_' + (t.j + j));
  if (!cells && ![-1, 0, 1].some(j => [-1, 0, 1].some(i => neighbour(i, j)))) return;
  kit ??= wares(hi);
  const rule = ground(t.W, (x, z) => t.paved(x, z), free, t.ahead?.extra?.land); yield;
  const trees = [];
  t.scrub = [];
  for (const [x, z, kind, size, q, r] of (cells ? spots(cells, t.i, t.j) : [])) {
    if (!rule.tree(x, z)) continue;
    const out = rule.beyond(x, z), y = out ? H(x + t.ox, z + t.oz) - .3 : t.height(x, z);
    // within the city the scrub gets leaves of its own (greenery.js); past it a lump will do
    if (kind === 2 && !out) { t.scrub.push([x, z, size, q]); continue; }
    trees.push([x, y, z, kind, size, q, r]);
    if (kind === 2) continue;
    const a = x + t.ox, b = z + t.oz; for (const e of [-.16, .16]) t.solid.push(Object.assign([a - .16, b + e, a + .16, b - e], { slim: true }));
    if (q < .25) t.limbs?.push([a, y + (kind ? 8 : 4.5) * size, b, 2]); // where a line holds
  }
  yield;
  const floor = new Drape(t.ox, t.oz);
  for (const ring of forestStrips(cells, rule.floor, neighbour)) {
    floor.convex(ring, .16);
    t.W.green.push(['forest', [ring]]); // the same cover on the minimap
  }
  if (floor.i.length) {
    const o = new THREE.Mesh(floor.geo(), grassMaterial());
    o.receiveShadow = true;
    t.own(o);
  }
  yield;
  if (!trees.length) return;
  t.ups.push(stand(t.group, trees)); // unseen until the tile's group joins the scene
}
export function buildForest(scene, city, tiles, hi) {
  if (!FACTS.FOREST) return { step: () => false };
  const height = farGround(city, H), standing = new Map(), blocks = new Map(), lumpsOf = new Map();
  const R = tiles.near + 40, reach = MOBILE ? 1500 : hi ? 2800 : 1900;
  let ready = false, wait = 0;
  const loaded = fetch(FACTS.FOREST).then(r => r.ok ? r.json() : Promise.reject(Error('missing forest'))).then(d => {
    if (d.cell !== CELL) throw Error('forest.json has other cells');
    data.tiles = d.tiles; data.cells.clear(); ready = true;
    for (const k in d.tiles) { const [i, j] = k.split('_').map(Number), b = Math.floor(i / 3) + ',' + Math.floor(j / 3); (blocks.get(b) ?? blocks.set(b, { keys: [], x: (Math.floor(i / 3) + .5) * BLOCK, z: (Math.floor(j / 3) + .5) * BLOCK, mesh: null, sig: '' }).get(b)).keys.push([k, i, j]); }
  }).catch(e => console.warn(e.message));
  /** One lump for every 4 x 4 cells of wood. */
  function lumps(k, i, j) {
    let out = lumpsOf.get(k); if (out) return out;
    const c = cellsOf(k), ox = i * TILE, oz = j * TILE; lumpsOf.set(k, out = []);
    for (let b = 0; b < N; b += 4) for (let a = 0; a < N; a += 4) {
      let n = 0, x = 0, z = 0, woods = 0;
      for (let v = b; v < Math.min(N, b + 4); v++) for (let u = a; u < Math.min(N, a + 4); u++) if (c[v * N + u]) { n++; x += u + .5; z += v + .5; woods += c[v * N + u] === 1; }
      if (n < 3) continue;
      const q = Math.sin((i * N + a) * 12.9 + (j * N + b) * 78.2) * 43758.5, f = q - Math.floor(q), X = ox + (x / n + f - .5) * CELL, Z = oz + (z / n + f * 7 % 1 - .5) * CELL, w = 5.4 * Math.sqrt(n) * (.85 + .3 * f), h = woods ? 3.5 + 2 * f : 1.3;
      out.push([X, height(X, Z) + h * .6, Z, f * 6.3, w * .8, h, shade(woods ? FLAT[f < .5 ? 0 : 1] : FLAT[2], f * 7 % 1)]);
    }
    return out;
  }
  const drop = m => { scene.remove(m); m.dispose(); };
  return {
    standing, blocks, loaded,
    /** A little of the work each call: at most one tile of trees or one square kilometre of lumps. */
    step(x, z) {
      if (!ready) return false;
      kit ??= wares(hi);
      for (const [k, s] of standing) {
        if (tiles.at.get(k.replace('_', ','))?.ready || tiles.far(s.i, s.j, x, z) > R + 120) { s.group.traverse(o => o.isInstancedMesh && o.dispose()); scene.remove(s.group); standing.delete(k); wait = 0; }
        else s.pick(x - s.i * TILE, z - s.j * TILE);
      }
      // the nearest tile of wood that has no trees yet
      let best = null, near = R;
      for (let i = Math.floor((x - R) / TILE); i <= Math.floor((x + R) / TILE); i++) for (let j = Math.floor((z - R) / TILE); j <= Math.floor((z + R) / TILE); j++) {
        const k = i + '_' + j, q = tiles.far(i, j, x, z);
        // a tile about to be built gets its trees from the builder
        if (q < near && data.tiles[k] && !standing.has(k) && !tiles.at.has(i + ',' + j) && !(q < tiles.near && tiles.has.has(i + ',' + j))) { best = [k, i, j]; near = q; }
      }
      if (best) {
        const [k, i, j] = best, ox = i * TILE, oz = j * TILE, group = new THREE.Group();
        group.position.set(ox, 0, oz); group.matrixAutoUpdate = false; group.updateMatrix(); group.updateMatrixWorld(true); scene.add(group);
        const pick = stand(group, spots(cellsOf(k), i, j).map(([a, b, ...r]) => [a, height(a + ox, b + oz), b, ...r]));
        pick(x - ox, z - oz); standing.set(k, { i, j, group, pick }); wait = 0; return true;
      }
      if (wait-- > 0) return false;
      // far off: a block is made anew when a tile in it gains or loses its trees
      let todo = null, first = 1e9;
      for (const b of blocks.values()) {
        const d = Math.hypot(b.x - x, b.z - z) - BLOCK * .7;
        if (d > reach + 400) { if (b.mesh) { drop(b.mesh); b.mesh = null; b.sig = ''; } continue; }
        if (b.mesh) b.mesh.visible = d < reach;
        if (d >= reach) continue;
        const open = b.keys.filter(([k]) => !standing.has(k) && !tiles.at.get(k.replace('_', ','))?.ready), sig = '|' + open.map(q => q[0]).join();
        if (sig !== b.sig && d < first) { todo = [b, open, sig]; first = d; }
      }
      if (!todo) { wait = 10; return false; }
      const [b, open, sig] = todo, rows = open.flatMap(q => lumps(...q));
      if (b.mesh) drop(b.mesh);
      b.mesh = rows.length ? many(scene, kit.clump, kit.dull, rows, false) : null; b.sig = sig; return true;
    }
  };
}

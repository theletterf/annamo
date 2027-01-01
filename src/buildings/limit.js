import { WORLD } from '../shared/place.js';
import { THREE, hash, clamp } from '../shared/util.js';
import { H } from '../shared/land.js';
import { night } from '../render/night.js';
import { limitOf } from '../shared/limit.js';
/* The limit of the built city, and what lies past it (public/world/edge.json, from tools/world/horizon.py): a faint curtain of light along the line, and
   far off the houses of the towns that are not built yet, a block for each patch of them. */
const CHUNK = 256, TOWN = 2000, STEP = 8, TALL = 9, BAND = 12;
/** The curtain and the glow on the ground, for the segments of one chunk. */
function curtain(segs) {
  const P = [], C = [], I = [];
  const put = (x, y, z, a) => { P.push(x, y, z); C.push(1, 1, 1, a); return P.length / 3 - 1; };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  for (const [ax, az, dx, dz, len, nx, nz] of segs) {
    const n = Math.ceil(len / STEP);
    for (let k = 0; k < n; k++) {
      const u = [ax + dx * k / n, az + dz * k / n], v = [ax + dx * (k + 1) / n, az + dz * (k + 1) / n], g = H(...u), h = H(...v);
      // the curtain: thickest at the foot, gone at the top
      for (const [lo, hi, a, b] of [[-.6, .7, .42, .2], [.7, 3, .2, .08], [3, TALL, .08, 0]]) quad(put(u[0], g + lo, u[1], a), put(v[0], h + lo, v[1], a), put(v[0], h + hi, v[1], b), put(u[0], g + hi, u[1], b));
      // a glow that runs out over the ground on the far side
      const o = [u[0] + nx * BAND, u[1] + nz * BAND], p = [v[0] + nx * BAND, v[1] + nz * BAND];
      quad(put(u[0], g + .2, u[1], .34), put(v[0], h + .2, v[1], .34), put(p[0], H(...p) + .2, p[1], 0), put(o[0], H(...o) + .2, o[1], 0));
    }
    // a thin ray now and then, so that it reads as a field and not as mist
    for (let s = STEP / 2; s < len; s += STEP) { const x = ax + dx * s / len, z = az + dz * s / len, g = H(x, z), ex = dx / len * .06, ez = dz / len * .06; quad(put(x - ex, g, z - ez, .5), put(x + ex, g, z + ez, .5), put(x + ex, g + 5, z + ez, 0), put(x - ex, g + 5, z - ez, 0)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 4)); g.setIndex(I); return g;
}
const WALLS = [[.62, .5, .36], [.7, .63, .5], [.47, .31, .23], [.55, .55, .53]], ROOFS = [[.36, .17, .11], [.42, .36, .29], [.5, .48, .44], [.3, .2, .16]];
/** The blocks of one patch of the far country: four walls and a roof each. */
function town(list, ground) {
  const P = [], N = [], C = [], I = [];
  const face = (p, n, c) => { const k = P.length / 3; for (const q of p) { P.push(...q); N.push(...n); C.push(...c); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const [x, z, side, h] of list) {
    const r = hash(x, z), turn = .77 + (hash(z, x) - .5) * .5, c = Math.cos(turn), s = Math.sin(turn), a = side / 2 * (.8 + r * .5), b = side * side / 4 / a, y = ground(x, z), top = y + h;
    const at = (u, v, h) => [x + u * c - v * s, h, z + u * s + v * c], R = [[-a, -b], [a, -b], [a, b], [-a, b]], wall = WALLS[r * 97 % 4 | 0];
    face([at(...R[0], top), at(...R[3], top), at(...R[2], top), at(...R[1], top)], [0, 1, 0], ROOFS[r * 389 % 4 | 0]);
    for (let i = 0; i < 4; i++) { const u = R[i], v = R[(i + 1) % 4], n = [[s, 0, -c], [c, 0, s], [-s, 0, c], [-c, 0, -s]][i]; face([at(...u, y - 4), at(...u, top), at(...v, top), at(...v, y - 4)], n, wall); }
  }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(I); return g;
}
const still = (scene, m) => { m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); m.updateMatrixWorld(true); return m; };
const group = (map, key, v) => { let q = map.get(key); if (!q) map.set(key, q = []); q.push(v); };
/** The curtain along some lines, drawn only round the rider; `strong`: how much light it has. */
function makeVeil(scene, strong = 1, color = '#8fe3ff') {
  const near = new Map(), chunks = new Map();
  const drop = (key, m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); near.delete(key); };
  return {
    /** Hangs it along these segments of `limitOf`, in place of any others. */
    hang(segs) {
      for (const [key, m] of near) drop(key, m);
      chunks.clear();
      for (const s of segs) group(chunks, Math.floor((s[0] + s[2] / 2) / CHUNK) + ',' + Math.floor((s[1] + s[3] / 2) / CHUNK), s);
    },
    step(x, z, up) {
      const reach = 420 + clamp(up / 150) * 900, pulse = 1 + .12 * Math.sin(performance.now() / 700);
      let built = false;
      for (const [key, segs] of chunks) {
        const [i, j] = key.split(',').map(Number), d = Math.hypot((i + .5) * CHUNK - x, (j + .5) * CHUNK - z) - CHUNK * .7;
        let m = near.get(key);
        if (d < reach && !m && !built) { built = true; near.set(key, m = still(scene, new THREE.Mesh(curtain(segs), new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })))); m.name = 'limit'; m.renderOrder = 3; }
        if (m && d > reach + 200) { drop(key, m); } else if (m) { m.material.opacity = strong * clamp((reach - d) / (reach * .6)) * pulse * (1 - .55 * night.value); /* it makes its own light: less of it in the dark */ m.visible = m.material.opacity > .01; }
      }
    }
  };
}
/** Loads the file when it can; the game goes on without it. `ground(x, z)` is how high the far country lies there. */
export function makeLimit(scene, ground, loaded, thin = false) {
  let line = null, inner = null, patches = []; const veil = makeVeil(scene), ring = makeVeil(scene, 2.2, '#3fb8ff'), todo = [];
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  fetch(WORLD + 'edge.json').then(r => r.ok ? r.json() : null).then(d => {
    if (!d) return;
    line = limitOf(d.line); veil.hang(line.segs);
    const towns = new Map(); for (let i = 0; i < d.blocks.length; i += thin ? 8 : 4) { const b = d.blocks.slice(i, i + 4); group(towns, Math.floor(b[0] / TOWN) + ',' + Math.floor(b[1] / TOWN), b); }
    todo.push(...towns.values()); loaded?.(d);
  }).catch(e => console.warn(e.message));
  return {
    /** Is this step one out of the city, or out of what `keep` holds one in? */
    leaves: (...a) => !!line?.leaves(...a) || !!inner?.line.leaves(...a),
    /** What to say to whoever is held back at this step: [title, text], or null at the city's own limit. */
    why: (...a) => inner?.line.leaves(...a) ? inner.why : null,
    /** A second curtain, inside the city, that holds one in until `keep(null)`. The `lines` run with the inside on their left. */
    keep(lines, why) { inner = lines && { line: limitOf(lines), why }; ring.hang(inner?.line.segs ?? []); },
    distance: (x, z) => line ? line.distance(x, z) : Infinity,
    /** One patch of far houses a frame, and the curtain round the rider. `up`: metres above the ground, for whoever flies. */
    step(x, z, up = 0) {
      if (todo.length) { const m = still(scene, new THREE.Mesh(town(todo.pop(), ground), solid)); m.name = 'towns'; m.geometry.computeBoundingSphere(); patches.push(m); }
      // what the haze hides anyway is not drawn
      const seen = 2800 + clamp(up / 150) * 5000;
      for (const m of patches) { const b = m.geometry.boundingSphere; m.visible = Math.hypot(b.center.x - x, b.center.z - z) - b.radius < seen; }
      veil.step(x, z, up); ring.step(x, z, up);
    }
  };
}

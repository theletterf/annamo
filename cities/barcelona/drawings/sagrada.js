import { THREE, lerp, box, rod, merge } from '../../../src/shared/util.js';
import { makeKit, materials, V, loft, ring, barG } from './sagrada/kit.js';
import { bellTower, faceted, evangelist, greatCross } from './sagrada/towers.js';
import { nativity } from './sagrada/nativity.js';
import { passion } from './sagrada/passion.js';
import { body } from './sagrada/body.js';
/* The basilica as it stands at the end of 2026, built by hand. In its own space x runs along the nave to the Glory front,
   -z looks to the Nativity front, z to the Passion front; the crossing is the origin. The parts are in ./sagrada/. */
/** Small carving is drawn up to this far. */
const FINE = 420;

export function buildBasilica(scene, solid) {
  const G = new THREE.Group(); G.position.set(-4, 0, 1); G.rotation.y = -Math.PI / 4; scene.add(G);
  const M = materials(), K = makeKit();
  // twelve apostles' bells, eight so far in two fronts
  for (const [x, h] of [[-14.8, 98], [-7.4, 107], [7.6, 107], [15.2, 98]]) bellTower(K, { x, z: -33.5, h, tone: '#b59a75', face: -1 });
  for (const [x, h] of [[-15.5, 107], [-7.4, 112], [6.8, 112], [14.4, 107]]) bellTower(K, { x, z: 36.4, h, tone: '#c9a67c', face: 1 });
  // the four Evangelists, the Virgin with her star, and Jesus Christ with the cross, 172.5 m
  for (const [x, z, kind] of [[11.3, 11.3, 'man'], [11.3, -11.3, 'lion'], [-11.3, 11.3, 'ox'], [-11.3, -11.3, 'eagle']]) {
    faceted(K, { x, z, y0: 42, y1: 124, r0: 6, r1: 1.6, points: 8, tone: '#d6bb90', pow: 2.1 });
    evangelist(K, x, 127, z, kind);
  }
  faceted(K, { x: -24, z: 0, y0: 38, y1: 126, r0: 8.2, r1: 1.5, points: 10, tone: '#dcc7a2', pow: 1.8 });
  K.add('white', loft([ring(-24, 126, 0, 1.5, 8, 0, .7), ring(-24, 134, 0, .55, 8, 0, .7)]), '#dfe8ee');
  faceted(K, { x: 0, z: 0, y0: 44, y1: 154, r0: 10.4, r1: 3.2, points: 12, tone: '#d9bf93', row: 3.4, pow: 1.8 });
  greatCross(K, 154);
  nativity(K, -37.5);
  passion(K, 36.4);
  body(K);
  const { all, near } = K.finish(M); G.add(all);
  const lod = new THREE.LOD(); lod.addLevel(near, 0); lod.addLevel(new THREE.Object3D(), FINE); G.add(lod);
  // the star of the Virgin and the lit heart of the cross, which shine at night
  const own = (parts, o, z = 0) => { const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, ...o })); m.castShadow = true; G.add(m); return m; };
  { const st = []; const c = V(-24, 137.5, 0), t = (1 + Math.sqrt(5)) / 2;
    for (const d of [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]) st.push(rod(c.toArray(), V(...d).setLength(3.8).add(c).toArray(), .8, '#dff0f4', .02, 5));
    G.userData.star = own(st, { roughness: .1, metalness: .3, emissive: '#fff', emissiveIntensity: .05 }); }
  G.userData.cross = own([box(1.1, 1.1, 1.1, 0, 165.2, 1.6, '#eef4ff'), box(1.1, 1.1, 1.1, 0, 165.2, -1.6, '#eef4ff'), box(1.1, 1.1, 1.1, 1.6, 165.2, 0, '#eef4ff'), box(1.1, 1.1, 1.1, -1.6, 165.2, 0, '#eef4ff')], { roughness: .12, emissive: '#dfeaff', emissiveIntensity: .04 });
  // fence round the site
  const F = [], c = Math.SQRT1_2, w = (x, z) => [-4 + (x - z) * c, 1 + (x + z) * c]; const lim = [[-52, -44], [64, -44], [64, 55], [-52, 55]]; lim.forEach((a, i) => { const b = lim[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 2.4); for (let k = 0; k <= n; k++) { const x = lerp(a[0], b[0], k / n), z = lerp(a[1], b[1], k / n); F.push(box(.12, 2.3, .12, x, 1.25, z, '#4a4d48')); } for (let k = 0; k < n; k++) for (const [y, r] of [[2.2, .05], [1.2, .03], [.35, .05]]) F.push(rod([lerp(a[0], b[0], k / n), y, lerp(a[1], b[1], k / n)], [lerp(a[0], b[0], (k + 1) / n), y, lerp(a[1], b[1], (k + 1) / n)], r, '#4a4d48', r, 4)); solid.push([...w(...a), ...w(...b)]); });
  own(F, { roughness: .8 }).userData.follow = true; // the fence goes up and down with the street
  G.userData.flood = v => {
    for (const k of ['stone', 'rock', 'mosaic', 'white']) { const m = M[k]; m.emissive.set('#ffbf7a').multiplyScalar(k === 'white' ? .32 : k === 'rock' ? .09 : .12); m.emissiveMap = m.map; m.emissiveIntensity = v; }
    M.glass.emissiveIntensity = v * 1.7;
  };
  G.userData.flood(0); G.updateMatrixWorld(true); return G;
}

import { Sheet, GLASS, THREE, tint, hash } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
import { PALE, bays, kit, paneOf, shops } from './badalonaKit.js';
/* The houses along both banks of the canal of Badalona, after photographs taken from its bridges and quays in December 2026. x runs across
   the water, from the west bank to the east one, and z along it to the sea. Outlines and heights are the map's; floors, the way the windows
   are shared out and the sides away from the water are estimates. */
const AXES = { x: 6535.395, z: -6225.443, yaw: .90915, y: 4.6 }, FLOOR = 3.05, ICE = paneOf('#8ea5a9');
const reach = (K, u) => { const p = u.ring.map(([x, z]) => K.back(x, z)), X = p.map(q => q[0]), Z = p.map(q => q[1]); return { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), h: K.height(u) }; };
const WHITE = '#e9e7e1', BAND = '#f4f3ef', STONE = '#d6d1c8', UNDER = '#a39d93';
const ribbon = bays(WHITE, 'ribbon', { seed: 2 }), dark = bays('#55534f', 'door', { seed: 3 }), light = bays('#dedad0', 'door', { seed: 5 }), grey = bays('#7d8389', 'door', { edge: '#4b5157', seed: 6 }), oat = bays('#d9d1bf', 'door', { seed: 7 }), wood = bays('#ebe7dc', 'door', { edge: '#23272b', seed: 8 });
const threes = once(() => { const s = new Sheet(12, FLOOR * 4, 48); s.floors = 4; s.stone('#ece6d8', .3, .1, 'rgba(120,112,98,.3)', 0, 0, 12, s.H, .05); for (let f = 0; f < 4; f++) for (const x of [1.6, 7.6]) { const y = f * FLOOR + .9; s.r(x, y, 3.6, 1.4, '#8d8f90'); for (let i = 0; i < 3; i++) s.r(x + i * 1.35, y, .9, 1.4, '#2d3135').r(x + i * 1.35 + .07, y + .07, .76, 1.26, GLASS); } return s; });
const store = once(() => { const s = new Sheet(16, 7.4, 55).r(0, 0, 16, 7.4, '#22262a'); s.floors = 2; for (let i = 0; i < 8; i++) { const x = i * 2 + .1; s.r(x, .15, 1.8, 3.2, GLASS).r(x, 4.7, 1.8, 2.5, GLASS); if (hash(i, 3) < .3) s.r(x, .5, 1.8, 1.9, hash(i, 4) < .5 ? '#c22a30' : '#f1efe9'); } return s.r(0, 3.5, 16, 1.1, '#6b4632'); }), slate = shops(6, '#77797b', 2.7, '#2b2e32', 3), base = shops(4.4, '#6a6c6f', 3, '#2b2e32', 7);

/** The edge of a wavy terrace: a rounded profile that swells and thins along its path, and turns the corners with it. */
function wave(path, y) {
  const P = []; let s = 0; path.forEach(([a, b], i) => { if (!i) return; const [c, d] = path[i - 1], l = Math.hypot(a - c, b - d), n = Math.max(1, Math.round(l / 1.6)); for (let j = i > 1 ? 1 : 0; j <= n; j++) P.push([c + (a - c) * j / n, d + (b - d) * j / n, s + l * j / n]); s += l; });
  const R = P.map(([u, v, q], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = (b[1] - a[1]) / l, nv = (a[0] - b[0]) / l, k = Math.min(1, .25 + q / 7, .25 + (s - q) / 7), h = .48 + .16 * Math.sin(q * .42 + y) + .07 * Math.sin(q * .9 + 2 * y);
    return [[-.7, -.62], [.05, -.62], [.42, -.45], [.62, -.12], [.58, .2], [.36, h * .85], [.05, h], [-.4, h]].map(([o, e]) => [u + nu * o * k, y + e * k, v + nv * o * k]); });
  const p = R.flat(2), ix = []; for (let i = 1; i < R.length; i++) for (let j = 1; j < 8; j++) { const a = (i - 1) * 8 + j - 1, b = i * 8 + j - 1; ix.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return tint(g, '#f1eee6');
}
/* ---- the east bank: slabs with white ends across long terraces over an arcade. `runs`: from, to, and how the terraces look; `slabs`: from, to */
const east = (runs, slabs, side = dark) => (w, units) => {
  const K = kit(w, AXES), all = units.map(u => [u, reach(K, u)]), high = r => r.h > 20, front = r => r.x0 < 12.7;
  const face = F => { const m = (F.a[0] + F.b[0]) / 2; return Math.abs(F.a[0] - F.b[0]) < Math.abs(F.a[1] - F.b[1]) ? side() : m > 25.2 && m < 40.3 ? dark() : ribbon(); };
  K.clad(all.filter(([, r]) => high(r) && front(r)).map(q => q[0]), face, { foot: 7.4 }); K.clad(all.filter(([, r]) => high(r) && !front(r)).map(q => q[0]), face);
  K.clad(all.filter(([, r]) => !high(r) && front(r)).map(q => q[0]), () => side(), { move: ([x, z]) => [Math.max(x, 9.9), z] }); K.clad(all.filter(([, r]) => !high(r) && !front(r)).map(q => q[0]), () => light()); K.roofs(units, '#c4bdb0');
  for (const [a, b] of slabs) {
    const tops = all.filter(([, r]) => high(r) && r.z0 > a - 3 && r.z1 < b + 3).sort(([, p], [, q]) => p.h - q.h), half = tops.reduce((m, [u]) => m + u.area, 0) / 2; let m = 0; const h = tops.find(([u]) => (m += u.area) >= half)[1].h, n = Math.round((h - 7.6) / FLOOR), pl = (h - 7.6) / n;
    for (let i = 0; i < n; i++) { const y = 7.6 + i * pl; for (const [z, s] of [[a, -1], [b, 1]]) K.balcony('x', z, s, 25.6, 39.8, y, 1.3, ICE(), STONE, .2); if (y > 18.8) K.balcony('z', 5.4, -1, a, b, y, 1.3, ICE(), BAND, .42); }
    for (const z of [a, b]) for (const x of [8.6, 25.4, 40]) K.box(BAND, x - .12, x + .12, 7.6, h + 1, z - .12, z + .12);
    for (let z = a + 3, i = 0; z < b - 2; z += 8 + hash(i++, 3) * 4) for (let x = 12; x < 56; x += 7) { const t = 1.3 + hash(x, z, 4) * .9; K.box('#4d4f52', x, x + 1.1, h, h + t, z, z + 1.5); }
  }
  for (const [a, b, kind] of runs) {
    if (kind === 'wave') { const u = 4.4, r = 1.1; for (let i = 0; i < 4; i++) { const y = 8.3 + i * 3.15, e = 25 - i * 1.1; K.put(wave([[e, a], [u + r, a], [u + .32, a + .3], [u, a + r], [u, b - r], [u + .32, b - .3], [u + r, b], [14, b]], y)); K.box(UNDER, u + .3, 15.4, y - .58, y - .3, a + .3, b - .3); K.box(UNDER, 15.4, e - 2.5, y - .58, y - .3, a + .5, a + 5.8); K.rail([[u + .3, a + 1], [u + .3, b - 1]], y + .5, PALE(), { tall: .75 }); K.rail([[u + 1, a + .4], [e - 3, a + .4]], y + .5, PALE(), { tall: .75 }); }
      for (let z = a + 1.6; z < b; z += 5.9) { K.pole(STONE, 5.6, z, -4, 7.8, .42); if (z < a + 8 || z > b - 8) for (let i = 0; i < 3; i++) K.pole(STONE, 6.4, z, 8 + i * 3.15, 10.9 + i * 3.15, .24); } for (const x of [13, 19.5]) K.pole(STONE, x, a + .9, -4, 7.8, .42); K.wall([9.8, a + 5.8], [9.8, b - 1], 0, 7.6, store(), { n: [-1, 0], rows: 1 }); K.wall([9.8, a + 5.8], [25, a + 5.8], 0, 7.6, store(), { n: [0, -1], rows: 1 }); }
    else if (kind === 'stone') { const B = 5.2; for (let i = 0; i <= 4; i++) { const y = B + i * FLOOR; K.box(BAND, 4.1, 15.4, y - .38, y, a, b + .8); K.rail([[4.2, a], [4.2, b + .7], [13, b + .7]], y, ICE(), { tall: .95 }); }
      for (let z = a + .8; z < b; z += 6.5) { K.box(BAND, 4.25, 4.75, B, B + 4 * FLOOR, z - .8, z + .8); K.box('#c7b5aa', 4.3, 5.7, -4, B - .38, z - .75, z + .75); } K.box('#c7b5aa', 4.2, 10, B - 1.1, B - .38, a, b); K.wall([9.8, a], [9.8, b], 0, B - .4, slate(), { n: [-1, 0], rows: 1 }); K.wall([9.8, b], [24, b], 0, B - .4, slate(), { n: [0, 1], rows: 1 }); }
    else { for (let i = 0; i < 4; i++) { const y = 6.6 + i * FLOOR; K.box(BAND, 3.9, 4.15, y - .55, y + .55, a, b); K.box(UNDER, 4.1, 13, y - .53, y - .3, a, b); K.rail([[4.02, a], [4.02, b]], y + .55, PALE(), { tall: .6 }); } for (let z = b - 1; z > a; z -= 5.2) K.box(STONE, 4.3, 5.1, -4, 6.1, z - .4, z + .4); K.wall([9.8, a], [9.8, b], 0, 6.1, slate(), { n: [-1, 0], rows: 1 }); for (const z of [a, b]) K.box(BAND, 3.9, 14, 6.05, 17, z - .15, z + .15); }
  }
};
export const gorgA = east([[-381, -334.5]], [[-392.6, -377.8], [-358.4, -340]]), gorgB = east([[-334.4, -288.6]], [[-314.8, -298.8]]), gorgC = east([[-270, -205], [-203.6, -160.4]], [[-261, -246.2], [-184.2, -169.3]]);
export const gorgD = east([[-131.4, -3.2, 'wave']], [[-125.7, -110.5], [-77.7, -62.5], [-23.7, -8.5]]), gorgE = east([[16, 95.6, 'stone']], [[16.1, 31.8], [59.9, 75.6]], light);

/* ---- the west bank: long houses with balconies towards the water, no two alike */
const F = -80.2, west = (pick, draw) => (w, units) => { const K = kit(w, AXES); K.clad(units, (f, u) => pick(f, reach(K, u))); for (const u of units) { const r = reach(K, u); if (r.h > 4.4) K.walls(u.ring.map(([x, z]) => K.back(x, z)), -4, 4.2, base(), 1); } K.roofs(units, '#c4bdb0'); draw(K); };
/** Floors of balconies from z = a to b: n of them up to h. `each`: broken into pieces of so many metres; `skip`: with gaps. */
const tiers = (K, a, b, h, n, { low = 4.2, out = 1.5, t = .22, color = STONE, each = 0, skip = false, glass = ICE } = {}) => { const pl = (h - low) / n; for (let i = 0; i < n; i++) if (each) for (let z = a + .5, j = 0; z < b - 2; z += each, j++) { if (skip && (i * 3 + j * 2) % 5 === 0) continue; const s = skip ? (i % 2) * 1.2 : 0; K.balcony('z', F, 1, z + s, Math.min(b - .3, z + each - .3), low + i * pl, out, glass(), color, t); } else K.balcony('z', F, 1, a + .1, b - .1, low + i * pl, out, glass(), color, t); return i => low + i * pl; };
const along = f => Math.abs(f.a[0] - f.b[0]) < Math.abs(f.a[1] - f.b[1]);
export const westA = west(() => light(), K => tiers(K, -381.6, -298, 22.6, 6, { each: 11, color: BAND, out: 1.3 }));
export const westB = west(() => oat(), K => { const y = tiers(K, -276.6, -237.3, 23.6, 6, { each: 9.8, t: .55, color: '#e3d3a6' }); for (let z = -276; z < -237; z += 9.8) K.box('#76818b', F, F + .9, -2, 23.6, z - .6, Math.min(-237.3, z + .9)); K.box(BAND, F - .2, F + 1, y(6), y(6) + .5, -276.6, -237.3); });
export const westC = west(() => wood(), K => { const y = tiers(K, -237, -201.5, 23, 6, { color: '#2b2e32', t: .3, each: 7, skip: true, out: 1.3 }); for (let i = 0; i <= 6; i++) K.box('#2b2e32', F, F + .5, y(i) - .3, y(i), -237, -201.5); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const z = -235 + j * 6 + (i % 2) * 2.2; K.box('#7a3b2a', F, F + .22, y(i), y(i + 1) - .3, z, z + 1.7); } });
export const westD = west(() => grey(), K => { const y = tiers(K, -201.2, -164.6, 24.4, 7, { low: 3.4, color: '#76818b', t: .32 }); for (const z of [-172.6, -181.4, -190.2, -199]) K.box('#5d636b', F - .1, F + 1.55, -2, 24.9, z - .75, z + .75); K.box('#76818b', F - 15.6, F + 1.6, 24.4, 24.95, -201.2, -163.2); for (let i = 0; i < 7; i++) K.balcony('x', -162.6, 1, -95.6, F + 1.4, y(i), 1.3, ICE(), i < 5 ? BAND : '#76818b', .5); });
export const westE = west(f => along(f) ? dark() : ribbon(), K => { tiers(K, -72.2, -32.6, 23.6, 6, { t: .75, color: BAND, out: 1.8 }); K.box(BAND, F - 15, F + 2, -2, 24.8, -72.9, -72.2); K.box(BAND, F - .2, F + 2, 23.5, 24.8, -72.9, -32.4); K.box(BAND, F - .2, F + 2, -2, 24.8, -32.7, -32.3); });
export const westF = west(f => along(f) ? oat() : threes(), K => { const y = tiers(K, -32.2, -3.4, 23.2, 6, { out: 1.4, glass: PALE }); K.box('#f1eee6', F - .1, F + 1.5, 23.2, 23.7, -32.2, -3.2); });
export const westG = west((f, r) => r.z0 > 118 ? dark() : along(f) ? light() : ribbon(), K => {
  const y = tiers(K, 16.9, 115.7, 24.3, 7, { low: 3.6, out: 1.7 }); for (let z = 17; z < 116; z += 4.94) K.box('#a9aeb0', F + 1.6, F + 1.7, 3.6, 24.3, z - .04, z + .04); for (let i = 0; i < 7; i++) for (let j = 0; j < 20; j++) if ((j + (i >> 1)) % 4 === 1) K.box('#76818b', F + 1.45, F + 1.55, y(i), y(i + 1) - .22, 17 + j * 4.94, 17 + j * 4.94 + 3.4); K.box(BAND, F - .1, F + 1.8, 24.2, 24.5, 16.6, 115.7);
  const q = tiers(K, 118.8, 163.3, 33.6, 10, { low: 3.6, out: 1.8 }); for (let i = 0; i <= 10; i++) { K.balcony('x', 163.5, 1, -95, F + 1.8, q(i), 1.6, ICE(), STONE); if (i > 6) K.balcony('x', 118.7, -1, -92, F + 1.8, q(i), 1.4, ICE(), STONE); } });

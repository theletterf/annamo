import { THREE, GLASS, Sheet, box, drum, tint, front, hash } from '../../../src/landmarks/kit.js';
import { once, sides } from '../../../src/landmarks/shapes.js';
import { insidePoints, outward } from '../../../src/shared/ring.js';
/* What the houses of Badalona's waterfront are put together from. Each place has axes of its own, x along the water and z towards it, and
   heights count from the street. */
export const kit = (w, A) => {
  const c = Math.cos(A.yaw), s = Math.sin(A.yaw), at = ([x, z]) => [A.x + x * c + z * s, A.z - x * s + z * c], up = h => A.y + h - w.base;
  const back = (X, Z) => [(X - A.x) * c - (Z - A.z) * s, (X - A.x) * s + (Z - A.z) * c], put = (...g) => w.put(A, g, up(0));
  const hang = (F, sheet, h0, h1, rows, shift = 0) => { sheet.tall = true; const n = F.w < sheet.W * .5 ? F.w / sheet.W : sheet.free ? F.w / sheet.W : Math.round(F.w / sheet.W); w.hang(F, sheet, -F.w / 2, F.w / 2, up(h0), up(h1), 0, [shift, 0, n + shift, rows ?? (h1 - h0) / sheet.H]); };
  /** The foot of a wall, drawn on below the street: a quay may lie metres lower. */
  const skirt = (F, k) => w.hang(F, k, -F.w / 2, F.w / 2, up(-6), up(0), 0, [0, .002, F.w / k.W, .004]);
  const K = { at, back, up, put, height: u => u.base + u.h - A.y,
    box: (color, x0, x1, h0, h1, z0, z1) => put(box(x1 - x0, h1 - h0, z1 - z0, (x0 + x1) / 2, (h0 + h1) / 2, (z0 + z1) / 2, color)),
    pole: (color, x, z, h0, h1, r, r1 = r, n = 12) => put(drum(r, r1, h1 - h0, x, h0, z, color, n)),
    /** A wall from a to b. `n`: roughly which way it looks; without it, the way that lies to the left of a → b. */
    wall(a, b, h0, h1, sheet, { n = null, rows, shift } = {}) { if (h1 - h0 < .05 || Math.hypot(b[0] - a[0], b[1] - a[1]) < .1) return; if (n && (b[1] - a[1]) * n[0] - (b[0] - a[0]) * n[1] < 0) [a, b] = [b, a]; const F = front(...at(a), ...at(b)); hang(F, sheet, h0, h1, rows, shift); if (!h0) skirt(F, sheet); },
    walls: (ring, h0, h1, sheet, rows) => { for (const F of sides(ring.map(at))) hang(F, sheet, h0, h1, rows); },
    /** The walls of the map's own volumes, down to the ground; `sheet(F, u)` picks what they wear, `move` shifts a corner. */
    clad(units, sheet, { floor = 3.05, foot = 0, move = null } = {}) { for (const u of units) for (const [x0, z0, x1, z1, lo] of u.walls) { let a = back(x0, z0), b = back(x1, z1); if (move) { a = move(a); b = move(b); } const F = front(...at(a), ...at(b)), k = sheet({ ...F, a, b }, u), h1 = K.height(u), h0 = lo < .3 ? foot : Math.max(foot, lo + u.base - A.y); if (F.w > .08 && h1 > h0 && k) { hang(F, k, h0, h1, (h1 - foot) / floor / k.floors - (h0 - foot) / floor / k.floors); if (lo < .3 && !foot) skirt(F, k); } } },
    roofs: (units, color) => { for (const u of units) w.cap(u.ring, up(K.height(u)), color, u.holes); },
    /** A floor held out over the street, seen from below too. */
    slab: (ring, h, t, color) => { w.add(tint(new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(p => { const [x, z] = at(p); return new THREE.Vector2(x, -z); })), { depth: t, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, up(h - t), 0), color)); },
    /** A parapet of glass along a line, with its handrail. */
    rail(line, h, sheet, { tall = 1, hand = '#c3c8ca' } = {}) { for (let i = 1; i < line.length; i++) { const F = front(...at(line[i - 1]), ...at(line[i])); if (F.w < .1) continue; const n = Math.max(1, Math.round(F.w / sheet.W)); for (const G of [F, { ...F, yaw: F.yaw + Math.PI }]) w.hang(G, sheet, -F.w / 2, F.w / 2, up(h), up(h + tall), .012, [0, 0, n, 1]); if (hand) w.put(F, [box(F.w + .06, .06, .07, 0, tall, 0, hand)], up(h)); } },
    /** A balcony along x or z, held `out` from the line `f`. */
    balcony(axis, f, sg, a, b, h, out, sheet, color, t = .22, tall = 1) { const p = f + sg * out, [q0, q1] = [Math.min(f, p), Math.max(f, p)]; if (axis === 'z') { K.box(color, q0, q1, h - t, h, a, b); K.rail([[f, a], [p, a], [p, b], [f, b]], h, sheet, { tall }); } else { K.box(color, a, b, h - t, h, q0, q1); K.rail([[a, f], [a, p], [b, p], [b, f]], h, sheet, { tall }); } } };
  return K;
};
/** Parapets: one pane of `W` metres between its posts. */
export const paneOf = (color, post = '#5c6266', W = 1.25) => once(() => { const s = new Sheet(W, 1, 60).r(0, 0, W, 1, color); s.r(0, 0, W, .1, 'rgba(20,24,28,.35)').r(0, .86, W, .05, '#c3c8ca').r(0, 0, .05, 1, post); s.g.fillStyle = 'rgba(255,255,255,.12)'; s.g.fillRect(.1, .15, W * .35, .65); return s; });
export const NAVY = paneOf('#1e334b', '#6d7880'), GREEN = paneOf('#7b9b93'), PALE = paneOf('#a9c2c4');
export const plain = (color, W = 6, H = 6, stains = 6) => once(() => { const s = new Sheet(W, H, 40).r(0, 0, W, H, color).stains(stains, .05); s.floors = 1; return s; });
/** Four floors of four bays. `kind`: 'door' opens on a balcony, 'ribbon' is a dark band, 'small' a window in brick. */
export const bays = (color, kind, { edge = '#2d3135', bay = 3, floor = 3.05, brick = null, sill = null, seed = 1 } = {}) => once(() => {
  const W = bay * 4, s = new Sheet(W, floor * 4, 48); s.floors = 4; if (brick) s.stone(color, brick, .1, 'rgba(110,100,85,.28)', 0, 0, W, s.H, .06); else s.r(0, 0, W, s.H, color).stains(8, .04);
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) { const k = hash(i, f, seed), rib = kind === 'ribbon', x = i * bay, y = f * floor, W0 = rib ? bay : kind === 'small' ? 1.35 : k < .3 ? 1.3 : 2, h = rib ? 1.15 : kind === 'small' ? 1.4 : 2.25, X = x + (bay - W0) / 2, Y = y + (rib || kind === 'small' ? .95 : .06); if (rib && i === 3) continue;
    s.r(X, Y, W0, h, edge).r(X + .07, Y + .07, W0 - .14, h - .14, GLASS); const b = [0, .3, .95, .5, 0][Math.floor(hash(i, f, seed + 7) * 5)] * (h - .14); if (b) s.r(X + .07, Y + h - .07 - b, W0 - .14, b, rib ? '#4a5056' : '#cfcac0'); s.r(X + W0 / 2 - .03, Y, .06, h, edge); if (rib) s.r(X + .1 + (hash(i, f, 9) > .5 ? .2 : .9), Y + .07, .5, h - .14, '#737a80'); }
  for (let f = 0; f < 4; f++) if (sill) s.r(0, f * floor - .02, W, .05, sill); return s; });
/** Shop windows under a plain wall, `H` high in all. */
export const shops = (H, wall, glass = 3.1, frame = '#3a3d40', seed = 1) => once(() => { const s = new Sheet(12, H, 60).r(0, 0, 12, H, wall).stains(12, .05); s.floors = 1; for (let i = 0; i < 4; i++) { const x = i * 3 + .15, k = hash(i, seed); s.r(x, .1, 2.7, glass, frame); if (k < .2) { for (let y = .15; y < glass; y += .12) s.r(x + .06, y, 2.58, .06, '#8d9194'); continue; } s.r(x + .07, .45, 2.56, glass - .45, GLASS).r(x + 1.32, .1, .06, glass, frame).r(x, glass - .55, 2.7, .06, frame); } for (let x = 0; x < 12; x += 1.5) s.r(x, glass + .1, .02, H - glass, 'rgba(60,55,50,.25)'); return s; });
/** The stretches of an outline that meet the air: where a step outwards lands in none of the `others`. */
export const airy = (ring, others) => { const out = []; outward(ring).forEach((a, i, r) => { const b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .6) return; const dx = (b[1] - a[1]) / l * .3, dz = (a[0] - b[0]) / l * .3, m = Math.ceil(l / .5), en = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; let from = null;
  for (let j = 0; j <= m; j++) { const [x, z] = en((j + .5) / m), free = j < m && !others.some(o => insidePoints(o, x + dx, z + dz)); if (free && from === null) from = j; if (!free && from !== null) { if (j - from > 1) out.push([en(from / m), en(j / m)]); from = null; } } }); return out; };

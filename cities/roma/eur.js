/* What is drawn by hand in the EUR and around it: the halls and porticoes planned for the world's fair of 1942 that never opened, what the Games of 1960
   and later years set between them, the obelisk of Marconi, the water tower called the Mushroom, the big wheel, and the churches from the Magliana to
   Tre Fontane. Where things stand and how high the houses are comes from the regional map and OpenStreetMap; fronts and all detail are by eye. */
import { THREE, Sheet, box, cap, drum, rod, tint } from '../../src/landmarks/kit.js';
import { BRONZE, MARBLE, PALE, TRAVERTINE, all, church, clad, column, facing, figure, front, gable, once, place, street } from './centro.js';
import { footings, modern, pierced, plainBrick, slab } from './east.js';
import { circle, sidesOf } from '../../src/shared/ring.js';

/** The streets of the EUR run along `E` and across it. */
const E = [.931, .365], S = [-.365, .931], four = [E, S, E.map(v => -v), S.map(v => -v)], WHITE = '#e9e4d6', DARK = '#39434a', FLAT = '#c9c3b4';
const flatRoof = sheet => clad(sheet, FLAT);

// ---- the Palace of Italian Civilization, called the Square Colosseum: six rows of nine arches on every side
const QUADRATO = [-49.3, 7966.6], SIDE = 50, ROW = 8.3, FEET = 3.2, TOP = 60;
const words = once(() => { const s = new Sheet(SIDE, 5.6, 40); s.r(0, 0, SIDE, 5.6, WHITE); [['VN POPOLO DI POETI DI ARTISTI DI EROI', 4.4], ['DI SANTI DI PENSATORI DI SCIENZIATI', 2.8], ['DI NAVIGATORI DI TRASMIGRATORI', 1.2]].forEach(([t, y]) => s.text(t, SIDE / 2, y, 1.35, '#8c8576', '600 1px Georgia, serif', SIDE * .8)); return s; });
const wallBehind = once(() => { const s = new Sheet(SIDE / 9, ROW, 40); s.r(0, 0, SIDE / 9, ROW, '#c4bca8').fill(1.2, .2, SIDE / 9 - 2.4, 5.6, 'round', '#4b555b').r(0, 0, SIDE / 9, .2, '#9f9887'); s.tall = true; return s; });
const quadrato = { build(w, units) {
  const [x, z] = QUADRATO, step = SIDE / 9, y0 = Math.max(...units.map(u => u.base)) - w.base, arches = Array.from({ length: 54 }, (_, i) => [(i % 9 - 4) * step, 1.75, FEET + Math.floor(i / 9) * ROW + 6.7, FEET + Math.floor(i / 9) * ROW + .4]);
  for (const [i, n] of four.entries()) {
    const F = facing(x + n[0] * SIDE / 2, z + n[1] * SIDE / 2, ...n), P = [pierced([[-SIDE / 2, FEET], [SIDE / 2, FEET], [SIDE / 2, TOP], [-SIDE / 2, TOP]], arches, 1.1, -1.1, WHITE), box(SIDE + 9 - i % 2 * .1, FEET + 6, 4.6, 0, FEET / 2 - 3, 2.2, PALE)];
    for (let k = 0; k < 6; k++) P.push(box(SIDE - 2, .5, 3.6, 0, FEET + k * ROW + .1, -2.6, '#d6cfbd'));
    for (let k = 0; k < 9; k++) if (i % 2 === 0 || k % 8) P.push(box(1.5, 1, 1.5, (k - 4) * step, FEET + .7, -1.4, MARBLE), ...figure((k - 4) * step, FEET + 1.2, -1.4, 1.7, MARBLE));
    if (i % 2 === 0) for (let k = 0; k < 9; k++) P.push(box(30, .36, 1, 0, FEET - k * .36 - .18, 5 + k * .9, k % 2 ? PALE : WHITE), box(30, 4, 1, 0, FEET - k * .36 - 2.36, 5 + k * .9, PALE));
    w.put(F, P, y0); w.hang(F, wallBehind(), -SIDE / 2 + 4.6, SIDE / 2 - 4.6, FEET + y0, FEET + 6 * ROW + y0, -4.6, [.828, 0, 8.172, 6]); w.hang(F, words(), -SIDE / 2, SIDE / 2, TOP - 5.6 + y0, TOP + y0, .05);
  }
  const at = facing(x, z, ...E); w.put(at, [box(SIDE, .6, SIDE, 0, TOP - .4, 0, FLAT)], y0);
} };
/** The four groups of horse tamers at the corners of its terrace. */
const TAMERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => place(facing(...QUADRATO, ...S), [a * 36, b * 36]));
function tamers(w) { for (const [x, z] of TAMERS) { const y = street(x, z), F = facing(x, z, ...E); w.put(F, [box(3, 3.4, 6, 0, 1.4, 0, PALE), tint(new THREE.CapsuleGeometry(.8, 2.4, 3, 8).rotateX(Math.PI / 2).translate(0, 5.6, 0), MARBLE), rod([0, 6, 1.4], [0, 8, 2.4], .55, MARBLE, .4), box(.5, .6, 1.5, 0, 8.2, 2.9, MARBLE), ...[[-.4, 1.4], [.4, 1.4], [-.4, -1.4], [.4, -1.4]].map(([a, b]) => rod([a, 5.2, b], [a, 3, b * 1.2], .26, MARBLE, .16, 5)), ...figure(1, 3.1, 1.4, 1.5, MARBLE)], y); } }

// ---- fronts of the fair and of later offices, each a sheet that repeats
/** Tall square pillars before a wall in shadow. */
const pillars = once(() => { const s = new Sheet(5.2, 42, 30); s.stone(WHITE, 1.7, .9, 'rgba(80,65,40,.12)', 0, 0, 5.2, 42, .05).r(1.1, 0, 3, 27.4, '#6d6c66').r(1.1, 0, .35, 27.4, '#454947'); for (const y of [1, 6.4, 11.8, 17.2, 22.6]) s.r(1.9, y, 1.6, 3.6, '#33414b'); s.tall = true; return s.r(0, 27.4, 5.2, .6, PALE); });
/** Plain walls of travertine with deep square windows. */
const squares = once(() => { const s = new Sheet(4.6, 45, 30); s.stone('#e2dac7', 1.5, .75, 'rgba(80,65,40,.14)', 0, 0, 4.6, 45, .06); for (let y = 1.2; y < 42; y += 5) s.r(1, y - .25, 2.6, 3.4, WHITE).r(1.2, y, 2.2, 2.9, '#3b4851').r(2.25, y, .1, 2.9, '#d4ccba'); s.tall = true; return s; });
/** Gray tuff without a single window: the Museum of Roman Civilization. */
const blank = once(() => { const s = new Sheet(12, 15, 40); s.stone('#b7a88b', 1.8, .9, 'rgba(60,45,25,.3)', 0, 0, 12, 15, .16).r(0, 0, 12, 1.6, '#cbbfa5').r(0, 13.8, 12, 1.2, '#d6cbb2'); return s.stains(16, .1); });
const curtain = (glass, bar, floor, W = 3.2) => once(() => { const s = new Sheet(W, 7, 40); s.r(0, 0, W, 7, glass); for (const y of [0, 3.5]) s.r(0, y, W, floor, bar).r(0, y + floor, W, .06, 'rgba(20,24,28,.4)'); for (let x = 0; x < W; x += W / 2) s.r(x, 0, .12, 7, bar); s.tall = true; return s; });
const aqua = curtain('#55717c', '#a9bcc0', .9), steel = curtain('#46555f', '#c4c8c8', 1.1), black = curtain('#23282d', '#3b4147', .3, 4), stoneBands = curtain('#4a565e', '#dcd4c2', 1.5);
/** The Eurosky: gray granite between deep loggias. */
const loggias = once(() => { const s = new Sheet(8, 3.5, 50); s.r(0, 0, 8, 3.5, '#8f8c88').r(1.2, .3, 5.6, 2.9, '#3f484d').r(1.2, .3, 5.6, 1.05, '#aeb4b4').r(3.9, .3, .2, 2.9, '#77757a'); s.tall = true; return s; });
const mall = once(() => { const s = new Sheet(12, 21, 34); s.stone('#d8c59c', 1.6, .8, 'rgba(80,60,30,.16)', 0, 0, 12, 21, .07); for (const x of [.4, 10.6]) s.r(x, 0, 1, 17, WHITE); s.fill(3, 0, 6, 9, 'round', WHITE).fill(3.5, 0, 5, 8.4, 'round', '#42525c').r(3, 11.4, 6, 3.6, WHITE).r(3.4, 11.7, 5.2, 3, '#42525c'); return s.band(17, .9, PALE, 1).band(20.2, .7, PALE); });

// ---- the Palace of Congresses: a cube of a hall under a cross of vaults, before it fourteen columns of gray granite
const CONGRESSI = facing(673.6, 8247.5, -E[0], -E[1]);
const congressi = { build(w, units) {
  w.clad(units, squares(), u => u.h).roofs(units, u => u.h, FLAT); const y = street(CONGRESSI.x, CONGRESSI.z) - w.base, P = [box(78, 1.6, 8.6, 0, 15.6, 3, WHITE), box(80, .7, 12, 0, .1, 4, PALE)]; for (let i = 0; i < 14; i++) P.push(drum(.72, .72, 14.6, (i - 6.5) * 5.5, .3, 6, '#8d8b88', 12)); w.put(CONGRESSI, P, y);
} }, cube = { build(w, units) {
  const T = u => u.h - 5; w.clad(units, plainWhite(), T).roofs(units, T, FLAT); for (const u of units) { const r = Math.sqrt(u.area) / 2, half = k => new THREE.Shape(Array.from({ length: 19 }, (_, i) => new THREE.Vector2(r * k * Math.cos(i / 18 * Math.PI), 7.4 * k * Math.sin(i / 18 * Math.PI)))), run = (k, deep, turn, c) => tint(new THREE.ExtrudeGeometry(half(k), { depth: deep * 2, bevelEnabled: false }).translate(0, 0, -deep).rotateY(turn), c); w.put({ x: u.x, z: u.z, yaw: CONGRESSI.yaw }, [0, Math.PI / 2].flatMap(turn => [run(1, r, turn, '#dcd8cc'), run(.9, r + .06, turn, DARK)]), T(u) + u.base - w.base); }
} };
const plainWhite = once(() => { const s = new Sheet(10, 33, 30); s.stone(WHITE, 2, 1, 'rgba(80,65,40,.1)', 0, 0, 10, 33, .04); s.tall = true; return s.r(0, 32, 10, 1, PALE); });

// ---- the Cloud of 2016: a hall of steel and glass with a cocoon of cloth floating in it, beside it the black Blade
const NUVOLA = { ...facing(490, 8607.6, ...S), wide: 175, deep: 68, high: 37.7 };
function cocoon() {
  const g = new THREE.SphereGeometry(1, 72, 36), p = g.getAttribute('position'), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .13 * Math.sin(v.x * 7 + v.y * 3) + .1 * Math.cos(v.z * 6 - v.x * 4) + .07 * Math.sin(v.y * 9); p.setXYZ(i, v.x * 60 * k, v.y * 12.5 * k, v.z * 23 * k); }
  g.computeVertexNormals(); return tint(g.toNonIndexed().translate(-6, 20.5, 0), '#f3f3f0');
}
const nuvola = { build(w) {
  const { wide, deep, high } = NUVOLA, P = [cocoon(), box(wide, 1.1, deep, 0, high - .6, 0, '#dfe3e4'), box(wide, .3, deep, 0, .2, 0, '#b9b7b1')], a = wide / 2, b = deep / 2, C = '#c5cbce';
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 25; i++) P.push(box(.42, high, .9, -a + i * wide / 25, high / 2, s * b, C)); for (let i = 0; i <= 10; i++) P.push(box(.9, high, .42, s * a, high / 2, -b + i * deep / 10, C));
    for (let y = 0; y < high; y += high / 8) P.push(box(wide, .22, .3, 0, y, s * b, '#aab2b6'), box(.3, .22, deep, s * a, y, 0, '#aab2b6'));
  }
  for (const [x, z] of [[-48, -8], [-30, 9], [-6, -9], [16, 8], [38, -6]]) P.push(rod([x - 4, 0, z], [x, 13, z], .55, '#e4e6e6'), rod([x + 4, 0, z], [x, 13, z], .55, '#e4e6e6'), box(9, .5, 7, x, 5.6, z, '#d2d0ca'));
  w.put(NUVOLA, P, street(NUVOLA.x, NUVOLA.z) - w.base);
} };

// ---- Nervi's Palace of Sport of 1960: a round of glass, a hundred meters across, under a shallow dome
const PALAZZO = [55.3, 9231.3], ribs = curtain('#5c7680', '#dfe2de', .5, 2.6), palasport = { build(w) {
  const [x, z] = PALAZZO, y = street(x, z) - w.base, R = 59, ringed = circle(x, z, R, 72), P = [drum(R + 2.4, R + 2.4, 1, x, y + 20, z, '#d9d6cb', 72), drum(R - 2, R - 4, 1.6, x, y + 21, z, '#cfccc1', 60), cap(R - 6, 11, x, y + 22.4, z, '#d4d1c7', 60), drum(8, 8, 1.4, x, y + 32.6, z, '#bfbcb2', 24), drum(R + 3, R + 1.4, 1.8, x, y - .9, z, '#cbc4b2', 60)];
  for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); P.push(rod([x + (R + 1.3) * c, y + .6, z + (R + 1.3) * s], [x + (R + 1.3) * c, y + 20, z + (R + 1.3) * s], .28, '#eceae3', .28, 5)); for (let k = 0; k < 4; k++) { const q = a => [x + (R - 6) * Math.cos(a) * c, y + 22.5 + 11 * Math.sin(a), z + (R - 6) * Math.cos(a) * s]; P.push(rod(q(k * .36), q(k * .36 + .36), .2, '#b9b6ac', .2, 3)); } }
  w.block(ringed, y - 6, y + 20, FLAT, ribs()); w.add(...P);
} };

// ---- Saints Peter and Paul: a Greek cross on the highest ground, under a dome that is seen from the airport road
const PETER = [-546.4, 8301.6], PEAK = 68, plainStone = once(() => { const s = new Sheet(9, 22, 36); s.stone(WHITE, 1.8, .9, 'rgba(80,65,40,.12)', 0, 0, 9, 22, .05).r(0, 0, 9, 1.4, PALE); s.win(3.9, 12, 1.2, 5, { edge: PALE, rim: .3 }); s.tall = true; return s.r(0, 21, 9, 1, PALE); });
const pietro = { build(w, units) {
  const T = u => Math.min(u.h, 28.7); w.clad(units, plainStone(), T).roofs(units, T, FLAT); const [x, z] = PETER, y = Math.max(...units.map(u => u.base)) - w.base, F = facing(x + E[0] * 28.2, z + E[1] * 28.2, ...E);
  const P = [box(20, 24, 1, 0, 12, .1, WHITE), box(9.4, 16.4, .8, 0, 8.2, .5, PALE), box(7, 14, .3, 0, 7, .95, '#4a3a28'), gable(20.6, 3, 1.4, 24, .6, PALE)]; for (const s of [-1, 1]) P.push(box(2, 4, 2, s * 9, 2, 5, PALE), ...figure(s * 9, 4, 5, 3.2, MARBLE)); for (let k = 0; k < 12; k++) P.push(box(24, 5, .9, 0, -2.5 - k * .32, 3 + k * .9, k % 2 ? PALE : WHITE)); w.put(F, P, y);
} };
/** Seen from far away, so it stands for good. */
function peter(w) {
  const [x, z] = PETER, y = street(x, z), r = 15.4, base = y + 24, spring = y + 47; w.add(drum(r, r, spring - base, x, base, z, WHITE, 32), drum(r + 1, r + 1, 1.2, x, spring - 1.2, z, PALE, 32), drum(r * .94, r * .94, 3, x, spring, z, WHITE, 32), cap(r * .94, PEAK - 52, x, spring + 3, z, '#8f9693', 32), drum(2.2, 2, 3.4, x, y + PEAK - 2.4, z, PALE, 12), cap(2.1, 1.8, x, y + PEAK + 1, z, '#8f9693', 12), box(.24, 3.4, .24, x, y + PEAK + 4, z, BRONZE), box(1.6, .24, .24, x, y + PEAK + 4.6, z, BRONZE));
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * Math.PI * 2; w.add(box(2, 6.6, .4, 0, 0, r - .05, DARK).rotateY(a).translate(x, spring - 6.8, z), box(.9, 13, .8, 0, 0, r + .2, PALE).rotateY(a + Math.PI / 16).translate(x, spring - 7.8, z)); }
}

// ---- what stands by itself: the obelisk of Marconi, the Mushroom, the big wheel, the gate of the abbey at Tre Fontane
const MARCONI = [409.5, 8319.5], FUNGO = [-245.7, 9334.6], WHEEL = facing(840, 8052, .8, -.6), MAGNO = facing(1376.6, 8176.2, -.787, -.617);
function marconi(w) {
  const [x, z] = MARCONI, y = street(x, z), F = facing(x, z, ...E), P = [box(13, .6, 13, 0, .1, 0, PALE), box(8.4, 2.4, 8.4, 0, 1.4, 0, TRAVERTINE)], half = t => 3.1 - 1.5 * t;
  for (let k = 0; k < 9; k++) { const a = half(k / 9), b = half((k + 1) / 9), y0 = 2.6 + k * 4.5; P.push(drum(a * 1.414, b * 1.414, 4.3, 0, y0, 0, k % 2 ? MARBLE : '#e3decf', 4, Math.PI / 4), drum(b * 1.414 - .06, b * 1.414 - .06, .24, 0, y0 + 4.28, 0, '#b9b2a0', 4, Math.PI / 4)); for (const s of [-1, 1]) for (const u of [-.45, .1, .55]) P.push(...[[u * a, s * (a + b) / 2], [s * (a + b) / 2, u * a]].map(([p, q]) => box(.55, 1.5 + (k + u * 4 & 1) * .8, .55, p, y0 + 1.7, q, '#d3ccba'))); }
  P.push(drum(1.6 * 1.414, .02, 2, 0, 43.1, 0, MARBLE, 4, Math.PI / 4)); w.put(F, P, y);
}
function fungo(w) {
  const [x, z] = FUNGO, y = street(x, z), G = '#c9c6bc', P = [drum(9, 14.2, 3.4, x, y + 37.5, z, G, 32), drum(14.2, 14.2, 3.6, x, y + 40.9, z, '#40525c', 32), drum(14.8, 14.8, .8, x, y + 44.4, z, '#e2dfd5', 32), drum(14, 12, 2.6, x, y + 45.2, z, G, 32), drum(2.6, 2.6, 38, x, y, z, '#b5b2a8', 12), rod([x, y + 47, z], [x, y + 56, z], .16, '#c2402f')];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, at = (r, h) => [x + r * Math.cos(a), y + h, z + r * Math.sin(a)]; P.push(rod(at(11, -1), at(7.4, 22), 1.05, G, .8, 6), rod(at(7.4, 22), at(9.4, 38), .8, G, .95, 6)); }
  for (let i = 0; i < 32; i += 2) { const a = i / 32 * Math.PI * 2; P.push(box(.3, 3.6, .3, x + 14.3 * Math.cos(a), y + 42.7, z + 14.3 * Math.sin(a), '#e2dfd5')); } w.add(...P);
}
function wheel(w) {
  const y = street(WHEEL.x, WHEEL.z), n = 24, R = 17, hub = 20, P = [rod([0, hub, -2.4], [0, hub, 2.4], .7, '#e8e6e0')], at = (r, i, v) => [r * Math.cos(i / n * Math.PI * 2), hub + r * Math.sin(i / n * Math.PI * 2), v]; for (const s of [-1, 1]) for (const u of [-9, 9]) P.push(rod([u, -.5, s * 4], [0, hub, s * 2.2], .42, '#e8e6e0', .3, 6));
  for (let i = 0; i < n; i++) { for (const v of [-1.2, 1.2]) P.push(rod(at(R, i, v), at(R, i + 1, v), .16, '#f2f0ea', .16, 4), rod(at(.6, i, v), at(R, i, v), .08, '#f2f0ea', .08, 3)); const [a, b] = at(R + .2, i, 0); P.push(box(1.7, 1.9, 1.7, a, b - 1.3, 0, ['#c8452f', '#e3b02f', '#2f7fa8', '#4c9a55'][i % 4])); } P.push(box(22, .5, 12, 0, .1, 0, '#b9b5ab')); w.put(WHEEL, P, y);
}
/** Called the Arch of Charlemagne: a gatehouse of brick over the way into the abbey. */
function magno(w) { w.put(MAGNO, [pierced(slab(17.4, 9.4), [[0, 2.3, 5.6]], 11, -5.5, '#b58c6c'), box(18, .4, 11.6, 0, 9.5, 0, PALE), gable(18, 2.6, 11.8, 9.7, 5.9, '#a5674a'), ...[-3, 0, 3].map(x => box(1, 1.7, .1, x, 7.7, 5.52, '#3b352d'))], street(MAGNO.x, MAGNO.z)); }

// ---- the museum's two arms, joined by a double row of columns
const MUSEUM = facing(948, 8543, -E[0], -E[1]);
function museum(w) { const y = street(MUSEUM.x, MUSEUM.z), P = [box(62, 1.8, 9, 0, 13.4, 0, '#d6cbb2'), box(64, .5, 11, 0, .05, 0, PALE)]; for (let i = 0; i < 11; i++) for (const v of [-3, 3]) P.push(...column((i - 5) * 5.8, v, .2, 12.3, .95, WHITE, 12)); w.put(MUSEUM, P, y); }

/** The map has these as houses; what they are stands by itself, or belongs to another part. */
const nothing = { build() {} };
export const EUR = Object.fromEntries([
  [2116823, quadrato], [1581702, congressi], [5727733, nuvola], [3349650, palasport], [3896725, pietro], [6690814, cube], ...all([5096545, 5365036, 5365037, 4840380, 2867439], nothing),
  ...all([8927580, 8456374, 5992937, 4103928, 7848999, 4745947, 5065290, 5791492, 4763416, 765069], flatRoof(pillars)), ...all([3701838, 2074548, 8460952, 324744, 8338301, 2070389, 5607256, 5657330], flatRoof(squares)),
  ...all([6664435, 4636353, 7694252, 1265024, 5748134, 2878478, 2893181, 3773131, 6823292, 7393096, 3826732, 4102703, 6064927, 6803340, 8735254], flatRoof(blank)),
  ...all([7997192, 7410227, 511444, 1866844, 652489, 4688321, 5592472], flatRoof(aqua)), ...all([402354, 6896168, 1677975, 2676031, 8526079], flatRoof(steel)), ...all([3861839, 7973486, 8598228, 6034297, 5408860, 6847450, 2258663, 4768262], flatRoof(stoneBands)),
  [2567977, flatRoof(black)], [7180369, flatRoof(loggias)], [6698393, flatRoof(mall)],
  [5460703, church(5460703, { color: 0, look: [-.65, -.76], wide: 14 })], ...all([555598, 8424259], clad(plainBrick, '#a5674a')), front(3467394, [-.9, .45], 18, 0), front(5906107, [-1, 0], 20, 1),
  ...[[7429240, 0], [7643575, 0], [8080305, 0], [3379631, 1], [1402156, 2], [7008746, 0], [240245, 1], [5021183, 0], [598653, 2], [8279057, 0], [4906194, 1]].map(([b, k]) => [b, flatRoof(modern[k])]),
]);
/** Far blocks that would stand inside the dome or around the stem of the Mushroom. */
export const enclosed = (x, z, h) => h > 30 && [PETER, FUNGO].some(p => Math.hypot(p[0] - x, p[1] - z) < 8);

const rounds = [[MARCONI, 6.6], [[WHEEL.x, WHEEL.z], 10]];
export const BARRIERS = [...rounds.flatMap(([p, r]) => sidesOf(circle(...p, r, 10))), ...Array.from({ length: 8 }, (_, i) => i / 4 * Math.PI).flatMap(a => sidesOf(circle(FUNGO[0] + 10.6 * Math.cos(a), FUNGO[1] + 10.6 * Math.sin(a), 1.3, 6))), ...sidesOf(circle(...FUNGO, 2.8, 8)), ...TAMERS.flatMap(p => sidesOf(circle(...p, 2.6, 6))), ...footings(MAGNO, 10, [[0, 2.1]], 4.5)];

export function eur(stand) { stand(peter, 6000); stand(marconi, 2600); stand(fungo, 3000); stand(wheel, 1600); stand(tamers, 700); stand(magno, 500); stand(museum, 700); }
/** Where it goes: see src/landmarks/pieces.js. */
export const PIECE = { walls: BARRIERS, houses: EUR, stands: eur, gone: enclosed };

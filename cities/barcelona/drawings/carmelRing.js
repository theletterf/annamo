import { Sheet, GLASS, drum, hash } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/shapes.js';
import { kit, plain } from './badalonaKit.js';
/* The round brick building over Plaça de la Clota, in el Carmel, left half finished: an arc of brick on the slope, a drum, a ribbon of
   windows held out over the hill and a frame of tall pillars open to the sky. The circle is fitted to the outline of the map; heights are
   metres above the sea, from the ICGC's laser survey; ribs and roofs are from its aerial photograph. The west side was drawn by eye
   after photographs from the street; the north side and the court are estimates, and what is sprayed on it is made up. */
const C = { x: -829.6, z: -4796.4, yaw: 0, y: 0 }, R = 57.42, RAD = Math.PI / 180;
const FOOT = 118, SOFFIT = 136, TERRACE = 140.3, TIE = 143, BEAM = 149.5, TOP = 150.6, ROOF = 151, SLAB = 149.8;
/** The ends of the arc, where the concrete roof begins and the bays of the frame, in degrees from north, clockwise. */
const WEST = -86, EAST = 57, CLOSED = -12.7, BAY = 7.75;
function ribs(a, b) { const out = []; for (let k = Math.ceil((a - 1.5) / BAY); 1.5 + k * BAY <= b; k++) out.push(1.5 + k * BAY); return out; }
const DRUM = { x: -28.14, z: -45.12, r: 10.32, top: 143.5 };
const BRICK = '#a56c57', CONCRETE = '#a8a296', RED = '#a17567', DARK = '#33302e', FRAME = '#3a3f42', FASCIA = '#4c5f8c';

const at = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)];
function sector(r0, r1, a0, a1) { const n = Math.max(1, Math.ceil((a1 - a0) / 3)), arc = r => Array.from({ length: n + 1 }, (_, i) => at(r, a0 + (a1 - a0) * i / n)); return [...arc(r1), ...arc(r0).reverse()]; }
const brickwork = (s, x = 0, y = 0, w = s.W, h = s.H) => s.stone(BRICK, .28, .085, 'rgba(70,40,32,.42)', x, y, w, h, .1);
function paintBrick() {
  const s = new Sheet(6, 6, 90); brickwork(s).stains(5, .05); s.floors = 1; return s;
}
const brick = once(paintBrick);
const concrete = plain(CONCRETE);

/* ---- what is sprayed on the walls */
const WORDS = ['ONA', 'NUVOL', 'MAR', 'SOL', 'BRISA', 'TURO', 'GAT', 'LLUNA', 'VENT', 'POMA', 'FOC', 'AIRE', 'ESTEL', 'CUC', 'PLUJA'];
const INKS = [['#dcddd8', '#a9b0b2', '#26282b'], ['#a5c4bb', '#5f9c92', '#1f2b2a'], ['#2b2c30', '#4a4d52', '#d4d5d0'], ['#b9bdbb', '#8d9594', '#e9e9e4'], ['#a8b57c', '#74874e', '#242a1c'], ['#c6c8cc', '#8b93a6', '#2c3244'], ['#e0e0db', '#c9cbc8', '#33353a']];
/** One word in fat letters that lean, swell and lie over one another, `w` metres long and `h` high, in a cloud of its own. */
function spray(s, x, y, w, h, seed) {
  const word = WORDS[seed % WORDS.length], [light, deep, edge] = INKS[Math.floor(hash(seed, 3) * INKS.length)], k = w / word.length, g = s.g, blend = g.createLinearGradient(0, -45, 0, 45); blend.addColorStop(0, light); blend.addColorStop(1, deep);
  const each = draw => [...word].forEach((c, i) => {
    const q = n => hash(seed, i, n) - .5; g.save(); g.translate(x + (i + .5) * k, y + h * (.5 + q(1) * .22)); g.transform(1, q(4) * .35, q(5) * .7, 1, 0, 0); g.rotate(q(2) * .45); g.scale(k / 56 * (1 + q(6) * .35), -h / 84 * (1 + q(7) * .3)); draw(c); g.restore();
  });
  g.font = '900 100px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const line = (c, m, color, d = 0) => { g.lineWidth = m; g.strokeStyle = color; g.strokeText(c, d, d, 84); };
  each(c => line(c, 40, deep)); each(c => { line(c, 24, edge, 5); line(c, 20, edge); line(c, 9, light); g.fillStyle = blend; g.fillText(c, 0, 0, 84); });
}
function paintSprayed() {
  const s = new Sheet(36, 4.6, 56); brickwork(s);
  for (let i = 0, x = .3; x < 31; i++) { const w = 3.4 + hash(i, 11) * 2.8; spray(s, x, .1, w, 1.7, i * 3 + 1); if (hash(i, 12) < .75) spray(s, x + .3, 1.95, w - .4, 1.5 + hash(i, 13) * .9, i * 7 + 4); x += w + .15; }
  return s;
}
const sprayed = once(paintSprayed);

/* ---- walls */
/** A pane in a dark frame, some with a pale curtain behind. Few are GLASS, which lights up at night: hardly anybody is in. */
function pane(s, x, y, w, h, k) { s.r(x, y, w, h, FRAME).r(x + .05, y + .05, w - .1, h - .1, k > .86 ? GLASS : k > .6 ? '#74858b' : '#8b9a9d'); if (k < .45) s.r(x + .05, y + .05, (w - .1) * (k < .2 ? 1 : .55), h - .1, '#b9beb9'); }
/** One bay of the ribbon: eight panes, one of them reaching lower. */
function paintRibbon() {
  const s = new Sheet(8, TERRACE - SOFFIT, 90); brickwork(s); for (let i = 0; i < 8; i++) { const low = i === 2 || i === 5 ? .5 : 0; pane(s, i, 1 - low, 1, 2.15 + low, hash(i, 21)); } return s.r(0, 3.15, 8, .12, DARK);
}
const ribbon = once(paintRibbon);
/** The brick beside the ribbon: glass blocks and a slit. */
function paintBlocks() {
  const s = new Sheet(8, TERRACE - SOFFIT, 90); brickwork(s); for (const [x, w, h] of [[1, 2.2, 2.1], [4.4, 2.6, .8]]) { s.r(x, 3.2 - h, w, h, '#9fb0ad'); for (let i = 0; i <= w / .2; i++) s.r(x + i * .2 - .01, 3.2 - h, .025, h, '#6c7a79'); for (let j = 0; j <= h / .2; j++) s.r(x, 3.2 - h + j * .2, w, .025, '#6c7a79'); } pane(s, .2, .9, .7, 2.3, .9); return s;
}
const blocks = once(paintBlocks);
const DRUM_SPAN = 140;
/** The drum towards the square: tall slits over short ones, and words under them. */
function paintFace() {
  const W = DRUM_SPAN * RAD * DRUM.r, s = new Sheet(W, DRUM.top - 126, 90), y = h => h - 126; brickwork(s);
  for (let i = 0; i < 6; i++) { const x = 2 + i * 3.1; s.r(x, y(139.4), .75, 2.7, DARK).r(x + .1, y(139.45), .2, 2.6, GLASS); for (const d of [0, 1.5]) s.r(x + d, y(136.6), .42, 1.75, DARK); }
  for (let i = 0; i < 4; i++) spray(s, 2.2 + i * 4.3, y(139.1) - .1, 3.6, 1.5, i * 5 + 2);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) if (j < 3 || hash(i, j, 31) < .6) spray(s, .8 + i * 5 + hash(i, j, 32), 1.4 + j * 1.75, 4.3, 1.5, i * 3 + j * 7 + 1);
  return s;
}
const face = once(paintFace);
/** Glass between the pillars, three floors of it. */
function paintCurtain() {
  const s = new Sheet(8, 3.1, 60).r(0, 0, 8, 3.1, FRAME); for (let i = 0; i < 6; i++) pane(s, i * 1.333, .55, 1.333, 2.4, hash(i, 41)); s.floors = 1; return s.r(0, 0, 8, .5, CONCRETE);
}
const curtain = once(paintCurtain);
function paintGallery() {
  const s = new Sheet(4, 3.1, 60).r(0, 0, 4, 3.1, '#b98468'); s.r(.5, 0, 3, 2.6, FRAME); for (let i = 0; i < 3; i++) pane(s, .5 + i, 0, 1, 2.55, hash(i, 51)); return s;
}
const gallery = once(paintGallery);

/** What the ring is put together from. Angles in degrees, radii from the middle of the circle. */
function parts(w, K) {
  /** A curved wall round (x, z), seen from outside or, with `inside`, from the court. Heights may follow the ground. */
  const curve = (sheet, r, a0, a1, h0, h1, { inside = false, x = 0, z = 0, once: single = false, rows = null } = {}) => {
    sheet.tall = true; // it repeats upwards
    const n = Math.max(1, Math.ceil((a1 - a0) / 3)), s = inside ? 1 : -1, H = (h, a) => K.up(typeof h === 'function' ? h(a) : h), long = (a1 - a0) * RAD * r, m = single ? 1 : Math.max(1, Math.round(long / sheet.W));
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map(k => inside ? a0 + (a1 - a0) * k / n : a1 - (a1 - a0) * k / n), [p, q] = [a, b].map(k => { const [X, Z] = at(r, k); return K.at([X + x, Z + z]); }), u = [i / n * m, (i + 1) / n * m], mid = (a + b) / 2 * RAD;
      const top = rows ?? (single ? 1 : (H(h1, a) - H(h0, a)) / sheet.H);
      w.tri(sheet, [[p[0], H(h0, a), p[1]], [q[0], H(h0, b), q[1]], [q[0], H(h1, b), q[1]], [p[0], H(h1, a), p[1]]], [[u[0], 0], [u[1], 0], [u[1], top], [u[0], top]], [-s * Math.sin(mid), 0, s * Math.cos(mid)]);
    }
  };
  const block = (color, r0, r1, a0, a1, h0, h1) => K.slab(sector(r0, r1, a0, a1), h1, h1 - h0, color);
  /** A piece of brickwork with its lid, standing on its own. */
  const mass = (r0, r1, a0, a1, h0, h1, sheet = brick(), lid = BRICK) => { const q = sector(r0, r1, a0, a1); K.walls(q, h0, h1, sheet); block(lid, r0, r1, a0, a1, h1 - .05, h1); };
  /** A post `t` metres thick at the radius r. */
  const post = (r, a, t, h0, h1, sheet = brick()) => { const d = t / 2 / r / RAD; mass(r - t / 2, r + t / 2, a - d, a + d, h0, h1, sheet); };
  return { curve, block, mass, post };
}

/** How high the slope stands along the foot of the west side. */
const SLOPE = [[-80, 135], [-76, 134], [-68, 131.4], [-60, 129.2], [-52, 127.8], [-40, 126.2]];
function slope(a) { const i = Math.max(1, SLOPE.findIndex(([x]) => x >= a)), [p, q] = [SLOPE[i - 1], SLOPE[i]]; return p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]) - .2; }

function lower({ curve, block }) {
  curve(brick(), R, WEST, EAST, FOOT, SOFFIT); curve(plain(DARK)(), R + .03, -78, EAST, SOFFIT - 1.5, SOFFIT - .9); curve(sprayed(), R + .05, -76, -42, slope, a => slope(a) + 4.6, { once: true });
  curve(blocks(), R, WEST, -73, SOFFIT, TERRACE); curve(ribbon(), R + 1.9, -73, EAST, SOFFIT, TERRACE, { rows: 1 });
  block(BRICK, R - 1, R + 1.88, -73, EAST, SOFFIT, SOFFIT + .3); block(CONCRETE, 44.5, R + 1.88, WEST, EAST, TERRACE - .3, TERRACE);
}
/** The closed end of the ribbon, the tower in the west and the end wall. */
function west({ mass, curve, block }) {
  mass(R, R + 1.88, -73.1, -72.9, SOFFIT, TERRACE); mass(50.5, R, WEST, -79.5, FOOT, 143.2); mass(44.5, 50.5, WEST, -81.5, FOOT, ROOF); mass(44.5, R, EAST, EAST + .3, FOOT, SLAB);
  curve(gallery(), 40.5, WEST, 25, 133, 139.3, { inside: true }); curve(gallery(), 43.2, 25, EAST, 133, 139.3, { inside: true }); block(RED, 40.7, 44.6, WEST, 25, 139, 139.3); mass(40.5, 43.3, 24.7, 25, FOOT, 139.3); block(RED, 43.4, 44.6, 25, EAST, 139, 139.3); mass(40.7, 44.5, WEST, WEST + .3, FOOT, 139.3);
}
function theDrum(w, K, { curve }) {
  const o = { x: DRUM.x, z: DRUM.z }, mid = -62, a = mid - DRUM_SPAN / 2, b = mid + DRUM_SPAN / 2;
  curve(brick(), DRUM.r, -180, 180, FOOT, DRUM.top, o); curve(face(), DRUM.r + .05, a, b, 126, DRUM.top, { ...o, once: true });
  const [x, z] = K.at([DRUM.x, DRUM.z]); w.add(drum(DRUM.r, DRUM.r, .1, x, K.up(DRUM.top - .1), z, RED, 40), drum(7, 6.3, 1.2, x, K.up(DRUM.top), z, BRICK, 32));
}
/** The pillars with the ring of concrete on them, and the frame behind under its red roof. */
function frame({ curve, block, mass, post }) {
  const open = ribs(-79, CLOSED);
  for (const a of ribs(-79, EAST)) {
    post(R - .7, a, .95, TERRACE, 148.6); post(R - .7, a, .97, 148.6, BEAM, concrete()); const d = .25 / R / RAD;
    if (a < CLOSED) { block(CONCRETE, 45, R - .3, a - d, a + d, BEAM - .6, BEAM + .4); post(46, a, .7, TERRACE, BEAM); post(51.5, a, .7, TERRACE, BEAM); } else block('#bdb7aa', 48.5, 55.5, a - d, a + d, SLAB, SLAB + .35);
  }
  block(CONCRETE, R - 1.3, R, -79.5, EAST, BEAM, TOP - .6); block(CONCRETE, R - .5, R, -79.5, CLOSED, BEAM, TOP); block(DARK, 44.5, 52.3, -81.5, CLOSED, ROOF - .35, ROOF - .1); block(RED, 44.5, 52.3, -81.5, CLOSED, ROOF - .1, ROOF + .05);
  for (const r of [45.9, R - .7]) block(CONCRETE, r - .22, r + .22, -79.5, CLOSED, TIE - .2, TIE + .15);
  for (const a of open) for (const r of [45.9, R - .7]) post(r, a + BAY / 2, .5, TERRACE, TIE - .2);
  block(BRICK, 48.6, 53, -35.5, -30.5, TERRACE, 146);
  for (const a of open) for (const r of [45.6, R - 1]) mesh(block, r, a + .5, Math.min(a + BAY - .5, CLOSED));
  curve(curtain(), R - 2.2, CLOSED, EAST, TERRACE, 149.3); mass(44.5, R - 1.5, CLOSED - .3, CLOSED, TERRACE, SLAB); curve(curtain(), 44.6, CLOSED, EAST, 139.3, ROOF, { inside: true });
  block(CONCRETE, 48.3, R, CLOSED, EAST, 149.3, SLAB); block(RED, 44.5, 48.3, CLOSED, EAST, 149.3, ROOF + .05); block(FASCIA, R, R + .2, CLOSED, EAST, SLAB - .35, SLAB + .05);
}
/** A screen of thin bars over the tie. */
function mesh(block, r, a, b) {
  const d = .035 / r / RAD; for (let k = 0; k <= 5; k++) { const x = a + (b - a) * k / 5; block(DARK, r - .03, r + .03, x - d, x + d, TIE + 1.2, BEAM); } for (let h = TIE + 1.2; h < BEAM; h += 1.25) block(DARK, r - .03, r + .03, a, b, h, h + .07);
}
function buildRing(w, units) {
  const K = kit(w, C), P = parts(w, K); lower(P); west(P); theDrum(w, K, P); frame(P);
  const [x, z] = K.at([18.1, -47.6]); w.add(drum(2.2, 2.2, 153 - TERRACE, x, K.up(TERRACE), z, BRICK, 20)); // the stairs
  const end = units.filter(u => u.h > 12 && u.x > -790); K.clad(end, () => brick(), { foot: FOOT }); K.roofs(end, CONCRETE);
}
export const ring = { build: buildRing };

/* ---- the lift from the square down to Carrer del Pantà de Tremp, a prism of green glass */
function paintGreen() {
  const s = new Sheet(1.3, 4.4, 80).r(0, 0, 1.3, 4.4, '#5d7a78').r(.04, .04, 1.22, 4.32, '#8fb9b3'); s.r(.04, 2.1, 1.22, .05, '#5d7a78'); return s.r(.2, .3, .25, 3.9, 'rgba(255,255,255,.18)');
}
const green = once(paintGreen);
export const lift = { build(w, units) {
  const u = units[0], K = kit(w, { x: 0, z: 0, yaw: 0, y: u.base }); K.walls(u.ring, 0, 4.4, green(), 1); K.slab(u.ring, 4.5, .12, '#7f9b98');
} };

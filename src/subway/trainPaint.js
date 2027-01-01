import { METRO } from '#city/facts';
import { THREE, canvas, hash } from '../shared/util.js';
import { picture, text } from './signs.js';
import { cellOf } from '../shared/numbers.js';

/** The coat of the train being made: colors, windows, front and seats of a line (METRO.trains). */
export let coat = null;
let marks = null, face = null;
/** Puts on another line's coat. The pictures painted for the last one go. */
export function wear(next) {
  face?.dispose();
  marks = face = null;
  coat = next;
}

const ICON = { // little figures on a field of 100 x 100
  chair(g) { g.beginPath(); g.arc(44, 14, 9, 0, 7); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(44, 26); g.lineTo(47, 56); g.lineTo(70, 56); g.lineTo(80, 82); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(46, 66, 24, -2.2, 1.1, true); g.stroke(); g.beginPath(); g.moveTo(46, 38); g.lineTo(64, 38); g.stroke(); },
  bike(g) { g.lineWidth = 6; for (const x of [24, 76]) { g.beginPath(); g.arc(x, 64, 18, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(24, 64); g.lineTo(40, 36); g.lineTo(68, 36); g.lineTo(76, 64); g.moveTo(40, 36); g.lineTo(52, 64); g.lineTo(68, 36); g.moveTo(52, 64); g.lineTo(24, 64); g.moveTo(32, 30); g.lineTo(46, 30); g.moveTo(68, 36); g.lineTo(66, 26); g.lineTo(76, 26); g.stroke(); },
  run(g) { g.beginPath(); g.arc(58, 16, 9, 0, 7); g.fill(); g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(52, 32); g.lineTo(44, 58); g.lineTo(62, 72); g.lineTo(58, 92); g.moveTo(44, 58); g.lineTo(30, 78); g.lineTo(12, 78); g.moveTo(52, 34); g.lineTo(72, 48); g.lineTo(84, 42); g.moveTo(50, 34); g.lineTo(30, 40); g.lineTo(24, 54); g.stroke(); }
};
function icon(g, k, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.scale(s / 100, s / 100);
  g.fillStyle = g.strokeStyle = color;
  g.lineJoin = 'round';
  ICON[k](g);
  g.restore();
}
/** A red shield with a gold crown, h high, around a point. */
function shield(g, x, y, h) {
  g.save(); g.translate(x, y); g.scale(h / 100, h / 100); g.fillStyle = '#d9a92f'; g.beginPath(); g.moveTo(-32, -22); g.lineTo(-38, -46); g.lineTo(-20, -34); g.lineTo(0, -50); g.lineTo(20, -34); g.lineTo(38, -46); g.lineTo(32, -22); g.fill();
  g.fillStyle = '#a81e27'; g.strokeStyle = '#d9a92f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-32, -18); g.lineTo(32, -18); g.lineTo(32, 14); g.quadraticCurveTo(30, 38, 0, 50); g.quadraticCurveTo(-30, 38, -32, 14); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---- the sheet with all signs. `card` paints the ground of one and remembers its place
function exitSigns(g, card) {
  card('exit', 0, 0, 200, 90, '#128a57');
  icon(g, 'run', 60, 6, 78, '#fff');
  card('open', 210, 0, 150, 190, '#0f8a58');
  icon(g, 'run', 24 + 210, 10, 60, '#fff');
  g.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) g.fillRect(230, 90 + i * 22, 110, 9);
}
function alarmSign(g, card) {
  card('alarm', 370, 0, 150, 330, '#e3e5e5'); g.fillStyle = '#f0c808'; g.fillRect(370, 0, 150, 40); text(g, METRO.words.alarm, 445, 22, 26, { align: 'center', color: '#222' });
  g.fillStyle = '#b8bcbe'; g.fillRect(384, 50, 122, 110); g.fillStyle = '#c8161c'; g.fillRect(396, 62, 98, 54); g.fillStyle = '#9aa0a3'; g.fillRect(396, 190, 98, 120);
  g.fillStyle = '#1a1c1e'; g.beginPath(); g.arc(445, 226, 22, 0, 7); g.fill(); g.fillStyle = '#c8161c'; g.beginPath(); g.arc(445, 276, 15, 0, 7); g.fill();
}
function careSigns(g, card) {
  card('care', 530, 0, 240, 150, '#f4f4f1'); g.fillStyle = '#d2232a'; g.fillRect(530, 0, 240, 44); text(g, METRO.words.care, 650, 24, 30, { align: 'center' });
  g.fillStyle = '#33363a';
  for (let i = 0; i < 5; i++) { g.fillRect(546 + i * 44, 60, 34, 44); g.fillStyle = '#8b8f93'; g.fillRect(546 + i * 44, 114, 34, 5); g.fillRect(546 + i * 44, 125, 26, 5); g.fillStyle = '#33363a'; }
  card('watch', 780, 0, 120, 200, '#f0c808'); g.fillStyle = '#222'; g.fillRect(804, 44, 60, 28); g.fillRect(864, 52, 14, 12);
  for (let i = 0; i < 6; i++) g.fillRect(794, 96 + i * 15, 92, 5);
}
function seatSigns(g, card) {
  card('blue', 0, 100, 200, 90, '#25357e');
  icon(g, 'chair', 60, 8, 74, '#fff');
  card('kept', 530, 160, 240, 60, '#cf2027');
  g.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { g.fillRect(548 + i * 56, 168, 40, 44); icon(g, 'run', 551 + i * 56, 172, 34, '#111'); }
}
/** Above the passage to the next car: red arrows and a camera. */
function passageSigns(g, card) {
  card('go', 0, 200, 110, 60, '#0b0c0d'); g.strokeStyle = '#ff3b30'; g.lineWidth = 9;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(24 + i * 26, 212); g.lineTo(44 + i * 26, 230); g.lineTo(24 + i * 26, 248); g.stroke(); }
  card('eye', 120, 200, 80, 60, '#101214'); g.fillStyle = '#3b4046'; g.beginPath(); g.arc(160, 230, 16, 0, 7); g.fill();
}
function floorSigns(g, box) {
  g.fillStyle = '#7d8b96'; g.fillRect(0, 512, 1024, 512);
  g.strokeStyle = '#f2c500'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeRect(20, 532, 440, 440); icon(g, 'chair', 90, 610, 290, '#f2c500'); box('floorChair', 0, 512, 480, 480);
  g.lineWidth = 16; g.strokeStyle = '#f2c500'; g.strokeRect(520, 532, 480, 440); icon(g, 'bike', 590, 590, 330, '#f2c500'); box('floorBike', 500, 512, 520, 480);
}
/** The numbers of the cars, the arms of the city and the word on the doors. */
function coatSigns(g, card) {
  for (let i = 0; i < 3; i++) { card('no' + i, i * 170, 270, 160, 60, coat.side); text(g, coat.numbers[i], i * 170 + 80, 302, 50, { align: 'center', color: '#1b1d20', weight: 600, max: 150 }); }
  card('ic', 520, 340, 200, 130, '#e9e9e5');
  icon(g, 'chair', 560, 350, 110, '#25357e');
  if (coat.arms) { card('arms', 740, 440, 60, 60, coat.stripe.color); shield(g, 770, 470, 54); }
  if (coat.word) { card('word', 740, 340, 240, 80, coat.stripe.color); text(g, coat.word, 860, 378, 72, { align: 'center', weight: 500, max: 220 }); }
}
/** The sheet, and where each sign is on it: [left, bottom, right, top]. */
export function atlas() {
  if (marks) return marks;
  const at = {}, N = 1024;
  const box = (k, x, y, w, h) => { at[k] = cellOf(N, N, x, y, w, h); };
  const map = picture(N, N, g => {
    const card = (k, x, y, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
      box(k, x, y, w, h);
    };
    exitSigns(g, card);
    alarmSign(g, card);
    careSigns(g, card);
    seatSigns(g, card);
    passageSigns(g, card);
    floorSigns(g, box);
    coatSigns(g, card);
  }, { repeat: false });
  return marks = { map, at };
}

/** The front as seen straight on: how wide and high, and the height it begins at. */
export const MASK = [3.4, -.42];
export const front = () => face ??= picture(1024, 1024, FRONTS[coat.front], { repeat: false });
const onFront = (w, h) => ({ X: z => w / 2 + z / MASK[0] * w, Y: y => h - (y - MASK[1]) / MASK[0] * h, S: v => v / MASK[0] * w });
const FRONTS = {
  /** A black mask in a colored frame. */
  mask(g, w, h) {
    const { X, Y, S } = onFront(w, h); g.fillStyle = coat.nose; g.fillRect(0, 0, w, h);
    const shape = pts => { g.beginPath(); pts.forEach(([z, y, r], i) => { const p = pts[(i + 1) % pts.length], q = [(z + p[0]) / 2, (y + p[1]) / 2]; if (!i) { const l = pts.at(-1); g.moveTo(X((z + l[0]) / 2), Y((y + l[1]) / 2)); } g.arcTo(X(z), Y(y), X(q[0]), Y(q[1]), S(r)); }); g.closePath(); g.fill(); };
    const coal = g.createLinearGradient(0, Y(2.7), 0, Y(-.1)); coal.addColorStop(0, '#22262a'); coal.addColorStop(.45, '#17191c'); coal.addColorStop(1, '#1e2226'); g.fillStyle = coal; shape([[-1.3, 2.62, .34], [1.3, 2.62, .34], [1.36, .9, .3], [1.06, -.1, .26], [-1.06, -.1, .26], [-1.36, .9, .3]]);
    const pane = g.createLinearGradient(0, Y(2.1), 0, Y(1)); pane.addColorStop(0, '#3a444b'); pane.addColorStop(.55, '#59656c'); pane.addColorStop(1, '#2b3237'); g.fillStyle = '#0c0d0f'; shape([[-1.14, 2.12, .08], [1.14, 2.12, .08], [1.17, 1.02, .1], [-1.17, 1.02, .1]]); g.fillStyle = pane; shape([[-1.1, 2.08, .07], [.56, 2.08, .05], [.56, 1.08, .05], [-1.12, 1.08, .08]]); shape([[.62, 2.08, .05], [1.1, 2.08, .07], [1.12, 1.08, .08], [.62, 1.08, .05]]);
    g.strokeStyle = '#08090a'; g.lineWidth = 7; g.beginPath(); g.moveTo(X(-.3), Y(1.02)); g.lineTo(X(-.95), Y(1.34)); g.moveTo(X(.4), Y(1.02)); g.lineTo(X(-.2), Y(1.3)); g.stroke();
    g.fillStyle = '#250405'; g.fillRect(X(-.2), Y(.52), S(.4), S(.16)); text(g, '0122', X(0), Y(.437), 44, { align: 'center', color: '#ff4a3d', weight: 700 }); g.fillStyle = '#23479b'; g.fillRect(X(-.1), Y(.28), S(.2), S(.2)); icon(g, 'chair', X(-.085), Y(.265), S(.17), '#fff');
  },
  /** A pale nose around one dark pane, which holds the windscreen, the lamps and, where the coat has a sign, the display above. */
  screen(g, w, h) {
    const { X, Y, S } = onFront(w, h), { y0, y1, line } = coat.mask, [p0, p1] = coat.windscreen; g.fillStyle = coat.nose; g.fillRect(0, 0, w, h);
    const slab = (z0, z1, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X(z0), Y(b), S(z1 - z0), S(b - a), S(r)); g.fill(); };
    if (line) slab(-1.31, 1.31, y0 - .035, y1, .2, line); slab(-1.3, 1.3, y0, y1, .2, '#101214');
    const pane = g.createLinearGradient(0, Y(p1), 0, Y(p0)); pane.addColorStop(0, '#333c42'); pane.addColorStop(.55, '#556168'); pane.addColorStop(1, '#262c30'); slab(-1.2, 1.2, p0, p1, .06, pane);
    if (coat.driver) { g.fillStyle = '#a9aca8'; g.beginPath(); g.roundRect(X(-1.1), Y(p0 + .24), S(2.2), S(.22), S(.08)); g.fill(); }
    if (coat.sign) { slab(-1.1, 1.1, p1 + .06, p1 + .3, .02, '#1d1a14'); text(g, coat.sign, X(0), Y(p1 + .175), 58, { align: 'center', color: '#ffa42e', weight: 700, max: S(2) }); }
    g.strokeStyle = '#08090a'; g.lineWidth = 7; g.beginPath(); g.moveTo(X(-.75), Y(p0 - .06)); g.lineTo(X(.35), Y(p0 + .02)); g.stroke(); if (coat.arms) shield(g, X(0), Y(coat.lamps[0][1]), S(.24));
  }
};

let mirror = null;
/** What the polished sides mirror: dark, with the long rows of tubes. */
export function shine() {
  if (mirror) return mirror;
  const pic = draw => { const c = canvas(64, 64), g = c.getContext('2d'); g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, 64, 64); draw(g); return c; };
  const side = pic(g => { const q = g.createLinearGradient(0, 0, 0, 64); for (const [a, c] of [[0, '#141312'], [.2, '#2a2826'], [.25, '#ffffff'], [.29, '#ffffff'], [.33, '#4a4844'], [.5, '#6a675f'], [.56, '#3a3834'], [1, '#060606']]) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const up = pic(g => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 8, 64, 3); g.fillRect(0, 53, 64, 3); }), down = pic(g => { g.fillStyle = '#1a1917'; g.fillRect(0, 0, 64, 64); });
  const ahead = pic(g => { g.fillStyle = '#34322e'; g.fillRect(0, 26, 64, 12); g.strokeStyle = '#ddd'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(32 + s * 3, 29); g.lineTo(32 + s * 36, 0); g.stroke(); } });
  mirror = new THREE.CubeTexture([ahead, ahead, up, down, side, side]);
  mirror.colorSpace = THREE.SRGBColorSpace;
  mirror.needsUpdate = true;
  return mirror;
}
/** The floor, one metre of it or, with a second tone across, four. */
export function flooring({ tone, dark, light, across }) {
  const n = across ? 4 : 1;
  const map = picture(256 * n, 256, (g, w, h) => {
    g.fillStyle = tone;
    g.fillRect(0, 0, w, h);
    if (across) { g.fillStyle = across; g.fillRect(0, 0, w / 2, h); }
    for (let i = 0; i < 1400 * n; i++) { g.fillStyle = hash(i, 3) < .5 ? dark : light; g.fillRect(hash(i, 1) * w, hash(i, 2) * h, 2, 2); }
  });
  map.repeat.set(1 / n, 1);
  return map;
}
/** The folds between two cars. */
export const folds = () => picture(8, 64, (g, w, h) => { g.fillStyle = '#c9cdd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#26292c'; g.fillRect(0, 0, w, 26); });

/** The window of the cab that has somebody behind it: how high the eyes are, and from where to where one sees in. Null on a line without drivers. */
export const cabWindow = () => coat.front === 'mask' ? { eyes: 1.55, low: 1.12, high: 2.06, half: 1.05 } : coat.driver ? { eyes: coat.windscreen[0] + .62, low: coat.windscreen[0] + .16, high: coat.windscreen[1] - .02, half: 1.1 } : null;

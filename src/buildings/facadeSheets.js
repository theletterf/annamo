import {paintShutter,fittings} from './patina.js';
import { storefront, storeCount } from './shops.js';
import { THREE, canvas, hash, SPARE, IMG } from '../shared/util.js';
import { FAULT } from '../shared/detail.js';
import { halved, spent } from '../shared/spent.js';
import PARTS from './parts.json';
import { DOORS as OWN_DOORS, WINDOWS } from '#city/scenery';
/* The facades are drawn here, one bay by one floor to a sheet: colour, and beside it relief, gloss and where the house's own colour goes. */
const WIDE = 3600; // how wide parts.webp is where parts.json measures; a phone has it smaller
const S = FAULT ? 128 : SPARE ? 256 : 512;
export class Tile {
  constructor(base = '#f4f1ea', o = {}) { this.c = canvas(S).getContext('2d', { willReadFrequently: true }); this.m = canvas(S).getContext('2d', { willReadFrequently: true }); this.c.scale(S / 100, S / 100); this.m.scale(S / 100, S / 100); this.r(0, 0, 100, 100, base, { h: 128, g: 225, t: 255, ...o }); }
  // x, y, w, h in hundredths of the sheet, y from the top; h relief, g roughness, t takes the house colour
  r(x, y, w, h, col, { h: hh = 128, g = 200, t = 0 } = {}) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); this.m.fillStyle = `rgb(${hh},${g},${t})`; this.m.fillRect(x, y, w, h); }
  p(path, col, { h: hh = 128, g = 200, t = 0 } = {}) { for (const [c, f] of [[this.c, col], [this.m, `rgb(${hh},${g},${t})`]]) { c.fillStyle = f; c.beginPath(); path(c); c.fill(); } }
  shade(x, y, w, h, a, b) { const g = this.c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, a); g.addColorStop(1, b); this.c.fillStyle = g; this.c.fillRect(x, y, w, h); }
  /** A piece cut from a street photograph (see PHOTOS.md), standing at `foot` in a sheet mw by mh metres. */
  part(n, foot = 97, mw = 3.3, mh = 3.2, fit = 1) {
    const q = PARTS[n], w = Math.min(97, q.w / mw * 100 * fit), h = Math.min(foot - 1, q.h / mh * 100), x = 50 - w / 2, y = foot - h, a = q.arch ? h * q.arch : 0;
    const shape = c => { c.beginPath(); if (a) { c.moveTo(x, foot); c.lineTo(x, y + a); c.bezierCurveTo(x, y + a * .4, x + w * .24, y, x + w / 2, y); c.bezierCurveTo(x + w * .76, y, x + w, y + a * .4, x + w, y + a); c.lineTo(x + w, foot); } else if (q.gable) { const L = (u, v) => c.lineTo(x + w * u, y + h * v); L(.09, 1); L(.09, .3); L(.0, .25); L(.0, .1); L(.18, .1); L(.52, 0); L(.86, .12); L(1, .13); L(1, .22); L(.9, .27); L(.9, 1); } else c.rect(x, y, w, h); c.closePath(); };
    if (!q.gable && !q.sign) { this.c.save(); this.c.shadowColor = 'rgba(0,0,0,.4)'; this.c.shadowBlur = S * .012; shape(this.c); this.c.fillStyle = '#8a8478'; this.c.fill(); this.c.restore(); }
    this.c.save(); shape(this.c); this.c.clip(); this.c.imageSmoothingQuality = 'high'; this.c.drawImage(IMG.parts, ...q.at.map(v => v * IMG.parts.width / WIDE), x, y, w, h); this.c.restore(); shape(this.m); this.m.fillStyle = 'rgb(118,185,0)'; this.m.fill();
    if (q.glass) { const [l, t, r, b] = q.glass; this.m.fillStyle = 'rgb(118,24,0)'; this.m.fillRect(x + w * l, y + h * t, w * (r - l), h * (b - t)); }
    if (q.depth) this.deep = [x, y, w, h, q.depth]; return this;
  }
  glass(x, y, w, h, i = 0) { this.r(x, y, w, h, ['#27323a', '#1f282e', '#333a3c'][i % 3], { h: 40, g: 14 }); this.shade(x, y, w, h * .5, 'rgba(0,0,0,.55)', 'rgba(0,0,0,0)'); }
}
const slats = (t, x, y, w, h, col, n) => { t.r(x, y, w, h, col, { h: 118, g: 150 }); for (let i = 0; i < n; i++) { t.r(x + .8, y + h * (i + .5) / n, w - 1.6, h / n * .38, 'rgba(0,0,0,.33)', { h: 95, g: 170 }); } };
function door(t, v, { x = 32, w = 36, y = 18, col = '#4d5f46', arch = 0, frame = '#fbf8f0' } = {}) { // the tall window to a balcony
  t.r(x - 5, y - 6, w + 10, 88 - y + 12, frame, { h: 165, g: 215, t: 90 }); t.r(x - 8, y - 9, w + 16, 4, frame, { h: 200, g: 215, t: 90 }); t.shade(x - 8, y - 5, w + 16, 3, 'rgba(0,0,0,.35)', 'rgba(0,0,0,0)');
  t.glass(x, y, w, 94 - y, v); if (!arch) t.deep = [x, y, w, 94 - y, v === 2 ? .1 : .24];
  if (arch) t.p(c => { c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + 9); c.quadraticCurveTo(x + w / 2, y - 7, x, y + 9); }, frame, { h: 165, g: 215, t: 90 });
  const wood = '#e9e4d8'; for (const a of [0, w / 2 - 1.3, w - 2.2]) t.r(x + a, y, a ? 2.6 : 2.2, 94 - y, wood, { h: 78, g: 120 }); t.r(x, y + 14, w, 1.8, wood, { h: 78, g: 120 }); t.r(x, 78, w, 16, wood, { h: 76, g: 130 });
  if (v === 0) { slats(t, x - 1, y, 7, 94 - y, col, 26); slats(t, x + w - 6, y, 7, 94 - y, col, 26); }
  if (v === 1) { slats(t, x, y, w, 40, col, 22); t.shade(x, y + 40, w, 7, 'rgba(0,0,0,.5)', 'rgba(0,0,0,0)'); }
  if (v === 2) { slats(t, x, y, w / 2 - .3, 94 - y, col, 30); slats(t, x + w / 2 + .3, y, w / 2 - .3, 94 - y, col, 30); }
}
const shutter = (t, x, y, w, h, col) => { slats(t, x, y, w, h, col, Math.max(3, h / 1.7 | 0)); t.shade(x, y + h, w, 5, 'rgba(0,0,0,.45)', 'rgba(0,0,0,0)'); };
/* Openings only: what the wall is made of, and its colour, belong to the house. Order as in OPEN. */
export const OPEN = 'daowWgsDGARPU';
const styles = [
  v => { const t = new Tile(); door(t, v); return t; }, // d: a tall window to a balcony
  v => { const t = new Tile(); door(t, v, { arch: 1, col: '#6b4a34', y: 20 }); return t; }, // a: the same, arched
  v => { // o: carved stone or drawn plaster round the windows
    const t = new Tile(); t.c.strokeStyle = 'rgba(120,75,50,.36)'; t.c.lineWidth = .9;
    for (const X of [11, 89]) for (let k = 0; k < 5; k++) { const Y = 12 + k * 19; t.c.beginPath(); t.c.moveTo(X, Y - 9); t.c.bezierCurveTo(X + 8, Y - 5, X - 8, Y + 5, X, Y + 9); t.c.stroke(); for (let a = 0; a < 6; a++) { t.c.beginPath(); t.c.ellipse(X + Math.cos(a * 1.047) * 3.4, Y + Math.sin(a * 1.047) * 3.4, 2.5, 1.4, a * 1.047, 0, 7); t.c.fillStyle = 'rgba(130,80,55,.28)'; t.c.fill(); } }
    door(t, v, { col: '#6f7a62', y: 16 }); t.p(c => { c.moveTo(22, 10); c.lineTo(50, 0); c.lineTo(78, 10); }, '#fffaf0', { h: 210, t: 120 }); return t;
  },
  v => { // w: a plain window with a roller blind
    const t = new Tile(); t.r(27, 23, 46, 52, '#efece4', { h: 150, g: 160, t: 60 }); t.glass(29, 25, 42, 48, v); t.deep = [29, 25, 42, 48, .2]; for (const x of [29, 48.8, 69]) t.r(x, 25, 2.2, 48, '#ddd9ce', { h: 84, g: 110 }); shutter(t, 29, 25, 42, [5, 19, 40][v], '#d8d1be'); t.r(24, 74, 52, 3, '#e9e3d6', { h: 195, g: 200, t: 120 }); return t;
  },
  v => { // W: glass from side to side, as at the back of a deep balcony
    const t = new Tile(); t.shade(0, 0, 100, 16, 'rgba(0,0,0,.4)', 'rgba(0,0,0,.05)'); t.glass(12, 14, 76, 80, v); t.deep = [12, 14, 76, 80, .7]; for (const x of [12, 36, 62, 85.6]) t.r(x, 14, 2.4, 80, ['#8b8a84', '#d9d7cf', '#5d4a3a'][v], { h: 90, g: 70 }); if (v) shutter(t, v === 1 ? 14 : 38, 14, v === 1 ? 23 : 48, v === 1 ? 78 : 34, '#cdc3ab'); return t;
  },
  v => { // g: an office: bands of glass
    const t = new Tile(); t.glass(1, 16, 98, 70, v); for (let i = 0; i < 5; i++) t.r(i * 24.6, 16, 1.6, 70, '#a9adae', { h: 150, g: 70 }); t.r(0, 84, 100, 2.4, '#b9bcbc', { h: 170, g: 80 }); if (v === 2) shutter(t, 26, 17, 48, 26, '#d5d2c8'); return t;
  },
  v => { // s: a tall window in a stone frame, white shutters folded back
    const t = new Tile(); t.r(27, 12, 46, 68, '#ddd6c6', { h: 165, g: 190, t: 40 }); t.glass(33, 17, 34, 58, v); t.deep = [33, 17, 34, 58, .2]; for (const x of [33, 49, 65]) t.r(x, 17, 2, 58, '#f0eee6', { h: 90, g: 110 }); t.r(33, 40, 34, 1.6, '#f0eee6', { h: 90, g: 110 });
    if (v === 1) slats(t, 33, 17, 34, 58, '#eeece4', 24); else for (const x of [22, 67]) slats(t, x, 17, 11, 58, '#eeece4', 24); t.r(24, 78, 52, 4, '#e6dfd0', { h: 200, g: 200, t: 40 }); return t;
  },
  v => new Tile().part(['bro1', 'bro2', 'lou2'][v]), // D: balcony windows with brown shutters, from here on photographed
  v => new Tile().part(['gre1', 'gre2', 'gre3'][v]), // G: green shutters
  v => new Tile().part(['lou1', 'arc2', 'lou1'][v]), // A: arched, louvers closed
  v => { const t = new Tile(); t.r(24, 76, 52, 3, '#e9e3d6', { h: 195, g: 200, t: 120 }); return t.part(['rol2', 'cur1', 'woo1'][v], 76); }, // R: plain windows
  v => { const t = new Tile(); t.r(27, 80, 46, 3, '#e9e3d6', { h: 195, g: 200, t: 120 }); return t.part(['rol1', 'whi1', 'arc1'][v], 80); }, // P: more of them
  v => { const t = new Tile(); t.shade(0, 0, 100, 16, 'rgba(0,0,0,.4)', 'rgba(0,0,0,.05)'); return v === 1 ? t.part('cur1', 80, 3.3, 3.2, 1.5) : t.part('alu1', 88); }, // U: wide aluminum windows
  v => { // the galleries of the courtyards
    const t = new Tile('#ddd2bd'); t.r(4, 12, 92, 84, '#d9d4c6', { h: 150, g: 160 }); for (let i = 0; i < 4; i++) { t.glass(6 + i * 22.6, 16, 20, 48, i + v); t.r(6 + i * 22.6, 38, 20, 1.6, '#e3dfd2', { h: 80 }); if (hash(i, v) < .55) slats(t, 6 + i * 22.6, 16, 20, 16 + 32 * hash(i, v, 2), v ? '#6f8268' : '#a08a68', 16); t.r(6 + i * 22.6, 68, 20, 26, '#cfc7b4', { h: 120 }); } return t;
  },
  v => { // a glazed bay that juts over the street
    if (v !== 1) return new Tile('#d8d6d0', { t: 60 }).part('bay1', 99.5, 3.05, 3.15); const t = new Tile('#efe9dc', { t: 200 }); t.r(3, 8, 94, 64, '#f1ece0', { h: 160, g: 150, t: 60 }); for (let i = 0; i < 3; i++) { t.glass(6 + i * 30, 11, 27, 15, i); t.glass(6 + i * 30, 29, 27, 41, i + v); if (hash(i, v, 5) < .4) shutter(t, 6 + i * 30, 29, 27, 12 + 20 * hash(i, v), '#c9c0a8'); } t.r(0, 72, 100, 3, '#fffaf0', { h: 200, t: 140 }); for (let i = 0; i < 3; i++) t.r(8 + i * 30, 79, 23, 15, '#e4dccb', { h: 105, t: 220 }); return t;
  },
];
const DOORS = ['doo1', 'doo2', 'doo3', 'doo4', 'doo5', 'doo6'], SHOPS = Array.from({ length: 9 }, (_, i) => 'sho' + (i + 1)), SHUT = Array.from({ length: 8 }, (_, i) => 'shu' + (i + 1));
export const GROUND = [...DOORS, ...SHOPS, 'gar1', ...SHUT];
const shops = GROUND.map(n => () => { const t = new Tile('#d8d0c0', { t: 215 }); t.r(0, 0, 100, 4, '#e4dccb', { h: 175, g: 200, t: 200 }); t.r(0, 92, 100, 8, '#b9b2a4', { h: 150, g: 180, t: 90 }); if (OWN_DOORS[n]) { OWN_DOORS[n](t); return t; } t.part(n, 100, 4.3, 4.6); if(DOORS.includes(n)) fittings(t,DOORS.indexOf(n)); return t; });
// Reuse only shutters with no business lettering away from their source address.
const unbranded = ['shu4','shu5','shu7','shu1','shu6','shu8'].map(n=>GROUND.indexOf(n));
function roller(paint,index) {
  const t=new Tile('#ded7ca',{t:210});
  t.r(5,20,90,80,'#3b3b37',{h:92});
  slats(t,7,23,86,74,paint,38);
  paintShutter(t,index);
  t.r(7,96,86,2,'#514f4a',{h:128,g:110});
  t.r(46,93,8,2,'#393936',{h:126,g:98});
  t.shade(6,21,88,14,'#140f0b99','#140f0b00');
  t.shade(7,80,86,17,'#211d1900','#211d1944');
  return t;
}
const shutters = ['#93938a','#686e6c','#b9ac96'];
/** A photograph of roof tiles in the city's own tex/, roofTiles.webp with its heights in roofTiles_h.webp, lies on the roofs in place of the drawn terrace. */
const tiled = () => {
  const t = new Tile(); t.c.drawImage(IMG.roofTiles, 0, 0, 100, 100); t.m.drawImage(IMG.roofTiles_h, 0, 0, 100, 100);
  for (const [how, col] of [['multiply', '#f00'], ['lighter', '#00d700']]) { t.m.globalCompositeOperation = how; t.m.fillStyle = col; t.m.fillRect(0, 0, 100, 100); } // the heights in red, dull all over, none of the house's color
  return t;
};
const plain = () => new Tile();
const medianera = () => { const t = new Tile('#d9b79a', { t: 130 }); for (let k = 0; k < 40; k++) t.r(hash(k) * 100, hash(k, 1) * 100, 6 + hash(k, 2) * 22, 4 + hash(k, 3) * 18, `rgba(${hash(k, 4) < .5 ? '255,235,210' : '130,80,55'},.10)`, { h: 126 + hash(k, 5) * 5, g: 235, t: 130 }); for (let y = 0; y < 14; y++) t.r(0, y * 7.14, 100, .5, 'rgba(90,45,30,.25)', { h: 105, g: 235, t: 130 }); return t; };
const rasilla = () => { const t = new Tile('#a85f45', { t: 40 }); for (let y = 0; y < 14; y++) for (let x = 0; x < 7; x++) t.r((x + (y % 2) / 2) * 14.28 + .4, y * 7.14 + .4, 13.5, 6.4, `hsl(${12 + hash(x, y) * 8},${36 + hash(y, x) * 14}%,${40 + hash(x, y, 7) * 12}%)`, { h: 135, g: 215, t: 40 }); return t; };
const nO = OPEN.length * 3, store = nO + 6 + GROUND.length + shutters.length;
export function shutterPart(seed) {
  return seed%3 ? GROUND.length+Math.floor(seed/3)%shutters.length
    : unbranded[Math.floor(seed/3)%unbranded.length];
}
export const LAY = { open: c => OPEN.indexOf(c) * 3, court: nO, bay: nO + 3, shop: nO + 6, store, plain: store + storeCount, party: store + storeCount + 1, roof: store + storeCount + 2 };
export function facadeSheets() {
  const kit = { Tile, slats }, tiles = [...styles.flatMap((f, i) => [0, 1, 2].map(v => WINDOWS[OPEN[i]]?.(kit, v) ?? f(v))), ...shops.map((f, i) => f(i)), ...shutters.map(roller), ...Array.from({length:storeCount}, (_,i) => storefront(new Tile(),i)), plain(), medianera(), IMG.roofTiles ? tiled() : rasilla()], n = tiles.length, col = new Uint8Array(S * S * 4 * n), mat = new Uint8Array(S * S * 4 * n);
  tiles.forEach((t, k) => {
    const a = t.c.getImageData(0, 0, S, S).data, b = t.m.getImageData(0, 0, S, S).data, o = k * S * S * 4, H = (x, y) => b[(((y + S) % S) * S + ((x + S) % S)) * 4];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, j = o + ((S - 1 - y) * S + x) * 4, rough = b[i + 1], nz = rough < 40 ? 0 : (hash(x, y, k) - .5) * 13 + (hash(x >> 3, y >> 3, k) - .5) * 7;
      col[j] = Math.max(0, Math.min(255, a[i] + nz)); col[j + 1] = Math.max(0, Math.min(255, a[i + 1] + nz)); col[j + 2] = Math.max(0, Math.min(255, a[i + 2] + nz)); col[j + 3] = 255;
      mat[j] = Math.max(0, Math.min(255, 128 + (H(x - 1, y) - H(x + 1, y)) * .75)); mat[j + 1] = Math.max(0, Math.min(255, 128 + (H(x, y + 1) - H(x, y - 1)) * .75)); mat[j + 2] = rough; mat[j + 3] = b[i + 2];
    }
  });
  const mk = (d, srgb, s = S) => { const t = new THREE.DataArrayTexture(d, s, s, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const R = n => Array.from({ length: n }, () => new THREE.Vector4()), rec = R(n), dep = new Float32Array(n); tiles.forEach((t, k) => { if (t.deep) { const [x, y, w, h, d] = t.deep; rec[k].set(x / 100, 1 - (y + h) / 100, (x + w) / 100, 1 - y / 100); dep[k] = d; } });
  // The second sheet holds the relief and how rough and hollow it is. A phone gets it at half the size, which only shows with one's nose to a wall.
  return { col: spent(mk(col, true)), mat: spent(SPARE && !FAULT ? mk(halved(mat, S), false, S / 2) : mk(mat)), rec, dep, n };
}

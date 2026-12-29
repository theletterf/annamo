/* What is written and painted below ground: floor, walls, the band with the station's name, line maps, displays. All drawn here. */
import { METRO, WORDS } from '#city/facts';
import { THREE, canvas, hash } from '../shared/util.js';
import { cellOf } from '../shared/numbers.js';
export const FONT = '"Helvetica Neue",Helvetica,Arial,"Liberation Sans",sans-serif';
export function picture(w, h, draw, { repeat = true } = {}) {
  const c = canvas(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const dice = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const grain = (g, w, h, n, dark, light, seed = 1) => { const roll = dice(seed); for (let i = 0; i < n; i++) { const a = roll(), b = roll(), c = roll(); g.fillStyle = c < .5 ? dark : light; g.fillRect(a * w, b * h, 1 + c * 2, 1 + c * 2); } };
export const cloud = (g, w, h, n, tone, seed) => { for (let i = 0; i < n; i++) { const x = hash(i, seed, 1) * w, y = hash(i, seed, 2) * h, r = (.05 + .2 * hash(i, seed, 4)) * w; for (const dx of [-w, 0, w]) { const q = g.createRadialGradient(x + dx, y, 0, x + dx, y, r); q.addColorStop(0, tone); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + dx - r, y - r, 2 * r, 2 * r); } } };
/** Terrazzo rhombs in three tones that look like stacked cubes. One picture is √3 a wide and 3 a deep. */
export const cubes = ([top, left, right]) => picture(512, 1024, (g, w, h) => {
  const a = h / 3, X = w / 2; g.save();
  for (let j = -1; j < 4; j++) for (let i = -1; i < 3; i++) {
    const x = i * w + (j & 1 ? X : 0), y = j * a * 1.5, face = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([u, v]) => g.lineTo(x + u * X, y + v * a)); g.closePath(); g.fill(); g.strokeStyle = '#5b544c66'; g.lineWidth = 2; g.stroke(); };
    face(top, [0, 0], [1, -.5], [0, -1], [-1, -.5]); face(left, [0, 0], [-1, -.5], [-1, .5], [0, 1]); face(right, [0, 0], [1, -.5], [1, .5], [0, 1]);
  }
  g.restore(); grain(g, w, h, 5200, '#4a413c30', '#fffdf240');
});
/** Concrete panels of one bay, with dark joints where the photographs show them. */
export const panels = (tone, joints, high) => picture(1024, 512, (g, w, h) => {
  g.fillStyle = tone; g.fillRect(0, 0, w, h); cloud(g, w, h, 26, '#6e6a5a12', 5); cloud(g, w, h, 18, '#ffffff16', 9); grain(g, w, h, 7000, '#5a574c1c', '#ffffff24');
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(70,66,52,${.03 + .04 * hash(i, 21)})`; g.fillRect(hash(i, 22) * w, 0, 2 + 7 * hash(i, 23), h * (.2 + .8 * hash(i, 24))); }
  for (const y of joints) { const p = h * (1 - y / high); g.fillStyle = '#17181a'; g.fillRect(0, p - 4, w, 7); g.fillStyle = '#ffffff30'; g.fillRect(0, p + 3, w, 2); }
  g.fillStyle = '#26272a'; g.fillRect(w / 2 - 1.5, 0, 3, h);
});
/** Folded metal sheets that run over the vault. */
export const ribs = tones => picture(256, 8, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); tones.forEach((c, i) => q.addColorStop(i / (tones.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); });
export const tread = () => picture(128, 128, (g, w, h) => { g.fillStyle = '#3c4240'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) & 1 ? '#565e5a' : '#2c312f'; g.fillRect(i * 16 + 2, j * 16 + 2, 11, 11); } });
export const grooves = () => picture(256, 256, (g, w, h) => { g.fillStyle = '#d9d4bf'; g.fillRect(0, 0, w, h); grain(g, w, h, 900, '#6b665522', '#ffffff55'); g.fillStyle = '#49443b'; for (let i = 0; i < 5; i++) g.fillRect(0, 22 + i * 52, w, 7); g.fillRect(0, 0, 5, h); });
export const edge = () => picture(256, 128, (g, w, h) => { g.fillStyle = '#d8cfb6'; g.fillRect(0, 0, w, h); grain(g, w, h, 700, '#6b665530', '#ffffff55'); g.strokeStyle = '#2b2a27'; g.lineWidth = 9; g.lineCap = 'round'; for (const x of [32, 96, 160, 224]) { g.beginPath(); g.moveTo(x - 17, 46); g.lineTo(x + 17, 74); g.stroke(); } g.fillStyle = '#77715f'; g.fillRect(0, 0, w, 4); });
export const stones = () => picture(256, 256, (g, w, h) => { g.fillStyle = '#2a2622'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const v = 34 + 62 * hash(i, 31) | 0; g.fillStyle = `rgb(${v + 8},${v + 2},${v - 5})`; g.beginPath(); g.ellipse(hash(i, 32) * w, hash(i, 33) * h, 2 + 4 * hash(i, 34), 2 + 3 * hash(i, 35), i, 0, 7); g.fill(); } });
export const speckled = tone => picture(512, 512, (g, w, h) => { g.fillStyle = tone; g.fillRect(0, 0, w, h); grain(g, w, h, 9000, '#55504822', '#ffffff50'); g.strokeStyle = '#77736a80'; g.lineWidth = 2; for (let i = 0; i < 2; i++) { g.strokeRect(i * 256, 0, 256, 256); g.strokeRect(i * 256, 256, 256, 256); } });

export const text = (g, t, x, y, px, { weight = 700, color = '#fff', align = 'left', max } = {}) => { g.font = `${weight} ${px}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
/** The stops of a line on black, the names aslant above them. Those behind the traveler are dimmed. */
export function stops(g, x, y, w, h, line, way, here) {
  const l = line.ways[way].stops.map(s => s[0]), at = l.indexOf(here), step = w * .86 / (l.length - 1), X = i => x + w * .05 + i * step, Y = y + h * .8;
  g.fillStyle = '#131416'; g.fillRect(x, y, w, h); g.fillStyle = line.color; g.fillRect(X(0), Y - h * .035, X(l.length - 1) - X(0), h * .07);
  l.forEach((n, i) => {
    g.fillStyle = i === at ? '#fff' : '#17181a'; g.strokeStyle = '#fff'; g.lineWidth = h * .022; g.beginPath(); g.arc(X(i), Y, h * (i === at ? .06 : .035), 0, 7); g.fill(); g.stroke();
    g.save(); g.translate(X(i) + h * .02, Y - h * .1); g.rotate(-Math.PI / 3.1); text(g, n.split(' | ')[0], 0, 0, Math.min(h * .1, step * .82), { weight: i === at ? 800 : 500, color: i < at ? '#8d9094' : '#fff', max: h * .8 }); g.restore();
  });
}
/** One glazed tile with a raised ring, as dark as the photographs show it. */
const raised = (g, x, y, w, h, tone, i) => {
  const c = [x + w / 2, y + h / 2], R = Math.min(w, h) / 2; g.fillStyle = tone; g.beginPath(); g.roundRect(x + 2, y + 2, w - 4, h - 4, R * .16); g.fill(); g.fillStyle = `rgba(${hash(i, 61) < .5 ? '255,250,235' : '0,0,0'},${.09 * hash(i, 62)})`; g.fill();
  g.strokeStyle = '#ffffff1c'; g.lineWidth = R * .05; g.beginPath(); g.moveTo(x + 5, y + h - 8); g.lineTo(x + 5, y + 5); g.lineTo(x + w - 8, y + 5); g.stroke(); g.strokeStyle = '#00000059'; g.beginPath(); g.moveTo(x + w - 5, y + 8); g.lineTo(x + w - 5, y + h - 5); g.lineTo(x + 8, y + h - 5); g.stroke();
  for (const [r, width, a] of [[.78, .2, .035], [.74, .05, .07], [.62, .06, -.16], [.4, .3, .03]]) { g.strokeStyle = a > 0 ? `rgba(255,246,226,${a})` : `rgba(0,0,0,${-a})`; g.lineWidth = R * width; g.beginPath(); g.arc(...c, R * r, 0, 7); g.stroke(); }
};
/** Such tiles on a wall or a ledge: four by four. */
export const relief = ({ tone, grout }) => picture(512, 512, (g, w, h) => { g.fillStyle = grout; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) raised(g, i % 4 * 128, (i >> 2) * 128, 128, 128, tone, i); });
/** A floor of them, seven rows and then a pale band across the platform. One picture is 7.6 tiles long and 4 deep. */
export const banded = ({ tone, grout, pale }) => picture(1216, 640, (g, w, h) => {
  g.fillStyle = grout; g.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) raised(g, i * 160, j * 160, 160, 160, tone, i * 4 + j); g.fillStyle = pale; for (let j = 0; j < 4; j++) g.fillRect(1121, j * 160 + 1, 94, 158); grain(g, w, h, 1500, '#00000018', '#ffffff14');
});
/** The platform's border: two rows of pale tiles and a dark rubber line between them. */
export const kerb = ({ pale }) => picture(512, 512, (g, w, h) => { g.fillStyle = '#8d8673'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = pale; g.fillRect((i & 1) * 256 + 2, (i >> 1) * 268 + 2, 252, 240); g.fillStyle = `rgba(90,70,40,${.05 + .1 * hash(i, 64)})`; g.fillRect((i & 1) * 256 + 2, (i >> 1) * 268 + 2, 252, 240); } g.fillStyle = '#23211e'; g.fillRect(0, 244, w, 24); grain(g, w, h, 1200, '#6b503020', '#ffffff30'); });
export const ridges = ({ tone, grout }) => picture(256, 256, (g, w, h) => { g.fillStyle = tone; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = '#ffffff1e'; g.fillRect(0, 16 + i * 50, w, 7); g.fillStyle = '#00000080'; g.fillRect(0, 23 + i * 50, w, 8); } g.fillStyle = grout; g.fillRect(0, 0, 4, h); g.fillRect(0, 0, w, 4); });
/** White curved panels of one bay, with dark joints from top to bottom. */
export const enamel = (tone, n) => picture(1024, 512, (g, w, h) => { g.fillStyle = tone; g.fillRect(0, 0, w, h); cloud(g, w, h, 8, '#7a7c7810', 6); grain(g, w, h, 1500, '#5a574c12', '#ffffff24'); for (let i = 0; i < n; i++) { const x = (i + .5) * w / n; g.fillStyle = '#3c4748'; g.fillRect(x - 6, 0, 12, h); g.fillStyle = '#7d8786'; g.fillRect(x - 6, 0, 2, h); } });
/** Bare concrete with a seam now and then. */
export const concrete = tone => picture(1024, 1024, (g, w, h) => { g.fillStyle = tone; g.fillRect(0, 0, w, h); cloud(g, w, h, 24, '#2d2c2a0e', 3); cloud(g, w, h, 16, '#ffffff0c', 8); grain(g, w, h, 9000, '#1d1c1a22', '#ffffff1c'); for (const [x, l] of [[0, 5], [w / 2, 3]]) { g.fillStyle = '#2d2c2a66'; g.fillRect(x, 0, l, h); g.fillStyle = '#ffffff22'; g.fillRect(x + l, 0, 2, h); } });
/** Sheet metal wound into a pipe: across the picture along the pipe, upwards once round it. */
export const wound = () => picture(512, 512, (g, w, h) => {
  const q = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of [[0, '#8d9193'], [.12, '#e2e4e4'], [.19, '#777b7d'], [.34, '#4c5052'], [.5, '#8f9395'], [.58, '#f2f3f3'], [.65, '#75797b'], [.85, '#64686a'], [1, '#8d9193']]) q.addColorStop(t, c); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.lineWidth = 3; for (let i = -1; i < 9; i++) for (const [o, c] of [[0, '#2b2d2e90'], [4, '#ffffff50']]) { g.strokeStyle = c; g.beginPath(); g.moveTo(i * 64 + o, 0); g.lineTo(i * 64 + 64 + o, h); g.stroke(); }
});
export const brushed = () => picture(256, 256, (g, w, h) => { g.fillStyle = '#a3a7a9'; g.fillRect(0, 0, w, h); for (let i = 0; i < 128; i++) { g.fillStyle = hash(i, 71) < .5 ? '#ffffff16' : '#00000014'; g.fillRect(i * 2, 0, 2, h); } const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#00000030'); q.addColorStop(.35, '#ffffff38'); q.addColorStop(.7, '#00000018'); q.addColorStop(1, '#00000038'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#4b4f51'; g.fillRect(w / 2 - 1, 0, 3, h); });
/** The band above the wall: three bays, then it begins again. */
export const band = (line, way, spec) => flat(picture(spec.generic ? 4096 : Math.round(4096 * Math.min(1, spec.at.bay / 4.9)), 164, (g, w, h) => {
  g.fillStyle = spec.band; g.fillRect(0, 0, w, h); g.fillStyle = '#131416'; g.fillRect(0, 0, w, h * .2);
  const B = w / 3; for (let i = 0; i < 3; i++) {
    for (const at of spec.names ?? [.22, .88]) text(g, short(spec.name), B * (i + at), h * .62, h * .3, { align: 'center', weight: 700, color: ink(spec.band), max: B * .23 });
    if (i !== 1) stops(g, B * (i + .4), 0, B * .34, h, line, way, spec.name);
    else { g.fillStyle = '#131416'; g.fillRect(B * (i + .42), 0, B * .3, h); text(g, WORDS.towards + ' ' + short(line.ways[way].stops.at(-1)[0]), B * (i + .57), h * .33, h * .25, { align: 'center', max: B * .28 }); text(g, line.line, B * (i + .57), h * .7, h * .3, { align: 'center', color: line.line === 'L1' ? '#ff6a55' : line.color, weight: 800 }); }
  }
}));
function flat(t) { t.wrapT = THREE.ClampToEdgeWrapping; return t; }
export const ink = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return .3 * v[0] + .59 * v[1] + .11 * v[2] > 150 ? '#17181a' : '#fff'; }; // what can be read on a color
export const short = n => n.replace('Hospital de', 'Hosp.').split(' | ')[0];
/** A display on the platform: when the next train comes and when the one after it. Drawn again whenever the time changes. */
export class Board {
  constructor(to, line) { this.c = canvas(768, 224); this.to = short(to); this.line = line; this.map = new THREE.CanvasTexture(this.c); this.map.colorSpace = THREE.SRGBColorSpace; this.was = ''; }
  show(clock, left, every = 120) {
    const t = left > 0 ? [left / 60 | 0, left % 60 | 0].map(n => String(n).padStart(2, '0')).join(':') : METRO.words.now, then = Math.max(1, Math.round((left + every) / 60)) + ' min', key = clock + t + then; if (key === this.was) return; this.was = key;
    const g = this.c.getContext('2d'), w = 768, h = 224, blue = '#14568c'; g.fillStyle = '#d9eef8'; g.fillRect(0, 0, w, h); g.fillStyle = '#bfe0f1'; g.fillRect(0, 74, w, 4);
    g.fillStyle = this.line.color; g.fillRect(24, 14, 74, 48); text(g, this.line.line, 61, 40, this.line.line.length > 2 ? 28 : 36, { align: 'center', weight: 800, color: ink(this.line.color) }); text(g, this.to, 118, 40, 40, { color: blue, max: 470 }); text(g, clock, 744, 40, 36, { color: '#4b6c82', align: 'right', weight: 500 });
    text(g, '1', 30, 122, 30, { color: '#4b8fc0' }); text(g, t, 56, 152, 104, { color: blue, max: 380 }); text(g, '2', 466, 122, 30, { color: '#4b8fc0' }); text(g, then, 744, 156, 76, { color: blue, align: 'right', max: 250 }); this.map.needsUpdate = true;
  }
}
/** Small things on one sheet: [left, bottom, right, top] of each. */
export function sheet(line, spec, lines) {
  const at = {}, W = 2048, H = 1300, box = (k, x, y, w, h) => { at[k] = cellOf(W, H, x, y, w, h); };
  const map = picture(W, H, g => {
    g.fillStyle = '#e9e8e2'; g.fillRect(0, 0, W, H);
    const poster = (k, x, y, w, h, title, draw) => { g.fillStyle = '#fbfaf6'; g.fillRect(x, y, w, h); g.fillStyle = '#1b1d20'; g.fillRect(x, y, w, 34); g.fillStyle = line.color; g.fillRect(x, y, 60, 34); text(g, title, x + 74, y + 18, 20); g.save(); g.beginPath(); g.rect(x, y + 34, w, h - 34); g.clip(); draw(x, y + 34, w, h - 34); g.restore(); g.strokeStyle = '#8c9094'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6); box(k, x, y, w, h); };
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const l of lines) for (const [x, z] of l.p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
    const net = (x, y, w, h, k, cx, cz) => { for (const l of lines) { g.strokeStyle = l.color; g.lineWidth = k > .06 ? 9 : 5; g.lineJoin = 'round'; g.beginPath(); for (const [u, v] of l.p) g.lineTo(x + w / 2 + (u - cx) * k, y + h / 2 + (v - cz) * k); g.stroke(); g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 1.5; for (const [u, v] of l.s) { g.beginPath(); g.arc(x + w / 2 + (u - cx) * k, y + h / 2 + (v - cz) * k, k > .06 ? 6 : 3, 0, 7); g.fill(); g.stroke(); } } };
    poster('net', 0, 0, 700, 500, METRO.words.net, (x, y, w, h) => net(x, y, w, h, Math.min(w / (b - a), h / (d - c)) * .92, (a + b) / 2, (c + d) / 2));
    poster('near', 710, 0, 700, 500, spec.name + METRO.words.near, (x, y, w, h) => { g.fillStyle = '#ece5d6'; g.fillRect(x, y, w, h); g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(Math.atan2(spec.at.uz, spec.at.ux) + Math.PI / 4); g.fillStyle = '#fff'; for (let i = -9; i < 10; i++) { g.fillRect(i * 52 - 4, -600, 8, 1200); g.fillRect(-600, i * 52 - 4, 1200, 8); } g.restore(); net(x, y, w, h, .39, spec.at.x, spec.at.z); g.fillStyle = '#d8232a'; g.beginPath(); g.arc(x + w / 2, y + h / 2, 15, 0, 7); g.fill(); });
    g.fillStyle = '#ffd400'; g.fillRect(1420, 0, 120, 1000); g.fillStyle = '#17181a'; g.fillRect(1420, 660, 120, 340); g.fillRect(1420, 0, 120, 150); g.fillStyle = '#ffd400'; g.beginPath(); g.arc(1480, 75, 44, 0, 7); g.fill(); text(g, 'i', 1480, 78, 70, { color: '#17181a', align: 'center', weight: 800 }); text(g, METRO.words.info, 1480, 200, 22, { color: '#17181a', align: 'center' }); text(g, 'SOS', 1480, 420, 46, { color: '#17181a', align: 'center', weight: 800 }); g.fillStyle = '#cfd3d6'; g.fillRect(1446, 460, 68, 120); box('totem', 1420, 0, 120, 1000);
    const way = (k, x, y, flip) => { g.fillStyle = '#0b6b3a'; g.fillRect(x, y, 240, 120); g.save(); g.translate(x + 120, y + 60); if (flip) g.scale(-1, 1); g.fillStyle = '#fff'; g.beginPath(); for (const [u, v] of [[-100, -12], [-50, -12], [-50, -38], [-8, 0], [-50, 38], [-50, 12], [-100, 12]]) g.lineTo(-u - 10, v); g.fill(); g.fillRect(-92, -44, 52, 88); g.fillStyle = '#0b6b3a'; g.beginPath(); g.arc(-60, -24, 8, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#0b6b3a'; g.beginPath(); g.moveTo(-64, -12); g.lineTo(-70, 12); g.lineTo(-54, 34); g.moveTo(-70, 12); g.lineTo(-86, 32); g.stroke(); g.restore(); box(k, x, y, 240, 120); };
    way('wayR', 1550, 0, false); way('wayL', 1800, 0, true);
    g.fillStyle = '#1f7a45'; g.fillRect(1550, 130, 220, 520); g.fillStyle = '#165c33'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(1560 + 200 * hash(i, 41), 300 + 330 * hash(i, 42), 20 + 40 * hash(i, 43), 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(1600, 180, 24, 0, 7); g.fill(); text(g, METRO.words.thanks, 1660, 250, 34, { align: 'center' }); box('bin', 1550, 130, 220, 520);
    g.fillStyle = '#c81f1a'; g.fillRect(1780, 130, 200, 280); g.fillStyle = '#e9e4dc'; g.fillRect(1806, 160, 148, 200); g.fillStyle = '#b3130f'; g.fillRect(1850, 200, 60, 150); g.fillStyle = '#222'; g.fillRect(1866, 176, 28, 26); box('fire', 1780, 130, 200, 280);
    [1, 2].forEach((n, i) => { g.fillStyle = '#f2b705'; g.fillRect(1550 + i * 200, 1040, 190, 100); text(g, METRO.words.track + ' ' + n, 1645 + i * 200, 1093, 56, { align: 'center', color: '#17181a' }); box('via' + i, 1550 + i * 200, 1040, 190, 100); });
    // signs for the halls
    const board = (k, y, l, draw) => { g.fillStyle = '#17181a'; g.fillRect(0, y, 1400, 110); draw(y); box(k, 0, y, 1400, 110); };
    [0, 1].forEach(i => board('to' + i, 510 + i * 116, 0, y => { g.fillStyle = line.color; g.fillRect(20, y + 18, 104, 74); text(g, line.line, 72, y + 57, 52, { align: 'center', weight: 800 }); text(g, WORDS.towards + ' ' + line.ways[i].stops.at(-1)[0], 150, y + 57, 50, { max: 1100 }); text(g, '↓', 1320, y + 55, 70, { align: 'center' }); }));
    spec.exits.forEach((k, i) => board('exit' + i, 742 + i * 70, 0, () => { }));
    spec.exits.forEach((k, i) => { const y = 742 + i * 70; g.fillStyle = '#17181a'; g.fillRect(0, y, 1400, 66); g.fillStyle = '#0b6b3a'; g.fillRect(12, y + 8, 190, 50); text(g, WORDS.exit, 107, y + 34, 36, { align: 'center' }); text(g, k.label, 230, y + 34, 38, { max: 1100 }); box('exit' + i, 0, y, 1400, 66); });
    (spec.links ?? []).forEach((l, i) => { const y = 1170 + (i >> 1) * 64, x = (i & 1) * 1000; g.fillStyle = '#17181a'; g.fillRect(x, y, 490, 60); g.fillStyle = l.line.color; g.fillRect(x + 8, y + 7, 110, 46); text(g, l.line.line, x + 63, y + 32, 36, { align: 'center', weight: 800, color: ink(l.line.color) }); text(g, METRO.words.change, x + 132, y + 32, 40, { max: 340 }); box('link' + i, x, y, 490, 60); });
    g.fillStyle = spec.band; g.fillRect(1550, 660, 480, 130); text(g, spec.name, 1790, 728, 84, { align: 'center' }); box('name', 1550, 660, 480, 130);
    g.fillStyle = '#d9dcde'; g.fillRect(1550, 800, 200, 220); g.fillStyle = line.color; g.fillRect(1550, 800, 200, 36); g.fillStyle = '#24506e'; g.fillRect(1575, 850, 110, 76); g.fillStyle = '#26292c'; g.fillRect(1700, 850, 34, 60); g.fillRect(1590, 960, 90, 24); text(g, METRO.words.tickets, 1650, 819, 24, { align: 'center' }); box('tickets', 1550, 800, 200, 220);
    g.fillStyle = '#aeb6ba'; g.fillRect(1760, 800, 270, 220); g.fillStyle = '#6f7a80'; g.fillRect(1892, 800, 6, 220); g.fillStyle = '#d6dcdf'; g.fillRect(1772, 812, 112, 200); g.fillRect(1906, 812, 112, 200); box('doors', 1760, 800, 270, 220);
  }, { repeat: false });
  return { map, at };
}

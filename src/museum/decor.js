import { THREE, canvas } from '../shared/util.js';
/* What the rooms of a museum are made of, painted here: damask on the walls, marble underfoot, a coffered ceiling, gilt frames. */
export const CLOTH = 1.2, SLAB = 2; // metres one picture of cloth and of floor covers
const sheet = (w, h, draw) => {
  const c = canvas(w, h); draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** Chance that falls the same way every time. */
const dice = seed => () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;

/** One flower of the damask, leaves round a bud. */
function flower(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const leaf = (cx, cy, turn, l, w) => { const c = Math.cos(turn), n = Math.sin(turn), at = (u, v) => [cx + u * c + v * n, cy + u * n - v * c]; g.beginPath(); g.moveTo(...at(0, 0)); g.bezierCurveTo(...at(-w, l * .3), ...at(-w * .7, l * .75), ...at(0, l)); g.bezierCurveTo(...at(w * .7, l * .75), ...at(w, l * .3), ...at(0, 0)); g.fill(); };
  leaf(0, 14, 0, 58, 17); // no two pieces overlap: the pattern is woven, not painted
  for (const k of [-1, 1]) { leaf(k * 9, 16, k * .62, 50, 12); leaf(k * 13, 24, k * 1.35, 44, 10); leaf(k * 7, 32, k * 2.3, 34, 9); }
  g.beginPath(); g.ellipse(0, 34, 4, 11, 0, 0, 7); g.fill();
  g.restore();
}
/** Cloth of one color with its pattern woven in, or plain plaster. */
function cloth(color, pattern) { return sheet(256, 256, (g, w, h) => {
  const roll = dice(7); g.fillStyle = color; g.fillRect(0, 0, w, h);
  if (!pattern) return;
  g.fillStyle = 'rgba(255,226,178,.1)';
  for (const [x, y] of [[64, 64], [192, 192], [64, 320], [192, -64]]) flower(g, x, y, 1);
  for (let i = 0; i < w; i += 2) { g.fillStyle = `rgba(0,0,0,${roll() * .07})`; g.fillRect(i, 0, 1, h); }
}); }
/** Squares of pale and grey marble with a dark lozenge where four of them meet. */
function marble() { return sheet(512, 512, (g, w) => {
  const roll = dice(23), half = w / 2;
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    g.save(); g.beginPath(); g.rect(i * half, j * half, half, half); g.clip();
    g.fillStyle = (i + j) % 2 ? '#b3a892' : '#d8cfbb'; g.fillRect(i * half, j * half, half, half);
    for (let n = 0; n < 12; n++) { let x = (i + roll()) * half, y = (j + roll()) * half; g.strokeStyle = `rgba(${roll() < .5 ? '90,76,60' : '255,250,238'},${.05 + roll() * .12})`; g.lineWidth = .6 + roll() * 2.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (roll() - .35) * 60; y += (roll() - .5) * 50; g.lineTo(x, y); } g.stroke(); }
    g.restore();
  }
  g.fillStyle = '#54342b'; for (const x of [0, half, w]) for (const y of [0, half, w]) { g.beginPath(); g.moveTo(x - 32, y); g.lineTo(x, y - 32); g.lineTo(x + 32, y); g.lineTo(x, y + 32); g.fill(); }
  g.strokeStyle = 'rgba(60,46,34,.4)'; g.lineWidth = 1.5; for (const v of [0, half]) { g.beginPath(); g.moveTo(v, 0); g.lineTo(v, w); g.moveTo(0, v); g.lineTo(w, v); g.stroke(); }
}); }
/** A square of the ceiling: a sunk panel with a gilt rose. */
function coffer() { return sheet(256, 256, (g, w) => {
  g.fillStyle = '#e6dcc4'; g.fillRect(0, 0, w, w);
  for (const [d, color] of [[18, '#b99a55'], [24, '#cfc3a6'], [38, '#a8997a'], [44, '#8f9fa3']]) { g.fillStyle = color; g.fillRect(d, d, w - 2 * d, w - 2 * d); }
  g.translate(w / 2, w / 2); g.fillStyle = '#c4a257';
  for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, 27, 11, 22, 0, 0, 7); g.fill(); }
  g.fillStyle = '#e8cf8c'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill();
}); }
/** Lamplight on a wall, strongest in the middle. */
const pool = () => sheet(128, 128, (g, w) => {
  const l = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); l.addColorStop(0, 'rgba(255,226,176,.5)'); l.addColorStop(.55, 'rgba(255,214,156,.2)'); l.addColorStop(1, 'rgba(255,205,140,0)');
  g.fillStyle = l; g.fillRect(0, 0, w, w);
});
/** The text in lines no wider than `width`, in the font that `g` has now. */
function wrap(g, text, width) {
  const rows = [];
  for (const word of text.split(' ')) { const last = rows.at(-1); if (last && g.measureText(last + ' ' + word).width < width) rows[rows.length - 1] = last + ' ' + word; else rows.push(word); }
  return rows;
}
/** The card beside a painting. */
export function label({ title, artist, date }) { return sheet(384, 200, (g, w, h) => {
  g.fillStyle = '#f4efe3'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2520'; g.textBaseline = 'top';
  g.font = '700 32px Jost, system-ui, sans-serif'; const rows = wrap(g, title, w - 44);
  rows.slice(0, 3).forEach((t, i) => g.fillText(t, 22, 20 + i * 36));
  g.font = '500 25px Jost, system-ui, sans-serif'; const y = 32 + rows.length * 36; g.fillText(artist.replace(/ \(.*/, ''), 22, y, w - 44); g.fillStyle = '#6d6154'; g.fillText(date, 22, y + 32);
}); }
/** The name of a room, for the wall over its doors. */
export const title = text => sheet(768, 96, (g, w, h) => {
  g.fillStyle = '#d9cdb2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a4864a'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#4a3a28'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 46px Jost, system-ui, sans-serif'; g.fillText(text.toUpperCase(), w / 2, h / 2 + 3, w - 60);
});
/** An arch with a grating, and behind it lawn, pines and sky. */
export const park = () => sheet(256, 512, (g, w, h) => {
  g.fillStyle = '#dcd3bf'; g.fillRect(0, 0, w, h); const edge = (r, color) => { g.beginPath(); g.moveTo(w / 2 - r, h); g.lineTo(w / 2 - r, r + 14); g.arc(w / 2, 128 + 4, r, Math.PI, 0); g.lineTo(w / 2 + r, h); g.fillStyle = color; g.fill(); };
  edge(122, '#efe8d8'); edge(108, '#a9cdea'); g.save(); g.clip();
  const roll = dice(31), sky = g.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, '#7fb2de'); sky.addColorStop(1, '#dbe9ef'); g.fillStyle = sky; g.fillRect(0, 0, w, 340);
  for (let i = 0; i < 16; i++) { const x = roll() * w, r = 22 + roll() * 26; g.fillStyle = roll() < .5 ? '#4f6b3c' : '#3f5a35'; g.beginPath(); g.ellipse(x, 285 + roll() * 40, r, r * .55, 0, 0, 7); g.fill(); }
  g.fillStyle = '#7f9a52'; g.fillRect(0, 335, w, h); g.fillStyle = '#d3c6a6'; g.fillRect(w * .38, 335, w * .24, h);
  g.fillStyle = '#3b352c'; for (let x = 8; x < w; x += 15) g.fillRect(x, 0, 2.5, h); for (const y of [150, 300, 440]) g.fillRect(0, y, w, 3); g.restore();
});
/** The materials of a museum. `walls`: one for each room. */
export function materials(rooms) {
  const M = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...more });
  return {
    walls: rooms.map(r => M('#fff', { map: cloth(r.walls, r.pattern), roughness: .92 })),
    floor: M('#fff', { map: marble(), roughness: .5 }), ceiling: M('#fff', { map: coffer(), roughness: .95 }), vault: new THREE.MeshBasicMaterial({ color: '#cfc3a6' }),
    stone: M('#d8cdb4'), gilt: M('#b98d3c', { roughness: .42, metalness: .25 }), seat: M('#4b2b22', { roughness: .9 }),
    pool: new THREE.MeshBasicMaterial({ map: pool(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  };
}

/* Barcelona's two pavements: the flowered tile of its streets and the small pale pavers of the Parc de les Glòries. */
import { canvas, hash, IMG } from '../../../src/shared/util.js';
import { speckle } from '../../../src/buildings/textures.js';
/** The flower of Barcelona: four round petals and a ring, twenty centimetres a side. */
export function panot() {
  return speckle(1024, '#6f6d68', 7, 5, (g, s) => { const n = 8, u = s / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.save(); g.translate((x + .5) * u, (y + .5) * u); const l = 55 + hash(x, y) * 8, tau = Math.PI * 2, b = u / 2 - 2; g.fillStyle = `hsl(40,4%,${l}%)`; g.fillRect(-b, -b, b * 2, b * 2);
    // pressed into the cement: a round field, four petals that meet, a button in the middle
    const flower = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let a = 0; a < 4; a++) { const t = a * Math.PI / 2, X = Math.cos(t) * u * .215, Y = Math.sin(t) * u * .215; g.moveTo(X + u * .19, Y); g.arc(X, Y, u * .19, 0, tau); } g.stroke(); g.beginPath(); g.arc(0, 0, u * .075, 0, tau); g.stroke(); }; g.translate(1.5, 1.5); flower('rgba(235,232,224,.4)', 5); g.translate(-1.5, -1.5); flower('rgba(66,63,58,.6)', 5); g.fillStyle = `hsl(40,4%,${l}%)`; g.beginPath(); g.arc(0, 0, u * .055, 0, tau); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .7; g.drawImage(IMG.concrete, 0, 0, s, s); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }); }
/** The Parc de les Glòries: small pale pavers in courses, a dark one here and there. Two metres to a tile. */
export function pavers() {
  const n = 1024, c = canvas(n), g = c.getContext('2d'), h = n / 16, w = n / 8;
  g.fillStyle = '#8f887d'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) {
    const dark = hash(i, j, 61) < .055, v = dark ? 104 + hash(i, j, 62) * 22 : 178 + hash(i, j, 63) * 20, x = i * w + (j % 2) * w / 2;
    g.fillStyle = `rgb(${v | 0},${v * .965 | 0},${v * .915 | 0})`;
    for (const o of [0, -n]) g.fillRect(x + o + 1.5, j * h + 1.5, w - 3, h - 3);
  }
  return c;
}

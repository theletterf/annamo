/* Walls, ceilings and floors laid in pieces of a given size: tiles, slabs of stone, metal sheets. A surface is
   [kind, color, joint, width, height], the size of a piece in cm. All drawn here. */
import { hash } from '../shared/util.js';
import { cloud, grain, picture } from './signs.js';
import { shade } from './tones.js';
const TINT = { stone: .07, granite: .07, tile: .05, brick: .14, concrete: .025, terrazzo: .02 }, GRAIN = { stone: 1, granite: 1.4, terrazzo: 1.8, concrete: 1, brick: .8 };
/** How many whole pieces of `cm` fill `metres`, at least one. */
const count = (cm, metres) => cm ? Math.max(1, Math.round(metres * 100 / cm)) : 1;
/** Fills a rectangle of the picture, px by py dots to the metre, with whole pieces from its top left corner. */
function lay(g, [kind, color, joint, w, h], x, y, W, H, px, py) {
  const cols = count(w, W / px), rows = w ? Math.max(1, Math.ceil(H / py * 100 / h - .3)) : 1, a = W / cols, b = rows > 1 ? h * py / 100 : H, tint = TINT[kind] ?? .015, bond = kind === 'brick' ? .5 : 0;
  g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.fillStyle = color; g.fillRect(x, y, W, H);
  if (w) for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) { g.fillStyle = shade(color, 1 - tint + 2 * tint * hash((i + cols) % cols, j, 81)); g.fillRect(x + (i + bond * (j & 1)) * a, y + H - (j + 1) * b, a + 1, b + 1); }
  const n = GRAIN[kind] ?? .15; grain(g, x + W, y + H, Math.round(W * H / 90 * n), '#00000020', '#ffffff24', 82); if (kind === 'concrete' || kind === 'stone') cloud(g, x + W, y + H, 16, '#0000000c', 83);
  if (kind === 'metal' || kind === 'enamel' || kind === 'glass') { const q = g.createLinearGradient(0, y, 0, y + H); q.addColorStop(0, '#ffffff30'); q.addColorStop(.45, '#ffffff00'); q.addColorStop(1, '#00000026'); g.fillStyle = q; g.fillRect(x, y, W, H); }
  if (w) { // joints, no thinner than a dot
    const t = Math.max(1, Math.min(4, (w < 12 ? .003 : .006) * px)), s = Math.max(1, t * py / px); g.fillStyle = joint ?? shade(color, .72);
    for (let j = 0; j < rows; j++) { const v = y + H - (j + 1) * b; g.fillRect(x, v, W, s); for (let i = 0; i < cols; i++) g.fillRect(x + (i + bond * (j & 1)) * a, v, t, b); }
  }
  g.restore();
}
/** A wall `wide` metres long and `high` tall from strips [from, to, ...surface], a later one over an earlier one. */
export const wall = (strips, wide, high) => picture(1024, 512, (g, w, h) => {
  const px = w / wide, py = h / high; g.fillStyle = strips[0][3]; g.fillRect(0, 0, w, h);
  for (const [from, to, ...s] of strips) { const top = Math.min(to, high), y = h - top * py; lay(g, s, 0, y, w, (top - from) * py, px, py); }
  const q = g.createLinearGradient(0, h * .88, 0, h); q.addColorStop(0, '#00000000'); q.addColorStop(1, '#00000038'); g.fillStyle = q; g.fillRect(0, h * .88, w, h * .12);
});
/** How large a picture of whole pieces is, so that it repeats: about `about` metres each way. */
export const field = ([, , , w, h], about) => w ? [w, h].map(c => count(c, about) * c / 100) : [about, about];
/** A picture of such a field. It repeats on all sides. */
export const paved = (s, about) => { const [W, H] = field(s, about); return picture(1024, 1024, (g, w, h) => lay(g, s, 0, 0, w, h, w / W, h / H)); };

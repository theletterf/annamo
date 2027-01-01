import { THREE, canvas } from '../shared/util.js';
/* What a place below ground is made of, painted here: tuff with the marks of picks, the shelves for the dead in the galleries, earth underfoot.
   Where a wall is only supposed it is smooth and pale, so that nobody takes it for the real one. */
export const WALL = { long: 4.4, high: 2 }; // metres one picture of wall covers
const DOTS = 512;
/** Chance that falls the same way every time. */
const dice = seed => () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;

/** Speckled rock. */
function rock(g, w, h, base, roll, marks) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  const wrap = (x, y, draw) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(x + dx, y + dy); draw(); g.restore(); } };
  for (let i = 0; i < 90; i++) { const r = 20 + roll() * 70, light = roll() < .5, a = roll() * .07; wrap(roll() * w, roll() * h, () => { g.fillStyle = light ? `rgba(255,226,180,${a})` : `rgba(40,20,8,${a * 1.4})`; g.beginPath(); g.ellipse(0, 0, r, r * .6, 0, 0, 7); g.fill(); }); }
  for (let i = 0; i < 2600; i++) { const s = .6 + roll() * 2.2; g.fillStyle = roll() < .55 ? `rgba(35,20,10,${.1 + roll() * .25})` : `rgba(255,232,196,${.06 + roll() * .2})`; g.fillRect(roll() * w, roll() * h, s, s); }
  g.lineCap = 'round';
  for (let i = 0; i < marks; i++) { const l = 10 + roll() * 26, a = .9 + roll() * .5; wrap(roll() * w, roll() * h, () => { g.rotate(a); g.lineWidth = 1.5 + roll(); g.strokeStyle = 'rgba(36,20,10,.28)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); g.strokeStyle = 'rgba(255,228,188,.16)'; g.beginPath(); g.moveTo(0, 2); g.lineTo(l, 2); g.stroke(); }); }
}
/** Shelves cut into the wall: most stand open, some are still closed with bricks and mortar. */
function shelves(g, w, h, roll) {
  const m = w / WALL.long, tall = .4 * m;
  for (const y of [.22, .82, 1.42]) for (const x of [.18, 2.38]) {
    const l = (1.55 + roll() * .25) * m, X = x * m + roll() * .1 * m, Y = y * h / WALL.high;
    if (roll() < .3) {
      g.fillStyle = '#8d5a3f'; g.fillRect(X, Y, l, tall);
      for (let r = 0; r * .1 < .4; r++) for (let c = -1; c * .3 < l / m; c++) { g.fillStyle = `rgba(${60 + roll() * 60},${30 + roll() * 30},20,.35)`; const a = Math.max(X, X + (c * .3 + r % 2 * .15) * m), b = Math.min(X + l, a + .28 * m); if (b > a) g.fillRect(a, Y + r * .1 * m, b - a, .085 * m); }
      g.strokeStyle = '#cbbda2'; g.lineWidth = 4; g.strokeRect(X, Y, l, tall); continue;
    }
    const deep = g.createLinearGradient(0, Y, 0, Y + tall); deep.addColorStop(0, '#0a0503'); deep.addColorStop(.72, '#1c110a'); deep.addColorStop(1, '#4b3423');
    g.fillStyle = deep; g.beginPath(); g.roundRect(X, Y, l, tall, 9); g.fill();
    g.strokeStyle = 'rgba(255,224,180,.3)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X + 6, Y + tall + 1); g.lineTo(X + l - 6, Y + tall + 1); g.stroke();
  }
}
/** Roman brick: long thin courses in thick mortar. */
function bricks(g, w, h, roll) {
  g.fillStyle = '#a8977f'; g.fillRect(0, 0, w, h);
  const rows = 32, tall = h / rows, long = w / 8;
  for (let r = 0; r < rows; r++) for (let c = -1; c < 8; c++) {
    const x = (c + r % 2 * .5) * long, tone = roll();
    g.fillStyle = `rgb(${128 + tone * 40 | 0},${88 + tone * 32 | 0},${66 + tone * 26 | 0})`;
    for (const dx of c < 0 ? [0, w] : [0]) g.fillRect(x + dx + 1.5, r * tall + 2, long - 3, tall - 4.5);
  }
  for (let i = 0; i < 1800; i++) { const s = .6 + roll() * 2; g.fillStyle = `rgba(40,24,14,${.08 + roll() * .2})`; g.fillRect(roll() * w, roll() * h, s, s); }
}
function picture(w, h, draw) {
  const c = canvas(w, h); draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** A material for each kind of wall (cave.js), for the roof and for the floors. */
export function surfaces(look) {
  const roll = dice(41), stone = (map, more) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughness: .97, metalness: 0, side: THREE.DoubleSide, ...more });
  const high = Math.round(DOTS * 2 * WALL.high / WALL.long), gallery = picture(DOTS * 2, high, (g, w, h) => { rock(g, w, h, '#8a6b4c', roll, 260); shelves(g, w, h, roll); });
  const bare = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#8a6b4c', roll, 220)), smooth = picture(64, 64, (g, w, h) => { g.fillStyle = '#b9bab6'; g.fillRect(0, 0, w, h); }), earth = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#6b5540', roll, 0));
  const plain = stone(smooth, { bumpMap: null, roughness: .8 });
  if (look === 'brick') {
    const wall = picture(DOTS * 2, high, (g, w, h) => bricks(g, w, h, roll)), vault = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#94856f', roll, 0));
    return { walls: [stone(wall), plain, stone(wall)], roof: stone(vault), floors: [stone(earth), plain] };
  }
  return { walls: [stone(gallery), plain, stone(bare)], roof: stone(bare), floors: [stone(earth), plain] };
}

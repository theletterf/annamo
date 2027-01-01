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
/** An edge as a pick leaves it and as it crumbles: round the box, a few centimetres in and out. */
function ragged(g, x, y, l, t, m, roll) {
  const p = [], rough = () => (roll() - .5) * .055 * m, n = Math.max(6, Math.round(l / m / .16));
  for (let i = 1; i < n; i++) p.push([x + l * i / n, y + rough() * .7]);
  p.push([x + l - .02 * m, y + .09 * m], [x + l + rough(), y + t * .5], [x + l - .03 * m, y + t - .05 * m]);
  for (let i = n - 1; i > 0; i--) p.push([x + l * i / n, y + t + rough() * 1.3]);
  p.push([x + .03 * m, y + t - .05 * m], [x + rough(), y + t * .5], [x + .02 * m, y + .09 * m]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.beginPath(); g.moveTo(...mid(p.at(-1), p[0]));
  p.forEach((q, k) => g.quadraticCurveTo(...q, ...mid(q, p[(k + 1) % p.length])));
  g.closePath();
}
/** What still closes a shelf: bricks in thick mortar, some of them gone. */
function closure(g, X, Y, l, tall, m, roll) {
  g.fillStyle = '#9c8a70'; g.fillRect(X - 9, Y - 9, l + 18, tall + 18);
  for (let r = 0; r < 4; r++) for (let c = -1; c * .3 * m < l; c++) {
    const a = Math.max(X, X + (c * .3 + r % 2 * .15) * m), b = Math.min(X + l, X + (c * .3 + r % 2 * .15 + .28) * m), tone = roll();
    g.fillStyle = tone < .1 ? '#150b06' : `rgb(${112 + tone * 44 | 0},${70 + tone * 30 | 0},${48 + tone * 22 | 0})`;
    if (b > a) g.fillRect(a, Y + r * tall / 4 + roll() * 2, b - a, tall / 4 - 4);
  }
}
/** Shelves cut into the wall, one close above the other as in photographs of Domitilla and San Callisto: most stand open with crumbled edges, some are still closed. */
function shelves(g, w, h, roll) {
  const m = w / WALL.long, v = h / WALL.high;
  for (const x of [.14, 2.36]) for (const y of [.12, .6, 1.08, 1.54]) {
    const l = (1.5 + roll() * .4) * m, X = (x + roll() * .12) * m, Y = (y + roll() * .05) * v, tall = (.29 + roll() * .07) * v;
    g.save(); ragged(g, X, Y, l, tall, m, roll);
    g.strokeStyle = 'rgba(38,21,11,.4)'; g.lineWidth = 9; g.stroke(); // the worn rim
    g.clip();
    if (roll() < .2) closure(g, X, Y, l, tall, m, roll);
    else {
      const deep = g.createLinearGradient(0, Y, 0, Y + tall); deep.addColorStop(0, '#070302'); deep.addColorStop(.62, '#150c07'); deep.addColorStop(.8, '#3a281a'); deep.addColorStop(1, '#7a5d41');
      g.fillStyle = deep; g.fillRect(X - 20, Y - 20, l + 40, tall + 40);
      for (let i = 0; i < 26; i++) { const s = 2 + roll() * 7; g.fillStyle = `rgba(${120 + roll() * 60 | 0},95,66,${.2 + roll() * .35})`; g.beginPath(); g.ellipse(X + roll() * l, Y + tall - roll() * 9, s, s * .5, 0, 0, 7); g.fill(); } // rubble on the shelf
    }
    g.restore();
    g.strokeStyle = 'rgba(255,224,180,.22)'; g.lineWidth = 3; g.beginPath(); // light on the ledge
    for (let i = 0; i <= 12; i++) g.lineTo(X + 10 + (l - 20) * i / 12, Y + tall + 5 + roll() * 4);
    g.stroke();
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
/** Stone that a lamp held close does not burn white: nearer than half a metre the light grows no more. */
function soft(material) {
  const lights = THREE.ShaderChunk.lights_pars_begin.replace('pow( lightDistance, decayExponent ), 0.01', 'pow( lightDistance, decayExponent ), 0.45');
  material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_pars_begin>', lights); };
  material.customProgramCacheKey = () => 'below'; return material;
}
/** A material for each kind of wall (cave.js), for the roof and for the floors. */
export function surfaces(look) {
  const roll = dice(41), stone = (map, more) => soft(new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughness: .97, metalness: 0, side: THREE.DoubleSide, ...more }));
  const high = Math.round(DOTS * 2 * WALL.high / WALL.long), gallery = picture(DOTS * 2, high, (g, w, h) => { rock(g, w, h, '#8a6b4c', roll, 260); shelves(g, w, h, roll); });
  const bare = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#8a6b4c', roll, 220)), smooth = picture(64, 64, (g, w, h) => { g.fillStyle = '#93948e'; g.fillRect(0, 0, w, h); }), earth = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#6b5540', roll, 0));
  const plain = stone(smooth, { bumpMap: null, roughness: .8 });
  if (look === 'brick') {
    const wall = picture(DOTS * 2, high, (g, w, h) => bricks(g, w, h, roll)), vault = picture(DOTS, DOTS, (g, w, h) => rock(g, w, h, '#94856f', roll, 0));
    return { walls: [stone(wall), plain, stone(wall)], roof: stone(vault), floors: [stone(earth), plain] };
  }
  return { walls: [stone(gallery), plain, stone(bare)], roof: stone(bare), floors: [stone(earth), plain] };
}

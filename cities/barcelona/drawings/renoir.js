import { THREE, Sheet, GLASS, box, drum, front } from '../../../src/landmarks/kit.js';
import { once, sides } from '../../../src/landmarks/shapes.js';
import { H } from '../../../src/shared/land.js';
/* The Renoir Floridablanca cinema, Carrer de Floridablanca 135, drawn after street photographs: a tall blank front of pale stone with a row
   of windows under the roof, the name in metal letters, and under it a deep porch with blue columns: the ticket office on the left, the
   glazed lobby, a side door. The map has the whole plot at one floor, so the heights are read off the photographs. The films on the
   posters are made up. Outline from the map. */
const A = [143.3, 30.9], B = [125.5, 48.7], F = front(...A, ...B), W = F.w, TOP = 15.6, PORCH = 4.1, DEEP = 1.3, L = .75, R = W - 2.4, BACK = 9;
const STONE = '#d6cfc0', GREY = '#b9b8b2', NAVY = '#161b2e', BLUE = '#26366b', FRAME = '#20232a', STEEL = '#b4b2ab', METAL = '#8d8a82';
const COLUMNS = [7.7, 14.6, 20.4], POSTERS = [[8.4, 0], [9.4, 4], [12.3, 2], [13.3, 3], [15.2, 2], [16.2, 3], [19, 1]], WINDOWS = [[2.4, 2], [4.6, 2], [9.3, 2], [12.6, 1], [16.2, 2], [20.1, 2]];
/** Metal letters standing off the stone, with the blue light behind them. */
const name = (s, word, x, y, size, wide) => { const font = '700 1px Georgia, serif'; s.text(word, x + .07, y - .08, size, 'rgba(45,45,60,.55)', font, wide).text(word, x + .025, y - .03, size, '#6a6fb4', font, wide).text(word, x - .012, y + .016, size, '#e4e1d8', font, wide).text(word, x, y, size, METAL, font, wide); };
const wall = once(() => {
  const s = new Sheet(W, TOP, 81).stone(STONE, 1.2, .6, 'rgba(70,60,40,.3)', 0, 0, W, TOP, .05).stains(22, .04);
  name(s, 'RENOIR', 3.25, 5.35, 1.75, 4.9); name(s, 'FLORIDABLANCA', 9.4, 5.2, .95, 6.2);
  // the row of windows high up
  for (const [x, n] of WINDOWS) for (let i = 0; i < n; i++) s.r(x + i * .95 - .05, 12.55, .98, 1.75, STEEL).r(x + i * .95, 12.6, .88, 1.65, GLASS).r(x + i * .95, 13.7, .88, .05, FRAME).r(x + i * .95 - .1, 12.48, 1.08, .09, '#8f8a7d');
  // the far end is rendered grey, with a tall window
  s.r(R, PORCH, W - R, TOP - PORCH, GREY).r(R, PORCH, .06, TOP - PORCH, '#8f8c84').r(R + .45, 5.1, 1.3, 3.3, FRAME).r(R + .52, 5.17, 1.16, 3.16, GLASS).r(R + 1.07, 5.17, .05, 3.16, FRAME);
  // the fire alarms by the left corner
  return s.r(.15, 4.15, .52, .34, '#c0302a').r(.24, 4.25, .34, .06, '#5c1714').r(.24, 3.4, .36, .42, '#e4e4e2').shape([[.3, 3.45], [.42, 3.72], [.54, 3.45]], '#2c4a9a');
});
/** A poster in its case, for a film that does not exist. */
const poster = (s, x, k) => {
  const [sky, ground, ink, title] = [['#d98a4e', '#3b2b3a', '#fff3da', 'LA MAREA BAIXA'], ['#5c8a96', '#1d2b33', '#f4efe2', 'EL ÚLTIMO TRANVÍA'], ['#c9b48a', '#6b2f2a', '#fdf6e6', 'LES ORENETES'], ['#2d3a5e', '#11131f', '#f1c75b', 'NIT DE FANALS'], ['#8a9c6a', '#2f3a26', '#fbf4df', 'UN AGOSTO EN SANTS']][k % 5];
  s.r(x - .04, .58, .93, 1.94, STEEL).r(x, .62, .85, 1.86, sky).r(x, .62, .85, .75, ground);
  if (k % 2) s.disc(x + .6, 2.08, .17, ink).shape([[x, 1.37], [x + .32, 1.82], [x + .55, 1.54], [x + .85, 1.9], [x + .85, 1.37]], ground);
  else s.disc(x + .3, 1.82, .15, ground).fill(x + .1, 1.2, .42, .5, 'round', ground).disc(x + .61, 1.7, .11, ground).fill(x + .47, 1.2, .3, .4, 'round', ground);
  s.text(title, x + .425, 1.02, .14, ink, '700 1px Helvetica, sans-serif', .76).r(x + .12, .84, .61, .025, ink).r(x + .2, .75, .45, .02, ink);
};
const glazing = (s, x0, x1, y0 = .1, y1 = 3.6, every = 1.05) => { s.r(x0, 0, x1 - x0, 3.7, FRAME).r(x0 + .06, y0, x1 - x0 - .12, y1 - y0, GLASS); const n = Math.max(1, Math.round((x1 - x0) / every)); if (y0 < .2) foyer(s, x0 + .06, x1 - .06); for (let i = 0; i <= n; i++) s.r(x0 + i * (x1 - x0) / n - .03, 0, .06, 3.7, FRAME); s.r(x0, 2.6, x1 - x0, .06, FRAME); };
/** The lit foyer seen through the doors: a cream wall, lamps in the ceiling, the bar and a few people waiting. */
const foyer = (s, x0, x1) => {
  s.r(x0, 0, x1 - x0, 3.6, '#b98f55').r(x0, 2.85, x1 - x0, .75, '#7d5c3a').r(x0, 0, x1 - x0, .45, '#4c3a2c').r(x0, 1.9, x1 - x0, .6, '#d9b878');
  for (let x = x0 + .45; x < x1 - .2; x += .9) s.disc(x, 3.2, .09, '#fff3d0');
  s.r(x0 + .5, .45, 1.5, .85, '#5a2f28').r(x0 + .45, 1.3, 1.6, .09, '#e8d3a4');
  for (const [d, c] of [[2.6, '#3b3440'], [3.15, '#5b4636'], [4.3, '#2f3c48']]) if (x0 + d < x1 - .3) s.fill(x0 + d - .22, .2, .44, 1.25, 'round', c).disc(x0 + d, 1.6, .14, c);
};
const porch = once(() => {
  const s = new Sheet(W, PORCH, 81).r(0, 0, W, PORCH, NAVY);
  // the ticket office: windows over a dark counter, the week's sheets in rows above
  glazing(s, L, 7.4, 1.1, 3.6, 1.1); s.r(L, 0, 7.4 - L, 1.05, '#111217').r(L, 1.03, 7.4 - L, .1, STEEL);
  for (let i = 0; i < 30; i++) s.r(2.7 + (i % 10) * .4, 2.0 + Math.floor(i / 10) * .42, .3, .34, ['#e8e6df', '#cfe0ef', '#efe3c4'][i % 3]).r(2.74 + (i % 10) * .4, 2.22 + Math.floor(i / 10) * .42, .22, .03, '#4a4d55');
  s.r(2.9, 1.55, 3.4, .3, '#0d0f16').text('TAQUILLA · ENTRADES', 4.6, 1.7, .18, '#f2f2ee', '600 1px Helvetica, sans-serif', 3.2);
  // the lobby: doors in the middle, posters in cases on both sides
  glazing(s, 8.1, 14.2, .1, 3.6, 1.2);
  for (const [x, k] of POSTERS) poster(s, x, k);
  for (const x of [11.0, 11.4]) s.r(x, .95, .05, .6, STEEL);
  s.r(10.55, 2.72, 1.35, .34, '#0d0f16').text('CINEMES', 11.22, 2.89, .24, '#f2f2ee', '700 1px Helvetica, sans-serif', 1.2);
  glazing(s, 15.0, 20.0, .1, 3.6, 1.2);
  // the side door under its rolled shutter
  s.r(20.9, 0, R - 20.9, 2.9, '#07080b').r(20.9, 2.9, R - 20.9, .75, '#6f737a'); for (let y = 2.98; y < 3.6; y += .1) s.r(20.9, y, R - 20.9, .025, '#4c5057');
  // the porch is lit all day: a little of the painting shines by itself, the foyer most of all
  const glow = new Sheet(W, PORCH, 81).r(0, 0, W, PORCH, '#000'), FOYERS = [[8.16, 14.14], [15.06, 19.94]];
  for (const [a, b] of FOYERS) { foyer(glow, a, b); const n = Math.round((b - a) / 1.2); for (let i = 0; i <= n; i++) glow.r(a + i * (b - a) / n - .04, 0, .08, 3.6, '#000'); glow.r(a, 2.6, b - a, .07, '#000'); }
  for (const [x, k] of POSTERS) { poster(glow, x, k); glow.r(x - .04, .58, .93, 1.94, 'rgba(0,0,0,.45)'); }
  glow.r(10.55, 2.72, 1.35, .34, '#000').text('CINEMES', 11.22, 2.89, .24, '#fff', '700 1px Helvetica, sans-serif', 1.2);
  const lit = new THREE.CanvasTexture(glow.c); lit.colorSpace = THREE.SRGBColorSpace;
  s.mat({ emissive: 0xffffff, emissiveMap: lit, emissiveIntensity: .4 });
  return s;
});
const plaster = once(() => new Sheet(6, 6, 40).r(0, 0, 6, 6, '#cbbfae').stains(10, .05));
/** The stone front stands on the street line, the porch set back behind its opening; behind it a tall block, then the low hall. */
export function renoir(w, units) {
  const out = H(F.x + Math.sin(F.yaw) * 3, F.z + Math.cos(F.yaw) * 3), up = out - w.base, x = X => X - W / 2;
  const face = (x0, x1, y0, y1) => w.hang(F, wall(), x(x0), x(x1), up + y0, up + y1, .02, [x0 / W, y0 / TOP, x1 / W, y1 / TOP]);
  face(0, W, PORCH, TOP); face(0, L, 0, PORCH); face(R, W, 0, PORCH); face(0, W, -3, 0);
  w.hang(F, porch(), x(L), x(R), up, up + PORCH, -DEEP, [L / W, 0, R / W, 1]);
  const mid = x((L + R) / 2), P = [box(R - L, .1, DEEP, mid, PORCH + .05, -DEEP / 2, '#8b8e93'), box(R - L, .08, DEEP, mid, .04, -DEEP / 2, '#55575c'), box(R - L, .42, .1, mid, PORCH - .21, -.07, NAVY),
    box(W + .1, .16, .3, 0, TOP + .08, -.09, '#bcb5a6')];
  for (const e of [L, R]) P.push(box(.06, PORCH, DEEP, x(e), PORCH / 2, -DEEP / 2, STONE));
  for (const c of COLUMNS) P.push(drum(.36, .36, PORCH, x(c), 0, -.45, BLUE, 16), drum(.4, .4, .14, x(c), 0, -.45, '#3a3d44', 16));
  P.push(box(.09, PORCH, .09, x(2.5), PORCH / 2, -.4, FRAME)); // the thin post before the ticket office
  for (const c of [2.9, 10.1, 15.4]) P.push(box(.3, .22, .35, x(c), 11.9, .17, '#3b3d40')); // floodlights under the windows
  w.put(F, P, up);
  const along = f => Math.abs((f.x - F.x) * Math.sin(F.yaw) + (f.z - F.z) * Math.cos(F.yaw)) < .6 && Math.cos(f.yaw - F.yaw) > .9;
  const sheet = (f, y0, y1) => w.hang(f, plaster(), -f.w / 2, f.w / 2, y0, y1, 0, [0, y0 / 6, Math.max(1, Math.round(f.w / 6)), y1 / 6]);
  let low = 0;
  for (const u of units) {
    const h = u.h + u.base - w.base;
    for (const f of sides(u.ring)) if (!along(f)) sheet(f, -3, h);
    w.cap(u.ring, h - .05, '#8d8a83', u.holes); low = Math.max(low, h);
  }
  const back = ([px, pz]) => [px - Math.sin(F.yaw) * BACK, pz - Math.cos(F.yaw) * BACK], tall = [A, B, back(B), back(A)];
  for (const f of sides(tall)) if (!along(f)) sheet(f, low - .05, up + TOP);
  w.cap(tall, up + TOP - .05, '#8d8a83');
}

import * as FACTS from '#city/facts';
import { canvas } from '../shared/util.js';
import { TILE } from '../shared/land.js';
import { arrow, dot, metroMark, pinMark, short, wayLine } from './mapMarks.js';
import { drawPast } from './pastMap.js';
import { nearestAlong } from '../shared/line.js';
import { seaward } from '../shared/coast.js';
export { bigMap } from './bigMap.js';
const $ = s => document.querySelector(s);
export const MS = 1.5;
/** One tile of the little map. */
const LANE = { t: '#f1c15c66', o: '#f1c15c', b: '#eeb545', m: '#dcd3bd' };
/** The Rondas on the map: yellow as on paper, and pale where they run through a tunnel. */
function drawDecks(g, deck, kinds) { if (!deck) return; const v = deck.v, s = MS * .01; for (const k of kinds) { g.beginPath(); for (const [a, b, c, q] of deck.tri) if (q === k) { g.moveTo(v[a] * s, v[a + 1] * s); g.lineTo(v[b] * s, v[b + 1] * s); g.lineTo(v[c] * s, v[c + 1] * s); g.closePath(); } g.fillStyle = LANE[k]; g.fill(); if (k !== 't') { g.lineWidth = .4; g.strokeStyle = LANE[k]; g.stroke(); } } }
// Past COAST.east an empty square is sea, but not north of where the coast ends: there lies the next town. Where the coast looks elsewhere, `away` says where the sea is.
const COAST = FACTS.COAST, NORTH = COAST && Math.min(...COAST.line.map(p => p[1])) - 400;
const atSea = (ox, oz) => COAST && (COAST.away ? [0, TILE].some(a => [0, TILE].some(b => seaward(ox + a, oz + b))) : ox > COAST.east && oz > NORTH);
export function drawTile(W, ox, oz, deck) { const s = MS, c = canvas(TILE * s), g = c.getContext('2d'), P = r => { g.beginPath(); for (let i = 0; i < r.length; i += 2) g.lineTo(r[i] * s, r[i + 1] * s); }, F = (r, f) => { P(r); g.closePath(); g.fillStyle = f; g.fill(); }; if (W.floor) { g.fillStyle = W.pond.some(([, y]) => y < 10) || atSea(ox, oz) ? '#8fc0cf' : '#e9e4d8'; g.fillRect(0, 0, c.width, c.height); W.floor.forEach(p => F(p[0], '#fbf8f1')); } else { g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, c.width, c.height); } W.raised.forEach(p => { F(p[0], '#e7e1d5'); p.slice(1).forEach(h => F(h, '#fbf8f1')); }); W.green.forEach(([k, p]) => F(p[0], ['pitch', 'court', 'hard', 'padel', 'playground'].includes(k) ? '#e3c7a6' : ['pavers', 'smooth', 'band'].includes(k) ? '#eae4d9' : k.startsWith('setts') ? '#f1ebdf' : k.startsWith('rubber') ? '#e3c7a6' : ['sand', 'beach', 'gravel', 'earth'].includes(k) ? '#f0dfb4' : '#b9cf9b')); W.pond.forEach(([p]) => F(p[0], '#8fc0cf')); drawDecks(g, deck, 'mo'); W.units.forEach(u => F(u.rings[0], '#cdb9a0')); drawDecks(g, deck, 'tb'); g.lineWidth = 1.3 * s; g.strokeStyle = '#3c8f5a'; g.setLineDash([4 * s, 2.5 * s]); W.cycle.forEach(l => { P(l); g.stroke(); }); g.setLineDash([]);
  const done = {}; g.fillStyle = '#5a5148'; g.font = `600 ${8.5 * s}px Jost, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [n, L] of W.names) for (const p of L) for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz); if (l < 70 || done[n]) continue; done[n] = 1; let a = Math.atan2(dz, dx); if (Math.abs(a) > Math.PI / 2) a += Math.PI; g.save(); g.translate((p[i] + p[i + 2]) / 2 * s, (p[i + 1] + p[i + 3]) / 2 * s); g.rotate(a); g.lineWidth = 3 * s; g.strokeStyle = '#fbf8f1'; g.strokeText(short(n), 0, 0); g.fillText(short(n), 0, 0); g.restore(); } return c; }
/** The road of the Rondas, or the tunnel, at a height of its own. */
function roadAt(tiles, x, z, y) {
  let best = 9, name = '';
  for (const t of tiles.ready) { if (!t.deck || tiles.far(t.i, t.j, x, z) > 200) continue; const X = x - t.ox, Z = z - t.oz; // these roads reach far into the next square
    for (const e of t.W.edges) { const p = e[5], ys = e[8]; if (!ys || !e[4]) continue;
      for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], k = nearestAlong(X, Z, p[i], p[i + 1], dx, dz), d = Math.hypot(X - p[i] - dx * k, Z - p[i + 1] - dz * k); if (d < best && Math.abs(ys[i / 2] + (ys[i / 2 + 1] - ys[i / 2]) * k - y) < 2.5) { best = d; name = e[4]; } } } }
  return name;
}
/** The street under the wheels. */
export function streetFinder(tiles) { return (x, z, y = null) => { const own = y === null ? '' : roadAt(tiles, x, z, y); if (own) return own; let b = 26, w = ''; for (const t of tiles.ready) { if (tiles.far(t.i, t.j, x, z) > 26) continue; const X = x - t.ox, Z = z - t.oz; for (const [n, L] of t.W.names) for (const p of L) for (let i = 0; i + 3 < p.length; i += 2) { const a = p[i], c = p[i + 1], dx = p[i + 2] - a, dz = p[i + 3] - c, k = nearestAlong(X, Z, a, c, dx, dz), q = Math.hypot(X - a - dx * k, Z - c - dz * k); if (q < b) { b = q; w = n; } } } return w; }; }
/** A message over the street. `busy`: with a bar, for something that is still on its way. */
export const say = (t, small = '', ms = 2600, busy = false) => { const e = $('#tell'); e.textContent = t; if (small) { const s = document.createElement('small'); s.textContent = small; e.append(s); } if (busy) { const bar = document.createElement('i'); bar.className = 'wait'; e.append(bar); } e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), ms); };
export function mini(cv, tiles, me, stations, metro, pin = null, leg = null, past = null) {
  const g = cv.getContext('2d'), n = cv.width, z = 1.15;
  g.save(); g.clearRect(0, 0, n, n); g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, 7); g.clip();
  g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, n, n);
  g.translate(n / 2, n * .62); g.rotate(-me.yaw); g.scale(z, z);
  for (const t of tiles.at.values()) if (t.map && tiles.far(t.i, t.j, me.x, me.z) < 190) g.drawImage(t.map, t.ox - me.x, t.oz - me.z, TILE + .4, TILE + .4);
  if (past) drawPast(g, past, me.x, me.z, .3, (x, z, size) => Math.hypot(x + size / 2 - me.x, z + size / 2 - me.z) < 150 + size);
  if (leg) wayLine(g, [leg], (x, y) => [x - me.x, y - me.z], 6);
  g.fillStyle = '#d8232a'; for (const q of stations) if (Math.abs(q[0] - me.x) + Math.abs(q[1] - me.z) < 260) dot(g, q[0] - me.x, q[1] - me.z, 5);
  for(const [x,z,,,kind] of metro) if(Math.hypot(x-me.x,z-me.z)<160) {
    g.save(); g.translate(x-me.x,z-me.z);g.rotate(me.yaw);metroMark(g,0,0,8,kind==='tram');g.restore();
  }
  let pinEdge = null;
  if (pin) {
    const dx = pin.x - me.x, dz = pin.z - me.z;
    const c = Math.cos(-me.yaw), s = Math.sin(-me.yaw);
    const sx = n / 2 + (dx * c - dz * s) * z, sy = n * .62 + (dx * s + dz * c) * z;
    const ox = sx - n / 2, oy = sy - n / 2, rad = n / 2 - 14;
    if (Math.hypot(ox, oy) < rad) {
      g.save(); g.translate(dx, dz); g.rotate(me.yaw); pinMark(g, 0, 0, 12, true); g.restore();
    } else {
      pinEdge = Math.atan2(oy, ox);
    }
  }
  g.restore();
  if (pinEdge !== null) {
    const r = n / 2 - 14;
    g.save();
    g.translate(n / 2 + Math.cos(pinEdge) * r, n / 2 + Math.sin(pinEdge) * r);
    g.rotate(pinEdge + Math.PI / 2);
    g.beginPath(); g.moveTo(0, -11); g.lineTo(9, 8); g.lineTo(-9, 8); g.closePath();
    g.fillStyle = '#f0b418'; g.strokeStyle = '#17181a'; g.lineWidth = 3; g.fill(); g.stroke();
    g.restore();
  }
  g.save(); g.translate(n / 2, n * .62); arrow(g); g.restore();
}

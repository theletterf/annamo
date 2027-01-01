/* What is drawn by hand by the sea: the pier of Ostia, its castle and towers, and the rows of seats in the theatre of Ostia Antica. The walls of the excavations are not here:
   they come from a plan, in the squares themselves (tools/ruins.py, src/street/ruins.js). Outlines are from OpenStreetMap and that plan, heights by eye. */
import { THREE, box, cap, flat, rod, drum, tint } from '../../src/landmarks/kit.js';
import { H } from '../../src/shared/land.js';
import { areaOf, insidePoints, middleOf, sidesOf } from '../../src/shared/ring.js';
import { PALE, TILE, TRAVERTINE, clad, street } from './centro.js';
import { keep } from './appia.js';
import { plainBrick } from './east.js';

// ---- the pier at the end of Piazza dei Ravennati, from 1940
const PIER = [[-15785.3, 19916.4], [-15791.3, 19929], [-15791.1, 19935.4], [-15790.1, 19938.7], [-15788, 19941.7], [-15796.9, 19961.9], [-15799.4, 19961.4], [-15803.1, 19968.6], [-15799.8, 19970], [-15804.4, 19981.6], [-15808.1, 19980.7], [-15810.5, 19986.7], [-15807.4, 19988.4], [-15817.2, 20011.3], [-15821.6, 20009.5], [-15829.5, 20025.9], [-15829.5, 20028.7], [-15826.7, 20034.8], [-15820.5, 20038.1], [-15816.2, 20038.2], [-15809.7, 20033.2], [-15802.9, 20017.8], [-15807.4, 20015.3], [-15797.5, 19991.9], [-15794.4, 19993.5], [-15791.8, 19988.1], [-15795.5, 19985.9], [-15789.7, 19974.1], [-15787.3, 19975], [-15784.3, 19968.7], [-15786.6, 19966.7], [-15777.8, 19946.4], [-15771.5, 19945.1], [-15766.9, 19940.7], [-15761.5, 19927], [-15775.6, 19921.3]];
const FOOT = [-15774, 19922], ALONG = [-.392, .92], DECK = 4.2;   // where one comes onto it, the way out to sea, metres over the sea
/** How high the deck lies: from the square's own height it rises or falls to DECK within 18 m. */
const deck = (x, z) => { const d = Math.max(0, (x - FOOT[0]) * ALONG[0] + (z - FOOT[1]) * ALONG[1]), t = Math.min(1, d / 18), h = H(...FOOT); return h + (Math.max(DECK, h) - h) * t; };
const outAt = (x, z) => (x - FOOT[0]) * ALONG[0] + (z - FOOT[1]) * ALONG[1];
const RAILS = sidesOf(PIER).filter(([a, b, c, d]) => Math.max(outAt(a, b), outAt(c, d)) > 9);
function pier(w) {
  const s = areaOf(PIER) > 0 ? 1 : -1, V = PIER.map(p => new THREE.Vector2(...p)), UP = [0, 1, 0];
  for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const q = f.map(i => PIER[i]), P = q.map(([x, z]) => [x, deck(x, z) + .02, z]), up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0; w.add(flat(up ? P : P.reverse(), UP, '#cfc8b8')); }
  for (const [a, b, c, d] of sidesOf(PIER)) {
    const L = Math.hypot(c - a, d - b), n = [(d - b) / L * s, 0, -(c - a) / L * s], y0 = deck(a, b), y1 = deck(c, d), P = [[a, y0 - .9, b], [c, y1 - .9, d], [c, y1 + .03, d], [a, y0 + .03, b]];
    w.add(flat(s > 0 ? P.reverse() : P, n, PALE));
  }
  for (const [a, b, c, d] of RAILS) {
    const L = Math.hypot(c - a, d - b), y0 = deck(a, b), y1 = deck(c, d), m = Math.max(1, Math.round(L / 2));
    for (const h of [.45, .78, 1.1]) w.add(rod([a, y0 + h, b], [c, y1 + h, d], h > 1 ? .04 : .022, '#e9ecec', h > 1 ? .04 : .022, 5));
    for (let i = 0; i < m; i++) { const t = i / m, x = a + (c - a) * t, z = b + (d - b) * t, y = y0 + (y1 - y0) * t; w.add(rod([x, y, z], [x, y + 1.1, z], .035, '#e9ecec', .035, 5)); }
  }
  for (let d = 24; d < 112; d += 9) for (const u of [-3.2, 3.2]) { const x = FOOT[0] - 8 + ALONG[0] * d * 1.03 + 8 * 1 - ALONG[1] * u, z = FOOT[1] + ALONG[1] * d + ALONG[0] * u; if (insidePoints(PIER, x, z)) w.add(drum(.55, .6, DECK + 4, x, -4.2, z, '#b9b2a2', 10)); }
  for (let d = 30; d < 112; d += 16) { const x = FOOT[0] + ALONG[0] * d, z = FOOT[1] + ALONG[1] * d, y = deck(x, z); if (insidePoints(PIER, x, z)) w.add(rod([x, y, z], [x, y + 5, z], .07, '#3f4a4d', .05, 7), tint(new THREE.SphereGeometry(.24, 10, 8).translate(x, y + 5.2, z), '#f3efe0')); }
}

// ---- the theatre under Augustus, whose seats were laid anew in the twentieth century
const STAGE = [-14493.3, 16927.5], FACE = [.505, .863], ROWS = 18, INNER = 13, DEPTH = .92, RISE = .42; // the middle of the half circle, the way the seats lie from it
const tier = (x, z) => { const u = x - STAGE[0], v = z - STAGE[1], r = Math.hypot(u, v); return u * FACE[0] + v * FACE[1] > .6 && r > INNER && r < INNER + ROWS * DEPTH ? Math.floor((r - INNER) / DEPTH) + 1 : 0; };
function seats(w) {
  const y = street(...STAGE), from = Math.atan2(FACE[1], FACE[0]) - Math.PI / 2, n = 40, at = (r, a, h) => [STAGE[0] + r * Math.cos(a), y + h, STAGE[1] + r * Math.sin(a)];
  for (let i = 0; i < ROWS; i++) for (let k = 0; k < n; k++) {
    const a = from + k / n * Math.PI, b = from + (k + 1) / n * Math.PI, r = INNER + i * DEPTH, stair = k % 10 === 0 || k === n - 1, h = (i + 1) * RISE, m = (a + b) / 2, c = stair ? '#a9937a' : i % 2 ? TRAVERTINE : '#cfc2a6';
    w.add(flat([at(r, a, h), at(r + DEPTH, a, h), at(r + DEPTH, b, h), at(r, b, h)].reverse(), [0, 1, 0], c), flat([at(r, a, h - RISE - (i ? 0 : .5)), at(r, b, h - RISE - (i ? 0 : .5)), at(r, b, h), at(r, a, h)], [-Math.cos(m), 0, -Math.sin(m)], c));
  }
  const top = ROWS * RISE, R = INNER + ROWS * DEPTH; for (let k = 0; k < n; k++) { const a = from + k / n * Math.PI, b = from + (k + 1) / n * Math.PI, m = (a + b) / 2; w.add(flat([at(R, a, -.5), at(R, b, -.5), at(R, b, top), at(R, a, top)].reverse(), [Math.cos(m), 0, Math.sin(m)], '#a5735a')); }
  for (const s of [0, 1]) { const a = from + s * Math.PI; for (let i = 0; i < ROWS; i++) { const r = INNER + (i + .5) * DEPTH, [x, , z] = at(r, a, 0); w.add(box(DEPTH, (i + 1) * RISE + .5, .5, 0, (i + 1) * RISE / 2 - .25, 0, '#a5735a').rotateY(-a).translate(x, y, z)); } }
}

/** The castle of Julius II with its round keep, Tor San Michele at the old mouth of the Tiber, Sant'Aurea beside the castle, and Regina Pacis above the beaches. */
const regina = { build(w, units) { w.clad(units, plainBrick(), u => u.h).roofs(units, u => u.h, TILE); const t = units.reduce((a, b) => b.h > a.h ? b : a), [x, z] = middleOf(t.ring); w.add(drum(5.6, 5.6, 1.2, x, t.h, z, PALE, 16), cap(5.2, 5, x, t.h + 1.2, z, '#8d9a94', 16), rod([x, t.h + 6, z], [x, t.h + 9, z], .14, '#4f5a4c')); } };

export const PIECE = {
  houses: { 8093794: keep, 8845408: keep, 6619379: keep, 1570299: keep, 3340608: clad(plainBrick, TILE), 5240907: regina },
  walls: RAILS,
  steps: (x, z) => { const row = Math.abs(x - STAGE[0]) < 32 && Math.abs(z - STAGE[1]) < 32 ? tier(x, z) : 0; if (row) return street(...STAGE) + row * RISE; return Math.abs(x + 15795) < 40 && Math.abs(z - 19977) < 64 && insidePoints(PIER, x, z) ? deck(x, z) : -Infinity; },
  taken: (x, z) => tier(x, z) > 0 || insidePoints(PIER, x, z) && outAt(x, z) > 6,
  stands(stand) { stand(pier, 1600); stand(seats, 500); },
};

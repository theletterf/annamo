import { STOREY } from '#city/facts';
import * as FACTS from '#city/facts';
import { WINDOWS } from '#city/scenery';
import { attachToWall } from '../street/lampMount.js';
import { compose } from './fronts.js';
import { gritAt } from './grime.js';
import { groundFloor } from './groundFloor.js';
import { hangBalconies } from './balconies.js';
import { onSkin } from './recess.js';
import { faces, planesOf, profile, rise, widen } from './pitched.js';
import { inside } from '../shared/ring.js';
import { shopless } from './places.js';
import { showPhoto } from './photoFront.js';
import { LAY } from './facadeSheets.js';
import { THREE, hash } from '../shared/util.js';
import { Wall, WHITE, hexOf } from './wall.js';
/* One house of a tile: its roof and its walls, from the pavement to the cornice. `site` is what its tile keeps while its houses go up,
   see raise() in city.js. */
const SHEETS = ['#a9aaa6', '#bdbab2', '#9b9d9c'].map(c => new THREE.Color(c)), STEEL = new THREE.Color('#b9bdb9'), SLATE = new THREE.Color('#5d6068');
/** Old and newer clay, and now and then dark tiles; how far the eaves stand out. */
const CLAY = ['#ffffff', '#ffffff', '#e9d3c4', '#d9c2b0', '#a9a29c'].map(c => new THREE.Color(c)), EAVE = .3;
/** How high over the floor the openings end, as a share of the floor: the moulding goes above. */
const HEAD = { D: .825, G: .85 }, headOf = open => !WINDOWS.D && HEAD[open] || .93;
/** The middle of an outline, its area and how many corners it has. */
function outline(o) {
  const m = o.length / 2; let cx = 0, cz = 0, ar = 0;
  for (let k = 0; k < m; k++) { const j = (k + 1) % m; cx += o[k * 2]; cz += o[k * 2 + 1]; ar += o[k * 2] * o[j * 2 + 1] - o[j * 2] * o[k * 2 + 1]; }
  return { cx: cx / m, cz: cz / m, ar: Math.abs(ar) / 2, m };
}
/** What is known of a house before it is built. */
export function survey(site, ui, u) {
  const { places } = site.t, { n, b, rings } = u, part = places.part.get(ui), use = part ?? places.kind.get(b); // `part` is the kind of one building of several on a plot
  const mark = site.pics.of?.get(b), shade = mark?.find(f => f.col)?.col, pub = u.pub || (shopless(use) ? 1 : 0);
  const h = u.h - (mark?.reduce((d, f) => Math.abs(f.top + f.drop - .9 - u.h) < 1.5 ? f.drop : d, 0) ?? 0); // as tall as its photograph shows it
  const shape = outline(rings[0]); u.top = h;
  return { u, ui, n, b, rings, part, use, pub, mark, h, ...shape,
    tone: shade && new THREE.Color(shade), // the rest of the house in the color of its picture
    mine: site.own[b], // a well-known one that only needs its walls to stop the wheel
    booth: pub === 2 && shape.ar < 130 && shape.m < 14, // glass and steel, free-standing
    // A low house standing by itself is seen from all sides, so none is a blank wall. Tanks and other round things have no windows.
    // A photograph fixes where a front ends, so a photographed house keeps its flat top.
    pitch: u.pitch && !mark && !site.own[b] && !u.setback && u.pitch,
    alone: n < 2 && shape.ar < 450 && shape.m <= 12 && u.walls.every(w => w[4] < .1 && w[5] < 2) };
}
export function build(site, house) {
  const { u, mine, cx, cz } = house, { ox, oz, rims } = site, shell = house.shell = site.at(cx, cz);
  if (house.pitch) house.look = site.look(house.b, house.n, house.pub, house.part);
  shell.by = rims.by = u.base; shell.grit = rims.grit = gritAt(cx + ox, cz + oz);
  if (mine) {
    u.drawn = true;
    if (!mine.roof) { u.walls.forEach(w => w[4] < 2 && site.stop(w)); return; }
    shell.poly(house.rings, mine.roof(house.h), 1 / 1.6, LAY.roof, WHITE);
  } else if (house.pitch) pitchedRoof(house);
  else roof(site, house);
  for (const w of u.walls) buildWall(site, house, w);
}
// ---- the roof
function roof(site, house) {
  const { u, b, n, ar, pub, h, rings, shell } = house, wide = pub === 2 || ar > (pub ? 450 : 2600); // halls and stadiums are not roofed in clay
  shell.poly(rings, h, 1 / 1.6, !wide && hash(b, 3) < .8 ? LAY.roof : LAY.plain, wide ? SHEETS[Math.floor(hash(b, 5) * 3)] : WHITE);
  if (u.setback) setback(house); else if (n > 3 && ar > 70) roofThings(site, house);
}
/** Clay tiles on the measured slopes, their eaves, and the walls carried up to meet them. */
function pitchedRoof(house) {
  const { rings, h, shell, pitch, b } = house, ring = rings[0], planes = planesOf(ring, pitch), wide = widen(ring, EAVE);
  const tone = CLAY[Math.floor(hash(b, 6) * CLAY.length)], wall = house.tone ?? house.look.col;
  for (const { plane: [dx, dz], corners } of faces(wide, planes)) {
    const l = Math.hypot(dx, 1, dz), g = Math.hypot(dx, dz) || 1, ux = -dz / g, uz = dx / g; // along the eaves; the tiles run up the slope
    shell.face(corners.map(([x, y, z]) => [x, h + y, z]), [-dx / l, 1 / l, -dz / l], corners.map(([x, , z]) => [(x * ux + z * uz) / 1.6, (x * dx + z * dz) / g * Math.hypot(1, g) / 1.6]), LAY.tiles, tone);
  }
  const n = ring.length / 2; let area = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1]; }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [p, q] = area > 0 ? [i, j] : [j, i], len = Math.hypot(ring[q * 2] - ring[p * 2], ring[q * 2 + 1] - ring[p * 2 + 1]);
    if (len < .04) continue;
    const top = profile(planes, ring[p * 2], ring[p * 2 + 1], ring[q * 2], ring[q * 2 + 1]);
    const out = [(ring[q * 2 + 1] - ring[p * 2 + 1]) / len, 0, -(ring[q * 2] - ring[p * 2]) / len];
    for (let k = 0; k + 1 < top.length; k++) {
      const [ax, ay, az] = top[k], [bx, by, bz] = top[k + 1];
      // under the eaves
      const beyond = ([x, , z]) => { const t = Math.hypot(x - ring[p * 2], z - ring[p * 2 + 1]) / len, X = wide[p * 2] + (wide[q * 2] - wide[p * 2]) * t, Z = wide[p * 2 + 1] + (wide[q * 2 + 1] - wide[p * 2 + 1]) * t; return [X, h + rise(planes, X, Z) - .06, Z]; };
      const under = [[ax, h + ay - .06, az], [bx, h + by - .06, bz], beyond(top[k + 1]), beyond(top[k])];
      shell.face(under, [0, -1, 0], under.map(([x, , z]) => [x / 3, z / 3]), LAY.plain, wall);
      if (ay < .02 && by < .02) continue;
      const s = Math.hypot(bx - ax, bz - az) / 3;
      shell.quad([bx, h, bz], [ax, h, az], [ax, h + ay, az], [bx, h + by, bz], out, 0, h / 3, s, (h + Math.max(ay, by)) / 3, LAY.plain, 1, 0, wall);
    }
  }
}
/** The smaller storey on top. */
function setback({ u, h, shell }) {
  const [rise, ...dm] = u.setback, top = h + rise * .1, r = dm.map(v => v * .1);
  shell.poly([r], top, .625, LAY.plain, WHITE);
  for (let i = 0; i < 8; i += 2) {
    const j = (i + 2) % 8, a = r[i], b = r[i + 1], c = r[j], d = r[j + 1], len = Math.hypot(c - a, d - b);
    shell.quad([a, h, b], [c, h, d], [c, top, d], [a, top, b], [(b - d) / len, 0, (c - a) / len], 0, 0, len / 3, rise / 30, LAY.party, 1, 0, WHITE);
  }
}
function roofThings({ things }, { b, ui, cx, cz, h, rings }) {
  const over = (x, z) => rings.every((r, k) => inside(r, x, z) === !k); // not over the court of a U
  if (hash(b, ui, 2) < .45 && over(cx + 2.4, cz + 1.4)) things.tanks.push([cx + 2.4, h + .7, cz + 1.4, 0, 1]);
  if (hash(b, ui, 4) < .7 && over(cx - 1.5, cz)) things.aer.push([cx - 1.5, h + 2.4, cz, hash(b, ui) * 6, 1]);
}
// ---- the walls
function buildWall(site, house, [x0, z0, x1, z1, from, kind]) {
  const lo = site.pics.of && kind && from > 4 ? from - 4 : from; // the house next door may be lower than the map has it
  const len = Math.hypot(x1 - x0, z1 - z0); if (len < .04) return;
  const w = new Wall(site, house, [x0, z0, x1, z1, lo, kind], len);
  if (lo < 2) site.stop([x0, z0, x1, z1]);
  if (house.mine) return;
  attachToWall(site.t.lanterns, x0, z0, w.dx, w.dz, len, w.base + lo, w.base + house.h);
  if (w.grounded && !house.booth) site.t.walls.push([x0 + site.ox, z0 + site.oz, x1 + site.ox, z1 + site.oz, w.base + house.h, site.t.deck ? w.base : -Infinity, w.nx, w.nz]);
  const photos = photosOn(w); w.footed = w.grounded && !photos.length;
  if (w.grounded && !w.footed) w.footing();
  if (house.booth) booth(w); else { if (lo < w.hi + .5 && !house.pitch) parapet(w); clothe(w, photos); }
}
/** The photographs that show this wall. */
function photosOn(w) {
  const { mark } = w.house, { ox, oz } = w.site;
  return mark && w.street ? onSkin(mark, w.x1 + ox, w.z1 + oz, w.x0 + ox, w.z0 + oz) : [];
}
/** The parapet, also from behind. */
function parapet(w) {
  const { len, hi, lo, color } = w, { rims, t } = w.site, y = hi + (len < 1.7 || w.kind === 3 || hi - lo < 1 ? .9 : 1), T = .16;
  t.rims.push([w.x0, w.z0, w.x1, w.z1, w.nx, w.nz, w.base + hi, w.base + y]);
  rims.quad(w.at(len, -T, hi), w.at(0, -T, hi), w.at(0, -T, y), w.at(len, -T, y), [-w.nx, 0, -w.nz], 0, 0, len / 3, .33, LAY.plain, 1, 0, color);
  rims.quad(w.at(0, 0, y), w.at(len, 0, y), w.at(len, -T, y), w.at(0, -T, y), [0, 1, 0], 0, 0, len / 3, .1, LAY.plain, 1, 0, color.clone().lerp(WHITE, .3));
}
/** Glass and steel, free-standing. */
function booth(w) {
  const { len, hi } = w, k = Math.max(1, Math.round(len / 2.4)), y = w.footed ? Math.min(w.ground(len / 2), hi - 1.6) : w.lo;
  if (w.footed) w.plinth(0, len, y);
  w.quad(0, len, y, y + .5, 0, 0, len / 3, .15, LAY.plain, 1, STEEL); w.quad(0, len, y + .5, hi - .4, 0, 0, k, 1, LAY.bay, 3, STEEL); w.quad(0, len, hi - .4, hi + .15, 0, 0, len / 3, .15, LAY.plain, 1, STEEL, .12);
}
/** What a wall wears: a photograph of all of it, bare plaster, or floors with windows. */
function clothe(w, photos) {
  const { hi, len } = w, low = photos.filter(P => P[0].foot < .1), full = low.find(P => P[0].top > Math.min(hi - 1.5, 5.5));
  if (full) return showPhoto(w, full, w.lo, hi + .9);
  const upper = photos.find(P => P[0].foot > .1);
  if (w.kind === 3) return partyWall(w);
  if (len < 1.7) return narrow(w, upper);
  facade(w, low[0], upper);
}
/** Against the house next door. */
function partyWall(w) {
  const { len, lo, hi, color } = w; if (w.footed) w.plinth(0, len, 0);
  w.quad(0, len, lo, hi + .9, 0, lo / 5, len / 5, (hi + .9) / 5, LAY.party);
  if (hi - lo > 5 && len > 5) {
    const seam = len * .18;
    w.quad(seam, seam + .12, lo, hi + .9, 0, 0, .1, 1, LAY.plain, 1, color.clone().multiplyScalar(.64), .075);
    w.quad(0, len, hi + .7, hi + .91, 0, 0, len / 3, .1, LAY.plain, 1, color.clone().multiplyScalar(.8), .09);
  }
}
/** Too narrow for a window. */
function narrow(w, upper) {
  const { len, lo, hi } = w, top = upper ? Math.max(lo, 4.6) : hi + .9; if (w.footed) w.plinth(0, len, 0);
  if (top > lo) w.quad(0, len, lo, top, 0, lo / 3, len / 3, top / 3, LAY.plain);
  if (upper) showPhoto(w, upper, top, hi + .9);
}
function facade(w, foot, upper) {
  const { site: { t }, house, len, hi, street, grounded } = w; w.bays = Math.max(1, Math.round(len / w.look.bay)); w.bay = len / w.bays;
  const { base, floors } = grounded ? groundFloor(w, foot) : { base: w.lo, floors: 0 };
  if (street && grounded && FACTS.PLAQUES) (t.fronts ??= []).push({ x: w.x1, z: w.z1, dx: w.dx, dz: w.dz, nx: w.nx, nz: w.nz, len, y: w.base + base, top: w.base + hi, hood: house.u.hood });
  if (upper && hi > base + 1) {
    if (grounded) w.quad(0, len, base - .14, base + .1, 0, 0, len / 3, .1, LAY.plain, 1, w.color.clone().lerp(WHITE, .35), .12);
    showPhoto(w, upper, base, hi + .9);
  } else if (hi - base < 1) w.quad(0, len, base, hi + .9, 0, 0, len / 3, .3, LAY.plain);
  else storeysOver(w, base, floors || Math.max(1, Math.round((hi - base) / STOREY)));
}
/** The floors over the street, and all that is mounted on them. */
function storeysOver(w, base, floors) {
  const { hi, len, look, street } = w, f = { base, floors, high: (hi - base) / floors, first: Math.round(base / STOREY) }, front = street && w.grounded;
  const plan = front ? compose(w.house.b, len > 6 ? look : { ...look, trib: 0 }, w.bays, floors, look.period) : null;
  windows(w, f, plan);
  w.pale = w.color.clone().lerp(WHITE, .35);
  if (street || w.kind === 2) cornice(w, base);
  if (street && look.crown !== 'f' && len > 3) crown(w);
  if (front) { mouldings(w, f, plan); hangBalconies(w, f, plan); }
}
function windows(w, { base, floors, high, first }, plan) {
  const { len, hi, bay, bays, look } = w;
  if (plan) for (const [a, e, f, g, open] of plan.rects) w.quad(a * bay, e * bay, base + f * high, base + g * high, a, first + f, e, first + g, LAY.open(open), 3);
  else w.quad(0, len, base, hi, 0, first, bays, first + floors, w.kind === 1 ? LAY.court : LAY.open(look.open), 3);
  w.quad(0, len, hi, hi + 1, 0, 0, len / 3, .33, LAY.plain);
}
/** The cornice: a face, and what is seen from below and above. */
function cornice(w, base) {
  const { len, hi, pale, street } = w, old = street && w.look.old, out = old ? FACTS.FRONTS?.eaves ?? .5 : .18, y = hi - .12, Y = hi + .22;
  if (old && len > 2) for (let k = Math.round(len / .85), i = 0; i < k; i++) w.site.things.corb.push([...w.spot((i + .5) * len / k, y), 1, hexOf(pale)]);
  w.quad(0, len, y, Y, 0, 0, len / 3, .1, LAY.plain, 1, pale, out); w.soffit(out, y, .2, pale); w.shelf(out, Y, .2, pale);
  if (street && w.grounded) { w.quad(0, len, base - .2, base + .12, 0, 0, len / 3, .1, LAY.plain, 1, pale, .16); w.shelf(.16, base + .12, .1, pale); }
}
/** What stands against the sky. */
function crown(w) {
  const { len, hi, pale, nx, nz, site: { t, things } } = w, { crown: kind } = w.look;
  if (kind === 'b' || kind === 'g') for (let k = Math.max(1, Math.round(len / 1.2)), i = 0; i < k; i++) things.urns.push([...w.spot((i + .5) * len / k, hi + .2, .12), [len / k / 1.2, 1, 1], hexOf(pale)]);
  if (kind === 'g') things.gables.push([(w.x0 + w.x1) / 2 + nx * .1, hi + .2, (w.z0 + w.z1) / 2 + nz * .1, w.yaw, [Math.min(len * .42, 6), 1, 1], hexOf(w.color)]);
  if (kind === 'm') { // a mansard with its dormers
    t.bays.push([(w.x0 + w.x1) / 2, w.base + hi, (w.z0 + w.z1) / 2, w.yaw + Math.PI, len, 1.3, 3]);
    w.shell.quad(w.at(0, 0, hi + .2), w.at(len, 0, hi + .2), w.at(len, -1.3, hi + 3), w.at(0, -1.3, hi + 3), [nx * .9, .43, nz * .9], 0, 0, len / 1.4, 2, LAY.plain, 1, 0, SLATE, 2);
    for (let i = 0; i < w.bays; i++) things.dorm.push([...w.spot((i + .5) * w.bay, hi + .3, -.35), 1, hexOf(pale)]);
  }
}
/** Along the floors, over the windows, at the corners and up the front: see fronts.js */
function mouldings(w, { base, floors, high }, plan) {
  const { len, hi, bay, look: { open }, site: { things } } = w, light = hexOf(w.pale), glass = open === 'g';
  if (plan.courses || plan.slabs) for (let f = 1; f < floors; f++) things.trim.push([...w.spot(len / 2, base + f * high), plan.slabs ? [len, .24, .05] : [len, .15, .1], plan.slabs ? '#c6c1b5' : light]);
  if (plan.quoins && len > 5) for (let f = 0; f < floors; f++) { things.quoins.push([...w.spot(0, base + f * high), [1, high, 1], light]); things.quoinsR.push([...w.spot(len, base + f * high), [1, high, 1], light]); }
  for (const j of plan.piers) things.trim.push([...w.spot(Math.min(len - .14, Math.max(.14, j * bay)), (base + hi) / 2), [.28, hi - base, glass ? .3 : .16], glass ? '#a5a9a9' : light]);
  const head = high * headOf(open); plan.heads.forEach((on, f) => { if (on) heads(w, plan.glazed, base + f * high + head, light); });
}
function heads(w, glazed, y, light) {
  for (let j = 0; j < w.bays; j++) if (!glazed.includes(j)) w.site.things.heads.push([...w.spot((j + .5) * w.bay, y), [Math.min(w.bay * .6, 2), 1, 1], light]);
}

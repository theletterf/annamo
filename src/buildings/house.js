import { measuredRoof } from './roof.js';
import { STOREY } from '#city/facts';
import * as FACTS from '#city/facts';
import { WINDOWS } from '#city/scenery';
import { attachToWall } from '../street/lampMount.js';
import { compose, dress } from './fronts.js';
import { gritAt } from './grime.js';
import { rooftop } from './rooftops.js';
import { groundFloor } from './groundFloor.js';
import { hangBalconies } from './balconies.js';
import { onSkin } from './recess.js';
import { inside } from '../shared/ring.js';
import { shopless, STORES } from './places.js';
import { showPhoto } from './photoFront.js';
import { LAY } from './facadeSheets.js';
import { THREE, hash } from '../shared/util.js';
import { Wall, WHITE, hexOf } from './wall.js';
import { closeUp, underpin } from './closeUp.js';
/* One house of a tile: its roof and its walls, from the pavement to the cornice. `site` is what its tile keeps while its houses go up,
   see raise() in city.js. */
const SHEETS = ['#a9aaa6', '#bdbab2', '#9b9d9c'].map(c => new THREE.Color(c)), STEEL = new THREE.Color('#b9bdb9'), SLATE = new THREE.Color('#5d6068');
/** How many metres of roof one sheet covers. */
const ROOF_SIZE = FACTS.ROOF_SIZE ?? 1.6;
/** How high over the floor the openings end, as a share of the floor: the moulding goes above. */
const HEAD = { D: .825, G: .85 }, headOf = open => !WINDOWS.D && HEAD[open] || .93;
/** The middle of an outline, its area and how many corners it has. */
function outline(o) {
  const m = o.length / 2; let cx = 0, cz = 0, ar = 0;
  for (let k = 0; k < m; k++) { const j = (k + 1) % m; cx += o[k * 2]; cz += o[k * 2 + 1]; ar += o[k * 2] * o[j * 2 + 1] - o[j * 2] * o[k * 2 + 1]; }
  return { cx: cx / m, cz: cz / m, ar: Math.abs(ar) / 2, m };
}
/** The floor of a house drawn by hand may stand over a street that falls away. */
export function plinthOf(site, ui, u) {
  const house = survey(site, ui, u), { ox, oz } = site;
  const shell = house.shell = site.at(house.cx, house.cz); shell.by = u.base; shell.grit = gritAt(house.cx + ox, house.cz + oz);
  underpin(site, house);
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
    alone: n < 2 && shape.ar < 450 && shape.m <= 12 && u.walls.every(w => w[4] < .1 && w[5] < 2) };
}
export function build(site, house) {
  const { u, mine, cx, cz } = house, { ox, oz, rims } = site, shell = house.shell = site.at(cx, cz);
  shell.by = rims.by = u.base; shell.grit = rims.grit = gritAt(cx + ox, cz + oz);
  if (mine) {
    u.drawn = true;
    if (!mine.roof) { u.walls.forEach(w => w[4] < 2 && site.stop(w)); return; }
    shell.poly(house.rings, mine.roof(house.h), 1 / ROOF_SIZE, LAY.roof, WHITE);
  } else roof(site, house);
  for (const w of u.walls) buildWall(site, house, w);
  if (!mine) closeUp(site, house);
}
// ---- the roof
/** What lies on a roof, for shell.poly: its scale, its layer and its color. `sheet` is the metal or felt of a hall. */
const covering = (b, clay, sheet) => [clay ? 1 / ROOF_SIZE : 1 / 1.6, clay ? LAY.roof : LAY.plain, sheet ? SHEETS[Math.floor(hash(b, 5) * 3)] : WHITE];
function roof(site, house) {
  const { u, b, n, ar, h, rings, shell } = house, store = house.use === STORES, pub = house.pub || store; // a shopping center has shop windows, but nobody lives under its roof
  const wide = store || pub === 2 || ar > (pub ? 450 : 2600); // halls and stadiums are not roofed in clay
  if (u.roof && !house.booth && !house.mark) {
    const { faces, steps, ends } = measuredRoof(rings, u.roof);
    // Keep the existing wall and cornice heights. The survey supplies the rise above them.
    const top = u.top = h + .9;
    u.roofSteps = steps;
    if (n <= 2 && !house.pub && u.walls.every(w => w[4] < .1 && w[5] < 2)) house.alone = true;
    const sheet = wide || u.roof[2] < 100, cover = covering(b, !sheet, sheet);
    for (const face of faces) shell.poly([face.ring], top, ...cover, face);
    const color = site.look(b, n, house.pub, house.part).col;
    for (const [[x,z],[X,Z],a,c] of ends) {
      const len = Math.hypot(X-x,Z-z);
      if (len < .001) continue;
      shell.quad([X,top,Z], [x,top,z], [x,top+a,z], [X,top+c,Z], [(Z-z)/len,0,(x-X)/len],
        0, 0, len/3, Math.max(a,c)/3, LAY.plain, 1, 0, color);
    }
    return;
  }
  shell.poly(rings, h, ...covering(b, !wide && hash(b, 3) < .8, wide));
  if (u.setback) setback(house);
  if (!wide && !pub && !house.booth && n > 1 && ar > 50) rooftop(site, house); else if (!u.setback && n > 3 && ar > 70) roofThings(site, house);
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
  if (house.booth) booth(w); else { if (!house.u.roofSteps && lo < w.hi + .5) parapet(w); clothe(w, photos); }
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
  const extra = front ? dress(w.house.b, look, look.period, FACTS.DRESS) : null;
  w.dress = extra ? (extra.surround ? 1 : 0) + (extra.sgraffito ? 2 : 0) : 0;
  windows(w, f, plan);
  w.dress = 0;
  w.pale = w.color.clone().lerp(WHITE, .35);
  if (street || w.kind === 2) cornice(w, base);
  if (!w.house.u.roofSteps && street && look.crown !== 'f' && len > 3) crown(w);
  if (front) { mouldings(w, f, plan); hangBalconies(w, f, plan, extra.persiana); }
}
function windows(w, { base, floors, high, first }, plan) {
  const { len, hi, bay, bays, look } = w;
  if (plan) for (const [a, e, f, g, open] of plan.rects) w.quad(a * bay, e * bay, base + f * high, base + g * high, a, first + f, e, first + g, LAY.open(open), 3);
  else w.quad(0, len, base, hi, 0, first, bays, first + floors, w.kind === 1 ? LAY.court : LAY.open(look.open), 3);
  w.quad(0, len, hi, w.house.u.roofSteps ? hi + .9 : hi + 1, 0, 0, len / 3, .33, LAY.plain);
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

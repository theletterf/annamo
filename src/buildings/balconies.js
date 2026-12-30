import { hash, lerp, pick } from '../shared/util.js';
import { LAY } from './facadeSheets.js';
import * as city from '#city/facts';
import { balconyObjects } from './livedDetails.js';
import { hexOf } from './wall.js';
/* Balconies and glazed bays on the floors of a front, as compose() in fronts.js has planned them. `f` numbers the floors over the ground floor. */
const PLANTS = ['#fff9e4', '#e8f4dc', '#e4cda9'];
export function hangBalconies(w, { base, floors, high }, plan, persiana) {
  const { bay, bays, look: { trib } } = w, tall = trib > 1 ? Math.min(trib, floors) : Math.max(1, floors - 1); // t: one glazed bay, over all floors but the last
  for (let f = 0; f < floors; f++) {
    const floor = { f, floors, high, y: base + f * high };
    if (f < tall) for (const j of plan.glazed) glazedBay(w, floor, (j + .5) * bay, f === tall - 1);
    for (const [a, e, kind, deep] of plan.balconies[f]) {
      // a long one keeps clear of the neighbours and of a glazed bay
      if (persiana && 'icm'.includes(kind) && deep === 1) for (let j = a; j < e; j++) letDown(w, floor, j, kind, persiana);
      if (e - a === 1 && !'cSr'.includes(kind)) balcony(w, floor, (a + .5) * bay, 'su'.includes(kind) ? bay * .84 : Math.min(bay * .8, 2.2), kind, deep, plan.canvas);
      else { const l = a * bay + (a ? .15 : .25), r = e * bay - (e < bays ? .15 : .25); balcony(w, floor, (l + r) / 2, r - l, kind, deep, plan.canvas); }
    }
  }
}
function glazedBay(w, { f, y, high }, s, last) {
  const { shell, pale, dx, dz } = w, wide = Math.min(w.bay * .46, 1.7), Y = y + high, [x, , z] = w.at(s, 0, 0);
  const at = (t, out, y) => [w.x1 - dx * (s + t) + w.nx * out, y, w.z1 - dz * (s + t) + w.nz * out];
  w.site.t.bays.push([x, w.base + y, z, w.yaw, wide * 2, 1, high]);
  shell.quad(at(-wide, 1, y), at(wide, 1, y), at(wide, 1, Y), at(-wide, 1, Y), w.normal, 0, 0, 1, 1, LAY.bay, 3, w.look.seed + f, pale);
  shell.quad(at(-wide, 0, y), at(-wide, 1, y), at(-wide, 1, Y), at(-wide, 0, Y), [dx, 0, dz], 0, 0, .33, 1, LAY.bay, 1, 0, pale);
  shell.quad(at(wide, 1, y), at(wide, 0, y), at(wide, 0, Y), at(wide, 1, Y), [-dx, 0, -dz], 0, 0, .33, 1, LAY.bay, 1, 0, pale);
  if (!f) shell.quad(at(-wide, 0, y), at(wide, 0, y), at(wide, 1, y), at(-wide, 1, y), [0, -1, 0], 0, 0, 1, .3, LAY.plain, 1, 0, pale);
  if (last) shell.quad(at(-wide, 1, Y), at(wide, 1, Y), at(wide, 0, Y), at(-wide, 0, Y), [0, 1, 0], 0, 0, 1, .3, LAY.plain, 1, 0, pale);
}
/** kind: i, c and m have railings, u balusters, r glass, the others a solid parapet. */
function balcony(w, floor, s, wide, kind, deep, canvas) {
  if (wide < .5) return;
  const { site: { things }, yaw } = w, { f, floors, y } = floor, [X, , Z] = w.at(s, 0, 0), out = ('ic'.includes(kind) ? lerp(.8, .45, f / floors) : 1.05) * deep, shape = [wide, 1, out], b = { X, Z, s, wide, out };
  if (deep === 1 && wide > 1.3 && 'icmr'.includes(kind)) {
    const cfg = city.STREET_DETAIL;
    const o = cfg && !w.house.pub && things.balconyObjects.length < w.site.detail * 8 ?
      balconyObjects(luckOf(w,s), wide, out, f, cfg.balcony) : null;
    if (o) things.balconyObjects.push([...w.spot(s+o.along,y+.098,o.out),o.scale,o.color]);
    else plants(w, floor, b);
  }
  if ('icm'.includes(kind)) {
    if (wide > 2 && deep === 1) airing(w, floor, b);
    things.slab.push([X, y, Z, yaw, shape]); things.rail.push([X, y, Z, yaw, shape, Math.max(1, Math.round(wide / 1.9))]);
  } else if (kind === 'u') { things.slab.push([X, y, Z, yaw, shape]); balusters(w, y, b); }
  else if (kind === 'r') { things.slab.push([X, y, Z, yaw, shape]); things.glassy.push([X, y, Z, yaw, shape]); }
  else things.balc.push([X, y, Z, yaw, [wide, 1, 1.1], hexOf(w.look.stuff === 1 ? w.color : w.pale)]);
  if (canvas && 'Ssr'.includes(kind)) blinds(w, floor, b, canvas);
}
const luckOf = (w, s) => Math.round(s * 10) + Math.round(w.x1 * 17 + w.z1 * 31);
/** Plants sit inside the railing. Group them by household rather than repeating a rectangular planter in every bay. */
function plants(w, { f, y }, { X, Z, s, wide, out }) {
  const { b } = w.house, { dx, dz, nx, nz } = w, key = luckOf(w, s); if (f > 4 || hash(b, key, f) >= .31) return;
  const side = hash(key, b, f) < .5 ? -1 : 1, count = wide > 2 && hash(b, f, key) < .45 ? 2 : 1;
  for (let j = 0; j < count; j++) {
    const shift = side * (wide * .5 - .34 - j * .52), size = .67 + hash(b, key + j, 17 + f) * .5;
    w.site.things.pots.push([X + dx * shift + nx * out * .49, y + .105, Z + dz * shift + nz * out * .49, hash(key, j, f) * 6.28,
      [size, size * (.85 + .65 * hash(f, key, j)), size], pick(PLANTS, hash(b + j, key, f + 4))]);
  }
}
/** Laundry, or a flag. */
function airing(w, { f, y }, { X, Z, s, out }) {
  const { site: { things }, yaw } = w, r = hash(X * 10, y * 10, Z * 10);
  const palette = city.STREET_DETAIL?.laundry;
  if (palette && r >= .055 && r < .083) things.flag.push([X, y, Z, yaw, [.8 + hash(luckOf(w, s), f) * .36, 1, out]]);
  else if (palette && w.site.detail && !w.house.pub && r < .11 && things.laundry.length < w.site.detail * 11) {
    things.laundry.push([X, y, Z, yaw, [.82 + 2 * r, .88 + .14 * hash(X,Z,12), out], pick(palette, hash(X,Z,19))]);
  } else if (!palette && r < .055) things.laundry.push([X, y, Z, yaw, [.85 + 3 * r, 1, out], r < .027 ? '#cfddd7' : '#fde2c4']);
  else if (!palette && r >= .055 && r < .083) things.flag.push([X, y, Z, yaw, [.8 + hash(luckOf(w, s), f) * .36, 1, out]]);
}
/** A slatted blind out of the door and over the railing, here and there. */
function letDown(w, { f, floors, y }, j, kind, color) {
  if (hash(w.house.b, 90 + f, j, Math.round(w.x1)) >= .34) return;
  const out = ('ic'.includes(kind) ? lerp(.8, .45, f / floors) : 1.05), s = (j + .5) * w.bay;
  w.site.things.persiana.push([...w.at(s, 0, y), w.yaw, [Math.min(w.bay * .5, 1.35), 1, out + .05], color]);
}
/** Along the front, and on both sides back to the wall. */
function balusters({ site: { things }, pale, yaw, dx, dz, nx, nz }, y, { X, Z, wide, out }) {
  const color = hexOf(pale), deep = out - .12, n = Math.max(1, Math.round(wide / 1.1));
  for (let i = 0; i < n; i++) { const t = ((i + .5) / n - .5) * wide; things.urns.push([X - dx * t + nx * deep, y + .1, Z - dz * t + nz * deep, yaw, [wide / n / 1.2, 1, 1], color]); }
  for (const t of [.12 - wide / 2, wide / 2 - .12]) things.urns.push([X - dx * t + nx * deep / 2, y + .1, Z - dz * t + nz * deep / 2, yaw + Math.PI / 2, [deep / 1.2, 1, 1], color]);
}
function blinds(w, { f, y, high }, { X, Z, s, wide }, canvas) {
  for (let n = Math.max(1, Math.round(wide / 3.4)), i = 0; i < n; i++) if (hash(w.house.b, f * 31 + i, Math.round(s)) < .33) {
    const v = wide / n, u = ((i + .5) / n - .5) * wide; w.site.things.blinds.push([X - w.dx * u, y + high * .93, Z - w.dz * u, w.yaw, [v * .92, 1, 1], canvas]);
  }
}

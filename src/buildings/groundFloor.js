import { STOREY } from '#city/facts';
import * as FACTS from '#city/facts';
import { shopObjects } from './livedDetails.js';
import { schedule } from './business.js';
import { hasDisplays } from './displays.js';
import { storeys, bayOf } from './footing.js';
import { H, TILE } from '../shared/land.js';
import PARTS from './parts.json';
import { showPhoto } from './photoFront.js';
import { INDUSTRY } from './places.js';
import { displayRoom, variantRoom, roomSeed } from './shopRooms.js';
import { doorCentre, frontage } from './shops.js';
import { GROUND, LAY, shutterPart } from './facadeSheets.js';
import { KINDS, VACANT, unknown } from './trades.js';
import { THREE, hash, pick } from '../shared/util.js';
import { WHITE } from './wall.js';
/* The ground floor of a wall: a photograph of it, or shops, doors and gates side by side, or a plain wall. */
const AWNINGS = ['#89483e', '#365448', '#b29968', '#3d5061', '#d3c7b1', '#673c3e'];
/** Shopfronts known from photographs of the street, by where they are. */
const REAL = {};
const SHOPFRONTS = FACTS.SHOPFRONTS;
if (SHOPFRONTS) for (const [n, p] of Object.entries(PARTS)) if (GROUND.includes(n)) { const x = p.x + SHOPFRONTS[0], z = p.z + SHOPFRONTS[1]; (REAL[Math.round(x / 30) + ',' + Math.round(z / 30)] ??= []).push([GROUND.indexOf(n), x, z]); }
const realAt = (x, z) => { const o = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) o.push(...REAL[Math.round(x / 30) + i + ',' + (Math.round(z / 30) + j)] ?? []); return o.filter(p => Math.hypot(p[1] - x, p[2] - z) < 4); };
/** Draws it, and says how high the floors above begin and how many there are. `photo` shows the foot of the wall. */
export function groundFloor(w, photo) {
  const { hi, len, look, footed } = w, { base, floors } = storeys(hi, footed ? (w.ground(len * .15) + w.ground(len / 2) + w.ground(len * .85)) / 3 : 0, STOREY);
  if (photo) underPhoto(w, photo, base);
  else if (w.street) row(w, base);
  else if (w.house.alone && len > 2.6) {
    const y = footed ? Math.min(w.ground(len / 2), base - 2.2) : 0; if (footed) w.plinth(0, len, y);
    w.quad(0, len, y, base, 0, 0, Math.max(1, Math.round(len / look.bay)), 1, LAY.open(look.open), 3);
  } else {
    if (footed) w.plinth(0, len, Math.min(0, base));
    if (base > 0) w.quad(0, len, 0, base, 0, 0, len / 3.4, 1, LAY.plain);
  }
  return { base, floors };
}
function underPhoto(w, photo, base) {
  const { len } = w, top = Math.min(base, photo[0].cut); showPhoto(w, photo, 0, top);
  if (top >= base - .05) return;
  // a plain band over the shops, with the ledge the balconies stand on
  const pale = w.color.clone().lerp(WHITE, .25), out = .16, low = base - .24;
  w.quad(0, len, top, base, 0, top / 3, len / 3, base / 3, LAY.plain);
  w.quad(0, len, low, base, 0, 0, len / 3, .08, LAY.plain, 1, pale, out);
  w.soffit(out, low, .1, pale); w.shelf(out, base, .1, pale);
}
/** Shops, doors and gates along the street, each some 4 m wide. */
function row(w, base) {
  const { site, house, len, dx, dz } = w, { ox, oz } = site, n = Math.max(1, Math.round(len / 4.3)), wide = len / n;
  const real = realAt((w.x0 + w.x1) / 2 + ox, (w.z0 + w.z1) / 2 + oz), tenants = house.pub ? new Map() : frontage(w.x1 + ox, w.z1 + oz, dx, dz, wide, n, site.used);
  // Keep an entrance where possible. Do not cover a recorded shop.
  const entry = Array.from({ length: n }, (_, i) => i).filter(i => !tenants.has(i)).sort((a, b) => Math.abs(a - n / 2) - Math.abs(b - n / 2))[0];
  for (let j = 0; j < n; j++) {
    const s = j * wide, e = (j + 1) * wide, y0 = w.footed ? w.ground((j + .5) * wide) : 0, bay = bayOf(base, y0);
    if (!bay) { w.plinth(s, e, base); continue; } // the pavement has climbed past it
    if (w.footed) w.plinth(s, e, y0);
    if (bay.top < base) w.quad(s, e, bay.top, base, 0, bay.top / 3, wide / 3, base / 3, LAY.plain);
    unit(w, { s, e, wide, y0, top: bay.top, tall: bay.top - y0, record: tenants.get(j), real: real[j - (n >> 1)], entry: j === entry, only: n === 1, ...addressOf(w, j + .5, wide) });
  }
}
/** Where a unit is, and the numbers its luck is drawn from. */
function addressOf(w, j, wide) {
  const X = w.x1 - w.dx * j * wide, Z = w.z1 - w.dz * j * wide, A = Math.round((X + w.site.ox) * 10), B = Math.round((Z + w.site.oz) * 10);
  return { X, Z, A, B, seed: Math.floor(hash(A, B, 9) * 16000) };
}
function unit(w, u) {
  const { house, look } = w, { s, e, wide, y0, top, A, B, real, seed } = u, door = isDoor(w, u);
  if (!door && !real) {
    if (house.use === INDUSTRY && wide > 2.6 && hash(A, B, 22) < .4) return w.quad(s, e, y0, top, 0, 0, 1, 1, LAY.shop + shutterPart(seed)); // gates
    if (house.pub) return w.quad(s, e, y0, top, 0, 0, Math.max(1, Math.round(wide / look.bay)), 1, LAY.open(look.open), 3, w.color, 0, seed); // a public building has windows down to the street, not shops
  }
  const closed = isClosed(u), part = partOf(w, u, door, closed);
  if (part < 0) return shop(w, u);
  if (!real && closed && !door) roadworks(w, u);
  if (door && !real) (w.site.t.entries ??= []).push({ x: u.X + w.site.ox, z: u.Z + w.site.oz, nx: w.nx, nz: w.nz, w: wide, seed });
  w.quad(s, e, y0, top, 0, 0, 1, 1, LAY.shop + part);
}
function isDoor(w, { record, entry, only, A, B }) {
  if (!entry) return false;
  return w.house.pub ? w.len > 8 : !record && (!only || hash(A, B, 21) < .36);
}
const isClosed = ({ record, A, B }) => record ? record.type < 0 && hash(A, B, 23) < .45 : hash(A, B, 22) < .42;
/** Which of the drawn doors and shutters closes the unit, or -1 for an open shop. */
function partOf(w, { real, tall, wide, seed }, door, closed) {
  if (real) return real[0];
  if (door || tall < 3.1 || wide < 2.6) return w.look.old ? seed % 5 : 5;
  return closed ? shutterPart(seed) : -1;
}
/** Before a few of the closed shops the pavement is up. */
function roadworks(w, { X, Z, y0, wide, seed }) {
  const { site: { t, ox, oz, things }, nx, nz, dx, dz } = w;
  if (wide <= 3.5 || w.hi <= 7 || seed % 33 !== 0 || t.street(X + nx * 1.1, Z + nz * 1.1) <= H(X + ox + nx * 1.1, Z + oz + nz * 1.1) + .04) return;
  things.works.push([X, y0, Z, w.yaw, 1]);
  t.solid.push(Object.assign([X + ox + nx * 1.04 - dx * 1.45, Z + oz + nz * 1.04 - dz * 1.45, X + ox + nx * 1.04 + dx * 1.45, Z + oz + nz * 1.04 + dz * 1.45], { low: true }));
}
/** A shop with its window, blind, sign and awning. */
function shop(w, u) {
  const { site: { t, ox, oz, things }, nx, nz, yaw } = w, { s, e, wide, y0, top, tall, X, Z, A, B, record, seed } = u;
  // Unknown addresses get an unbranded display. Trade signs and projecting crosses require a corresponding census record.
  const trade = !record ? unknown(seed) : record.type < 0 ? VACANT : record.type;
  const room = hasDisplays() ? displayRoom(trade, record?.name, seed) : -1, type = trade === 25 && room >= 0 && room <= 3 ? 0 : trade, code = schedule(type, room, seed);
  const U = Math.round(wide * 20), V = Math.round(tall * 20); // whole numbers change nothing on the sheet: they tell the shader the size of the front, in 5 cm
  w.quad(s, e, y0, top, U, V, U + 1, V + 1, LAY.store + type, code, w.color, 0, roomSeed(trade === VACANT ? room : variantRoom(room, seed), seed));
  things.shutters.push([X, y0, Z, yaw, [wide * .91, tall * .79, 1]]);
  const door = doorCentre(type), cfg = FACTS.STREET_DETAIL;
  t.panes.push({ x: X + ox, z: Z + oz, nx, nz, code, w: wide, type, seed, room, door }); // people stop to look in: company.js
  const canopy = cfg && record && tall > 3.4 && wide > 2.8 && KINDS[type].awning >= .22;
  const awning = type !== 5 && (canopy || tall > 4.25) && hash(A, B, 47) < KINDS[type].awning;
  if (cfg && record?.type >= 0 && things.menu.length + things.crates.length < w.site.detail * 4)
    streetSide(w,u,cfg.furniture[type],door);
  if (record) nameShop(w, u, type, code, awning);
  if (type === 5) things.crosses.push([X - w.dx * wide * .37, y0 + tall * .702, Z - w.dz * wide * .37, yaw, .75, new THREE.Color(-code / 16384, 1, 1)]);
  else if (awning) {
    const striped = canopy && hash(A,B,54) < .71;
    const mount = canopy ? Math.min(tall-.25,Math.max(3,tall*.76)) : tall*.655;
    things[striped?'stripe':'awn'].push([X+nx*.02,y0+mount,Z+nz*.02,yaw,
      [wide*(canopy ? .78+.1*hash(A,B,48) : .87),canopy ? .75 : 1,canopy ? .8+.37*hash(A,B,49) : 1],pick(cfg?.awnings??AWNINGS,hash(A,B,4))]);
  }
}
/** Sidewalk furniture stays close to the window and leaves room to pass. */
function streetSide(w, { X, Z, wide, seed }, kind, door) {
  if (!kind) return;
  const { site: { t, ox, oz, things }, nx, nz, yaw } = w;
  const point = (a,b) => [X+nz*a+nx*b,Z-nx*a+nz*b];
  const obstacles = t.W.things;
  const free = (a,b) => {
    const [x,z] = point(a,b);
    return x > .3 && z > .3 && x < TILE-.3 && z < TILE-.3 && t.paved(x,z);
  };
  const p = shopObjects(kind,seed,wide,door,free);
  if (!p) return;
  const [x,z] = point(p.along,p.out);
  if ([obstacles.table,obstacles.bench,obstacles.bus,obstacles.kiosk,obstacles.bins,t.W.trees].some(list =>
    list.some(([a,b]) => Math.abs(a-x)<1.9 && Math.abs(b-z)<1.9))) return;
  things[kind].push([x,t.street(x,z)-w.base,z,yaw+(hash(seed,74)-.5)*.24,1]);
  const [a,b]=point(p.along-p.half,p.out),[c,d]=point(p.along+p.half,p.out);
  t.solid.push(Object.assign([a+ox,b+oz,c+ox,d+oz],{low:true}));
}

/** The sign over the window, once for each name in a tile. */
function nameShop({ site: { labels, things }, nx, nz, yaw }, { X, Z, y0, tall, wide, record, seed }, type, code, awning) {
  const label = record.name, key = label?.toUpperCase() || type;
  if (!(label || KINDS[type].title) || labels.has(key)) return;
  labels.add(key); things.signs.push([X + nx * .026, y0 + tall * .715, Z + nz * .026, yaw, wide, label, type, seed, awning, code]);
}

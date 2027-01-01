import { THREE, box, merge } from '../shared/util.js';
import { CLOTH, SLAB, label, materials, title } from './decor.js';
/* Makes the rooms of a museum out of its floor (plan.js): walls with the openings cut out, floor, ceiling, mouldings, and the frames. The pictures in them
   come later, see pictures.js. */
const DOOR = 2.7; // metres: how high the passages are
const MOULD = [[0, .012], [.012, .05], [.035, .062], [.06, .038], [.085, .05], [.11, .085], [.135, .07], [.15, .02], [.15, 0]]; // a frame cut across: how far out from the picture, how far from the wall

/** Flat pieces gathered for one material. */
class Sheet {
  p = []; n = []; uv = []; i = [];
  /** Four corners, left to right and then up, as seen from the side the normal points to. */
  quad(a, b, c, d, n, [u0, v0, u1, v1]) {
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let t = 0; t < 4; t++) this.n.push(...n);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A piece of wall from (x0, z0) to (x1, z1), left to right for who stands before it. */
  wall(x0, z0, x1, z1, y0, y1, size) { const l = Math.hypot(x1 - x0, z1 - z0), u = (x0 + z0) / size; this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [(z0 - z1) / l, 0, (x1 - x0) / l], [u, y0 / size, u + l / size, y1 / size]); }
  /** A level piece, seen from above or from below. */
  level([x0, z0, x1, z1], y, up, size) { const uv = [x0 / size, -z1 / size, x1 / size, -z0 / size]; if (up) this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], uv); else this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], uv); }
  mesh(material) {
    const g = new THREE.BufferGeometry(), set = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2); g.setIndex(this.i);
    return new THREE.Mesh(g, material);
  }
}

/** The four walls of a room, left to right from inside, each with the openings in it as stretches from its left end. */
function wallsOf({ box: [x0, z0, x1, z1] }, passages) {
  const meets = (a, b) => Math.abs(a - b) < .01;
  return [
    { from: [x0, z0], to: [x1, z0], holes: passages.filter(p => meets(p[3], z0) && p[0] >= x0 && p[2] <= x1).map(p => [p[0] - x0, p[2] - x0]) },
    { from: [x1, z0], to: [x1, z1], holes: passages.filter(p => meets(p[0], x1) && p[1] >= z0 && p[3] <= z1).map(p => [p[1] - z0, p[3] - z0]) },
    { from: [x1, z1], to: [x0, z1], holes: passages.filter(p => meets(p[1], z1) && p[0] >= x0 && p[2] <= x1).map(p => [x1 - p[2], x1 - p[0]]) },
    { from: [x0, z1], to: [x0, z0], holes: passages.filter(p => meets(p[2], x0) && p[1] >= z0 && p[3] <= z1).map(p => [z1 - p[3], z1 - p[1]]) }
  ];
}
/** Walls of a room with what runs along them. */
function room(r, { passages, height }, cloth, stone, gilt) {
  for (const { from: [x0, z0], to: [x1, z1], holes } of wallsOf(r, passages)) {
    const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = -dz, nz = dx, turn = Math.atan2(nx, nz);
    const along = (a, off = 0) => [x0 + dx * a + nx * off, z0 + dz * a + nz * off], piece = (a, b, lo, hi) => cloth.wall(...along(a), ...along(b), lo, hi, CLOTH);
    const strip = (list, a, b, lo, hi, out) => { const [x, z] = along((a + b) / 2, out / 2); list.push(new THREE.BoxGeometry(b - a, hi - lo, out).rotateY(turn).translate(x, (lo + hi) / 2, z)); };
    let last = 0;
    for (const [a, b] of [...holes].sort((p, q) => p[0] - q[0]).concat([[l, l]])) {
      if (a > last) { piece(last, a, 0, height); strip(stone, last, a, 0, .22, .04); strip(stone, last, a, .74, .8, .03); }
      if (b > a) { // the opening, with a stone surround
        piece(a, b, DOOR, height);
        strip(stone, a - .16, a, 0, DOOR, .07); strip(stone, b, b + .16, 0, DOOR, .07); strip(stone, a - .24, b + .24, DOOR, DOOR + .2, .1); strip(gilt, a - .24, b + .24, DOOR + .2, DOOR + .23, .12);
      }
      last = b;
    }
    strip(stone, 0, l, height - .3, height, .16); strip(stone, 0, l, height - .42, height - .3, .08); strip(gilt, 0, l, height - .45, height - .42, .09);
  }
}
/** The sides and the lintel of a passage. */
function passage([x0, z0, x1, z1], across, stone) {
  if (across) { stone.wall(x1, z0, x1, z1, 0, DOOR, 1); stone.wall(x0, z1, x0, z0, 0, DOOR, 1); }
  else { stone.wall(x0, z0, x1, z0, 0, DOOR, 1); stone.wall(x1, z1, x0, z1, 0, DOOR, 1); }
  stone.level([x0, z0, x1, z1], DOOR, false, 1);
}
/** A gilt frame round a picture of w by h metres, its corners mitred, looking along +z. */
function frame(w, h) {
  const p = [], corner = (sx, sy, [out, deep]) => [sx * (w / 2 + out), sy * (h / 2 + out), deep];
  for (const [[ax, ay], [bx, by]] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) for (let i = 1; i < MOULD.length; i++) {
    const a = corner(ax, ay, MOULD[i - 1]), b = corner(bx, by, MOULD[i - 1]), c = corner(bx, by, MOULD[i]), d = corner(ax, ay, MOULD[i]);
    p.push(...d, ...c, ...b, ...d, ...b, ...a);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
/** All geometries as one mesh of one material. */
function joined(list, material) {
  const plain = list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (q !== g) g.dispose(); return q; });
  const all = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) { const a = new Float32Array(plain.reduce((n, g) => n + g.attributes[k].array.length, 0)); let at = 0; for (const g of plain) { a.set(g.attributes[k].array, at); at += g.attributes[k].array.length; } all.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  for (const g of plain) g.dispose();
  return new THREE.Mesh(all, material);
}
/** The great door to the park: two wings of wood, and daylight over them. */
function door([x, z, yaw]) {
  const g = new THREE.Group(), wood = [], put = (w, h, d, px, py, pz, color) => wood.push(box(w, h, d, px, py, pz, color));
  for (const s of [-1, 1]) { put(.86, 2.5, .07, s * .44, 1.25, .035, '#5b3a24'); for (const y of [.55, 1.35, 2.08]) put(.6, .58, .03, s * .44, y, .08, '#6f4a2e'); put(.04, .16, .06, s * .09, 1.12, .1, '#c9a24e'); put(.16, 3.3, .14, s * .97, 1.65, .07, '#d8cdb4'); }
  put(2.3, .2, .18, 0, 3.4, .09, '#d8cdb4'); put(1.8, .1, .12, 0, 2.55, .06, '#d8cdb4');
  g.add(new THREE.Mesh(merge(wood), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })));
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.78, .7), new THREE.MeshBasicMaterial({ color: '#dcebf5' })); sky.position.set(0, 2.95, .02); g.add(sky);
  g.position.set(x, 0, z); g.rotation.y = Math.PI - yaw; return g;
}

/** Gathers a museum piece by piece. */
class Builder {
  group = new THREE.Group(); ground = new Sheet(); roof = new Sheet(); jambs = new Sheet(); light = new Sheet(); stone = []; gilt = []; seats = [];
  constructor(floor) { this.floor = floor; this.M = materials(floor.rooms); }
  /** Something flat on a wall, at height `y` and `off` metres from it. */
  flat(w, h, material, { x, z, nx, nz, yaw }, y, off) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); m.position.set(x + nx * off, y, z + nz * off); m.rotation.y = yaw; this.group.add(m); return m;
  }
  print(w, h, map, at, y, off) { this.flat(w, h, new THREE.MeshStandardMaterial({ map, roughness: .8 }), at, y, off); }
  room(r, i) {
    const cloth = new Sheet(); room(r, this.floor, cloth, this.stone, this.gilt);
    this.group.add(cloth.mesh(this.M.walls[i])); this.ground.level(r.box, 0, true, SLAB); this.roof.level(r.box, this.floor.height, false, 1.25);
  }
  /** A passage, and over each side of it the name of the room it leads to. */
  passage(p) {
    const [x0, z0, x1, z1] = p, x = (x0 + x1) / 2, z = (z0 + z1) / 2, across = x1 - x0 > z1 - z0, sides = across
      ? [{ x, z: z1, nx: 0, nz: 1, yaw: 0 }, { x, z: z0, nx: 0, nz: -1, yaw: Math.PI }]
      : [{ x: x1, z, nx: 1, nz: 0, yaw: Math.PI / 2 }, { x: x0, z, nx: -1, nz: 0, yaw: -Math.PI / 2 }];
    passage(p, across, this.jambs); this.ground.level(p, 0, true, SLAB);
    sides.forEach((at, i) => { const far = sides[1 - i], to = this.floor.room(far.x + far.nx, far.z + far.nz); if (to) this.print(2, .25, title(to.name), at, DOOR + .48, .02); });
  }
  bench([x0, z0, x1, z1]) {
    const z = (z0 + z1) / 2; this.seats.push(new THREE.BoxGeometry(x1 - x0, .12, z1 - z0).translate((x0 + x1) / 2, .42, z));
    for (const x of [x0 + .25, x1 - .25]) this.gilt.push(new THREE.BoxGeometry(.1, .36, z1 - z0 - .1).translate(x, .18, z));
  }
  /** Frame, lamplight and card of a painting. Returns the canvas, still empty. */
  painting(h) {
    const wide = h.w + 2.2, high = Math.min(h.h + 2, 2 * (this.floor.height - .5 - h.y)), tx = h.nz, tz = -h.nx, lit = (s, up) => [h.x + h.nx * .006 + tx * s * wide / 2, h.y + up * high / 2, h.z + h.nz * .006 + tz * s * wide / 2];
    this.gilt.push(frame(h.w, h.h).rotateY(h.yaw).translate(h.x, h.y, h.z));
    this.light.quad(lit(-1, -1), lit(1, -1), lit(1, 1), lit(-1, 1), [h.nx, 0, h.nz], [0, 0, 1, 1]);
    const off = h.w / 2 + .42; this.print(.36, .1875, label(h.work), { ...h, x: h.x + tx * off, z: h.z + tz * off }, 1.3, .012);
    return this.flat(h.w, h.h, new THREE.MeshBasicMaterial({ color: '#2a2019' }), h, h.y, .014);
  }
  finish() {
    const { M } = this;
    this.group.add(this.ground.mesh(M.floor), this.roof.mesh(M.ceiling), this.jambs.mesh(M.stone), joined(this.stone, M.stone), joined(this.gilt, M.gilt), this.light.mesh(M.pool), door(this.floor.way));
    if (this.seats.length) this.group.add(joined(this.seats, M.seat));
    return this.group;
  }
}

/** All of it as a group. `pictures`: an empty canvas for each painting, in the order of `floor.hung`. */
export function build(floor) {
  const b = new Builder(floor);
  floor.rooms.forEach((r, i) => b.room(r, i)); floor.passages.forEach(p => b.passage(p)); floor.benches.forEach(p => b.bench(p));
  const pictures = floor.hung.map(h => b.painting(h)), group = b.finish();
  return { group, pictures, dispose() {
    group.removeFromParent();
    group.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  } };
}

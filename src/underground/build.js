import { THREE, canvas } from '../shared/util.js';
import { toPoints } from '../shared/ring.js';
import { fine, SUPPOSED } from './cave.js';
import { WALL, surfaces } from './rock.js';
/* Makes a place below ground out of its plan: walls along every outline, a floor, a roof that arches over the galleries, and the door to the street. */
const STEP = .8, ROWS = 5; // metres between corners of floor and roof, rows of corners up a wall
/** Uneven rock, a few centimetres either way: the same push for the same spot, so that pieces meet. */
const push = (x, y, z) => .022 * (Math.sin(x * 2.3 + y * 3.1) * Math.sin(z * 2.9 - y * 1.7) + .5 * Math.sin(x * 7.1 - z * 5.3 + y * 6));

/** Corners gathered for one material. */
class Sheet {
  p = []; uv = []; i = [];
  corner(x, y, z, u, v) { this.p.push(x, y, z); this.uv.push(u, v); return this.p.length / 3 - 1; }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
}

/** The walls, a sheet for each kind. The picture runs on round the corners. */
function walls(cave, sheets) {
  let along = 0, last = null;
  for (const s of cave.sides) {
    if (!last || last.x1 !== s.x0 || last.z1 !== s.z0) along = 0;
    last = s;
    const l = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), sheet = sheets[s.kind], rows = [];
    for (let r = 0; r <= ROWS; r++) {
      const y = cave.height * r / ROWS, k = r === ROWS ? 0 : 1; // the top row meets the roof
      rows.push([[s.x0, s.z0, along], [s.x1, s.z1, along + l]].map(([x, z, u]) => sheet.corner(x + k * push(x, y, z), y, z + k * push(z, y, x), u / WALL.long, y / WALL.high)));
    }
    for (let r = 0; r < ROWS; r++) { const [a, b] = rows[r], [c, d] = rows[r + 1]; sheet.i.push(a, b, c, b, d, c); }
    along += l;
  }
}
/** Floor and roof over one outline with its holes. */
function floors(cave, [kind, rings], ground, roof) {
  const [outline, ...holes] = rings.map(r => toPoints(r).map(([x, z]) => new THREE.Vector2(x, z))), all = [outline, ...holes].flat();
  const triangles = fine(THREE.ShapeUtils.triangulateShape(outline, holes).map(t => t.map(i => [all[i].x, all[i].y])), STEP);
  const index = new Map(), at = (x, z) => {
    const key = x.toFixed(4) + ',' + z.toFixed(4);
    if (!index.has(key)) index.set(key, [ground.corner(x, 0, z, x / 2.2, z / 2.2), roof.corner(x, cave.roof(x, z), z, x / 2.2, z / 2.2)]);
    return index.get(key);
  };
  for (const t of triangles) { const q = t.map(p => at(...p)); ground.i.push(...q.map(c => c[0])); roof.i.push(...q.map(c => c[1])); }
}
/** Steps seen through an opening: up into lamplight or down into the dark. */
function flight(down) {
  const c = canvas(128, 192), g = c.getContext('2d'), n = 11;
  g.fillStyle = '#0a0604'; g.fillRect(0, 0, 128, 192);
  for (let i = 0; i < n; i++) { // from the nearest step to the farthest
    const k = i / n, w = 128 * (1 - .5 * k), tall = 15 * (1 - .55 * k), y = down ? 120 + 72 * (1 - k) ** 1.5 : 192 - 150 * (1 - (1 - k) ** 1.6), l = down ? 1 - .92 * k : .75 - .5 * k, tone = (r, q) => `rgb(${[178, 142, 104].map(v => v * l * r * q | 0)})`;
    g.fillStyle = tone(1, 1); g.fillRect(64 - w / 2, y - tall, w, tall * .45); g.fillStyle = tone(1, .5); g.fillRect(64 - w / 2, y - tall * .55, w, tall * .6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** An opening in the wall: with daylight and steps up to it, or with a flight of stairs. */
function door([x, z, yaw], stair) {
  const g = new THREE.Group(), out = new THREE.PlaneGeometry(1, stair ? 1.9 : 1.5).rotateY(Math.PI), frame = new THREE.MeshStandardMaterial({ color: stair ? '#6b5540' : '#4a3d30', roughness: .9 }), sky = stair ? new THREE.MeshBasicMaterial({ map: flight(stair.down) }) : new THREE.MeshBasicMaterial({ color: '#dbe9f2' });
  const wall = stair ? -.24 : -.1; // stairs stand out a little more: the wall behind them may be bent
  const put = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); };
  put(new THREE.Mesh(out, sky), 0, stair ? .95 : 1.15, wall);
  for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.BoxGeometry(.14, 1.95, .1 - wall), frame), s * .57, .97, wall);
  put(new THREE.Mesh(new THREE.BoxGeometry(1.28, .14, .1 - wall), frame), 0, 1.95, wall);
  if (!stair) for (let i = 0; i < 2; i++) put(new THREE.Mesh(new THREE.BoxGeometry(1, .2, .28), frame), 0, .1 + i * .2, -.42 + i * .28);
  if (!stair) { const day = new THREE.PointLight('#cfe2f2', 9, 9, 1.6); day.position.set(0, 1.5, -.8); g.add(day); }
  g.position.set(x, 0, z); g.rotation.y = -yaw; return g;
}
/** The whole place as a group, with its `sky` to color, and what it takes to let go of it. */
export function build(cave) {
  const group = new THREE.Group(), M = surfaces(cave.look), sides = M.walls.map(() => new Sheet()), grounds = M.floors.map(() => new Sheet()), roofs = M.floors.map(() => new Sheet());
  walls(cave, sides);
  for (const f of cave.floors) floors(cave, f, grounds[f[0]], roofs[f[0]]);
  sides.forEach((s, i) => s.i.length && group.add(s.mesh(M.walls[i])));
  grounds.forEach((s, i) => s.i.length && group.add(s.mesh(M.floors[i])));
  roofs.forEach((s, i) => s.i.length && group.add(s.mesh(i === SUPPOSED ? M.floors[i] : M.roof)));
  if (cave.way) group.add(door(cave.way));
  for (const s of cave.stairs) group.add(door(s.way, s));
  return { group, dispose() {
    group.removeFromParent();
    group.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } });
  } };
}

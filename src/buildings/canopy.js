import { THREE, box, merge, tint } from '../shared/util.js';
import { postsUnder } from '../shared/posts.js';
import { area } from '../shared/ring.js';

// Open roofs that the municipal map draws like houses: filling stations, shelters, covered yards.
// tools/passes/small_structures.py marks them with 3 in the fourth place of a unit. The outline is the
// map's; clearance, posts and fittings are estimates. One can pass and ride beneath.
export const OPEN_ROOF = 3;
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .2 });
const light = new THREE.MeshBasicMaterial({ color: '#fff1c8' });

export function openRoof(t, u) {
  if (u.pub !== OPEN_ROOF) return false;
  const { rings } = u, { spots, angle } = postsUnder(rings), o = rings[0];
  const small = Math.abs(area(o)) < 45, clear = small ? 2.6 : 4.3, deep = small ? .16 : .5, y = u.base + clear, V = r => { const p = []; for (let i = 0; i < r.length; i += 2) p.push(new THREE.Vector2(r[i], -r[i + 1])); return p; };
  const shape = new THREE.Shape(V(o)); for (const h of rings.slice(1)) shape.holes.push(new THREE.Path(V(h)));
  const slab = (from, high, color) => tint(new THREE.ExtrudeGeometry(shape, { depth: high, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y + from, 0), color);
  const parts = [slab(0, deep * .8, '#d9d8d2'), slab(deep * .8, deep * .2, '#8d9190')], lamps = [];
  for (const [x, z] of spots) {
    const g = t.height(x, z) - .15, w = small ? .09 : .24; parts.push(box(w, y - g, w, x, (y + g) / 2, z, '#a4a8a6'));
    t.solid.push([x + t.ox - w / 2, z + t.oz, x + t.ox + w / 2, z + t.oz]); t.solid.push([x + t.ox, z + t.oz - w / 2, x + t.ox, z + t.oz + w / 2]);
    if (!small) lamps.push(box(1.2, .04, .16, 0, 0, 0, '#fff').rotateY(-angle).translate(x + Math.cos(angle), y - .02, z + Math.sin(angle)));
  }
  for (const [list, material] of [[parts, paint], [lamps, light]]) if (list.length) { const mesh = new THREE.Mesh(merge(list), material); mesh.castShadow = mesh.receiveShadow = material === paint; t.own(mesh); }
  return true;
}

// A house over a street: tools/passes/under_houses.py gives it 6 in the fourth place, and walls that begin above the traffic.
export const OVER = 6;
const concrete = new THREE.MeshStandardMaterial({ color: '#8f8d86', roughness: .95 });
/** How far over its base a house begins. */
export const footOf = u => u.pub === OVER ? Math.min(...u.walls.map(w => w[4])) : 0;
/** What one sees of it from below. */
export function underside(t, u) {
  const V = r => { const p = []; for (let i = 0; i < r.length; i += 2) p.push(new THREE.Vector2(r[i], r[i + 1])); return p; };
  const shape = new THREE.Shape(V(u.rings[0])); for (const h of u.rings.slice(1)) shape.holes.push(new THREE.Path(V(h)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).translate(0, u.base + u.foot, 0), concrete); mesh.receiveShadow = true; t.own(mesh);
}

import { THREE, shapeFrom } from '../shared/util.js';
import { Flock, roosts } from './flocks.js';
import { loft, blob, body, herd, paintBy } from '../shared/creature.js';
import { lampLevel } from '../street/lamps.js';
import { wet } from '../sky/weather.js';
import { TILE, reaches } from '../shared/land.js';
/* Pigeons: two bodies, one that walks and one that flies, drawn many at a time. The wings and the pecking neck move on the graphics card. */
const grey = '#7e858d', pale = '#a9afb4', dark = '#3a3e45', neck = '#48635a', violet = '#6d5674', pink = '#c0574c', beak = '#34302f';
// rig: 1 the neck, bending round a point; 2 and 3 the wings, right and left, by how far out
function torso(air) {
  const pitch = air ? 0 : .42, up = z => air ? .0 : -z * pitch, y0 = air ? 0 : .098, seg = 10;
  const at = (z, y, rx, ry, c) => [0, y0 + y + up(z), z, rx, ry, c];
  const trunk = loft([at(-.082, .012, .012, .012, violet), at(-.07, .008, .034, .036, violet), at(-.04, 0, .046, .05, grey), at(0, -.002, .05, .05, pale), at(.045, .002, .04, .036, pale), at(.085, .008, .024, .018, grey), at(.11, .01, .02, .009, grey)], seg);
  const tail = loft([at(.095, .01, .02, .007, grey), at(.15, .008, air ? .045 : .022, .004, grey), at(.172, .007, air ? .05 : .023, .003, dark), at(.176, .007, .01, .002, dark)], 6);
  const n = air ? [[0, .008, -.07, .03, .032, violet], [0, .014, -.1, .022, .023, neck], [0, .02, -.122, .019, .02, grey], [0, .02, -.138, .012, .013, grey], [0, .016, -.144, .004, .004, grey]]
    : [[0, .125, -.062, .033, .035, violet], [0, .165, -.078, .024, .024, neck], [0, .196, -.084, .018, .018, neck], [0, .212, -.09, .0195, .019, grey], [0, .217, -.106, .015, .014, grey], [0, .213, -.118, .004, .004, grey]];
  const h = n.at(-2), head = [loft(n, 8), loft([[0, h[1] - .002, h[2] - .008, .006, .005, beak], [0, h[1] - .007, h[2] - .032, .002, .002, beak]], 5), ...[-1, 1].map(s => blob([s * .014, h[1] + .003, h[2] + .004], [.0032, .004, .004], '#b0522c', 5))];
  return { trunk, tail, head };
}
function standing() {
  const { trunk, tail, head } = torso(false), wings = [-1, 1].map(s => loft([[s * .034, .128, -.06, .012, .026, pale], [s * .047, .108, -.01, .012, .036, pale], [s * .043, .092, .035, .011, .03, dark], [s * .034, .076, .07, .01, .02, pale], [s * .024, .056, .11, .008, .012, dark], [s * .016, .04, .15, .004, .005, dark]], 7));
  const legs = [-1, 1].flatMap(s => [loft([[s * .02, .062, .012, .0065, .0065, pink], [s * .021, .006, .004, .004, .004, pink]], 5), loft([[s * .021, .005, .016, .004, .004, pink], [s * .021, .004, -.03, .003, .003, pink]], 4)]);
  return body([[trunk], [tail], ...wings.map(w => [w]), ...legs.map(l => [l]), ...head.map(g => [g, (x, y) => [1, .1, -.04, Math.min(1, Math.max(0, (y - .11) / .06))]])]);
}
// a wing in the air is a blade: broad by the body, swept back and pointed at the tip; `few` leaves out every other row
function blade(s, few = 0) {
  const rows = [[.03, -.055, .06], [.09, -.078, .055], [.16, -.075, .05], [.23, -.03, .052], [.3, .035, .058], [.325, .06, .064]].filter((_, i) => !few || i === 0 || i === 2 || i === 5), p = [], c = [], index = [], C = new THREE.Color();
  rows.forEach(([x, a, b], i) => { for (let j = 0; j < 4; j++) { const t = j / 3, z = a + (b - a) * t; p.push(s * x, .022 - t * .006 + .006 * Math.sin(t * 3), z); C.set(i >= rows.length - (few ? 1 : 2) || j === 3 ? dark : j === 2 && i > 0 ? '#5a6068' : pale).toArray(c, c.length); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; s > 0 ? index.push(a, a + 1, b, a + 1, b + 1, b) : index.push(a, b, a + 1, a + 1, b, b + 1); }
  return shapeFrom(p, { colors: c, index });
}
function flying() {
  const { trunk, tail, head } = torso(true);
  return body([[trunk], [tail], ...head.map(g => [g]), ...[1, -1].map(s => [blade(s), x => [s > 0 ? 2 : 3, 0, 0, Math.abs(x)]])]);
}
/** The same two birds with few corners, for those too far off to tell. */
const plain = air => {
  const p = air ? 0 : .42, y = z => (air ? 0 : .098) - z * p, trunk = loft([[0, y(-.08), -.08, .015, .015, violet], [0, y(-.03), -.03, .048, .05, grey], [0, y(.045), .045, .04, .036, pale], [0, y(.17), .17, .024, .005, dark]], 5);
  if (air) return body([[trunk], [loft([[0, .008, -.07, .03, .03, violet], [0, .02, -.144, .01, .01, grey]], 4)], ...[1, -1].map(s => [blade(s, 1), x => [s > 0 ? 2 : 3, 0, 0, Math.abs(x)]])]);
  const neckOf = (x, y) => [1, .1, -.04, Math.min(1, Math.max(0, (y - .11) / .06))]; return body([[trunk], [loft([[0, .12, -.062, .033, .035, violet], [0, .19, -.084, .018, .019, neck], [0, .214, -.118, .008, .008, grey]], 5), neckOf], [loft([[0, .06, .012, .022, .005, pink], [0, 0, .004, .018, .004, pink]], 3)]]);
};
const rig = `attribute vec4 aRig; attribute vec4 iD;
void rigged(inout vec3 p, inout vec3 n){
  if(aRig.x>.5 && aRig.x<1.5){ float a=iD.x*aRig.w, c=cos(a), s=sin(a); vec2 q=p.yz-aRig.yz; p.yz=vec2(q.x*c+q.y*s,-q.x*s+q.y*c)+aRig.yz; n.yz=vec2(n.y*c+n.z*s,-n.y*s+n.z*c); p.z+=iD.y*aRig.w; }
  else if(aRig.x>1.5){ float side=aRig.x<2.5?1.:-1., w=max(0.,aRig.w-.03), a=iD.z*(sin(iD.w)*.95+.18), b=iD.z*(sin(iD.w-.9)*.75); // the hand follows the arm
    float in_=min(w,.13), out_=w-in_; vec2 e=vec2(cos(a),sin(a))*in_+vec2(cos(a+b),sin(a+b))*out_; p.x=side*(.03+e.x); p.y+=e.y; float t=out_>0.?a+b:a; n=vec3(-side*sin(t)*n.y,cos(t)*n.y,n.z); }
}
`;
const ink = ['#ffffff', '#ffffff', '#d3dae2', '#ffffff', '#8d9198', '#6a6d74', '#e8e4dc', '#b98f78', '#dfe6ee', '#ffffff'].map(c => new THREE.Color(c)), pale_ = new THREE.Color(2.1, 2.05, 1.95);
export function pigeons(scene, tiles, ground, hi) {
  const cap = hi ? 640 : 260, near = hi ? 24 : 14, reach = hi ? 85 : 55, group = new THREE.Group(); scene.add(group);
  const mat = paintBy(rig, { roughness: .78, side: THREE.DoubleSide });
  const make = g => { const o = herd(g, mat, cap); group.add(o); return o; };
  const sit = make(standing()), fly = make(flying()), sitFar = make(plain(false)), flyFar = make(plain(true)), all = [sit, fly, sitFar, flyFar], live = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3();
  const free = (x, z) => ground.raised(x, z), floor = (x, z) => ground.height(x, z);
  return { live, /** Where a flock last took off, until somebody hears it. */ rose: null, reset() { live.clear(); }, nearest(me) { let b = null, d = 26; for (const f of live.values()) { const q = Math.hypot(f.x - me.x, f.z - me.z); if (q < d && !f.away) { d = q; b = f; } } return b; },
    update(dt, me, movers, feet, at) {
      const roost = lampLevel.value > .55 || wet.uRain.value > .75, X = Math.floor(me.x / TILE) * TILE, Z = Math.floor(me.z / TILE) * TILE; group.position.set(X, 0, Z); for (const o of all) o.count = 0; let total = 0;
      for (const t of tiles.at.values()) {
        if (!t.ready || !reaches(t, me, reach)) continue;
        for (const r of t.roosts ??= roosts(t)) {
          const x = t.ox + r.x, z = t.oz + r.z, d = Math.hypot(x - me.x, z - me.z), f = live.get(r);
          if (!f && d < reach && !roost) live.set(r, new Flock({ ...r, x, z, n: hi ? r.n : Math.ceil(r.n * .75) }, floor, free)); else if (f && d > reach + 12) live.delete(r);
        }
      }
      for (const [r, f] of [...live].sort(([, a], [, b]) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))) { // where there are too many, the nearest are drawn
        if (Math.hypot(f.x - me.x, f.z - me.z) > reach + 30) { live.delete(r); continue; }
        const n = f.update(dt, movers, roost); if (n > 2 && !roost) this.rose = { x: f.x, z: f.z, n };
        if (f.away && f.birds.every(b => b.air && b.since > 6)) { live.delete(r); continue; }
        for (const b of f.birds) {
          if (total >= cap || b.air && f.away && b.since > 6) continue; const d = Math.hypot(b.x - at.x, b.z - at.z), o = d < near ? b.air ? fly : sit : b.air ? flyFar : sitFar, i = o.count++; total++;
          if (b.air) { const climb = Math.max(-.5, Math.min(.9, Math.atan2(b.vy, Math.max(1.5, Math.hypot(b.vx, b.vz))))); Q.setFromEuler(E.set(climb, b.yaw, b.bank)); } else { Q.setFromEuler(E.set(0, b.yaw, 0)); if (d < 34) feet.put(b.x, b.y, b.z, b.yaw, .1, .19, d * 1.6); }
          M.compose(V.set(b.x - X, b.y, b.z - Z), Q, S.setScalar(b.size)); o.setMatrixAt(i, M);
          // the head stays behind and jerks forward with every step, and goes down to peck
          const step = b.step / .11 % 1, p = b.peck > 0 ? Math.sin((.55 - b.peck) / .55 * Math.PI) : 0; o.geometry.attributes.iD.setXYZW(i, b.air ? 0 : 2.1 * p, b.air ? 0 : (step < .3 ? step / .3 : 1 - (step - .3) / .7) * -.022, b.flap, b.beat * Math.PI * 2);
          (b.tone > .965 ? pale_ : ink[b.tone * 10 | 0]).toArray(o.instanceColor.array, i * 3);
        }
      }
      for (const o of all) { o.visible = o.count > 0; if (o.visible) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = o.geometry.attributes.iD.needsUpdate = true; }
    } };
}

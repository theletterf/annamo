import { THREE, canvas } from '../shared/util.js';
import { blob, body, herd, loft, paintBy } from '../shared/creature.js';
import { BAT, RAT, Runner, chance, dangle, settle } from './dwellers.js';
/* Draws who lives below ground (dwellers.js). Each kind is one call to the graphics card, whatever their number. */
const RATS = 5, BATS = 3; // at most: a small place has fewer
// aRig: 1 a leg and when it steps; 2 the tail and how far along; 3 a wing and how far out. iD: the beat, and how much of it is seen
const RIG = `attribute vec4 aRig; attribute vec4 iD;
void rigged(inout vec3 p, inout vec3 n){
  if(aRig.x==1.) p.z+=sin(iD.x+aRig.y)*.016*iD.y*aRig.z;
  else if(aRig.x==2.) p.x+=sin(iD.x*.4-aRig.y*16.)*aRig.y*(.12+.14*iD.y);
  else if(aRig.x==3.){ p.y+=sin(iD.x)*aRig.y*.8*iD.y; p.x*=mix(.22,1.,iD.y); }
}
`;

/** A rat, 20 cm without its tail. Ahead is -z. */
function rat() {
  const fur = '#4f463d', belly = '#5e544a', skin = '#a57f74';
  const trunk = loft([[0, .032, .085, .012, .012, fur], [0, .037, .06, .03, .028, fur], [0, .04, .015, .036, .034, fur], [0, .037, -.03, .029, .028, belly], [0, .039, -.065, .021, .021, fur], [0, .034, -.095, .012, .012, fur], [0, .031, -.112, .004, .004, skin]]);
  const tail = loft(Array.from({ length: 8 }, (_, i) => [0, .03 - .024 * Math.min(1, i / 4), .08 + i * .027, .0065 - i * .0006, .0065 - i * .0006, skin]), 5);
  const parts = [[trunk], [tail, (x, y, z) => [2, Math.max(0, z - .08), 0, 0]]];
  for (const s of [-1, 1]) {
    parts.push([blob([s * .019, .06, -.06], [.011, .012, .004], skin, 6)], [blob([s * .0135, .043, -.084], [.004, .004, .004], '#050404', 6)]);
    for (const [z, beat] of [[-.035, 0], [.05, Math.PI]]) parts.push([blob([s * .024, .013, z], [.008, .015, .012], fur, 6), (x, y) => [1, beat + (s > 0 ? Math.PI : 0), 1 - Math.min(1, y / .03), 0]], [blob([s * .025, .004, z - .009], [.006, .004, .013], skin, 6), () => [1, beat + (s > 0 ? Math.PI : 0), 1, 0]]);
  }
  return body(parts);
}
/** One wing of a bat: skin between long fingers. */
function wing(s) {
  const p = [[.012, -.02], [.09, -.05], [.15, -.03], [.19, .02], [.13, .025], [.1, .05], [.06, .03], [.012, .045]].map(([x, z]) => [s * x, .0, z]);
  return fan(p, '#2b211c');
}
/** A flat shape: a fan round its first corner. */
function fan(points, color) {
  const g = new THREE.BufferGeometry(), C = new THREE.Color(color), index = [];
  for (let i = 1; i < points.length - 1; i++) index.push(0, i, i + 1);
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(points.flatMap(() => C.toArray()), 3));
  g.setIndex(index); g.computeVertexNormals(); return g;
}
function bat() {
  const fur = '#3a2c24', parts = [[blob([0, 0, 0], [.017, .016, .034], fur)], [blob([0, .004, -.038], [.013, .012, .014], fur)]];
  for (const s of [-1, 1]) parts.push([blob([s * .008, .017, -.038], [.005, .011, .003], '#57423a', 5)], [wing(s), x => [3, Math.abs(x), 0, 0]]);
  return body(parts);
}
/** A spider head down on its thread, 6 cm across its legs. */
function spider() {
  const dark = '#1d1512', parts = [[blob([0, .012, 0], [.009, .012, .009], '#2c201a', 7)], [blob([0, -.004, 0], [.006, .006, .006], dark, 6)]];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * .5, knee = [s * .017 * Math.cos(a), .01 + (i - 1.5) * .006, .017 * Math.sin(a)], foot = [s * .031 * Math.cos(a), (i - 1.5) * .014 - .004, .031 * Math.sin(a)];
    parts.push([loft([[0, -.002, 0, .0011, .0011, dark], [...knee, .0011, .0011, dark], [...foot, .0005, .0005, dark]], 4)]);
  }
  return body(parts);
}
/** A web as a picture: threads from the middle, and rings that sag between them. Some are torn. */
function web() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'), roll = chance('web'), n = 15, R = S * .48, spoke = Array.from({ length: n }, (_, i) => [(i + roll() * .5) / n * Math.PI * 2, R * (.82 + roll() * .18)]);
  const at = (i, k) => { const [a, r] = spoke[i % n]; return [S / 2 + Math.cos(a) * r * k, S / 2 + Math.sin(a) * r * k]; };
  g.strokeStyle = 'rgba(236,230,218,.75)'; g.lineWidth = 1.3;
  for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(...at(i, 1)); g.stroke(); }
  g.lineWidth = .9;
  for (let k = .1; k < .95; k += .055) for (let i = 0; i < n; i++) {
    if (roll() < .1) continue;
    const a = at(i, k), b = at(i + 1, k), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map(v => S / 2 + (v - S / 2) * .9);
    g.strokeStyle = `rgba(236,230,218,${.3 + roll() * .35})`; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...m, ...b); g.stroke();
  }
  for (let i = 0; i < 40; i++) { const a = at(roll() * n | 0, roll()); g.fillStyle = 'rgba(200,190,172,.5)'; g.fillRect(a[0], a[1], 1 + roll() * 3, 1 + roll() * 2); } // dust
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** All webs of a place as one shape: slanting across the corners under the roof, and flat on the walls. */
function webs(cave, { corners, walls }) {
  const p = [], uv = [], index = [], corner = (x, y, z, u, v) => { p.push(x, y, z); uv.push(u, v); return p.length / 3 - 1; };
  for (const { x, z, back, on, size } of corners) {
    const X = x + (back[0] + on[0]) * .05, Z = z + (back[1] + on[1]) * .05, top = cave.height - .03;
    index.push(corner(X + back[0] * size, top, Z + back[1] * size, .07, .75), corner(X + on[0] * size, top, Z + on[1] * size, .93, .75), corner(X, top - size * 1.2, Z, .5, .02));
  }
  for (const { x, z, y, along, into, size, turn } of walls) {
    const at = [0, 1, 2, 3].map(i => { const a = turn + i * Math.PI / 2, s = Math.cos(a) * size, h = Math.sin(a) * size; return corner(x + along[0] * s + into[0] * .055, y + h, z + along[1] * s + into[1] * .055, i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); });
    index.push(at[0], at[1], at[2], at[0], at[2], at[3]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: web(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .9, color: '#b8b0a2' }));
}
const O = new THREE.Object3D();
function put(mesh, i, x, y, z, yaw, size, pitch = 0) { O.position.set(x, y, z); O.rotation.set(pitch, -yaw, 0, 'YXZ'); O.scale.setScalar(size); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); }
function crumbs(list) {
  const m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#7d6248', roughness: 1 }), list.length);
  list.forEach((c, i) => put(m, i, c.x, c.size * .4, c.z, c.turn, c.size, c.turn * 2)); m.frustumCulled = false; return m;
}

/** Brings a stretch of a place to life. `name`: the same place always has its webs in the same spots. */
export function inhabit(cave, name) {
  const roll = chance(name), still = settle(cave, roll), group = new THREE.Group(), skin = paintBy(RIG, { roughness: .85, side: THREE.DoubleSide });
  const room = cave.cells.size / 300, some = most => Math.max(1, Math.min(most, Math.round(most * room)));
  const rats = Array.from({ length: some(RATS) }, () => new Runner(cave, RAT, roll)), bats = Array.from({ length: some(BATS) }, () => new Runner(cave, BAT, roll));
  const M = { rats: herd(rat(), skin, RATS), bats: herd(bat(), skin, BATS), spiders: herd(spider(), skin, Math.max(1, still.spiders.length)) };
  for (const m of Object.values(M)) { m.instanceColor.array.fill(1); m.visible = true; }
  const thread = new THREE.InstancedMesh(new THREE.BoxGeometry(.0016, 1, .0016).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: '#cfc8ba' }), Math.max(1, still.spiders.length));
  thread.frustumCulled = false;
  group.add(webs(cave, still), crumbs(still.crumbs), thread, ...Object.values(M));
  let t = 0;
  const shown = (mesh, all, pose) => {
    let n = 0;
    for (const a of all) if (a.here) { mesh.geometry.attributes.iD.setXY(n, a.phase, a.v ? 1 : 0); pose(mesh, n++, a); }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.iD.needsUpdate = true;
  };
  const sits = (m, i, a) => put(m, i, a.x, Math.abs(Math.sin(a.phase)) * .006, a.z, a.yaw, a.size * (1 + (a.v ? 0 : .02 * Math.sin(t * 9 + a.size * 40)))); // breathing
  function hangs(m, i, a) {
    const roof = cave.roof(a.x, a.z);
    if (a.v) put(m, i, a.x, roof - .32 + Math.sin(a.phase * .3) * .1, a.z, a.yaw, a.size * 1.3);
    else put(m, i, a.x, roof - .045, a.z, a.yaw, a.size * 1.3, -Math.PI / 2);
  }
  function spin(dt, you) {
    still.spiders.forEach((s, i) => {
      const roof = cave.roof(s.x, s.z), down = dangle(s, dt, t, you);
      put(M.spiders, i, s.x, roof - down, s.z, s.phase + t * .2, s.size);
      O.position.set(s.x, roof, s.z); O.rotation.set(0, 0, 0); O.scale.set(1, down, 1); O.updateMatrix(); thread.setMatrixAt(i, O.matrix);
    });
    M.spiders.count = thread.count = still.spiders.length; M.spiders.instanceMatrix.needsUpdate = thread.instanceMatrix.needsUpdate = true;
  }
  return { group, rats, bats, still,
    step(dt, you) {
      t += dt;
      for (const a of rats) a.step(dt, you);
      for (const a of bats) a.step(dt, you);
      shown(M.rats, rats, sits); shown(M.bats, bats, hangs); spin(dt, you);
    },
    dispose() {
      group.removeFromParent();
      group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    } };
}

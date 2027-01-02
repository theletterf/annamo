import { THREE, hash, pick } from '../shared/util.js';
import { loft, blob, body, herd, paintBy } from '../shared/creature.js';
import { Walked, Loose } from './leash.js';
import { inside as inRing, bounds } from '../shared/ring.js';
import { CROWD } from './crowd.js';
import { WAIT, poseRow, variants } from './poses.js';
import { wind } from '../nature/nature.js';
import { lampLevel } from '../street/lamps.js';
import { wet } from '../sky/weather.js';
import { TILE } from '../shared/land.js';
/* Dogs. Five builds from one plan; legs, neck and tail are moved by the graphics card. */
const nose = '#1b1817', W = '#ffffff';
/** tall: to the withers, in metres; long, stout: against its height; legs, snout: 1 is usual. coat(part, height 0-1, along) paints it, `coats` multiply that. */
const BREEDS = [
  { tall: .56, long: 1, stout: 1.08, legs: 1, snout: .84, ears: 'flop', tail: 'otter', coats: ['#d2a669', '#e4cfa3', '#2a2725', '#5b3a26'], coat: (part, y) => part === 'leg' && y < .1 ? '#e9e2d6' : W },
  { tall: .68, long: .98, stout: .7, legs: 1.06, snout: 1, ears: 'rose', tail: 'whip', tuck: 1, coats: ['#b89368', '#8c6f52', '#4b4541', '#cfc4b2'], coat: (part, y) => part === 'chest' || (part === 'leg' && y < .2) ? '#f1ebdf' : W },
  { tall: .3, long: 1.12, stout: 1.2, legs: .78, snout: .62, ears: 'prick', tail: 'up', shag: 1, coats: ['#ebe5d8', '#e9dcc0', '#8b7a66', '#3a3633'], coat: () => W },
  { tall: .31, long: 1, stout: 1.5, legs: .74, snout: .27, ears: 'bat', tail: 'none', coats: ['#c4a077', '#38332f', '#8f8d8c', '#e2d3b6'], coat: (part, y, z) => part === 'muzzle' ? '#3b3330' : part === 'chest' ? '#efe6d8' : W },
  { tall: .5, long: 1.05, stout: 1.02, legs: .96, snout: .8, ears: 'tip', tail: 'plume', shag: .6, coats: [W, '#fff1dd', '#e8eaf0'], coat: (part, y, z) => part === 'chest' || part === 'blaze' || part === 'muzzle' || (part === 'leg' && y < .32) || part === 'collar' ? '#e9e6de' : part === 'ear' ? '#1d1b1b' : '#26231f' },
];
const HIPS = [[.72, -.33, 0], [.72, -.33, .5], [.74, .36, .5], [.74, .36, 0]]; // front right, front left, hind right, hind left: height, along, when in the step
function build(b) {
  const s = b.stout, L = b.long, cut = (1 - b.legs) * .5, low = y => y < .5 ? y * (1 - cut * 2) : y - cut; // short legs, same body
  const r = (part, x, y, z, rx, ry) => [x, low(y), z * L, rx, ry, b.coat(part, y, z)], tuck = b.tuck ? .055 : 0, parts = [], hair = b.shag ? 1 + b.shag * .16 : 1;
  parts.push([loft([r('chest', 0, .74, -.47, .05, .08), r('chest', 0, .73, -.42, .115 * s, .17 * s), r('body', 0, .725, -.3, .145 * s * hair, .225 * s * hair), r('body', 0, .735, -.12, .15 * s * hair, .215 * s * hair), r('body', 0, .765 + tuck * .6, .08, .135 * s * hair, (.18 - tuck) * s * hair), r('body', 0, .785 + tuck, .25, .125 * s * hair, (.16 - tuck) * s * hair), r('body', 0, .785, .38, .125 * s, .155 * s), r('body', 0, .79, .46, .09 * s, .11 * s), r('body', 0, .8, .5, .03, .04)], 12)]);
  const base = [low(.83), -.34 * L], bend = (x, y, z) => [5, base[0], base[1], Math.min(1, Math.max(0, (-z - .27 * L) / .1))], up = b.tuck ? .06 : 0, k = Math.min(1.25, .9 + (.56 - b.tall) * 1.15); // small dogs have large heads
  const Y = v => low(.83) + (v - .83) * .88, H = (part, y, z, rx, ry) => [0, Y(y + up), z + .34 - .34 * L, rx * k, ry * k, b.coat(part, y, z)], m = b.snout, thick = b.tuck ? .8 : 1;
  parts.push([loft([H('body', .76, -.24, .07 * thick, .09 * thick), H('body', .82, -.31, .105 * thick, .135 * thick), H('collar', .93, -.385, .095 * thick * hair, .118 * thick * hair), H('body', 1.03, -.45, .083 * thick * hair, .1 * thick * hair), H('body', 1.115, -.5, .097 * hair, .1), H('blaze', 1.135, -.58, .108 * hair, .104), H('blaze', 1.115, -.655, .092, .088), H('muzzle', 1.08, -.7, .066, .068), H('muzzle', 1.062, -.7 - .1 * m, .058, .058), H('muzzle', 1.055, -.7 - .18 * m, .048, .046), H('muzzle', 1.055, -.7 - .205 * m, .02, .024)], 10), bend]);
  const zN = -.7 - .2 * m + .34 - .34 * L, eye = -.655 + .34 - .34 * L; parts.push([blob([0, Y(1.076 + up), zN], [.022 * k, .018 * k, .016 * k], nose, 7), bend], ...[-1, 1].map(q => [blob([q * .062 * k, Y(1.155 + up), eye - .012], [.0155 * k, .0155 * k, .013 * k], '#120f0e', 6), bend]));
  const c = b.coat('ear', 1, 0), dim = new THREE.Color(c).multiplyScalar(.72), ez = v => v + .395 - .34 * L, ear = q => ({
    flop: [[q * .07, 1.2, -.6, .02, .04, dim], [q * .115, 1.17, -.61, .016, .05, dim], [q * .125, 1.09, -.625, .013, .048, dim], [q * .118, 1.03, -.63, .008, .02, dim]],
    rose: [[q * .06, 1.2, -.6, .014, .026, dim], [q * .085, 1.215, -.55, .012, .026, dim], [q * .09, 1.18, -.5, .006, .012, dim]],
    prick: [[q * .06, 1.19, -.61, .036, .042, dim], [q * .078, 1.265, -.61, .024, .028, dim], [q * .078, 1.32, -.612, .004, .004, dim]],
    bat: [[q * .062, 1.19, -.615, .04, .036, dim], [q * .088, 1.265, -.615, .036, .03, dim], [q * .096, 1.325, -.612, .014, .012, dim]],
    tip: [[q * .062, 1.19, -.6, .032, .024, dim], [q * .085, 1.26, -.605, .024, .016, dim], [q * .1, 1.265, -.64, .018, .01, dim], [q * .102, 1.235, -.665, .004, .004, dim]] })[b.ears].map(([x, y, z, u, v, w]) => [x * k, Y(1.15 + up) + (y - 1.15) * k, ez(z), u * k, v * k, w]);
  parts.push(...[-1, 1].map(q => [loft(ear(q), 7), bend]));
  const collar = loft([[0, Y(.955 + up), ez(-.445), .1 * thick * hair * k, .122 * thick * hair * k, '#9d2f2a'], [0, Y(.975 + up), ez(-.458), .097 * thick * hair * k, .115 * thick * hair * k, '#9d2f2a']], 12); parts.push([collar, bend]);
  HIPS.forEach(([h, z, off], i) => {
    const q = i % 2 ? -1 : 1, w = Math.sqrt(s) * (b.tuck ? .84 : 1) * (b.shag ? 1.15 : 1), x = q * .085 * s, front = i < 2, leg = v => r('leg', ...v);
    const rows = front ? [[x * .9, .76, -.33, .05 * w, .1 * w], [x, .6, -.32, .05 * w, .066 * w], [x, .42, -.305, .036 * w, .043 * w], [x, .24, -.315, .03 * w, .032 * w], [x, .1, -.32, .028 * w, .03 * w], [x, .045, -.335, .034 * w, .034 * w], [x, .02, -.35, .033 * w, .02]] : [[x * .85, .8, .35, .055 * w, .11 * w], [x, .64, .33, .06 * w, .105 * w], [x, .47, .32, .043 * w, .062 * w], [x, .33, .39, .03 * w, .036 * w], [x, .23, .43, .025 * w, .032 * w], [x, .1, .405, .026 * w, .029 * w], [x, .045, .385, .034 * w, .034 * w], [x, .02, .368, .033 * w, .02]];
    parts.push([loft(rows.map(leg), 8), (X, y) => [1 + i, low(h), z * L, off]], [blob([x, .024, (rows.at(-1)[2] - .012) * L], [.036 * w, .024, .052 * w], b.coat('leg', .02, z), 7), () => [1 + i, low(h), z * L, off]]);
  });
  const tails = { otter: [[.8, .46, .035], [.76, .58, .034], [.71, .7, .028], [.7, .82, .016], [.705, .88, .004]], whip: [[.78, .46, .022], [.66, .55, .018], [.5, .6, .013], [.38, .66, .009], [.34, .74, .003]], up: [[.86, .42, .034], [.96, .46, .032], [1.06, .46, .026], [1.13, .43, .005]], none: [[.84, .44, .03], [.85, .5, .012]], plume: [[.8, .46, .035], [.7, .57, .055], [.6, .67, .066], [.57, .8, .055], [.62, .92, .008]] }[b.tail], n = tails.length - 1;
  parts.push([loft(tails.map(([y, z, w], i) => [0, low(y), z * L, w, w * 1.15, b.tail === 'plume' && i >= n - 1 ? '#e9e6de' : b.coat('tail', y, z)]), 8), (x, y, z) => [6, 0, .45 * L, Math.min(1.2, Math.hypot(y - low(tails[0][0]), z - .46 * L) / .3)]]);
  const g = body(parts), a = g.attributes.aRig; for (let i = 0; i < a.count; i++) if (a.getX(i) > .5) { a.setY(i, a.getY(i) * b.tall); a.setZ(i, a.getZ(i) * b.tall); } g.scale(b.tall, b.tall, b.tall); g.userData = { neck: new THREE.Vector3(0, Y(.985 + up + .1) * b.tall, ez(-.4) * b.tall), base: base.map(v => v * b.tall) }; return g;
}
// iD: where in the step, how far the legs reach, how low the head, how much the tail wags
const rig = `attribute vec4 aRig; attribute vec4 iD; uniform float uWag;
void swing(inout vec3 p, inout vec3 n, vec2 at, float a){ float c=cos(a), s=sin(a); vec2 q=p.yz-at; p.yz=vec2(q.x*c+q.y*s,-q.x*s+q.y*c)+at; n.yz=vec2(n.y*c+n.z*s,-n.y*s+n.z*c); }
void rigged(inout vec3 p, inout vec3 n){
  if(aRig.x<.5){ p.y+=iD.y*.016*sin(12.566*iD.x); return; }
  if(aRig.x<4.5){ float f=6.2832*(iD.x+aRig.w), k=smoothstep(aRig.y*.72,aRig.y*.42,p.y); vec2 knee=vec2(aRig.y*.56,aRig.z);
    swing(p,n,knee,k*iD.y*1.1*max(0.,-cos(f))); swing(p,n,aRig.yz,smoothstep(aRig.y*1.15,aRig.y*.8,p.y)*iD.y*.62*sin(f)); return; }
  if(aRig.x<5.5){ swing(p,n,aRig.yz,aRig.w*(iD.z*1.3+iD.y*.05*sin(12.566*iD.x))); return; }
  float a=iD.w*aRig.w*sin(uWag*13.+iD.w*40.), c=cos(a), s=sin(a); vec2 q=p.xz-vec2(0.,aRig.z); p.xz=vec2(q.x*c+q.y*s,-q.x*s+q.y*c)+vec2(0.,aRig.z);
}
`;
const cord = `attribute vec3 iA; attribute vec3 iB; attribute float iS;
void rigged(inout vec3 p, inout vec3 n){ float t=p.y; vec3 at=mix(iA,iB,t); at.y-=iS*4.*t*(1.-t); p=at+vec3(p.x,0.,p.z); }
`;
/** Where the left hand of a walker is, read from the table that moves its bones. */
const HAND = 9, hand = new THREE.Vector3(), own = new THREE.Vector3();
export function leftHand(w, pose, phase) {
  const p = CROWD.list[w], F = CROWD.frames, f = (phase % 1 + 1) % 1 * F, a = Math.floor(f), row = poseRow(pose, w, CROWD.list.length) * F, d = CROWD.bones.image.data; hand.set(0, 0, 0); own.fromArray(p.joints[HAND]);
  for (const [i, k] of [[a % F, 1 - f + a], [(a + 1) % F, f - a]]) { const o = (row + i) * 264 + HAND * 12; hand.x += k * (d[o] * own.x + d[o + 1] * own.y + d[o + 2] * own.z + d[o + 3]); hand.y += k * (d[o + 4] * own.x + d[o + 5] * own.y + d[o + 6] * own.z + d[o + 7]); hand.z += k * (d[o + 8] * own.x + d[o + 9] * own.y + d[o + 10] * own.z + d[o + 11]); }
  return hand;
}
export function dogs(scene, tiles, ground, hi) {
  const cap = hi ? 110 : 54, reach = hi ? 78 : 48, group = new THREE.Group(); scene.add(group);
  const mat = paintBy(rig, { roughness: .88 }), dark = paintBy(rig, null, true); for (const m of [mat, dark]) { const f = m.onBeforeCompile; m.onBeforeCompile = q => { f(q); q.uniforms.uWag = wind; }; }
  const kinds = BREEDS.map(b => { const g = build(b), o = herd(g, mat, cap); o.customDepthMaterial = dark; o.castShadow = hi; group.add(o); return o; });
  const lead = new THREE.CylinderGeometry(.0065, .0065, 1, 4, 8, true).translate(0, .5, 0); lead.deleteAttribute('uv'); lead.setAttribute('color', new THREE.BufferAttribute(new Float32Array(lead.attributes.position.count * 3).fill(1), 3));
  for (const [k, n] of [['iA', 3], ['iB', 3], ['iS', 1]]) lead.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage));
  const cords = new THREE.InstancedMesh(lead, paintBy(cord, { roughness: .7 }), cap); cords.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); cords.frustumCulled = false; cords.count = 0; cords.visible = false; group.add(cords); { const I = new THREE.Matrix4(); for (let i = 0; i < cap; i++) cords.setMatrixAt(i, I); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), neck = new THREE.Vector3(), runs = new Map(); let X = 0, Z = 0, total = 0;
  const tint = d => C.set(pick(BREEDS[d.breed].coats, d.tone));
  const breedOf = r => r < .27 ? 0 : r < .4 ? 1 : r < .65 ? 2 : r < .82 ? 3 : 4;
  const self = {
    all: [], /** A dog for a walker. */ lead(seed) { const b = breedOf(hash(seed, 91)); return new Walked(b, BREEDS[b].tall); },
    /** A tree or a lamp post within reach of a dog. */
    find(x, z) { const t = tiles.tile(x, z); if (!t) return null; let best = null, d = 2.1; const a = x - t.ox, b = z - t.oz, look = (l, r) => { for (const [p, q, , wall] of l) { if (r < .1 && wall) continue; const e = Math.hypot(p - a, q - b); if (e < d) { d = e; best = { x: t.ox + p, z: t.oz + q, r }; } } }; look(t.W.trees.map(([p, q]) => [p, q]), .2); look(t.W.lamps, .09); return best; },
    begin(me) { X = Math.floor(me.x / TILE) * TILE; Z = Math.floor(me.z / TILE) * TILE; group.position.set(X, 0, Z); for (const o of kinds) o.count = 0; cords.count = 0; self.all.length = total = 0; },
    draw(d, at, feet, far = Math.hypot(d.x - at.x, d.z - at.z)) {
      const o = kinds[d.breed]; if (far > reach || o.count >= cap || total >= cap) return null; const i = o.count++, u = -Math.sin(d.yaw) * .3 * d.size, w = -Math.cos(d.yaw) * .3 * d.size, y = ground.height(d.x, d.z), a = ground.height(d.x + u, d.z + w), b = ground.height(d.x - u, d.z - w); total++; self.all.push(d);
      Q.setFromEuler(E.set(Math.max(-.5, Math.min(.5, Math.atan2(a - b, .6 * d.size))), d.yaw, 0)); M.compose(V.set(d.x - X, (a + b) / 2, d.z - Z), Q, S.setScalar(1)); o.setMatrixAt(i, M);
      o.geometry.attributes.iD.setXYZW(i, d.step, Math.min(1, d.v / .8), d.sniff, d.wag); tint(d).toArray(o.instanceColor.array, i * 3); feet.put(d.x, y, d.z, d.yaw, .42 * d.size, 1.05 * d.size, far); return M;
    },
    /** The leash, from a hand in the city's metres to the collar of the dog just drawn. */
    cord(d, from, m) {
      if (cords.count >= cap) return; const i = cords.count++, g = cords.geometry.attributes, { neck: p, base } = kinds[d.breed].geometry.userData, a = d.sniff * 1.3, c = Math.cos(a), s = Math.sin(a), y = p.y - base[0], z = p.z - base[1];
      neck.set(0, y * c + z * s + base[0], -y * s + z * c + base[1]).applyMatrix4(m); g.iA.setXYZ(i, from.x - X, from.y, from.z - Z); g.iB.setXYZ(i, neck.x, neck.y, neck.z);
      g.iS.setX(i, Math.max(.01, Math.min(.3, (LONG - Math.hypot(from.x - X - neck.x, from.y - neck.y, from.z - Z - neck.z)) * .34))); C.set(pick(['#2a2c30', '#b3312b', '#2b5d8c', '#4a3826'], d.tone * 7 % 1)).toArray(cords.instanceColor.array, i * 3);
    },
    /** Dog areas: the dogs in them, and the owners that stand about. person() draws one of the crowd. */
    parks(dt, me, at, feet, person) {
      const share = lampLevel.value > .55 ? .4 : 1, rain = wet.uRain.value > .3;
      for (const t of tiles.at.values()) if (t.ready && t.W.dogs?.length) t.W.dogs.forEach((ring, n) => {
        const key = t.i + ',' + t.j + ':' + n; let k = runs.get(key), d = k ? Math.hypot(k.x - me.x, k.z - me.z) : 0;
        if (!k) {
          const [a, b, c, e] = bounds(ring);
          k = { x: t.ox + (a + c) / 2, z: t.oz + (b + e) / 2, r: Math.hypot(c - a, e - b) / 2, dogs: null, people: [] }; d = Math.hypot(k.x - me.x, k.z - me.z); if (d > reach + k.r) return; runs.set(key, k);
          const box = [t.ox + a, t.oz + b, t.ox + c, t.oz + e], inside = (x, z) => inRing(ring, x - t.ox, z - t.oz), count = Math.min(7, 2 + Math.round(Math.sqrt((c - a) * (e - b)) / 7));
          k.dogs = Array.from({ length: count }, (_, i) => { const w = breedOf(hash(key.length + i, t.seed, 5 + n)); return new Loose(w, BREEDS[w].tall, box, inside); });
          k.people = Array.from({ length: Math.max(1, count - 1) }, (_, i) => { const [x, z] = k.dogs[0].pickGoal.call({ box, inside, rnd: Math.random, x: null }); return { x, z, seed: (i * .4 + .19 * hash(i, n, t.seed)) % 1 }; });
          for (const p of k.people) { const near = k.people.find(o => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 6) ?? k; p.yaw = Math.atan2(-(near.x - p.x), -(near.z - p.z)) + (p.seed - .5) * .5; }
        }
        if (d > reach + k.r + 25) { runs.delete(key); return; } if (rain) return;
        const n_ = Math.max(1, Math.round(k.dogs.length * share)); k.dogs.slice(0, n_).forEach(o => { o.update(dt, k.dogs); self.draw(o, at, feet); }); k.people.slice(0, n_).forEach(p => person(p.x, p.z, p.yaw, WAIT, p.seed));
      });
    },
    end() { for (const o of [...kinds, cords]) { o.visible = o.count > 0; if (!o.visible) continue; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; for (const k of ['iD', 'iA', 'iB', 'iS']) if (o.geometry.attributes[k]) o.geometry.attributes[k].needsUpdate = true; } },
    reset() { runs.clear(); },
  };
  return self;
}
const LONG = 1.95;
/** Whether a body also knows how to stand and wait. */
export const waits = w => w < variants;
/** The body of a dog owner: half of them can wait while the dog sniffs, the rest may be anybody. */
export const ownerBody = r => r < .5 ? Math.floor(r * 2 * variants) : Math.floor((r - .5) * 2 * CROWD.list.length);

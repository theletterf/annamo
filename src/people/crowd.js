import { noSnow } from '../shared/snowCover.js';
import { cullInstances } from '../shared/visibility.js';
import { hideMoving } from '../render/behind.js';
import { neighbours, extendCast, atlasUV } from '../traffic/neighbours.js';
import { raised, Umbrellas } from './umbrella.js';
import { wet } from '../sky/weather.js';
import { streetPoses, shuffled, WAIT, WAIT_UMBRELLA, UMBRELLA, TALK, PHONE as READ, SNAP, LOOK, poseRow } from './poses.js';
import { Phones } from './phones.js';
import { reachTable } from './reach.js';
import { gloves } from '../player/cockpit.js';
import { readClips } from '../player/gait.js';
import { THREE, SPARE, REACH, aside, clamp } from '../shared/util.js';
import { SLOW } from '../shared/detail.js';
import { dress, join } from '../traffic/fleet.js';
import { sharing } from '../render/warm.js';
import { helmet } from '../player/helmet.js';
import { bytes, fetchModel } from '../shared/packed.js';
/* People from the Microsoft Rocketbox library, made light by tools/assets/models/people.mjs. Walkers are drawn many at a time: each corner
   follows up to four bones, and where the bones are at every moment of a stride is read from a table on the graphics card. */
export const CROWD = { list: [], rider: null, clips: null, map: null, bones: null, frames: 32, sheet: null };
/** One level of detail of a body, with its places on the picture. */
export function shaped(l, uv) {
  const g = new THREE.BufferGeometry(), v = bytes(l.p, Int16Array), f = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) f[i] = v[i] / 12000;
  g.setAttribute('position', new THREE.BufferAttribute(f, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(bytes(l.v, Int8Array), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bytes(l.b, Uint8Array), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(bytes(l.a, Uint8Array), 4, true));
  g.setIndex(new THREE.BufferAttribute(bytes(l.i, Uint16Array), 1));
  return g;
}
export async function loadPeople() {
  const get = async f => { const r = await fetch('./models/' + f); if (!r.ok) throw Error('missing ' + f); return r; }, [d, b, moves, extras] = await Promise.all([fetchModel('./models/people.mesh'), get(SPARE ? 'people_small.webp' : 'people.webp').then(r => r.blob()), get('playerClips.json').then(r => r.json()), (SLOW ? Promise.resolve([]) : neighbours(get)).catch(err => {
    console.warn('Using the original walkers', err);
    return [];
  })]), original = await createImageBitmap(b, { premultiplyAlpha: 'none' });
  const {im, walk: strides} = extendCast(d, bytes(d.table, Float32Array), original, extras);
  const t = CROWD.map = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; CROWD.sheet = im; CROWD.frames = d.frames; CROWD.clips = readClips(moves); const { people, walk } = shuffled(d.people, strides, d.frames); d.people = people; const poses = streetPoses(reachTable(walk,d.people,d.frames),d.people,d.frames), held = raised(walk,d.people.slice(0,-1),d.frames), jump = streetPoses(new Float32Array(),d.people,d.frames,true);
  const q = new Float32Array(poses.length + held.length + jump.length);
  q.set(poses); q.set(held,poses.length); q.set(jump,poses.length+held.length); const B = CROWD.bones = new THREE.DataTexture(q, 132, q.length/(132*4), THREE.RGBAFormat, THREE.FloatType); B.needsUpdate = true;
  const all = d.people.map(p => ({ ...p, lods: p.lods.map(l => shaped(l, extras.length ? atlasUV(bytes(l.u, Uint16Array), p.slot) : bytes(l.u, Uint16Array))) }));
  for (const p of all) p.pace = clamp(p.stride / 1.15, .95, 1.4); CROWD.rider = all.pop(); CROWD.list = all;
}
/** Walkers by the hundred. put() says where one is and how far through the stride. */
export class Walkers {
  constructor(scene, hi, cast = CROWD) {
    this.cast = cast; this.row = cast.row ?? ((pose, w, tone) => poseRow(pose, w, cast.list.length, tone));
    this.g = new THREE.Group(); scene.add(this.g); this.reach = hi ? [13, 42, 1e9] : [6, 20, 1e9]; const U = { tBone: { value: cast.bones } }, F = cast.frames.toFixed(1), look = { map: cast.map, alphaTest: .4, side: THREE.DoubleSide };
    const walk = m => { m.onBeforeCompile = q => { Object.assign(q.uniforms, U); q.vertexShader = `attribute vec4 skinIndex,skinWeight; attribute vec3 iW,iB; uniform highp sampler2D tBone; mat4 gS; varying float vT;
/* two moments a row, so that the table stays low enough for older phones */
mat4 boneAt(int b,int r){ ivec2 p=ivec2((r&1)*66+b*3,r>>1); vec4 x=texelFetch(tBone,p,0),y=texelFetch(tBone,p+ivec2(1,0),0),z=texelFetch(tBone,p+ivec2(2,0),0); return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.); }
mat4 stand(int r){ ivec4 b=ivec4(skinIndex+.5); mat4 m=boneAt(b.x,r)*skinWeight.x; if(skinWeight.y>0.) m+=boneAt(b.y,r)*skinWeight.y; if(skinWeight.z>0.) m+=boneAt(b.z,r)*skinWeight.z; if(skinWeight.w>0.) m+=boneAt(b.w,r)*skinWeight.w; return m; }
` + q.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
{ float f=fract(iW.x)*${F},a=floor(f); int o=int(iW.y+.5)*${cast.frames},i=int(a),j=int(mod(a+1.,${F})); gS=stand(o+i)*(1.-f+a)+stand(o+j)*(f-a); vT=iW.z;
if(iB.z>0.) gS=gS*(1.-iB.z)+stand(int(iB.y+.5)*${cast.frames}+int(fract(iB.x)*${F}))*iB.z; }`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=mat3(gS)*normal;').replace('#include <begin_vertex>', 'vec3 transformed=(gS*vec4(position,1.)).xyz;'); q.fragmentShader = 'varying float vT;\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(vT>2.) diffuseColor.rgb=mix(vec3(.2,.115,.03),vec3(.95,.66,.27),smoothstep(.0,.5,dot(diffuseColor.rgb,vec3(.33)))); else diffuseColor.rgb*=abs(vT); if(vT<0.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.84,.29)*(dot(diffuseColor.rgb,vec3(.33))+.085),.78);'); }; return m; };
    this.mat = walk(new THREE.MeshStandardMaterial({ ...look, roughness: .8 })); this.mat.walkRig=cast; noSnow(this.mat); this.dark = walk(new THREE.MeshDepthMaterial({ ...look, depthPacking: THREE.RGBADepthPacking })); if (cast === CROWD) { this.brollies = new Umbrellas(this.g, cast.list); this.phones = new Phones(this.g, cast.list, cast.bones.image.data, cast.frames); } this.k = cast.list.map((p, w) => p.lods.map(g => ({ n: 0, cap: 0, mesh: null, geo: g, w })));
  }
  /** Somebody to make the shaders with. See rehearse() in warm.js. */
  one() { const g = sharing(this.k[0].at(-1).geo); for (const k of ['iW', 'iB']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(3), 3)); const o = new THREE.InstancedMesh(g, this.mat, 1); o.customDepthMaterial = this.dark; return o; }
  begin(X, Z) { this.X = X; this.Z = Z; this.g.position.set(X, 0, Z); for (const l of this.k) for (const q of l) q.n = 0; this.brollies?.begin(); this.phones?.begin(); }
  /** from: what the body did a moment ago and how much of it is left, [pose, phase, share], to go over smoothly. */
  put(w, d, m, phase, tone, pose=-1, from=null) {
    // Most walking and waiting people open an umbrella in the rain, staggered by individual tone.
    if (this.brollies && tone > 0 && tone < 2 && wet.uRain.value > .1) {
      const r = tone * 97.31 % 1, dry = p => p < 0 ? UMBRELLA : p === WAIT || p === TALK || p === READ || p === SNAP || p === LOOK && wet.uRain.value > .35 ? WAIT_UMBRELLA : p; // as it stops, they look up without it
      if (r < .74 && wet.uRain.value > .15 + r && dry(pose) !== pose) { pose = dry(pose); if (from) from = [dry(from[0]), from[1], from[2]]; this.brollies.put(w, m, this.X, this.Z, tone * 41.7 % 1); }
    }
    if (this.phones && (pose === READ || pose === SNAP) && !(from?.[2] > .35)) this.phones.put(w, d, m, this.X, this.Z, pose);
    let i = 0; while (d > this.reach[i]) i++; const q = this.k[w][i]; if (q.n >= q.cap) { const cap = Math.max(8, q.cap * 2), g = new THREE.BufferGeometry(); for (const a in q.geo.attributes) g.setAttribute(a, q.geo.attributes[a]); g.setIndex(q.geo.index); const iw = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); g.setAttribute('iW', iw); const ib = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); g.setAttribute('iB', ib); const o = new THREE.InstancedMesh(g, this.mat, cap); o.customDepthMaterial = this.dark; aside(o).frustumCulled = false;
      // Skinning moves heads and limbs outside the bind pose.
      if (REACH.fullWebGL) cullInstances(o, 2);
      if (REACH.hide) hideMoving(o, 1);
      o.castShadow = i < 2; o.receiveShadow = true; if (q.mesh) { o.instanceMatrix.array.set(q.mesh.instanceMatrix.array); iw.array.set(q.iw.array); ib.array.set(q.ib.array); this.g.remove(q.mesh); q.mesh.dispose(); } this.g.add(o); q.mesh = o; q.iw = iw; q.ib = ib; q.cap = cap; }
    const a = q.mesh.instanceMatrix.array, b = q.n * 16; for (let j = 0; j < 16; j++) a[b + j] = m[j]; a[b + 12] -= this.X; a[b + 14] -= this.Z; q.iw.setXYZ(q.n, phase, this.row(pose, w, tone), tone); const s = clamp(from?.[2] ?? 0); q.ib.setXYZ(q.n, from ? (from[1] % 1 + 1) % 1 : 0, from ? this.row(from[0], w, tone) : 0, s * s * (3 - 2 * s)); q.n++;
  }
  end() { for (const l of this.k) for (const q of l) if (q.mesh) { q.mesh.count = q.n; q.mesh.visible = q.n > 0; q.mesh.instanceMatrix.needsUpdate = q.iw.needsUpdate = q.ib.needsUpdate = true; } this.brollies?.end(); this.phones?.end(); }
}
/* ---- the rider: the same kind of body, sat on the scooter */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PEL = 0, SP = 1, SP1 = 2, SP2 = 3, NECK = 4, HEAD = 5, CLA = 0, UP = 1, FORE = 2, HAND = 3, TH = 4, CALF = 5, FOOT = 6, TOE = 7, arm = (s, b) => 6 + (s < 0 ? 0 : 8) + b; // -1 is the left
const basis = (d, p) => { const x = d.clone().normalize(), y = p.clone().addScaledVector(x, -p.dot(x)).normalize(), z = x.clone().cross(y); return new THREE.Matrix4().makeBasis(x, y, z); }, aim = (d0, p0, d1, p1) => new THREE.Quaternion().setFromRotationMatrix(basis(d1, p1).multiply(basis(d0, p0).transpose()));
const bendTo = (p, q, l1, l2, pole) => { const n = q.clone().sub(p), l = Math.min(n.length(), l1 + l2 - .002); n.normalize(); const c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1), o = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return p.clone().addScaledVector(n, l1 * c).addScaledVector(o, l1 * Math.sqrt(1 - c * c)); };
export class Rider {
  constructor(parent) {
    const p = CROWD.rider; this.J = p.joints.map(j => V(...j)); this.grips = p.grips.map(g => g.map(v => V(...v))); this.b = this.J.map(() => new THREE.Bone()); const holder = this.holder = new THREE.Group(); for (const b of this.b) holder.add(b); this.mesh = new THREE.SkinnedMesh(p.lods[0], new THREE.MeshStandardMaterial({ map: CROWD.map, alphaTest: .4, side: THREE.DoubleSide, roughness: .78 }));
    if (parent) gloves(this.mesh, new Map([-1,1].map((side,i) => {
      const index = arm(side,HAND);
      return [index, [this.J[index], ...this.grips[i], side]];
    })));
    holder.add(this.mesh); parent?.add(holder); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.bind(new THREE.Skeleton(this.b, this.J.map(j => new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z))), new THREE.Matrix4());
    this.helmet = new THREE.Mesh(helmet(), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .7, clearcoatRoughness: .1, side: THREE.DoubleSide })); noSnow(this.helmet.material); this.helmet.castShadow = true; this.b[HEAD].add(this.helmet);
  }
  /** hip: where the pelvis is; hands: the grips (left, right) with the bar's turn; feet: where the soles are; bare: seen from inside the helmet;
      roll: the hips to the right, which the shoulders make up for; level: the head to the right; ankles: how far each heel is up */
  pose({ hip, lean = 0, look = 0, hands, bar, feet, bare = false, roll = 0, level = 0, ankles = [0, 0] }) {
    const J = this.J, B = this.b, ex = V(1, 0, 0), rx = (a, side = 0) => { const q = new THREE.Quaternion().setFromAxisAngle(ex, a); return side ? q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, -1), side)) : q; }, from = (i, par) => J[i].clone().sub(J[par]).applyQuaternion(B[par].quaternion).add(B[par].position), put = (i, pos, q) => { B[i].position.copy(pos); B[i].quaternion.copy(q); B[i].scale.setScalar(1); };
    put(PEL, hip, rx(.16 - lean * .3, roll)); put(SP, from(SP, PEL), rx(.04 - lean * .5, roll * .4)); put(SP1, from(SP1, SP), rx(-.1 - lean * .8, -roll * .3)); put(SP2, from(SP2, SP1), rx(-.2 - lean, -roll * .7)); put(NECK, from(NECK, SP2), rx(-.16 - lean * .8, level * .5)); put(HEAD, from(HEAD, NECK), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), look).multiply(rx(-.05, level)));
    for (const [k, s] of [[0, -1], [1, 1]]) {
      const c = arm(s, CLA), u = arm(s, UP), f = arm(s, FORE), h = arm(s, HAND), [al, ac] = this.grips[k], back = V(0, 0, 1), dir = V(0, -.22, -1).normalize().applyQuaternion(bar), ax = V(-s, 0, 0).applyQuaternion(bar);
      put(c, from(c, SP2), B[SP2].quaternion.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s * .22))); const sh = from(u, c), wrist = hands[k].clone().addScaledVector(dir, -.082).add(V(0, .03, 0)), pole = V(s * .75, -.75, .3), el = bendTo(sh, wrist, J[f].distanceTo(J[u]), J[h].distanceTo(J[f]), pole);
      // Keep the elbows below the lens in saddle view. The hand stays
      // locked to the moving grip and the forearm keeps its original length.
      const reach = bare ? Math.max(0, -wrist.z-.18) : 0;
      if (bare) el.set(s*.48, -.35 - reach*2.6, 1).normalize()
        .multiplyScalar(J[h].distanceTo(J[f]) * (1 + reach*1.35)).add(wrist);
      put(u, sh, aim(J[f].clone().sub(J[u]), back, el.clone().sub(sh), pole)); const d0 = J[h].clone().sub(J[f]), d1 = wrist.clone().sub(el); put(f, el, aim(d0, back, d1, pole).slerp(aim(d0, ac, d1, ax), .55)); put(h, wrist, aim(al, ac, dir, ax));
      const t = arm(s, TH), g = arm(s, CALF), a = arm(s, FOOT), o = arm(s, TOE), th = from(t, PEL), ank = feet[k].clone().add(V(0, J[a].y, 0)), front = V(s * .12, .45, -1), kn = bendTo(th, ank, J[g].distanceTo(J[t]), J[a].distanceTo(J[g]), front), F = V(0, 0, -1), yaw = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -s * .06);
      put(t, th, aim(J[g].clone().sub(J[t]), F, kn.clone().sub(th), front)); put(g, kn, aim(J[a].clone().sub(J[g]), F, ank.clone().sub(kn), front)); put(a, ank, ankles[k] ? yaw.clone().multiply(rx(-ankles[k])) : yaw); put(o, from(o, a), yaw);
      if (bare) { B[f].scale.setScalar(1 + reach*1.35); B[u].position.copy(el); B[u].scale.setScalar(1e-4); }
    }
    if (bare) for (const i of [SP, SP1, SP2, NECK, HEAD, arm(-1, CLA), arm(1, CLA)]) { B[i].position.copy(B[PEL].position); B[i].scale.setScalar(1e-4); }
  }
}
/** The same rider set in one shape, for the other scooters. */
export function sitting(seat=SEAT) {
  const r = new Rider(), bar = new THREE.Quaternion(); r.pose({ ...seat, bar }); r.holder.updateMatrixWorld(true); r.mesh.skeleton.update(); const g = CROWD.rider.lods[1], n = g.attributes.position.count, o = new THREE.BufferGeometry(), p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), M = new THREE.Matrix4(), S = new THREE.Matrix4(), v = V(), im = CROWD.sheet, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const px = x.getImageData(0, 0, cv.width, cv.height).data, uv = g.attributes.uv, C = new THREE.Color();
  for (let i = 0; i < n; i++) { S.elements.fill(0); for (let k = 0; k < 4; k++) { const w = g.attributes.skinWeight.getComponent(i, k), j = g.attributes.skinIndex.getComponent(i, k); if (!w) continue; M.multiplyMatrices(r.b[j].matrixWorld, r.mesh.skeleton.boneInverses[j]); for (let e = 0; e < 16; e++) S.elements[e] += M.elements[e] * w; } v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(S).toArray(p, i * 3); v.fromBufferAttribute(g.attributes.normal, i).transformDirection(S).toArray(nn, i * 3); const q = (Math.min(cv.height - 1, uv.getY(i) * cv.height | 0) * cv.width + Math.min(cv.width - 1, uv.getX(i) * cv.width | 0)) * 4; C.setRGB(px[q] / 255, px[q + 1] / 255, px[q + 2] / 255, THREE.SRGBColorSpace).toArray(c, i * 3); }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setIndex(g.index); const cap = dress(helmet({ fine: false, color: '#26292d' }), { rough: .3 }); r.helmet.updateWorldMatrix(true, false); cap.applyMatrix4(r.helmet.matrixWorld); return join([dress(o, { rough: .8 }), cap]);
}
/** How one sits on the scooter: pelvis, grips, soles. */
export const SEAT = { hip: V(0, .9, .24), hands: [V(-.305, .93, -.245), V(.305, .93, -.245)], feet: [V(-.135, .275, -.12), V(.135, .275, -.12)] };

import * as THREE from 'three';
import { blob, body, herd, loft, paintBy } from '../shared/creature.js';

/* Romans in the streets: one body in three kinds of clothes, moved by the graphics card. They walk where there is room and jump out of the way of the horses. */
const SKIN = '#b98560', HAIR = '#2e1d12', CLOTH = '#ffffff';
const DYES = ['#e9e1cd', '#e2d5b8', '#d8c7a0', '#c77b4b', '#9f3f2c', '#7f8a5a', '#8aa0ad', '#c9a24a', '#efe9db', '#8c5a3c'];
const NEAR = 14, REACH = 95, ROOM = .5;
const RIG = `attribute vec4 aRig; attribute vec4 iD;
  // aRig: how far a corner swings, the height of its joint, and which side; iD: where in a step, how far the legs go, how high the arms
  void rigged(inout vec3 p,inout vec3 n){ float a=sin(iD.x+aRig.z)*iD.y*aRig.x-iD.z*aRig.w*2.4,c=cos(a),s=sin(a); vec3 q=p; q.y-=aRig.y; p=vec3(p.x,c*q.y-s*q.z+aRig.y,s*q.y+c*q.z); n=vec3(n.x,c*n.y-s*n.z,s*n.y+c*n.z); }
`;
const leg = s => (_, y) => [1, .86, s > 0 ? 0 : Math.PI, 0].map((v, i) => i || y < .9 ? v : 0), arm = s => () => [.8, 1.38, s > 0 ? Math.PI : 0, 1];

/** `long`: a dress or a toga down to the ankles. */
function roman(long, toga) {
  const hem = long ? .16 : .5, parts = [
    ...[-1, 1].map(s => [loft([[s * .09, 0, -.05, .04, .1, '#5b3a22'], [s * .09, .08, 0, .04, .05, SKIN], [s * .09, .45, 0, .06, .06, SKIN], [s * .09, .86, 0, .085, .09, SKIN]], 6), leg(s)]),
    ...[-1, 1].map(s => [loft([[s * .2, 1.4, 0, .06, .06, CLOTH], [s * .24, 1.16, 0, .055, .06, CLOTH], [s * .24, .98, -.03, .035, .035, SKIN], [s * .23, .78, -.06, .035, .03, SKIN]], 6), arm(s)]),
    [loft([[0, hem, 0, long ? .25 : .22, long ? .2 : .18, CLOTH], [0, .9, 0, .18, .14, CLOTH], [0, 1.05, 0, .165, .125, CLOTH], [0, 1.35, 0, .2, .125, CLOTH], [0, 1.45, 0, .08, .07, CLOTH], [0, 1.52, 0, .055, .055, SKIN]], 9), null],
    [blob([0, 1.63, 0], [.085, .115, .1], SKIN, 8), null], [blob([0, 1.67, .02], long && !toga ? [.1, .1, .125] : [.095, .09, .105], HAIR, 8), null]
  ];
  if (toga) parts.push([loft([[-.14, .5, -.06, .16, .17, CLOTH], [-.08, .95, -.1, .2, .12, CLOTH], [.1, 1.3, -.06, .15, .13, CLOTH], [.16, 1.47, .02, .07, .08, CLOTH]], 8), null]);
  return body(parts.map(([g, rig]) => [g, rig ?? undefined]));
}
/** Cloth takes the colour of each person, skin and hair do not. */
function clothed(depth) {
  const m = paintBy(RIG, { roughness: .95 }, depth);
  if (depth) return m;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = s => { before(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor=vec4(color.r>.95&&color.b>.95?instanceColor.rgb:color,1.);'); };
  m.customProgramCacheKey = () => 'old clothes';
  return m;
}

export class People {
  constructor(scene, count, { ground, solid }, dice = Math.random) {
    Object.assign(this, { ground, solid, dice, list: [], turn: 0, began: false });
    const look = clothed(false), shade = clothed(true);
    this.herds = [roman(false), roman(true), roman(true, true)].map(g => { const h = herd(g, look, count); h.customDepthMaterial = shade; h.castShadow = true; scene.add(h); return h; });
    for (let i = 0; i < count; i++) {
      const kind = [0, 0, 0, 1, 1, 2][i % 6], tall = .9 + dice() * .14;
      this.list.push({ kind, tall, dye: new THREE.Color(kind === 2 ? '#f1ecdf' : DYES[Math.floor(dice() * DYES.length)]), x: 1e6, z: 1e6, y: 0, yaw: 0, pace: 1 + dice() * .5, v: 0, step: dice() * 9, scare: 0, rest: 0 });
    }
  }
  /** Somewhere to stand, out of the rider's sight if `far`. */
  #place(p, me, far) {
    for (let i = 0; i < 8; i++) {
      const a = this.dice() * 2 * Math.PI, d = far ? REACH * (.55 + .4 * this.dice()) : 8 + this.dice() * REACH * .85, x = me.x + Math.sin(a) * d, z = me.z - Math.cos(a) * d;
      if (this.ground.wet(x, z) || !this.solid.free(x, z, ROOM) || this.#shut(x, z)) continue;
      Object.assign(p, { x, z, yaw: this.dice() * 2 * Math.PI, rest: this.dice() < .25 ? 4 + this.dice() * 20 : 0, scare: 0 });
      return;
    }
    p.x = 1e6;
  }
  /** Whether a place lies within a house: then a wall is near on every side. */
  #shut(x, z) {
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let clear = true; for (let d = 2; d < 16 && clear; d += 2) clear = this.solid.free(x + a * d, z + b * d, 1); if (clear) return false; }
    return true;
  }
  /** Out of the way when the horses come. */
  #fear(p, me, dx, dz) {
    const fx = Math.sin(me.yaw), fz = -Math.cos(me.yaw), aside = dz * fx - dx * fz;
    if (dx * fx + dz * fz < -2 || Math.abs(aside) > 2.6) return;
    p.scare = 1.1; p.rest = 0; p.yaw = me.yaw + (aside >= 0 ? 1 : -1) * 1.5;
  }
  /** Something in the way a step ahead? */
  #blocked({ x, z }, sx, sz) { return !this.solid.free(x + sx * 1.2, z + sz * 1.2, ROOM) || this.ground.wet(x + sx * 3, z + sz * 3); }
  #walk(p, me, dt) {
    const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
    if (Math.abs(me.v) > 1 && d < NEAR) this.#fear(p, me, dx, dz);
    p.scare = Math.max(0, p.scare - dt); p.rest = Math.max(0, p.rest - dt);
    p.v = p.rest ? 0 : p.scare ? 4.4 : p.pace;
    if (!p.v) return;
    const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
    if (!p.scare && this.#blocked(p, sx, sz)) p.yaw += (p.pace > 1.25 ? 1 : -1) * dt * 2.6;
    p.x += sx * p.v * dt; p.z += sz * p.v * dt; p.step += p.v * dt * 4.1;
    this.solid.out(p, .32);
  }
  /** Nobody stands where the biga is. */
  #aside(p, me) {
    const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz) || 1;
    if (d < 1.5) { p.x += dx / d * (1.5 - d); p.z += dz / d * (1.5 - d); }
  }
  /** Whether somebody is there to be drawn; whoever is left behind turns up elsewhere, a few at a time. */
  #here(p, i, me) {
    if (Math.hypot(p.x - me.x, p.z - me.z) <= REACH) return true;
    if (this.began && (i + this.turn) % 12) return false;
    this.#place(p, me, this.began);
    return p.x < 1e5;
  }
  update(me, dt) {
    const many = [0, 0, 0], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
    this.list.forEach((p, i) => {
      if (!this.#here(p, i, me)) return;
      this.#walk(p, me, dt); this.#aside(p, me);
      const h = this.herds[p.kind], k = many[p.kind]++;
      m.compose(at.set(p.x, this.ground.height(p.x, p.z), p.z), q.setFromAxisAngle(up, -p.yaw), size.setScalar(p.tall));
      h.setMatrixAt(k, m); h.setColorAt(k, p.dye);
      h.geometry.attributes.iD.setXYZW(k, p.step, p.v ? p.scare ? .85 : .42 : 0, p.scare ? .9 : 0, 0);
    });
    this.turn++; this.began = true;
    this.herds.forEach((h, i) => { h.count = many[i]; h.visible = !!many[i]; h.instanceMatrix.needsUpdate = h.instanceColor.needsUpdate = h.geometry.attributes.iD.needsUpdate = true; });
  }
}

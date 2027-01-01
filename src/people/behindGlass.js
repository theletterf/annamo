import { THREE, clamp, aside } from '../shared/util.js';
import { CROWD } from './crowd.js';
import { SIT, WAIT, TALK, PHONE, variants, poseRow } from './poses.js';
import { hash } from '../shared/hash.js';
import { RETRO } from '../render/retro.js';
import { openness } from '../buildings/business.js';
import { drawnNatively } from '../buildings/displays.js';
import { SHAPES, busFrames, passengers, place } from '../transit/rideLogic.js';

/* Who is seen through a window: the people behind the glass of shops and bars, and those on the buses and trams. They are the
   same bodies as in the street, in three dimensions. The wall or the vehicle's side stands before them, so each of them is drawn
   as through a hole in it: only inside the window's outline, and as deep as the glass is, so that what stands in the street
   still hides them. */
const SHOPS = 22, CARS = 40, NEAR = 24, HEAD = 5, SHOP_MOST = 40, MOST = 220; // metres, metres, people, drawings
const vertex = `
attribute vec4 skinIndex,skinWeight; attribute vec3 iW,iN; attribute vec4 iP; attribute vec2 iY;
uniform highp sampler2D tBone; uniform float uFrames;
varying vec2 vUv; varying vec3 vAt,vNormal; flat varying vec4 vPane; flat varying vec3 vN; flat varying vec2 vY; flat varying float vLight;
#include <fog_pars_vertex>
mat4 boneAt(int b,int r){ ivec2 p=ivec2((r&1)*66+b*3,r>>1); vec4 x=texelFetch(tBone,p,0),y=texelFetch(tBone,p+ivec2(1,0),0),z=texelFetch(tBone,p+ivec2(2,0),0); return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.); }
mat4 stand(int r){ ivec4 b=ivec4(skinIndex+.5); mat4 m=boneAt(b.x,r)*skinWeight.x; if(skinWeight.y>0.) m+=boneAt(b.y,r)*skinWeight.y; if(skinWeight.z>0.) m+=boneAt(b.z,r)*skinWeight.z; if(skinWeight.w>0.) m+=boneAt(b.w,r)*skinWeight.w; return m; }
void main(){
  vUv=uv; vPane=iP+vec4(modelMatrix[3].xyz,0.); vN=iN; vY=iY; vLight=iW.z;
  // Seen from behind its wall, nobody is drawn at all.
  #ifndef CAR_PEOPLE
  if(dot(cameraPosition.xz-vPane.xz,iN.xy)<=0.){ gl_Position=vec4(0.,0.,2.,1.); return; }
  #endif
  float f=fract(iW.x)*uFrames, a=floor(f); int o=int(iW.y+.5)*int(uFrames), i=int(a), j=int(mod(a+1.,uFrames));
  mat4 S=stand(o+i)*(1.-f+a)+stand(o+j)*(f-a);
  mat4 M=modelMatrix*instanceMatrix*S;
  vec4 w=M*vec4(position,1.); vAt=w.xyz; vNormal=mat3(M)*normal;
  vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`;
// iP: a point of the window's plane and half the window's width; iN: the way the glass looks, and how far apart its pillars stand.
const fragment = `
uniform sampler2D map; uniform mat4 projectionMatrix;
varying vec2 vUv; varying vec3 vAt,vNormal; flat varying vec4 vPane; flat varying vec3 vN; flat varying vec2 vY; flat varying float vLight;
#include <fog_pars_fragment>
void main(){
  #ifdef CAR_PEOPLE
  vec4 skin=texture2D(map,vUv); if(skin.a<.4) discard;
  float lit=.5+.5*abs(dot(normalize(vNormal),normalize(cameraPosition-vAt+vec3(0.,2.,0.))));
  gl_FragColor=vec4(skin.rgb*lit*vLight*vec3(1.,.93,.84),(1.+length(cameraPosition-vPane.xyz)*5.)/255.);
  #else
  vec3 d=vAt-cameraPosition, n=vec3(vN.x,0.,vN.y);
  float t=dot(vPane.xyz-cameraPosition,n)/dot(d,n);
  if(t<0. || t>1.) discard;
  vec3 h=cameraPosition+d*t;
  float along=dot(h.xz-vPane.xz,vec2(-vN.y,vN.x));
  if(abs(along)>vPane.w || h.y<vY.x || h.y>vY.y) discard;
  if(vN.z>0. && abs(fract(along/vN.z)-.5)>.47) discard;
  vec4 skin=texture2D(map,vUv); if(skin.a<.4) discard;
  vec3 way=normalize(vNormal); if(!gl_FrontFacing) way=-way;
  float lit=.5+.5*max(0.,dot(way,normalize(n+vec3(0.,.9,0.))));
  gl_FragColor=vec4(skin.rgb*lit*vLight*vec3(1.,.93,.84),1.);
  vec4 glass=projectionMatrix*viewMatrix*vec4(h,1.), own=projectionMatrix*viewMatrix*vec4(vAt,1.);
  float pane=glass.z/glass.w*.5+.5, body=own.z/own.w*.5+.5;
  gl_FragDepth=pane-2e-5+clamp((body-pane)*.002,0.,1.5e-5);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #endif
}`;

/** The open shops with a room behind them, the nearest first. */
function openNear(me, near, hour) {
  const found = [];
  for (const t of near) for (const p of t.panes) {
    if (!(p.room >= 0) || p.tall === undefined || p.w < 1.6) continue;
    const d = Math.hypot(p.x - me.x, p.z - me.z);
    if (d < SHOPS && openness(p.code, hour) > .9) found.push([d, p]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(f => f[1]);
}
/** Some shops are empty; where one eats or drinks, two sit down to it at meal times. */
function howMany(p, rush) { return hash(p.seed, 911) > .78 ? 0 : p.room < 4 && rush && p.w > 2.6 ? 2 : 1; }
function doing(seed) { return seed < .25 ? PHONE : seed < .5 ? TALK : WAIT; }
/** A car on the move, not a bus. */
function moving(c) { return c.e && !c.board && !c.inside && c.y !== undefined; }
/** Whether somebody sits in this seat: the driver always. */
function taken(who, i, bench) { const one = hash(who * 4096 | 0, i, 31); return i === 0 || (i === 1 ? one <= .36 : bench && one <= .2); }
export class BehindGlass {
  constructor(scene, cars = false) { this.scene = scene; this.cars = cars; this.g = new THREE.Group(); scene.add(this.g); this.k = null; }
  make() {
    this.material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, fog: true, side: THREE.DoubleSide,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]) });
    if (this.cars) this.material.defines = { CAR_PEOPLE: 1 };
    Object.assign(this.material.uniforms, { tBone: { value: CROWD.bones }, uFrames: { value: CROWD.frames }, map: { value: CROWD.map } });
    this.k = CROWD.list.slice(0, variants).map(p => {
      const body = p.lods[1], g = new THREE.BufferGeometry(); for (const a in body.attributes) g.setAttribute(a, body.attributes[a]); g.setIndex(body.index);
      const more = {}; for (const [name, size] of [['iW', 3], ['iP', 4], ['iN', 3], ['iY', 2]]) g.setAttribute(name, more[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size));
      const mesh = new THREE.InstancedMesh(g, this.material, MOST); aside(mesh).frustumCulled = false; mesh.count = 0; this.g.add(mesh);
      return { mesh, ...more };
    });
  }
  /** In car coordinates for a rider, otherwise in world coordinates behind a pane. */
  put(x, y, z, yaw, pose, seed, light, pane) {
    const w = this.body(seed), q = this.k[w], i = q.mesh.count; if (i >= MOST) return;
    if (this.cars) {
      this.m.makeTranslation(x, y, z).premultiply(pane.seatFrame);
      this.m.elements[12] -= this.g.position.x;
      this.m.elements[14] -= this.g.position.z;
    } else this.m.makeRotationY(yaw).setPosition(x - this.g.position.x, y, z - this.g.position.z);
    q.mesh.setMatrixAt(i, this.m);
    q.iW.setXYZ(i, seed % 1, poseRow(pose, w, CROWD.list.length), light);
    if (this.cars) q.iP.setXYZW(i, pane.x - this.g.position.x, pane.y, pane.z - this.g.position.z, 0);
    else {
      q.iP.setXYZW(i, pane.x - this.g.position.x, 0, pane.z - this.g.position.z, pane.half); q.iN.setXYZ(i, pane.nx, pane.nz, pane.pillars ?? 0); q.iY.setXY(i, pane.low, pane.high);
    }
    q.mesh.count++;
  }
  clear() { for (const q of this.k ?? []) { q.mesh.count = 0; q.mesh.visible = false; } }
  /** Somebody to make the shader with before the ride starts, so that the first window does not hold it up. See rehearse() in warm.js. */
  one() { return this.begin({ x: 0, z: 0 }) ? [new THREE.InstancedMesh(this.k[0].mesh.geometry, this.material, 1)] : []; }
  /** Starts a new round of put() about `me`. False where nobody can be drawn this way. */
  begin(me) {
    if (RETRO || drawnNatively() || !CROWD.list.length) return false;
    if (!this.k) { this.make(); this.m = new THREE.Matrix4(); }
    for (const q of this.k) q.mesh.count = 0;
    this.g.position.set(Math.floor(me.x / 64) * 64, 0, Math.floor(me.z / 64) * 64);
    return true;
  }
  /** Where the eyes of one who sits are, over and before the spot the body is put at: [height, forward]. */
  eyes(seed) {
    const w = this.body(seed); this.sitting ??= [];
    if (!this.sitting[w]) {
      const row = poseRow(SIT, w, CROWD.list.length) * CROWD.frames, at = ((row >> 1) * 132 + (row & 1) * 66 + HEAD * 3) * 4, d = CROWD.bones.image.data, [x, y, z] = CROWD.list[w].joints[HEAD];
      const move = i => d[at + i * 4] * x + d[at + i * 4 + 1] * y + d[at + i * 4 + 2] * z + d[at + i * 4 + 3];
      this.sitting[w] = [move(1) + .07, .06 - move(2)];
    }
    return this.sitting[w];
  }
  body(seed) { return Math.floor(hash(seed * 977 | 0, 5) * variants); }
  /** Somebody sitting whose eyes are at (x, y, z). */
  seated(x, y, z, yaw, seed, light, pane) {
    const [up, ahead] = this.eyes(seed);
    this.put(x + Math.sin(yaw) * ahead, y - up, z + Math.cos(yaw) * ahead, yaw, SIT, seed, light, pane);
  }
  /** In the street: `quiet` leaves nobody at all. */
  update(me, near, world, quiet) {
    if (this.riders) this.riders.scene.visible = false;
    if (!me) return this.clear(); // the whole street is being emptied
    if (!this.begin(me)) return;
    const hour = world.hour ?? 17;
    if (!quiet) { this.shops(me, near, hour); this.aboard(me, world.traffic, hour); this.driving(me, world.traffic, hour); }
    this.end();
  }
  end() {
    for (const q of this.k) { q.mesh.visible = q.mesh.count > 0; if (!q.mesh.count) continue; for (const a of [q.mesh.instanceMatrix, q.iW, q.iP, q.iN, q.iY]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.mesh.count * a.itemSize); a.needsUpdate = true; } }
  }
  shops(me, near, hour) {
    const evening = hour < 7.5 || hour > 20, rush = hour > 12.5 && hour < 16 || hour > 19.5;
    let left = SHOP_MOST;
    for (const p of openNear(me, near, hour)) left -= this.shop(p, Math.min(left, howMany(p, rush)), evening ? 1 : .6);
  }
  /** `many` people behind the window of one shop. Returns how many. */
  shop(p, many, light) {
    const pane = { x: p.x + p.nx * .03, z: p.z + p.nz * .03, nx: p.nx, nz: p.nz, half: p.w * .43, low: p.y + p.tall * .045, high: p.y + p.tall * .64 };
    for (let i = 0; i < many; i++) {
      const deep = .6 + .9 * hash(p.seed, i, 912), side = p.w * (many > 1 ? (i - .5) * .42 + (hash(p.seed, i, 913) - .5) * .1 : (hash(p.seed, 913) - .5) * .5);
      const seed = hash(p.seed, i, 914), turn = (hash(p.seed, i, 915) - .5) * 2.8;
      this.put(p.x - p.nx * deep + p.nz * side, p.y, p.z - p.nz * deep - p.nx * side, Math.atan2(-p.nx, -p.nz) + turn, many > 1 ? TALK : doing(seed), seed, light, pane);
    }
    return many;
  }
  /** The same people one finds inside after boarding. */
  aboard(me, traffic, hour) {
    if (!traffic?.transit || traffic.off || traffic.quiet) return;
    const light = hour < 7.5 || hour > 20 ? .7 : .42, close = (x, z) => Math.abs(x - me.x) < CARS && Math.abs(z - me.z) < CARS;
    this.buses(traffic.transit, close, light); this.trams(traffic.trams, close, light);
  }
  buses(transit, close, light) {
    for (const [id, c] of transit.vehicles) {
      if (c.yaw === undefined || c.y === undefined || c.inside || !close(c.x, c.z)) continue;
      const bendy = c.m === 'bendy' && c.trailer?.yaw != null;
      this.vehicle(id, SHAPES[bendy ? 'bendy' : 'bus'], busFrames(c, bendy), light);
    }
  }
  trams(trams, close, light) {
    for (const run of trams.runs()) {
      const train = trams.fleet.get(run.id);
      if (train?.frames?.length && !train.inside && close(train.frames[2].x, train.frames[2].z)) this.vehicle(run.id, SHAPES.tram, train.frames, light);
    }
  }
  /** Who drives the cars nearby, and who rides with them. */
  driving(me, traffic, hour) {
    if (!traffic?.cars || traffic.off || traffic.quiet) return;
    const light = hour < 7.5 || hour > 20 ? .2 : .45;
    if (!this.riders) {
      this.scene.carPeople = new THREE.Scene();
      this.riders = new BehindGlass(this.scene.carPeople, true);
    }
    const riders = this.riders;
    if (!riders.begin(me)) return;
    for (const c of traffic.cars) {
      if (!moving(c) || Math.abs(c.x - me.x) > NEAR || Math.abs(c.z - me.z) > NEAR) continue;
      const kind = traffic.kinds[c.m], cab = kind?.geos[0]?.attributes.cab;
      if (cab && c.seatFrame) riders.car(c, cab, light);
    }
    riders.end();
    riders.scene.visible = riders.k.some(q => q.mesh.visible);
  }
  /** The seats are those the car's own windows show (traffic/carSeats.js). */
  car(c, cab, light) {
    const roof = cab.getX(0) / 80, head = cab.getY(0) / 80 - 1.6, rear = cab.getW(0) / 80 - 1.6, eye = roof - .2, bench = rear - head > 1.05;
    const who = ((c.c[0] * 57) % 1 + 1) % 1;
    for (let i = 0; i < 4; i++) {
      if (!taken(who, i, bench)) continue;
      const x = i === 0 || i === 2 ? -.36 : .36, z = head + (i > 1 ? .9 : 0), seed = hash(who * 4096 | 0, i, 32), height = eye - hash(who * 4096 | 0, i, 33) * .05;
      const [up, ahead] = this.eyes(seed);
      this.put(x, height - up, z + ahead, 0, SIT, seed, light, c);
    }
  }
  vehicle(id, shape, frames, light) {
    for (const r of passengers(id, shape)) {
      const at = place(frames, r.a, r.u), f = frames.find(f => r.a >= f.from && r.a <= f.to); if (!f) continue;
      const s = Math.sin(at.yaw), c = Math.cos(at.yaw), floor = at.y + shape.floor, pose = r.does === 'sits' ? SIT : r.does === 'reads' ? PHONE : WAIT;
      const seed = clamp(r.seed, 0, .999), band = { low: at.y + 1.36, high: at.y + 2.6 };
      // the two long sides, and the front for whoever sits near it
      for (const side of [-1, 1]) {
        const p = place(frames, f.mid, side * (shape.half + .13));
        this.put(at.x, floor, at.z, at.yaw, pose, seed, light, { x: p.x, z: p.z, nx: c * side, nz: -s * side, half: (f.to - f.from) / 2 - .25, pillars: 1.405, ...band });
      }
      if (r.a > shape.to - 1.6) {
        const p = place(frames, f.to + .06, 0);
        this.put(at.x, floor, at.z, at.yaw, pose, seed, light, { x: p.x, z: p.z, nx: -s, nz: -c, half: shape.half - .08, ...band });
      }
    }
  }
}

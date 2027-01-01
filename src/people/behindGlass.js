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
const SHOPS = 22, CARS = 40, SHOP_MOST = 40, MOST = 220; // metres, metres, people, drawings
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
  if(dot(cameraPosition.xz-vPane.xz,iN.xy)<=0.){ gl_Position=vec4(0.,0.,2.,1.); return; }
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
}`;

export class BehindGlass {
  constructor(scene) { this.g = new THREE.Group(); scene.add(this.g); this.k = null; }
  make() {
    this.material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, fog: true, side: THREE.DoubleSide,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]) });
    Object.assign(this.material.uniforms, { tBone: { value: CROWD.bones }, uFrames: { value: CROWD.frames }, map: { value: CROWD.map } });
    this.k = CROWD.list.slice(0, variants).map(p => {
      const body = p.lods[1], g = new THREE.BufferGeometry(); for (const a in body.attributes) g.setAttribute(a, body.attributes[a]); g.setIndex(body.index);
      const more = {}; for (const [name, size] of [['iW', 3], ['iP', 4], ['iN', 3], ['iY', 2]]) g.setAttribute(name, more[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size));
      const mesh = new THREE.InstancedMesh(g, this.material, MOST); aside(mesh).frustumCulled = false; mesh.count = 0; this.g.add(mesh);
      return { mesh, ...more };
    });
  }
  /** One body at (x, y, z), behind the window `pane`: { x, z, nx, nz, half, low, high, pillars }. */
  put(x, y, z, yaw, pose, seed, light, pane) {
    const w = Math.floor(hash(seed * 977 | 0, 5) * variants), q = this.k[w], i = q.mesh.count; if (i >= MOST) return;
    this.m.makeRotationY(yaw).setPosition(x - this.g.position.x, y, z - this.g.position.z); q.mesh.setMatrixAt(i, this.m);
    q.iW.setXYZ(i, seed % 1, poseRow(pose, w, CROWD.list.length), light);
    q.iP.setXYZW(i, pane.x - this.g.position.x, 0, pane.z - this.g.position.z, pane.half); q.iN.setXYZ(i, pane.nx, pane.nz, pane.pillars ?? 0); q.iY.setXY(i, pane.low, pane.high);
    q.mesh.count++;
  }
  /** `quiet`: nobody at all. */
  update(me, near, world, quiet) {
    if (RETRO || drawnNatively() || !CROWD.list.length) return;
    if (!this.k) { this.make(); this.m = new THREE.Matrix4(); }
    for (const q of this.k) q.mesh.count = 0;
    this.g.position.set(Math.floor(me.x / 64) * 64, 0, Math.floor(me.z / 64) * 64);
    if (!quiet) { this.shops(me, near, world.hour ?? 17); this.aboard(me, world.traffic, world.hour ?? 17); }
    for (const q of this.k) { q.mesh.visible = q.mesh.count > 0; if (!q.mesh.count) continue; for (const a of [q.mesh.instanceMatrix, q.iW, q.iP, q.iN, q.iY]) { a.clearUpdateRanges(); a.addUpdateRange(0, q.mesh.count * a.itemSize); a.needsUpdate = true; } }
  }
  shops(me, near, hour) {
    const found = [];
    for (const t of near) for (const p of t.panes) {
      if (!(p.room >= 0) || p.tall === undefined || p.w < 1.6) continue;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d < SHOPS && openness(p.code, hour) > .9) found.push([d, p]);
    }
    found.sort((a, b) => a[0] - b[0]);
    const evening = hour < 7.5 || hour > 20, rush = hour > 12.5 && hour < 16 || hour > 19.5;
    let left = SHOP_MOST;
    for (const [, p] of found) {
      const many = hash(p.seed, 911) > .78 ? 0 : p.room < 4 && rush && p.w > 2.6 ? 2 : 1;
      const pane = { x: p.x + p.nx * .03, z: p.z + p.nz * .03, nx: p.nx, nz: p.nz, half: p.w * .43, low: p.y + p.tall * .045, high: p.y + p.tall * .64 };
      for (let i = 0; i < many && left > 0; i++, left--) {
        const deep = .6 + .9 * hash(p.seed, i, 912), side = p.w * (many > 1 ? (i - .5) * .42 + (hash(p.seed, i, 913) - .5) * .1 : (hash(p.seed, 913) - .5) * .5);
        const seed = hash(p.seed, i, 914), turn = (hash(p.seed, i, 915) - .5) * 2.8;
        this.put(p.x - p.nx * deep + p.nz * side, p.y, p.z - p.nz * deep - p.nx * side, Math.atan2(-p.nx, -p.nz) + turn,
          many > 1 ? TALK : seed < .25 ? PHONE : seed < .5 ? TALK : WAIT, seed, evening ? 1 : .6, pane);
      }
    }
  }
  /** The same people one finds inside after boarding. */
  aboard(me, traffic, hour) {
    if (!traffic?.transit || traffic.off || traffic.quiet) return;
    const light = hour < 7.5 || hour > 20 ? .7 : .42;
    const close = (x, z) => Math.abs(x - me.x) < CARS && Math.abs(z - me.z) < CARS;
    for (const [id, c] of traffic.transit.vehicles) {
      if (c.yaw === undefined || c.y === undefined || c.inside || !close(c.x, c.z)) continue;
      const bendy = c.m === 'bendy' && c.trailer?.yaw != null;
      this.vehicle(id, SHAPES[bendy ? 'bendy' : 'bus'], busFrames(c, bendy), light);
    }
    for (const run of traffic.trams.runs()) {
      const train = traffic.trams.fleet.get(run.id);
      if (train?.frames?.length && !train.inside && close(train.frames[2].x, train.frames[2].z)) this.vehicle(run.id, SHAPES.tram, train.frames, light);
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

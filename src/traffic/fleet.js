import { RETRO } from '../render/retro.js';
import { blockify } from './retroVehicles.js';
import { cullInstances } from '../shared/visibility.js';
import { hideMoving } from '../render/behind.js';
import { TAXI } from '#city/facts';
import {spinShader,rollingDepth,flexDepth} from './rolling.js';
import { applyCabin } from '../transit/cabin.js';
import { applySeats } from './carSeats.js';
import { reflects, VEHICLE_SHINE, VEHICLE_TINT } from '../render/glass.js';
import { THREE, REACH, aside, canvas } from '../shared/util.js';
import { flash } from './signals.js';
import { wet } from '../sky/weather.js';
import { badgeAtlas, badgeGLSL } from './busBadges.js';
import { roundMirrors } from './fiatMirrors.js';
import { TILE } from '../shared/land.js';
import { bytes, fetchModel } from '../shared/packed.js';
import { sharing } from '../render/warm.js';
import { loadSimplifier, shadowOnly } from './parkedShapes.js';
import { MOBILE } from '../shared/detail.js';
/* Vehicles from real models, made light by tools/assets/models/convert.mjs. Every corner carries its color and what it is made of:
   mt = [paint?, roughness, metal, lamp (1 white, 2 red)]. One material draws them all, and only the paint takes a car's own color. */
export const MODELS = {}; const NAMES = ['cityBus','bendy','highVan','van','estate','coupe','roadster','vrx','quatre','alto', 'fiat5', 'sedan', 'deux', 'q3', 'tesla', 'kombi', 'vespa', 'city', 'saloon', 'wagon', 'mpv'];
// Glass is known by its smoothness: a hair under .04, as tools/assets/models/convert.mjs writes it.
export const GLASS = 10.2 / 255;
function unpack(q, fine) {
  const g = new THREE.BufferGeometry(), p = bytes(q.p, Int16Array), f = new Float32Array(p.length), c = bytes(q.c, Uint8Array), m = bytes(q.m, Uint8Array), k = new Float32Array(q.n * 3); for (let i = 0; i < p.length; i++) f[i] = p[i] / fine; for (let i = 0; i < q.n; i++) for (let d = 0; d < 3; d++) k[i * 3 + d] = m[i * 4 + 3] > 3 ? c[i * 4 + d] / 255 : (c[i * 4 + d] / 255) ** 2; // lamps keep their place instead of a color
  g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.BufferAttribute(bytes(q.v, fine > 4000 ? Int16Array : Int8Array), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.setAttribute('mt', new THREE.BufferAttribute(m, 4, true)); g.setIndex(new THREE.BufferAttribute(bytes(q.i, q.n < 65536 ? Uint16Array : Uint32Array), 1)); return g;
}
export const loadModels = () => Promise.all([MOBILE && loadSimplifier(), ...NAMES.map(async n => { const d = await fetchModel(`./models/${n}.mesh`);
  const lods=d.lods.map(l=>l.map(q=>unpack(q,d.fine)));
  MODELS[n] = { l: d.l, w: d.w, h: d.h, box: d.box, lods }; })]).then(() => { if (RETRO) blockify(MODELS, { dress, join, glass: GLASS });
  else MODELS.fiat5.lods.slice(0, 2).forEach((l, i) => { l[0] = roundMirrors(l[0], { dress, join }, i === 0); }); });
/** Shapes of our own, given the same corners. */
export function dress(g, { paint = 0, rough = .5, metal = 0, lamp = 0 } = {}) { const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([paint * 255, rough * 255, metal * 255, lamp], i * 4); g.setAttribute('mt', new THREE.BufferAttribute(a, 4, true)); g.deleteAttribute('uv'); return g; }
export function join(list) { // models and our own shapes as one
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index?.count ?? g.attributes.position.count; } const o = new THREE.BufferGeometry(), at = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), mt: new Uint8Array(n * 4) }, ix = new Uint32Array(m); let b = 0, k = 0;
  for (const g of list) { const c = g.attributes.position.count; for (const a of ['position', 'normal', 'color']) { const s = g.attributes[a]; for (let i = 0; i < c; i++) { at[a][(b + i) * 3] = s.getX(i); at[a][(b + i) * 3 + 1] = s.getY(i); at[a][(b + i) * 3 + 2] = s.getZ(i); } } at.mt.set(g.attributes.mt.array, b * 4); if (g.index) for (let i = 0; i < g.index.count; i++) ix[k++] = b + g.index.getX(i); else for (let i = 0; i < c; i++) ix[k++] = b + i; b += c; }
  for (const a of ['position', 'normal', 'color']) o.setAttribute(a, new THREE.BufferAttribute(at[a], 3)); o.setAttribute('mt', new THREE.BufferAttribute(at.mt, 4, true)); o.setIndex(new THREE.BufferAttribute(ix, 1));
  const cab = list[0].attributes.cab; if (cab) { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([cab.getX(0), cab.getY(0), cab.getZ(0), cab.getW(0)], i * 4); o.setAttribute('cab', new THREE.BufferAttribute(a, 4)); } // where the seats are: carSeats.js
  return o;
}
/* What is behind the glass of a lamp, drawn by its place in it (polish.mjs): x across, y up, z width by height / 8, or 0 for a round one.
   Last comes how brightly that spot shines when the lamp is on. And the mesh of a grille. */
const lampOptics = `
vec4 lampGlass(vec3 q, bool red){
  if(q.z<.02){ // a round one: fluted glass before a mirror, or a red cap
    vec2 p=q.xy*2.-1.; float r=length(p), flute=.5+.5*sin(p.x*34.);
    if(red) return vec4(mix(vec3(.42,.012,.01),vec3(.2,.004,.004),smoothstep(.55,.95,r)),1.-.5*r);
    return vec4(mix(vec3(.62,.65,.66)*(.72+.28*flute),vec3(.2,.21,.22),smoothstep(.2,.95,r))+vec3(.25)*(1.-smoothstep(.1,.22,r)),1.1-.8*r);
  }
  float wide=q.z*8., rim=min(min(q.x,1.-q.x)*wide,min(q.y,1.-q.y));
  if(red){
    float bar=smoothstep(.1,.16,rim)*(1.-smoothstep(.24,.3,rim)), rib=.85+.15*cos(q.x*wide*40.);
    return vec4(mix(vec3(.17,.004,.005),vec3(.55,.02,.015),bar)*rib,.35+bar*.9);
  }
  float eye=0., ring=0.; for(int i=0;i<2;i++){ float r=length(vec2((q.x-(wide<1.8 ? .5 : i==0 ? .36 : .66))*wide,q.y-.52))/.27; eye=max(eye,1.-smoothstep(.55,.75,r)); ring=max(ring,smoothstep(.72,.8,r)*(1.-smoothstep(.95,1.05,r))); }
  float strip=smoothstep(.07,.11,rim)*(1.-smoothstep(.17,.21,rim))*step(q.y,.55);
  vec3 c=mix(vec3(.05,.053,.058),vec3(.13,.14,.15),q.y); c=mix(c,vec3(.45,.47,.5),ring); c=mix(c,vec3(.2,.24,.3)+.5*pow(max(0.,q.y-.3),2.),eye); c=mix(c,vec3(.86,.88,.9),strip);
  return vec4(c,.12+eye*1.3+strip*.9);
}
vec4 grille(vec3 p){ // a honeycomb, dark behind
  vec2 q=p.xy/vec2(.066,.04), r=vec2(1.,1.732), a=mod(q,r)-r*.5, b=mod(q-r*.5,r)-r*.5, h=dot(a,a)<dot(b,b) ? a : b; h=abs(h);
  float e=.5-max(h.x,dot(h,vec2(.5,.866))), w=fwidth(q.x)*.7+.02;
  return vec4(mix(vec3(.005),vec3(.045,.047,.05),1.-smoothstep(.07-w*.5,.07+w,e)),0.);
}
`;
/* What mud rain leaves: drops dried where they fell, most on what faces the sky, and a splash along the sills. No picture is read for it. */
const mudSpots = `
float mudNoise(vec3 p){ p=fract(p*.3183099+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float mudCloud(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(mudNoise(i),mudNoise(i+vec3(1,0,0)),f.x),mix(mudNoise(i+vec3(0,1,0)),mudNoise(i+vec3(1,1,0)),f.x),f.y), mix(mix(mudNoise(i+vec3(0,0,1)),mudNoise(i+vec3(1,0,1)),f.x),mix(mudNoise(i+vec3(0,1,1)),mudNoise(i+vec3(1,1,1)),f.x),f.y),f.z); }
float mudDrops(vec3 p, float share){ vec3 c=floor(p), f=fract(p)-.5; float h=mudNoise(c); vec3 o=vec3(mudNoise(c+11.),mudNoise(c+23.),mudNoise(c+37.))-.5; float d=length(f-o*.45), r=.14+.3*mudNoise(c+5.);
  return step(h,share)*(1.-smoothstep(r*.35,r,d))*(.45+.55*mudNoise(c+19.)); }
`;
const rgb = c => `vec3(${c.map(v => v.toFixed(4)).join()})`;
/** `on` lights the lamps (x white, y red); `coat` is the varnish; a taxi has the city's colors on body, doors and boot, and maybe a shield on the front doors. */
export function carPaint({ hi = true, color = '#fff', taxi = false, bus = false, rolling = false } = {}) {
  const U = { uOn: { value: new THREE.Vector2() }, uPaint: { value: new THREE.Color(color) }, uFlash: flash, uMud: wet.uMud }, m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: hi ? (bus ? 1 : .32) : 0, clearcoatRoughness: bus ? .05 : .25, side: THREE.DoubleSide }); m.userData = { uOn: U.uOn, uPaint: U.uPaint }; if (taxi) m.defines = { ...m.defines, TAXI: 1 }; if (rolling) m.defines = { ...m.defines, DRIVEN: 1 };
  m.busBody=!!bus;
  if (RETRO) m.userData.retro = 'whole'; // cutting them down would crumple what retroVehicles.js built
  if(bus==='bendy') m.defines={...m.defines,ARTICULATED:1};
  m.onBeforeCompile = q => {
    // Keep glass and lamp optics. Some imports have mirror-smooth rubber and trim.
    const finish=bus?'':`
      if(glazed<.5 && vM.w<.001){
        roughnessFactor=max(roughnessFactor,mix(.32,.43,vM.x));
        metalnessFactor=min(metalnessFactor,mix(.76,.08,vM.x));
      }`;
    Object.assign(q.uniforms, U); q.vertexShader = 'attribute vec4 mt; varying vec4 vM; varying vec3 vP; varying vec3 vUp; flat varying float vSeed; flat varying float vSays; uniform vec3 uPaint;\n' + q.vertexShader.replace('#include <color_vertex>', 'vM=mt; vP=position; vUp=normal; vSays=0.; vSeed=.37;\n#if defined(USE_INSTANCING) && !defined(DRIVEN)\nvSeed=fract(dot(instanceMatrix[3].xz,vec2(.1371,.2917)));\n#endif\n vColor.rgb=color*mix(vec3(1.),uPaint,mt.x);\n#ifdef USE_INSTANCING_COLOR\nvSays=floor(instanceColor.r*.5+.001); vColor.rgb*=mix(vec3(1.),vec3(instanceColor.r-2.*vSays,instanceColor.gb),mt.x);\n#endif');
    q.fragmentShader = lampOptics + mudSpots + 'varying vec4 vM; varying vec3 vP; varying vec3 vUp; flat varying float vSays; flat varying float vSeed; uniform vec2 uOn; uniform float uFlash, uMud;\n' + q.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
vec4 optic=vec4(0.,0.,0.,1.); if(vM.w*255.>3.5){ optic=vM.w*255.>5.5 ? grille(vP) : lampGlass(vColor.xyz,vM.w*255.>4.5); diffuseColor.rgb=optic.rgb; }
#ifdef TAXI
{ float d=step(-.9,vP.z)*step(vP.z,1.08)+step(1.62,vP.z)*step(.62,vP.y)*step(abs(vP.x),.62); diffuseColor.rgb=mix(diffuseColor.rgb,mix(${rgb(TAXI.body)},${rgb(TAXI.doors)},min(d,1.)*step(vP.y,.93)),step(.5,vM.x));${TAXI.shield ? `
  vec2 e=vec2((vP.z-.42)/.13,(vP.y-.7)/.17); float w=e.y>0. ? 1. : 1.-e.y*e.y; diffuseColor.rgb=mix(diffuseColor.rgb,mix(${rgb(TAXI.shield[0])},${rgb(TAXI.shield[1])},step(e.x*sign(vP.x),0.)),step(.5,vM.x)*step(.6,abs(vP.x))*step(abs(e.x),w)*step(abs(e.y),1.));` : ''} }
#endif
float mud=0.;
if(uMud>0. && vM.w<.001){
  vec3 p=vP+vSeed*9.; float top=smoothstep(.2,.8,normalize(vUp).y), far=smoothstep(.012,.05,length(fwidth(vP)));
  float cloud=mix(mudCloud(p*4.),.5,smoothstep(.06,.25,length(fwidth(vP))));
  vec3 torn=p+.035*(vec3(mudCloud(p*17.),mudCloud(p*17.+5.),mudCloud(p*17.+9.))-.5)*2.; // no drop dries round
  float share=uMud*mix(.3,.85,top), drops=max(mudDrops(torn*15.,share),mudDrops(torn*37.+4.,share));
  drops=mix(drops,share*.25,far);
  float low=(1.-smoothstep(.3,.95,vP.y+.35*(cloud-.5)))*(1.-top);
  float runs=(1.-top)*smoothstep(.55,.85,mudCloud(p*vec3(23.,2.2,23.)))*(1.-far); // rivulets down the sides
  mud=clamp(uMud*((.12+.3*top)*(.4+1.2*cloud)+.55*low+.22*runs)+drops*.6,0.,.88);
  if(abs(vM.y-10./255.)<.003 && vM.x+vM.z<.02) mud*=.55; // wipers and washers have been at the glass
#ifdef DRIVEN
  mud*=.6;
#endif
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.18,.09)*(.85+.3*mud),mud);
}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(vM.y,.05,1.),.92,mud);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.z; float glazed=step(abs(vM.y-10./255.),.003)*step(vM.x+vM.z+vM.w,.02);'+finish+' metalnessFactor*=1.-mud;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); if(dot(normal,normalize(vViewPosition))<-.12) normal=-normal; vec3 nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', 'float lamp=floor(vM.w*255.+.5), lit=1.; if(lamp>3.5){ lamp-=3.; lit=optic.w; } if(lamp>.5&&lamp<1.5) totalEmissiveRadiance+=vec3(1.,.93,.8)*uOn.x*lit; else if(lamp>1.5&&lamp<2.5) totalEmissiveRadiance+=lit*vec3(1.,.02,.012)*(uOn.y*.8+mod(vSays,2.)*(1.7-uOn.y*.4)); if(lamp>.5&&lamp<2.5&&mod(vSays,8.)>1.5&&(mod(vSays,8.)>=6.||vP.x*(mod(vSays,8.)>3.5?1.:-1.)>.5)) totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(3.4,1.05,.04),uFlash);').replace('#include <lights_physical_fragment>', 'diffuseColor.rgb*=mix(1.,'+VEHICLE_TINT+',glazed*(1.-mud));\n'+reflects('glazed',VEHICLE_SHINE)+'\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=vM.x*(1.-mud);\n#endif');
    if (!bus) applySeats(q, hi ? 45 : 24);
    if (bus) {
      q.uniforms.uOperator={value:badgeAtlas()};
      q.fragmentShader='uniform sampler2D uOperator;\n'+q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>${badgeGLSL()}`);
      applyCabin(q);
    }
    if (rolling) spinShader(q,bus==='bendy');
  }; m.customProgramCacheKey = () => 'car' + taxi + bus + rolling + hi; return m;
}
/** One vehicle of each make of shader: paint, shadow and what its corners carry tell them apart. See rehearse() in warm.js. */
export function oneOfEach(kinds) {
  const found = new Map();
  for (const k of Object.values(kinds).flatMap(k => k.moving ? [k, k.moving] : [k])) for (const from of k.geos.filter(Boolean).toReversed()) {
    const sort = k.mat.uuid + !!k.roll + Object.keys(from.attributes); if (found.has(sort)) continue;
    const g = sharing(from), o = new THREE.InstancedMesh(g, k.mat, 1); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    if (k.roll) { for (const [n, size] of [['spin', 4], ['lock', 2]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(size), size)); o.customDepthMaterial = k.articulated ? flexDepth : rollingDepth; }
    found.set(sort, o);
  }
  return [...found.values()];
}
/** Many vehicles at once, each drawn as finely as its distance deserves. A kind is { geos: [near, ..., far], mat }. */
export class Fleet {
  /** `shadows`: 'near' for those of the nearer shapes, 'none', or 'only' for a fleet that is not seen itself. */
  constructor(scene, reach, shadows = 'near') { this.shadows = shadows; this.g = new THREE.Group(); scene.add(this.g); this.reach = reach; this.k = new Map(); this.X = this.Z = 0; }
  begin(x, z) { this.X = Math.floor(x / TILE) * TILE; this.Z = Math.floor(z / TILE) * TILE; this.g.position.set(this.X, 0, this.Z); for (const l of this.k.values()) for (const m of l) m.n = 0; }
  put(name, kind, d, m, c, says = 0, angle = 0, rear = angle, steer = 0) {
    let i = 0; while (i < this.reach.length && d > this.reach[i]) i++; if (i >= this.reach.length) return; let l = this.k.get(name); if (!l) this.k.set(name, l = kind.geos.map(() => ({ n: 0, cap: 0, mesh: null }))); const q = l[i]; if (!kind.geos[i]) return;
    if (q.n >= q.cap) { const cap = Math.max(24, q.cap * 2), o = new THREE.InstancedMesh(kind.geos[i], kind.mat, cap); o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); if(kind.roll){
        const g=kind.geos[i], spin=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);
        spin.setUsage(THREE.DynamicDrawUsage);
        if(q.mesh) spin.array.set(g.attributes.spin.array);
        g.setAttribute('spin',spin);
        const lock=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2); // of the front wheels
        lock.setUsage(THREE.DynamicDrawUsage);
        if(q.mesh) lock.array.set(g.attributes.lock.array);
        g.setAttribute('lock',lock);
        o.customDepthMaterial=kind.articulated?flexDepth:rollingDepth;
      }
      aside(o).frustumCulled = false;
      // Leave room for steering and spinning wheels. A hinged bus can swing much farther.
      if (REACH.fullWebGL && !kind.articulated) cullInstances(o, 1.5);
      if (REACH.hide) hideMoving(o, kind.articulated ? 6 : 1);
      o.castShadow = this.shadows === 'near' && i < 3; o.receiveShadow = true; if (this.shadows === 'only') shadowOnly(o); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.instanceColor.setUsage(THREE.DynamicDrawUsage); if (q.mesh) { o.instanceMatrix.array.set(q.mesh.instanceMatrix.array); o.instanceColor.array.set(q.mesh.instanceColor.array); this.g.remove(q.mesh); q.mesh.dispose(); } this.g.add(o); q.mesh = o; q.cap = cap; }
    const a = q.mesh.instanceMatrix.array, b = q.n * 16; for (let j = 0; j < 16; j++) a[b + j] = m[j]; a[b + 12] -= this.X; a[b + 14] -= this.Z; const k = q.mesh.instanceColor.array; k.set(c, q.n * 3); if (says) k[q.n * 3] += 2 * says; if(kind.roll){
      const x=Math.cos(angle),y=Math.sin(angle);
      q.mesh.geometry.attributes.spin.setXYZW(q.n,x,y,rear===angle?x:Math.cos(rear),rear===angle?y:Math.sin(rear));
      q.mesh.geometry.attributes.lock.setXY(q.n,Math.cos(steer),Math.sin(steer));
    }
    q.n++;
  }
  end() { for (const l of this.k.values()) for (const q of l) if (q.mesh) { const o = q.mesh; o.visible = q.n > 0; o.count = q.n; if (!q.n) continue; if(o.geometry.attributes.spin) o.geometry.attributes.spin.needsUpdate=o.geometry.attributes.lock.needsUpdate=true; for (const [t, s] of [[o.instanceMatrix, 16], [o.instanceColor, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, q.n * s); t.needsUpdate = true; } } }
}

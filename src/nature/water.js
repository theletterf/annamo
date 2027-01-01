import { WORLD } from '../shared/place.js';
import { noSnow } from '../shared/snowCover.js';
import * as THREE from 'three';
import { hash } from '../shared/hash.js';
import { clamp } from '../shared/numbers.js';
import { inside } from '../shared/ring.js';
import { seaward, seawardGLSL } from '../shared/coast.js';
import { wet, noiseGLSL } from '../sky/weather.js';
import { SEA } from './beach.js';
import { TAP } from '#city/facts';
import * as FACTS from '#city/facts';
/* The sea with its swell and the surf on the beaches, still water in ponds and pools, and all that jumps in the fountains.
   Waves are drawn on a fan of triangles that goes along with the eye; further out the sea is flat and only its light moves.
   Which pond is what, where jets stand and how far it is to the shore: tools/world/build_water.py. */
const COAST = FACTS.COAST, WATER = FACTS.WATER;
/** Outside that picture: is it open sea there? */
const openSea = (x, z) => seaward(x, z) ?? (x > RECT[0] && z > 0);
let RECT = COAST?.shore ?? [0, 0, 1, 1]; // what shore.png covers: water.json says it, or else the city's facts
const shoreVec = r => [r[0], r[1], 1 / (r[2] - r[0]), 1 / (r[3] - r[1])];
export const U = {
  uShore: { value: null }, uRip: { value: null }, uShoreR: { value: new THREE.Vector4(...shoreVec(RECT)) },
  uEye: { value: new THREE.Vector3() }, uTurn: { value: 0 }, uReach: { value: 260 }, uLamp: { value: 0 }, uTone: { value: new THREE.Color(1, 1, 1) }, uPx: { value: .001 },
};
let shore = null, basins = {};

/** A tile of rippled water: slopes in red and green, the net of light or foam in blue, height in alpha. It repeats without a seam. */
export function ripples(n = 256) {
  const d = new Uint8Array(n * n * 4), W = [], T = 2 * Math.PI;
  for (let i = 0; i < 26; i++) { const f = 1.5 + 17 * hash(i, 1) ** 1.5, a = hash(i, 2) * T, x = Math.round(Math.cos(a) * f), y = Math.round(Math.sin(a) * f), k = Math.hypot(x, y); if (k) W.push([x, y, hash(i, 3) * T, 1 / k ** 1.15]); }
  const S = new Float32Array(n), G = 9, cell = Array.from({ length: G * G }, (_, i) => [hash(i, 7), hash(i, 8)]); for (let i = 0; i < n; i++) S[i] = Math.sin(i / n * T);
  const phase = W.map(w => Math.round(w[2] / T * n)), mask = n - 1, quarter = n >> 2;
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    let h = 0, gx = 0, gy = 0; for (let i = 0; i < W.length; i++) { const [a, b, , A] = W[i], k = a * x + b * y + phase[i], c = S[k + quarter & mask] * A; h += S[k & mask] * A; gx += a * c; gy += b * c; }
    const u = x / n * G, v = y / n * G, I = Math.floor(u), J = Math.floor(v); let one = 9, two = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const [p, q] = cell[(J + j + G) % G * G + (I + i + G) % G], e = Math.hypot(I + i + p - u, J + j + q - v); if (e < one) { two = one; one = e; } else if (e < two) two = e; }
    d[o] = clamp(128 + gx * 26, 0, 255); d[o + 1] = clamp(128 + gy * 26, 0, 255); d[o + 2] = 255 * (1 - clamp((two - one) / .55)) ; d[o + 3] = clamp(128 + h * 34, 0, 255);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const still = new THREE.DataTexture(new Uint8Array([254, 0, 255, 255]), 1, 1); still.needsUpdate = true;
/** The shoreline and the list of basins. Without them the sea stays flat and nothing jumps. */
export async function loadWater() {
  U.uRip.value = ripples(); U.uShore.value = still;
  const list = fetch(WORLD + 'water.json').then(r => r.ok ? r.json() : {}).then(d => { basins = d; if (d.shore) U.uShoreR.value.set(...shoreVec(RECT = d.shore)); }).catch(() => {});
  if (!COAST) return list; // no beach and no surf, so nobody measured how far the shore is
  await list;
  const i = new Image(); i.src = WORLD + 'shore.png';
  try {
    await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; shore = { w: c.width, h: c.height, d };
    const t = U.uShore.value = new THREE.DataTexture(new Uint8Array(d.buffer), c.width, c.height); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  } catch { console.warn('The shoreline is missing; the sea stays flat.'); }
}
/** Metres from a place to the shore: over 0 at sea, at most 112; under 0 on land. */
export function offshore(x, z, s = shore) {
  if (!s) return -15; const i = Math.floor((x - RECT[0]) / (RECT[2] - RECT[0]) * s.w), j = Math.floor((z - RECT[1]) / (RECT[3] - RECT[1]) * s.h);
  if (i < 0 || j < 0 || i >= s.w || j >= s.h) return openSea(x, z) ? 112 : -15; return (s.d[(j * s.w + i) * 4] - 30) / 2;
}
/** Whether any of the sea lies within r metres. */
export function seaside(x, z, r) { for (let k = 0; k < 17; k++) { const a = k * Math.PI / 4, q = k === 16 ? 0 : k < 8 ? r : r * .5; if (offshore(x + Math.cos(a) * q, z + Math.sin(a) * q) > 0) return true; } return false; }

// All waves go round a whole number of times in the 600 s after which the clock starts again.
const TURN = 2 * Math.PI / 600, beat = w => (Math.round(w / TURN) * TURN).toFixed(6);
export const SWELL = [[52, .8, .6, .27], [27, .45, .89, .15], [14.5, .97, -.24, .075], [7.9, .3, .95, .036]].map(([l, x, z, a]) => { const k = 2 * Math.PI / l; return { x: x * k, z: z * k, w: Math.sqrt(9.81 * k), a }; });
/** What the shaders of the sea share. Heights only ever add to the flat sea, so that the two never fight. */
const seaGLSL = `uniform sampler2D uShore,uRip; uniform vec4 uShoreR; uniform float uTime,uGust;
  vec3 shoreAt(vec2 p){ vec2 u=(p-uShoreR.xy)*uShoreR.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec3(112.,0.,1.); vec3 s=texture2D(uShore,u).rgb; return vec3((s.r*255.-30.)*.5,s.g,s.b); }${WATER && COAST ? `
  /** How much of a river there is in the water: all of it inland, none in the open sea, and in between where it runs out. */
  float muddy(vec2 p,vec3 s){ vec2 u=(p-uShoreR.xy)*uShoreR.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 1.-${seawardGLSL}; return 1.-smoothstep(.12,.5,s.z); }` : ''}
  /** slope and height */
  vec3 swell(vec2 p){ vec3 o=vec3(0.); float a,e;
    ${SWELL.map(q => `a=dot(p,vec2(${q.x.toFixed(5)},${q.z.toFixed(5)}))+uTime*${beat(q.w)}; e=${q.a}*exp(sin(a)-1.); o+=vec3(vec2(${q.x.toFixed(5)},${q.z.toFixed(5)})*cos(a)*e,e);`).join('\n    ')}
    return o*(1.+uGust*1.3); }
  /** Waves turn towards the shore they reach. a: where in its round the wave is here, a quarter turn at the crest. */
  float surfAt(vec2 p,float d){ return uTime*${beat(.62)}+n2(p*.016)*6.5+n2(p*.07+3.)*.7+d*.29; }
  float size(vec2 p,float a){ return .45+.75*n2(p*.022+floor((a+1.5708)/6.28319)*3.7); }
  float surf(vec2 p,vec3 s){ if(s.y<.01) return 0.; float a=surfAt(p,s.x), c=.5+.5*sin(a-.5*cos(a)); c*=c; return .62*(1.+uGust)*c*c*s.y*size(p,a)*smoothstep(.5,11.,s.x)*(1.-smoothstep(30.,80.,s.x)); }`;
/** The sea's own look, for the wide flat one, for the harbor's basins and, with `fan`, for the waves near the eye. */
export function dressSea(mat, L, hi, fan = false) {
  mat.sea = { fan, U, SWELL, SEA, wet };
  mat.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uDay: L.day, uSun: L.sun, uMoon: L.moon, uGold: L.gold, uCloud: L.cloud, uRain: wet.uRain, uTime: wet.uTime, uGust: wet.uGust }, U);
    q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec2 vS; ${fan ? `uniform vec3 uEye; uniform float uTurn,uReach; ${noiseGLSL}${seaGLSL}` : ''}`)
      .replace('#include <begin_vertex>', fan ? `
        float cs=cos(uTurn), sn=sin(uTurn); vec2 w=uEye.xz+vec2(position.x*cs-position.z*sn,position.x*sn+position.z*cs);
        vec3 S=shoreAt(w); float r=length(position.xz)/uReach, near=1.-smoothstep(.55,.95,r), shy=smoothstep(0.,22.,S.x);
        vec3 sw=swell(w)*mix(shy,1.,.12)*S.z*near; float y=sw.z+surf(w,S)*near; vS=vec2(0.);
        if(S.y>.01&&S.x<82.){ const float e=.6; vec2 a=w+vec2(e,0.), b=w+vec2(0.,e); vS=vec2(surf(a,shoreAt(a)),surf(b,shoreAt(b)))-surf(w,S); vS*=near/e; }
        vec3 transformed=vec3(w.x,${(SEA + .004).toFixed(3)}+.031*smoothstep(2.,14.,S.x)+y-(S.x<-11.?60.:0.),w.y); vP=transformed;`
        : '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz; vS=vec2(0.);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP; varying vec2 vS; uniform float uDay,uGold,uCloud,uRain; uniform vec3 uSun,uMoon; vec3 sN; float sFoam,sCalm,sFar;
      ${noiseGLSL}${seaGLSL}`)
      .replace('#include <map_fragment>', `{ vec2 p=vP.xz; vec3 S=shoreAt(p); float away=distance(cameraPosition,vP); sFar=smoothstep(30.,700.,away); sCalm=S.z; float t=uTime;
        vec3 w=swell(p)*S.z*(1.-smoothstep(300.,1500.,away))*mix(.12,1.,smoothstep(0.,22.,S.x));
        // small ripples drift over one another, each at its own pace
        vec4 a=texture2D(uRip,p*.105+vec2(.055,.035)*t), b=texture2D(uRip,mat2(.8,.6,-.6,.8)*p*.032+vec2(-.015,.025)*t);
        ${hi ? 'vec4 c=texture2D(uRip,mat2(.28,-.96,.96,.28)*p*.43+vec2(.13,-.07)*t);' : 'vec4 c=vec4(.502);'}
        float chop=(.35+.65*S.z)*(1.+uGust*.9+uRain*.4);
        vec2 r=((a.xy-.502)*.36*(1.-.8*smoothstep(40.,160.,away))+(b.xy-.502)*.30+(c.xy-.502)*.34)*chop;
        vec2 g=vS+w.xy*1.7+r; sN=normalize(vec3(-g.x,1.,-g.y));
        float crest=clamp(w.z*2.2,0.,1.), cover=smoothstep(.33,.5,w.z*(.55+.6*b.a))*(.12+uGust*.6)*S.z*step(.05,uGust+S.x*.004);
        // breakers: a white lip at the crest, and the lace it leaves behind on its way in
        if(S.y>.01&&S.x<62.){ float f=surfAt(p,S.x), k=sin(f-.5*cos(f)), after=fract((f-1.5708)/6.28319), m=size(p,f), brk=S.y*(1.-smoothstep(26.,48.,S.x-m*10.))*smoothstep(-6.,2.,S.x);
          cover=max(cover,brk*max(smoothstep(.70,.96,k)*(.35+.8*m),.85*exp(-after*3.4)*(1.-smoothstep(14.,40.,S.x)))); }
        cover=max(cover,(.34+.3*S.y)*(1.-smoothstep(.0,2.6+2.*S.y,S.x+(a.a-.5)*3.))*S.z);
        float lace=a.b*.5+${hi ? 'c.b*.32+b.a*.18' : 'a.a*.3+b.a*.2'}; sFoam=smoothstep(1.-cover,1.28-cover,lace+.12)*step(.01,cover);
        vec3 deep=mix(vec3(.006,.018,.036),mix(vec3(.010,.074,.118),vec3(.030,.066,.082),uCloud*.8),uDay), thin=mix(vec3(.012,.035,.05),mix(vec3(.034,.205,.225),vec3(.06,.13,.14),uCloud*.8),uDay);
        // light comes through the thin top of a wave, and over the pale sand by the beach
        float shoal=S.y*exp(-max(S.x,0.)*.045), D=max(S.x,0.)*.055; deep=mix(deep,mix(vec3(.02,.04,.04),vec3(.028,.062,.05),uDay),(1.-S.z)*.75); // how deep it is there is a guess: no chart is at hand
        vec3 col=mix(deep,thin,clamp(crest*.3+dot(vS,vS)*3.+shoal*.8+(b.a-.5)*.25,0.,1.)); 
        float sand=max(S.y,smoothstep(.45,.8,S.z)); if(sand>.01&&D<4.){ vec3 V=normalize(cameraPosition-vP); float up=max(V.y,.12), slant=sqrt(1.-(1.-up*up)*.565); vec2 f=p-V.xz*.752/slant*D-g*.7*D;
          // sand in ripples along the shore, darker meadows of seagrass further out, and the net of light over both
          float rip=sin(S.x*9.+n2(f*.9)*5.+n2(f*.21)*9.), far=1.-smoothstep(12.,45.,away); vec3 bed=vec3(.50,.42,.28)*(.86+.2*n2(f*.35)+.09*rip*far);
          float weed=smoothstep(.54,.68,n2(f*.055+7.)*.75+n2(f*.4)*.25)*smoothstep(16.,30.,S.x); bed=mix(bed,vec3(.05,.085,.05)*(.7+.6*n2(f*vec2(1.7,4.))),weed);
          bed*=1.+(a.b*b.b*1.3-.15)*far*(1.-uCloud*.85)*uDay; vec3 T=exp(-vec3(.44,.24,.34)*D*(.6+.55/slant));
          col=mix(col,bed*mix(.12,1.,uDay),T*sand*(1.-smoothstep(3.,4.,D))*(1.-.45*smoothstep(1.,2.6,uGust))); }${WATER ? `
        col=mix(col,dot(col,vec3(.2,.5,.3))*vec3(${WATER.map(v => (v * 2).toFixed(3))}),.88${COAST ? '*muddy(p,S)' : ''}); // a river has a color of its own` : ''}
        diffuseColor.rgb=mix(col,vec3(.80,.84,.86),sFoam); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.09,.26,sFar)+.1*uRain,.75,sFoam);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(mix(sN,vec3(0.,1.,0.),sFar*.55),0.)).xyz);')
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(cameraPosition-vP), R=reflect(-V,normalize(mix(sN,vec3(0.,1.,0.),.25))); float clear=(1.-uCloud*.86)*(1.-sFoam);
        if(uDay>.02){ float s=max(dot(R,normalize(uSun)),0.); outgoingLight+=mix(vec3(1.,.95,.82),vec3(1.,.64,.3),uGold)*(pow(s,220.)*3.2+pow(s,20.)*.16)*uDay*clear*smoothstep(-.02,.18,uSun.y); }
        if(uDay<.85){ float m=max(dot(R,normalize(uMoon)),0.); outgoingLight+=vec3(.62,.76,.98)*(pow(m,90.)*.6+pow(m,12.)*.05)*(1.-uDay)*clear*smoothstep(.02,.25,uMoon.y); } }\n#include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${hi ? 'if(sCalm<.45) gl_FragColor.a=0.;' : ''}`);
  };
  mat.customProgramCacheKey = () => `sea ${hi} ${fan}`; mat.needsUpdate = true; return noSnow(mat);
}
/** A fan of triangles: small ones at the feet, larger ones further out. It turns and moves in steps, so that the waves do not crawl with it. */
export function fanGeometry(reach, around, first, grow) {
  const R = [0]; for (let r = first; r < reach; r *= grow) R.push(r); R.push(reach);
  const P = [], I = [], half = Math.PI * .56, n = around + 1;
  for (const r of R) for (let i = 0; i < n; i++) { const a = (i / around * 2 - 1) * half; P.push(Math.sin(a) * r, 0, -Math.cos(a) * r); }
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < around; i++) { const a = k * n + i, b = a + 1, c = a + n, d = c + 1; if (k) I.push(a, b, d); I.push(a, d, c); }
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** The waves round the eye. */
export function buildWaves(scene, L, hi) {
  const reach = hi ? 260 : 180, around = hi ? 150 : 72; U.uReach.value = reach;
  const m = new THREE.Mesh(fanGeometry(reach, around, hi ? 1.6 : 2.4, hi ? 1.042 : 1.075), dressSea(new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), L, hi, true));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = hi; m.visible = false; m.renderOrder = -1; scene.add(m);
  const step = 2 * Math.PI * .56 / around, D = new THREE.Vector3(); let wait = 0, near = false, X = 1e9, Z = 1e9;
  return { mesh: m, step(cam, height) {
    const p = cam.position; if (--wait < 0 || Math.hypot(p.x - X, p.z - Z) > 25) { wait = 20; X = p.x; Z = p.z; near = seaside(p.x, p.z, reach * .9); }
    U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, height);
    if (!(m.visible = !!shore && near && p.y < 70)) return;
    cam.getWorldDirection(D); const yaw = Math.atan2(D.x, -D.z); U.uTurn.value = Math.round(yaw / step) * step;
    const back = 6 + Math.max(0, p.y) * .6; U.uEye.value.set(Math.round((p.x - Math.sin(yaw) * back) / 2) * 2, 0, Math.round((p.z + Math.cos(yaw) * back) / 2) * 2);
  } };
}

/** Water one can look into: the floor under it, further off the deeper it is, light playing on it, and what stands round it mirrored. */
const LOOK = {
  pond: { water: '#1d2f22', floor: '#4b4a36', deep: 1.1, soak: [2.1, 1.35, 1.7], chop: .5, tiles: 0, glow: 0 },
  fountain: { water: '#2c5f66', floor: '#a9b3a6', deep: .45, soak: [1.5, .62, .55], chop: 1.5, tiles: 0, glow: 1 },
  pool: { water: '#1b86a8', floor: '#9fd8e2', deep: 1.4, soak: [.62, .14, .1], chop: .8, tiles: 1, glow: .55 },
  river: { water: '#4a4b35', floor: '#a08f6d', deep: 1, soak: [1.1, 1.25, 2], chop: 1.2, tiles: 0, glow: 0 }, // murky, over sand and pebbles; its geometry says how deep it is
};
const KIND = ['pond', 'fountain', 'pool', 'river']; let pans = null, light = null, fine = false;
/** What the sky gives the water: the hour, the sun, the color of the haze. */
export function lightWater(L, hi) { light = L; fine = hi; }
function pan(k) {
  const o = LOOK[k], flows = k === 'river', /* it runs to the sea */ m = noSnow(new THREE.MeshStandardMaterial({ color: o.water, roughness: .05, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), own = { uWater: { value: new THREE.Color(o.water) }, uFloor: { value: new THREE.Color(o.floor) }, uSoak: { value: new THREE.Vector3(...o.soak) }, uPan: { value: new THREE.Vector4(o.deep, o.chop, o.tiles, o.glow) } };
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, own, { uDay: light.day, uCloud: light.cloud, uRain: wet.uRain, uTime: wet.uTime, uGust: wet.uGust, uRip: U.uRip, uLamp: U.uLamp });
    q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; ${flows ? 'attribute float deep; varying float vDeep;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz; ${flows ? 'vDeep=deep;' : ''}`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      ${flows ? 'varying float vDeep;' : ''}
      varying vec3 vP; uniform sampler2D uRip; uniform vec3 uWater,uFloor,uSoak; uniform vec4 uPan; uniform float uDay,uCloud,uRain,uTime,uGust,uLamp; vec3 sN; float sNet;
      float cellHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec2 rain(vec2 p){ vec2 c=floor(p); float h=cellHash(c), a=fract(uTime*(.9+.5*h)+h*17.); vec2 o=fract(p)-.5-(vec2(cellHash(c+3.),cellHash(c+8.))-.5)*.4; float d=length(o), r=a*.36; return o/max(d,.01)*sin((d-r)*46.)*(1.-smoothstep(0.,.085,abs(d-r)))*(1.-a)*uRain; }`)
      .replace('#include <map_fragment>', `{ vec2 p=vP.xz; float D=${flows ? 'max(vDeep,.02)' : 'uPan.x'}; ${flows ? 'p-=vec2(.62,.5)*uTime*.35;' : ''} vec4 a=texture2D(uRip,p*.21+vec2(.03,.02)*uTime), b=texture2D(uRip,mat2(.8,.6,-.6,.8)*p*.083+vec2(-.015,.01)*uTime);
        vec2 g=((a.xy-.502)*.16+(b.xy-.502)*.14)*uPan.y*(1.+uGust)${flows ? '*smoothstep(0.,.35,vDeep)' : ''}; p=vP.xz; if(uRain>0.) g+=rain(p*2.3)*.12; sN=normalize(vec3(-g.x,1.,-g.y));
        vec3 V=normalize(cameraPosition-vP); float up=max(V.y,.12), slant=sqrt(1.-(1.-up*up)*.565);  // bent on its way down
        vec2 f=p-V.xz*.752/slant*D-g*.9*D; vec4 n=texture2D(uRip,f*.13), net=texture2D(uRip,f*.19+g*.25+vec2(.02,-.015)*uTime);
        vec3 bed=uFloor*(.72+.5*n.a); if(uPan.z>0.){ vec2 e=abs(fract(f*2.)-.5), fw=fwidth(f)*2.; float line=max(smoothstep(.5-.03-fw.x,.5,e.x),smoothstep(.5-.03-fw.y,.5,e.y))*(1.-smoothstep(.15,.6,max(fw.x,fw.y))); bed*=1.-.22*line; }${flows ? `
        { vec4 s=texture2D(uRip,f*1.1), l=texture2D(uRip,f*.045); float stones=smoothstep(.42,.62,l.a); bed*=mix(vec3(1.),mix(vec3(.62,.62,.6),vec3(1.15,1.12,1.05),smoothstep(.3,.7,s.a)),stones); } // banks of pebbles in the sand` : ''}
        sNet=net.b*texture2D(uRip,mat2(.6,.8,-.8,.6)*f*.27-g*.3+vec2(-.018,.012)*uTime).b; sNet*=sNet*1.6; bed*=1.+(sNet*1.5-.25)*uDay*(1.-uCloud*.85);
        vec3 T=exp(-uSoak*D*(.6+.55/slant)); diffuseColor.rgb=mix(uWater*.55,bed,T); }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.86,.62),vec3(.55,.95,1.),uPan.z)*uLamp*uPan.w*(.35+.55*sNet);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=0.;');
  };
  m.customProgramCacheKey = () => flows ? 'pan river' : 'pan'; return m;
}
export const basinsAt = (i, j) => basins[i + '_' + j] ?? {};
/** How high the water of a basin stands: level, between its floor and the top of its rim, unless the ground falls too far for that. */
export function level(ring, h) {
  let lo = 1e9, hi = -1e9; for (let i = 0; i < ring.length; i += 2) { const y = h(ring[i], ring[i + 1]); if (y < lo) lo = y; if (y > hi) hi = y; }
  return hi - lo < .72 ? (lo + hi) / 2 + .1 : null;
}
export const panOf = k => (pans ??= Object.fromEntries(KIND.map(n => [n, pan(n)])))[k === 'river' ? k : KIND[k] ?? 'pond'];

/* Everything that jumps is one draw a tile: streaks that fly like thrown water, a little mist, foam where it comes down, and veils that fall over a lip. */
const g9 = 9.81; let spray = null;
function sprayMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uTime: wet.uTime, uDay: light.day, uFlash: wet.uFlash, uGust: wet.uGust },
    vertexShader: `attribute vec4 a,b,c; uniform float uTime,uPx,uGust; varying vec2 q; varying vec4 vK; varying float vA,vL; varying vec3 vP;
      // a: where from, and a number of its own; b: how it leaves, and how long it flies; c: kind, size, tone, beat
      void main(){ q=position.xy; vA=1.; vL=0.; vK=vec4(c.x,c.z,a.w,c.w); float beat=c.z>.5&&c.z<1.5?.56+.44*sin(uTime*.5236+c.w):.95+.05*sin(uTime*1.7+c.w); vec3 p=(modelMatrix*vec4(a.xyz,1.)).xyz;
        if(c.z>1.5&&c.z<2.5) beat=step(.55,fract(uTime*.02+c.w));
        if(c.x<1.5){ float k=sqrt(max(beat,.0001)), T=b.w*k, s=fract(uTime/b.w*1.0+a.w)*T; vec3 v=b.xyz*k; p+=v*s+vec3(uGust*.35*s*s,-${(g9 / 2).toFixed(3)}*s*s,0.); vec3 d=v-vec3(0.,${g9}*s,0.); float n=s/T; vec3 e=cameraPosition-p; float z=length(e);
          if(c.x<.5){ float w=c.y*(.5+n*1.1), f=max(w,uPx*z*.55), len=.03+length(d)*.032; vA=(w/f)*smoothstep(0.,.02,s)*(1.-.45*n)*step(.01,beat); d=normalize(d+1e-4); p+=normalize(cross(d,e)+1e-4)*q.x*f+d*q.y*len; }
          else { vec3 r=normalize(cross(vec3(0.,1.,0.),e)); float f=c.y*(.6+n); p+=(r*q.x+vec3(0.,1.,0.)*q.y)*f; vA=.085*sin(n*3.1416)*beat; } }
        else if(c.x<2.5){ p+=vec3(q.x,0.,q.y)*c.y; vA=mix(.35,1.,beat); }
        else { vec3 r=vec3(b.x,0.,b.z); p+=r*q.x*.5+vec3(0.,b.y*(.5-.5*q.y),0.)+normalize(vec3(-b.z,0.,b.x))*(.5-.5*q.y)*(.5-.5*q.y)*.35; vL=length(r); }
        vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uRip; uniform vec3 uTone; uniform float uTime,uDay,uLamp,uFlash; varying vec2 q; varying vec4 vK; varying float vA,vL; varying vec3 vP;
      void main(){ float a; if(vK.x<.5) a=(1.-q.x*q.x)*(1.-q.y*q.y)*vA*.8;
        else if(vK.x<1.5){ float r=dot(q,q); if(r>1.) discard; a=(1.-r)*(1.-r)*vA; }
        else if(vK.x<2.5){ float r=length(q); if(r>1.) discard; float n=texture2D(uRip,vP.xz*.55+vec2(.05,-.035)*uTime).b, m=texture2D(uRip,vP.zx*1.3-vec2(.08,.06)*uTime).b;
          a=vA*(1.-r)*(smoothstep(.35,.95,n*.6+m*.5+(1.-r)*.45)*.8+.25*max(0.,sin(r*20.-uTime*6.2832-vK.w))*(1.-r)); }
        else { vec2 u=vec2(q.x*vL*.5,vP.y); float n=texture2D(uRip,vec2(u.x*.9,u.y*.10+uTime*.35)).a, m=texture2D(uRip,vec2(u.x*2.3+.4,u.y*.16+uTime*.55)).b; a=(.22+.75*smoothstep(.35,.7,n)*(.55+.45*m))*(1.-smoothstep(.82,1.,abs(q.x))); }
        vec3 night=vK.y>.5&&vK.y<1.5?.5+.5*cos(uTime*.2094+vK.w*.35+vec3(0.,2.1,4.2)):vec3(1.,.84,.6);
        vec3 col=uTone+night*uLamp*(vK.y>1.5&&vK.y<2.5?.0:.85)+uFlash*.2;
        gl_FragColor=vec4(col,clamp(a,0.,1.)); // at an edge the smoothed picture may look past the corner, where a would be under 0
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/** The drops of one jet, for a list of rows [a, b, c]. */
export function throwJet(out, x, y, z, h, dx, dz, tone, thin, seed) {
  const vy = Math.sqrt(2 * g9 * h), T = 2 * vy / g9, r = i => hash(seed, i, 5), beat = tone === 1 ? h : hash(seed, 3) * 6.28;
  const n = Math.round(thin * (26 + 30 * Math.sqrt(h))), wild = .05 + .012 * h, size = .018 + .004 * h;
  for (let i = 0; i < n; i++) { const a = r(i) * 6.283, e = wild * vy * Math.sqrt(r(i + 200)) * (.4 + .6 * r(i + 700)), k = .9 + .1 * r(i + 400); out.push([[x, y, z, (i + r(i + 900)) / n], [dx / T + Math.cos(a) * e, vy * k, dz / T + Math.sin(a) * e, T * k], [0, size * (.7 + .7 * r(i + 600)), tone, beat]]); }
  if (h > 1.6) for (let i = 0; i < 2 + h * thin; i++) { const a = r(i + 50) * 6.283; out.push([[x, y, z, r(i + 90)], [dx / T + Math.cos(a) * .3, vy * .88, dz / T + Math.sin(a) * .3, T * .88], [1, .22 + .07 * h, tone, beat]]); }
  out.push([[x + dx, y + .03, z + dz, r(1)], [0, 0, 0, 1], [2, Math.min(2.6, .45 + .28 * h), tone, beat]]);
}
/** A thin stream that keeps together: from a spout, with this speed, for so many seconds. */
function stream(out, x, y, z, v, T, n, size, tone, beat, seed) { for (let i = 0; i < n; i++) out.push([[x, y, z, i / n], [v[0] * (.98 + .04 * hash(seed, i)), v[1], v[2] * (.98 + .04 * hash(seed, i, 2)), T], [0, size, tone, beat]]); }
const quad = [new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)];
/** Jets, bowls and the taps in the street of one tile, and what `falls` there: see src/landmarks/plainScenery.js. */
export function* playFountains(t, taps = [], falls = () => {}) {
  const { ox, oz } = t, own = basinsAt(t.i, t.j), rows = [], thin = fine ? 1 : .5; let s = 1;
  const under = (x, z) => { for (const [p, y] of t.pans ?? []) if (inside(p[0], x, z)) return y; return null; };
  const bowls = (own.b ?? []).map(b => b.map(v => v / 10)), P = [], N = [], I = [], W = [], WI = [];
  for (const [x, z, r] of bowls) {
    // a round basin of stone: outside, rim, inside
    let y = -1e9; for (let i = 0; i < 8; i++) y = Math.max(y, t.height(x + Math.cos(i * .785) * r, z + Math.sin(i * .785) * r)); const n = 28, line = [[r + .28, -.6], [r + .28, .42], [r + .32, .42], [r + .32, .5], [r, .5], [r, .1]];
    for (let k = 0; k + 1 < line.length; k++) { const [r0, y0] = line[k], [r1, y1] = line[k + 1], L = Math.hypot(r1 - r0, y1 - y0), a = (y1 - y0) / L, b = -(r1 - r0) / L, q = P.length / 3; for (let i = 0; i <= n; i++) { const c = Math.cos(i / n * 6.28319), e = Math.sin(i / n * 6.28319); P.push(x + c * r0, y + y0, z + e * r0, x + c * r1, y + y1, z + e * r1); for (let u = 0; u < 2; u++) N.push(c * a, b, e * a); if (i < n) I.push(q + i * 2, q + i * 2 + 1, q + i * 2 + 3, q + i * 2, q + i * 2 + 3, q + i * 2 + 2); } }
    const q = W.length / 3; W.push(x, y + .36, z); for (let i = 0; i <= n; i++) { W.push(x + Math.cos(i / n * 6.28319) * r, y + .36, z + Math.sin(i / n * 6.28319) * r); if (i < n) WI.push(q, q + i + 2, q + i + 1); }
    for (let i = 0; i < 8; i++) { const a = i * .7854, b = a + .7854, R = r + .3; t.solid.push([x + ox + Math.cos(a) * R, z + oz + Math.sin(a) * R, x + ox + Math.cos(b) * R, z + oz + Math.sin(b) * R]); }
    (t.pans ??= []).push([[Array.from({ length: 16 }, (_, i) => (i % 2 ? z + Math.sin((i >> 1) * .785) * (r + .1) : x + Math.cos((i >> 1) * .785) * (r + .1)))], y + .36]);
  }
  const mesh = (p, n, i, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setIndex(i); const o = new THREE.Mesh(g, m); o.receiveShadow = true; t.own(o); };
  if (P.length) { mesh(P, N, I, stone ??= new THREE.MeshStandardMaterial({ color: '#b8ad98', roughness: .85, side: THREE.DoubleSide })); mesh(W, W.map((_, i) => i % 3 === 1 ? 1 : 0), WI, panOf(1)); yield; }
  for (const [x, z, h, dx, dz, tone] of own.j ?? []) { const X = x / 10, Z = z / 10, y = under(X, Z); if (y === null) continue; throwJet(rows, X, y, Z, h / 10, dx / 10, dz / 10, tone, tone === 1 && h > 100 ? thin * 1.6 : thin, s++ + t.seed % 997); if (s % 40 === 0) yield; }
  // the taps in the street: a thin stream into the grating, all day or when someone presses the button
  for (const [x, z, a] of taps) { const c = -Math.sin(a), e = Math.cos(a); stream(rows, x + c * TAP.reach, t.height(x, z) + TAP.high, z + e * TAP.reach, [c * TAP.speed, 0, e * TAP.speed], .34, 14, .007, TAP.runs ? 0 : 2, hash(s, 3), s++); }
  falls(t, { rows, thin, throwJet, stream });
  if (!rows.length) return; yield;
  // in no order, so that further off a part of them will do
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(hash(i, 11) * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  rows.sort((p, q) => (q[2][0] > 1.5) - (p[2][0] > 1.5));
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad[0]); g.setIndex(quad[1]); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
  ['a', 'b', 'c'].forEach((n, k) => { const d = new Float32Array(rows.length * 4); rows.forEach((r, i) => d.set(r[k], i * 4)); g.setAttribute(n, new THREE.InstancedBufferAttribute(d, 4)); });
  for (const [a, b] of rows) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); z0 = Math.min(z0, a[2]); z1 = Math.max(z1, a[2]); y0 = Math.min(y0, a[1] - 2); y1 = Math.max(y1, a[1] + b[1] * b[1] / 19); }
  const m = new THREE.Mesh(g, spray ??= sprayMaterial()), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2 + 4, flat = rows.filter(r => r[2][0] > 1.5).length;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (y0 + y1) / 2, cz), R); m.renderOrder = 6; g.instanceCount = rows.length;
  t.own(m, false);
  t.ups.push((x, z) => { const d = Math.hypot(x - cx, z - cz) - R; m.visible = d < (fine ? 260 : 150); g.instanceCount = flat + Math.round((rows.length - flat) * (d < 45 ? 1 : d < 110 ? .6 : .3)); });
}
let stone = null;
/** The light in thrown water: the sky's by day, the fountain's own lamps after dark. */
export function toneWater(haze, sun, day, cloud, night) {
  U.uTone.value.copy(haze).multiplyScalar(1.05 + .25 * day).addScalar(.04); const k = day * (1 - cloud * .9) * .85; U.uTone.value.r += sun.r * k; U.uTone.value.g += sun.g * k; U.uTone.value.b += sun.b * k; U.uLamp.value = clamp(night * 1.15 - .1);
}

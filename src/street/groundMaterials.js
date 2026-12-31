/* What the ground is made of: asphalt, pavement, stone, sand, grass and paint, each drawn once and shared by all tiles. */
import { THREE, hash, late, IMG, canvas } from '../shared/util.js';
import { spent } from '../shared/spent.js';
import { oneColor } from '../shared/later.js';
import { tex, slabPaving, photo, relief, reliefOf, grain } from '../buildings/textures.js';
import { wet, noiseGLSL, wetGLSL, mirrorGLSL } from '../sky/weather.js';
import { tracksGLSL } from './wear.js';
import { gritGLSL, paveGLSL } from '../buildings/grime.js';
import { trodden } from '../nature/beach.js';
import { PAVING, PAVERS } from '#city/scenery';
import { TILE } from '../shared/land.js';
const WORN = `uniform sampler2D uH; varying vec2 vW; ${tracksGLSL} ${noiseGLSL}${wetGLSL}`;
/** Tells the fragment shader where on the map a dot lies, as vW. */
const placed = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvW=position.xz+modelMatrix[3].xz;'); };
/** Paint on asphalt goes first where the stones stand out and where wheels run. */
const worn = (m, H) => {
  m.onBeforeCompile = q => {
    q.uniforms.uH = { value: H };
    Object.assign(q.uniforms, wet); placed(q);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n' + WORN).replace('#include <map_fragment>', `{ float h=texture2D(uH,mat2(${Math.cos(.3).toFixed(5)},${(-Math.sin(.3)).toFixed(5)},${Math.sin(.3).toFixed(5)},${Math.cos(.3).toFixed(5)})*vW/1.7).r, w=n2(vW*.21)*.5+n2(vW*1.3+5.)*.3+n2(vW*6.)*.2, c=texture2D(uH,vW/4.3).b; float a=smoothstep(.0,.34,(1.-h)*.55+.82-w*1.12); float rub=tracks()*(.55+.45*n2(vW*1.9)); snowThin=tracks(); a*=1.-rub*(.48+.52*smoothstep(.35,.68,h)); diffuseColor.a*=mix(a,.1,c*.75)*(.8+.2*n2(vW*.6)); diffuseColor.rgb*=.78+.3*n2(vW*2.3+9.)-.16*smoothstep(.45,.8,w); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.56+.2*texture2D(uH,vW/1.7).r-.14*tracks(); if(uWet>0.){ diffuseColor.rgb*=1.-.3*uWet; roughnessFactor=mix(roughnessFactor,.2,uWet); }');
  };
  m.customProgramCacheKey = () => 'worn paint'; return m;
};
/** Lays a picture on the ground by where the ground is; the pattern runs on from one tile to the next. */
const lay = (m, scale, turn = 0, more) => {
  const c = (Math.cos(turn) * scale).toFixed(9), s = (Math.sin(turn) * scale).toFixed(9), key = `lay ${scale} ${turn} ${more ?? ''}`;
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n{ mat2 R=mat2(${c},${(-s).toFixed(9)},${s},${c}); vec2 w=R*(position.xz+modelMatrix[3].xz);\n#ifdef USE_MAP\nvMapUv=w;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv=w;\n#endif\n}`);
    more?.(q);
  };
  m.userData.paving = [Number(c), Number(s)];
  m.customProgramCacheKey = () => key; // or the engine would take one surface's program for another's
  return m;
};

/* ---- pictures ---- */
/** Lays the stains of concrete over a drawn sheet. */
const weather = (g, n, much) => { g.globalCompositeOperation = 'soft-light'; g.globalAlpha = much; g.drawImage(IMG.concrete, 0, 0, n, n); };
/** The promenades by the sea: long slabs of grey stone in courses, no two of one shade. */
/** A walk of weathered boards beside a beach. */
function boards() {
  const n = 512, c = canvas(n), g = c.getContext('2d');
  for (let r = 0; r < 24; r++) {
    const y = r * n / 24, v = 134 + hash(r, 71) * 34;
    g.fillStyle = `rgb(${v},${v * .92},${v * .84})`; g.fillRect(0, y, n, n / 24);
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(48,38,30,${hash(r, i, 72) * .22})`; g.fillRect(hash(r, i, 73) * n - 60, y + hash(r, i, 74) * 18, 60 + hash(r, i, 75) * 180, 1.5); }
    g.fillStyle = 'rgba(32,25,19,.85)'; g.fillRect(0, y, n, 2.4); g.fillRect(hash(r, 76) * n | 0, y, 2, n / 24);
  }
  return tex(c);
}
function slabs() {
  const n = 1024, k = n / 6, c = canvas(n), g = c.getContext('2d');
  g.fillStyle = '#8d8f8e'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < 15; j++) for (let i = 0, x = hash(j, 91) * 1.2 - 1.2; x < 6; i++) {
    const w = j % 15 === 14 ? 1 : .7 + hash(i, j, 92) * .7, v = 132 + hash(i, j, 93) * 34 | 0;
    for (const o of [0, 6]) { g.fillStyle = `rgb(${v + 1},${v + 1},${v - 2 + hash(i, j, 94) * 8 | 0})`; g.fillRect((x + o) * k + 1, j * .4 * k + 1, w * k - 2, .4 * k - 2); }
    x += w;
  }
  weather(g, n, .55); return tex(c);
}
/** Small blocks of dark lava in arcs: 12 cm a stone, 3.2 m to a sheet. */
function setts() {
  const n = 1024, k = n / 26, c = canvas(n), g = c.getContext('2d');
  g.fillStyle = '#39342e'; g.fillRect(0, 0, n, n);
  for (let j = 0; j < 26; j++) for (let i = 0; i < 26; i++) {
    const u = (i % 13 + .5) / 13, x = (i + .5) * k, y = (j + .5) * k - 2.6 * k * Math.sin(Math.PI * u), v = 82 + hash(i, j, 71) * 34, s = .41 + .05 * hash(i, j, 72);
    g.fillStyle = `rgb(${v | 0},${v * .985 | 0},${v * .97 + 3 | 0})`;
    for (const o of [0, n]) {
      g.save(); g.translate(x, y + o); g.rotate(-Math.atan(2.6 * Math.PI / 13 * Math.cos(Math.PI * u)) * .8 + (hash(i, j, 73) - .5) * .12);
      g.beginPath(); g.roundRect(-s * k, -s * k, 2 * s * k, 2 * s * k, k * .13); g.fill(); g.restore();
    }
  }
  weather(g, n, .6); return c;
}

/* ---- shaders ---- */
/** Plain stone that darkens and shines in the rain. */
const damped = q => {
  Object.assign(q.uniforms, wet);
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=1.-.45*uWet;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.25,uWet);');
};
/** The roadway. */
const asphalt = two => q => {
  Object.assign(q.uniforms, two, wet); placed(q);
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\n' + WORN + 'uniform sampler2D uB,uBn,uShelter; uniform vec2 uShOrigin; float rK,rN,rG,rWear,rStone,rSh;')
    // two old asphalts run into one another; here and there it was dug up and closed again, cracked, or something dripped
    .replace('#include <map_fragment>', `{ float wide=n2(vW*.043)*.6+n2(vW.yx*.131+7.)*.4, fine=n2(vW*.9); rK=smoothstep(.42,.6,wide+(fine-.5)*.16); vec3 a=mix(texture2D(map,vMapUv).rgb,texture2D(map,vMapUv.yx*.437+.3).rgb,.42), b=texture2D(uB,vW/2.3).rgb*vec3(1.,.985,1.04); vec3 c=mix(a*.88,b*1.16,rK); c*=1.02+.5*n2(vW*.31+3.)*(.7+.6*wide);
      vec2 g=mat2(.7071,.7071,-.7071,.7071)*vW, id; float e=9.,in_=0.; for(int k=0;k<2;k++){ vec2 s=k==0?vec2(13.,8.5):vec2(47.,5.2), o=k==0?vec2(0.):vec2(5.,2.); vec2 u=(g+o)/s; if(k==1) u=(g.yx+o)/s; id=floor(u); vec2 f=(fract(u)-.5)*s; float h=h2(id+float(k)*31.); if(h<(k==0?.2:.13)){ vec2 z=(k==0?vec2(.6+2.2*h2(id+3.),.5+1.3*h2(id+9.)):vec2(9.+13.*h2(id+3.),.32+.3*h2(id+9.))), p=abs(f-(vec2(h2(id+5.),h2(id+7.))-.5)*(s-z*2.)*.8)-z+(n2(vW*3.)-.5)*.05; float d=max(p.x,p.y); if(d<e){ e=d; in_=.62+.3*h2(id+11.); } } }
      float fw=max(.012,length(fwidth(vW))*.7), pt=1.-smoothstep(-fw,fw,e); c=mix(c,a*in_,pt*.85); c*=1.-.62*(1.-smoothstep(.012,.03+fw,abs(e)))*smoothstep(.25,.5,n2(vW*.7+e));
      float cr=texture2D(uH,vW/4.3+n2(vW*.4)*.03).b*smoothstep(.5,.72,n2(vW*.085+11.))*(1.-pt); // Preserve exposed aggregate and darker tar seams beside worn wheel paths.
      c*=1.-.82*cr; rG=pt; vec2 q=vW*.62, qi=floor(q); float drip=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1), ci=qi+o; float h=h2(ci+.5); if(h<.3){ float d=length(q-ci-(vec2(h2(ci+2.),h2(ci+4.))-.5)*.7)+(n2(vW*5.)-.5)*.12; drip=max(drip,(1.-smoothstep(.02,.05+h*.75,d))*(.3+h)); } } c*=1.-.5*drip; rN=drip; rStone=texture2D(uH,vMapUv).r; c*=mix(1.,.78+.44*rStone,.85); rWear=tracks()*(.6+.4*fine); diffuseColor.rgb*=c*(.77-.135*rWear);
      if(uSnow[0]>0.){ snowThin=rWear; snowLess=texture2D(uShelter,clamp((vW-uShOrigin)/${TILE.toFixed(1)},0.,1.)).r*.7; }
      // rain: dark all over, drier under tree canopies and bus shelters, water standing in open ruts and hollows
      pool=0.; locWet=0.; rSh=0.; if(uWet>0.){ rSh=texture2D(uShelter,clamp((vW-uShOrigin)/${TILE.toFixed(1)},0.,1.)).r; locWet=uWet*(1.-rSh*.78); pool=smoothstep(.55,.67,n2(vW*.19+19.)*.6+n2(vW*.77)*.3+rWear*.17-(1.-locWet)*.3)*locWet; diffuseColor.rgb*=mix(1.,.34,locWet)*(1.-.35*pool); } }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.87-.24*rWear-.095*rK-.29*rN-.08*rG+.19*(rStone-.5),.33,1.); if(uWet>0.) roughnessFactor=mix(mix(roughnessFactor,.27+.16*rStone,locWet),.045,pool);')
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/mapN\.xy \*= normalScale;/, 'mapN=mix(mapN,texture2D(uBn,vW/2.3).xyz*2.-1.,rK); mapN.xy*=normalScale*1.5*(1.-.5*rG)*(1.-.38*rWear); if(uWet>0.){ mapN.xy*=(1.-.5*locWet)*(1.-.96*pool); if(uRain>0.){ float n=(1.-smoothstep(.006,.022,length(fwidth(vW))))*(1.-rSh*.9); if(n>0.) mapN.xy+=rings(vW)*n*(.05+.4*pool); } }')).replace('#include <dithering_fragment>', mirrorGLSL);
};
/** The tiles of the pavements. */
const panots = q => {
  Object.assign(q.uniforms, wet); placed(q);
  // far off, where a tile is only a few dots wide, its pattern would beat against the screen: there it gives way to its own mean, a little worn
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uShelter; uniform vec2 uShOrigin; float pvFade,rSh;\n' + noiseGLSL + wetGLSL + gritGLSL).replace('#include <map_fragment>', `{ float w=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*8.; pvFade=1.-smoothstep(.07,.22,w); vec3 near=texture2D(map,vMapUv).rgb, mean=textureLod(map,vMapUv,8.).rgb; vec3 c=mix(mean,near,pvFade); float worn=textureLod(map,vMapUv*.071,5.).r+textureLod(map,vMapUv.yx*.0231,5.).r; c*=.82+.18*worn/max(.05,mean.r); // Faded batches and replacement panots, locked to the actual 20 cm grid.
    vec2 tile=floor(vMapUv*8.);
    float batch=fract(52.982*fract(dot(floor(tile/vec2(4.,3.)),vec2(.06711,.00584))));
    float stone=fract(52.982*fract(dot(tile,vec2(.06711,.00584))));
    vec2 seam=abs(fract(vMapUv*8.)-.5);
    float edge=smoothstep(.43,.5,max(seam.x,seam.y));
    c*=1.-pvFade*edge*(.09+.24*step(.91,stone));` + paveGLSL + `
    vec3 repair=mix(vec3(.82,.83,.83),vec3(.95,.97,1.),stone);
    c*=mix(vec3(1.),mix(vec3(.94+.09*stone),repair,step(.91,batch)),pvFade);
    diffuseColor.rgb*=c; if(uSnow[0]>0.) snowLess=texture2D(uShelter,clamp((vW-uShOrigin)/${TILE.toFixed(1)},0.,1.)).r*.7; pool=0.; locWet=0.; rSh=0.; if(uWet>0.){ rSh=texture2D(uShelter,clamp((vW-uShOrigin)/${TILE.toFixed(1)},0.,1.)).r; locWet=uWet*(1.-rSh*.78); vec2 w=vMapUv*1.6; pool=smoothstep(.62,.72,n2(w*.27+5.)*.62+n2(w*1.1)*.33-(1.-locWet)*.3)*locWet; diffuseColor.rgb*=mix(1.,.47,locWet)*(1.-.25*pool); } }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness; if(uWet>0.) roughnessFactor=mix(mix(roughness,.34,locWet),.05,pool);')
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/mapN\.xy \*= normalScale;/, 'mapN.xy *= normalScale*pvFade; if(uWet>0.){ mapN.xy*=1.-.8*pool; if(uRain>0.){ float n=(1.-smoothstep(.006,.022,length(fwidth(vMapUv))*1.6))*(1.-rSh*.9); if(n>0.) mapN.xy+=rings(vMapUv*1.6)*n*(.03+.4*pool); } }')).replace('#include <dithering_fragment>', mirrorGLSL);
};

/* ---- materials ---- */
const std = o => new THREE.MeshStandardMaterial(o);
/** What lies on top of something else wins by this many steps of depth. */
const po = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k });
function cobbles() {
  const c = setts();
  return lay(std({ map: spent(tex(c)), normalMap: spent(tex(reliefOf(c, 1.3), { srgb: false })), roughness: .74, ...po(1) }), 1 / 3.2, .3, damped);
}
/** A city's own small pavers (`PAVERS` in its scenery.js), two metres to a tile. */
function pale(c) {
  weather(c.getContext('2d'), c.width, .5);
  return lay(std({ map: spent(tex(c)), color: '#fffdf8', roughness: .86, ...po(1) }), 1 / 2, .7854, damped);
}
function materials() {
  const pan = (PAVING ?? slabPaving)(), keep = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const over = k => ({ side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, ...keep, ...po(k) });
  const two = { uA: { value: photo('road_a') }, uB: { value: photo('road_b') }, uH: { value: tex(late('road_h', oneColor(151, 127, 17)), { srgb: false }) }, uBn: { value: relief('road_b') } };
  const stroke = (color, k) => worn(std({ color, roughness: .62, ...over(k) }), two.uH.value);
  return {
    street: lay(std({ map: two.uA.value, normalMap: relief('road_a'), roughness: .9, color: '#fffaf2' }), 1 / 1.7, .3, asphalt(two)),
    pave: lay(std({ map: spent(tex(pan)), normalMap: spent(tex(reliefOf(pan, 1.1), { srgb: false })), color: '#efeae0', roughness: .92 }), 1 / 1.6, Math.PI / 4, panots),
    kerb: grain(std({ color: '#b3b0a8', roughness: .8, side: THREE.DoubleSide }), 1.1),
    wall: grain(std({ color: '#a79f90', roughness: .95, side: THREE.DoubleSide }), 3),
    slab: lay(std({ map: spent(slabs()), color: '#ffffff', roughness: .8, ...po(1) }), 1 / 6, .435, damped),
    get setts() { return this.cobbled ??= cobbles(); }, // drawn only where a city has them
    get settsup() { return this.setts; },
    beach: lay(std({ map: photo('beach'), normalMap: relief('beach'), normalScale: new THREE.Vector2(1.5, 1.5), roughness: 1, ...po(1) }), 1 / 2.6, .5, trodden),
    sand: lay(std({ map: photo('sand'), normalMap: relief('sand'), color: '#fff0d2', roughness: 1, ...po(2) }), 1 / 3),
    grass: lay(std({ map: photo('grass'), roughness: 1, ...po(2) }), 1 / 2),
    court: std({ color: '#8d5a45', roughness: .9, ...po(3) }),
    hard: std({ color: '#6d7f74', roughness: .85, ...po(3) }),
    padel: std({ color: '#35648f', roughness: .85, ...po(3) }),
    turf: lay(std({ map: photo('grass'), color: '#d3efb8', roughness: 1, ...po(3) }), 1 / 1.3),
    play: std({ color: '#b98f5e', roughness: 1, ...po(3) }),
    get pavers() { return this.paved ??= PAVERS ? pale(PAVERS()) : this.smooth; }, // small pale pavers, where a city draws them
    smooth: lay(std({ map: tex(IMG.concrete), color: '#a9a8a6', roughness: .82, ...po(1) }), 1 / 5, .7854, damped),
    band: lay(std({ map: tex(IMG.concrete), color: '#77787a', roughness: .8, ...po(2) }), 1 / 5, .7854, damped),
    earth: lay(std({ map: tex(IMG.concrete), color: '#d8c4a0', roughness: 1, ...po(1) }), 1 / 3.4, .4, damped),
    boards: lay(std({ map: spent(boards()), color: '#ffffff', roughness: .9, ...po(1) }), 1 / 3.4, 1.0056, damped),
    bed: lay(std({ map: photo('grass'), color: '#8f8268', roughness: 1, ...po(2) }), 1 / 2),
    shingle: lay(std({ map: photo('sand'), color: '#9b9f98', roughness: 1, ...po(2) }), 1 / 1.4),
    gravel: lay(std({ map: photo('sand'), color: '#d6c3a4', roughness: 1, ...po(2) }), 1 / 2),
    rubberred: std({ color: '#b0403c', roughness: .95, ...po(4) }),
    rubbergreen: std({ color: '#3f8a76', roughness: .95, ...po(4) }),
    blue: stroke('#4f9fc4', 4), yellow: stroke('#c9a03a', 4), dark: stroke('#2c2e30', 6),
    paint: stroke('#e8e6de', 4),
    lid: std({ userData: { retro: 'none' }, map: photo('manhole'), normalMap: relief('manhole'), color: '#c9c4bd', roughness: .55, metalness: .35, ...over(5) }),
    litter: std({ userData: { retro: 'none' }, map: photo('fallen'), roughness: .9, alphaTest: .4, side: THREE.DoubleSide, ...po(6) })
  };
}
let kit = null;
/** All of them, made when the first tile needs them. */
export const grounds = () => kit ??= materials();
/** Lays a surface on one tile. */
export function spread(t, geometry, material) { const o = new THREE.Mesh(geometry, material); o.receiveShadow = true; t.own(o); }
/** Reuse the park texture and its world-space mapping for woods added after paving. */
export const grassMaterial = () => kit.grass;

/** The plainer grounds only darken in the rain: by how much each. */
const SOAKS = { kerb: .4, wall: .3, sand: .4, court: .3, hard: .35, padel: .3, play: .35, litter: .3 };
let damp = 0; const dry = new Map();
export function soak(v) {
  if (!kit || v === damp) return;
  damp = v;
  for (const [k, d] of Object.entries(SOAKS)) {
    const m = kit[k]; if (!dry.has(k)) dry.set(k, [m.color.clone(), m.roughness]);
    const [color, roughness] = dry.get(k); m.color.copy(color).multiplyScalar(1 - d * v); m.roughness = roughness * (1 - .5 * v);
  }
}

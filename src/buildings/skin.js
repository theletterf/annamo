import { paneDetailGLSL } from './roomGeometry.js';
import * as FACTS from '#city/facts';
import { brings } from '../render/warm.js';
import PANES from './photoPanes.js';
import BALCONIES from './balconies.json';
import { openings, juts } from './recess.js';
import { Relief, flat } from '../render/photoRelief.js';
import { reflects, through,SHINE} from '../render/glass.js';
import { picturedHours, shopGLSL } from './shopRooms.js';
import { showRooms, showHomes, hasDisplays, hasHomes, roomPhotos } from './displays.js';
import { homeGLSL } from './homeRooms.js';
import { interiorGLSL, paneMask } from './interiors.js';
import { SHROUD, shroud } from '../render/shroud.js';
import { THREE, PHONE, SPARE, clamp, hash } from '../shared/util.js';
import { FAULT } from '../shared/detail.js';
import { night } from '../render/night.js';
import { listAt } from '../shared/lists.js';
/* House fronts taken from street photographs (tools/assets/skin/README.md). skins.json holds, tile by tile:
   [house, x0, z0, x1, z1, top, sheet, u0, v0, u1, v1, lowered]: a front from its left end to its right as seen from the street, in decimetres;
   where its picture lies on the sheet, in pixels; by how much the photograph shows the house lower than the map has it; the height
   the picture starts at; the color of the wall; and 0 for a picture of this very house, or, if it stands in for a house nobody has photographed, a number
   that varies its tint. A front can have two: its own ground floor and lent upper floors. */
let DATA = null; const sheets = new Map(), SIZE = 2048;
export const setSkins = d => { DATA = d; };
// Some pictures of a ground floor caught the balconies over it, at such a slant that they smear. These end where the ground
// floor does (PHOTO_TOPS in the city's facts); city.js finishes the wall in stone.
export const skinsOf = (i, j) => { const o = new Map(); for (const r of DATA?.tiles[i + '_' + j] ?? []) listAt(o, r[0]).push({ x0: r[1] / 10, z0: r[2] / 10, x1: r[3] / 10, z1: r[4] / 10, L: Math.hypot(r[3] - r[1], r[4] - r[2]) / 10, top: r[5] / 10, sheet: r[6], uv: r.slice(7, 11), drop: (r[11] ?? 0) / 10, foot: (r[12] ?? 0) / 10, col: r[13] || null, lent: r[14] ?? 0, cut: FACTS.PHOTO_TOPS?.[r[0]] ?? 9 }); return o.size ? o : null; };
function material(mask) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: 1.15, side: THREE.DoubleSide, shadowSide: THREE.FrontSide }); m.color.setScalar(1.9); // a photograph already holds some shade
  m.panes={mask,night,roomPhotos,picturedHours};
  m.onBeforeCompile = q => {
    q.uniforms.uNight = night;
    showRooms(q); showHomes(q);
    q.uniforms.uPanes = {value:mask};
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      ${hasHomes() ? homeGLSL : interiorGLSL}
      ${shopGLSL}
      ${through}
      uniform float uNight;
      uniform sampler2D uPanes;
      vec4 pane;
      float confidence;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float brightness=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        diffuseColor.rgb/=1.+.6*brightness;
        diffuseColor.rgb*=1.+.7*(1.-smoothstep(.01,.2,brightness)); // the shade in the photograph falls again in the game
        pane=texture2D(uPanes,vMapUv);
        confidence=step(.25,pane.a)*(1.-smoothstep(.13,.34,brightness));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // Glazing stays smooth. Joints and mouldings hold a little shade.
        vec4 carved=texture2D(normalMap,vNormalMapUv);
        normal=normalize(mix(normal,nonPerturbedNormal,confidence));
        diffuseColor.rgb*=mix(1.,mix(.74,1.,smoothstep(.12,.5,carved.a)),1.-confidence);
        // Band-limited relief. Discard broad photographic lighting gradients,
        // cap the apparent surface height and keep glazing smooth.
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 rx=cross(sy,normal), ry=cross(normal,sx);
        float det=dot(sx,rx);
        float micro=0.;
        float distWall=length(vViewPosition);
        if(distWall<52.) {
          vec3 blurred=textureLod(map,vMapUv,2.).rgb;
          float avg=dot(blurred,vec3(.3,.59,.11))*1.9;
          micro=clamp((brightness-avg)/(avg+.16),-.32,.32);
        }
        vec2 slope=vec2(dFdx(micro),dFdy(micro));
        float nearWall=1.-smoothstep(20.,50.,distWall);
        vec3 grad=(rx*slope.x+ry*slope.y)*sign(det)/max(abs(det),1e-8);
        grad*=.0085*nearWall*(1.-confidence);
        normal=normalize(normal-grad/max(1.,length(grad)*3.5));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88,.08,confidence);')
      .replace('#include <emissivemap_fragment>', `
        float glazed=0., glazedShine=${SHINE};
        if(confidence>0.) {
          vec3 ray=(vec4(-vViewPosition,0.)*viewMatrix).xyz;
          vec3 n=normalize((vec4(normal,0.)*viewMatrix).xyz);
          float seed=pane.b;
          bool shop=pane.a>.8;
          float kind=shop ? 6. : 8.+step(.5,seed);
          vec2 pos=mix(vec2(.28,.18),vec2(.72,.82),pane.rg);
          ${paneDetailGLSL('ray')}
          glazed=confidence;
          float tile=floor(mod(seed*255.,12.))*4.+floor(mod(seed*97.,4.));
          float opening=shop?picturedOpening(tile):1.;
          vec3 room=vec3(.22,.15,.09)*uNight*opening;
          if(!shop) room=homeLight(seed)*.25*uNight;
          if(detail>0.) room=mix(room,shop && ${hasDisplays()} ? displayInterior(pane.rg,ray,n,vec2(2.4),tile,seed,uNight,opening) : ${hasHomes() ? `homeInterior((pane.rg-.5)*vec2(1.15,2.),pane.rg,ray,n,false,seed,.2,uNight,${SPARE ? '.7' : '1.'})` : 'interior(pos,ray,n,kind,seed,uNight)'},detail);
          // Ambient occlusion at the head and jambs, softened on distant panes.
          vec2 edge=min(pane.rg,1.-pane.rg);
          float reveal=1.-smoothstep(.015,.16,min(edge.x,edge.y));
          diffuseColor.rgb*=1.-.33*reveal*confidence*detail;
          float weight=confidence*(shop ? .85 : mix(.39,.6,uNight));
          diffuseColor.rgb*=1.-weight;
          if(shop){ room*=shopShows(uNight); glazedShine=shopShine(uNight); }
          totalEmissiveRadiance+=weight*room*letThrough(normal,normalize(vViewPosition));
        }`)
      .replace('#include <lights_physical_fragment>',reflects('glazed','glazedShine'))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if ${SPARE ? 0 : 1} && NUM_DIR_LIGHTS > 0
        // What stands out shades what lies beside it, away from the sun.
        if(distWall<45. && confidence<.5) {
          vec3 sun=directionalLights[0].direction*tbn;
          if(sun.z>.02) {
            vec2 walk=sun.xy/max(sun.z,.18)*${(40 / SIZE).toFixed(5)}*.035;
            float over=0.;
            for(int i=1;i<5;i++) over=max(over,texture2D(normalMap,vNormalMapUv+walk*float(i)).a-carved.a-.14*float(i));
            float dark=1.-.7*smoothstep(.0,.16,over)*(1.-smoothstep(25.,45.,distWall));
            reflectedLight.directDiffuse*=dark; reflectedLight.directSpecular*=dark;
          }
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'skin'; return m;
}
const grey = () => { const t = new THREE.DataTexture(new Uint8Array([168, 156, 138, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
function sheet(n) { let s = sheets.get(n); if (!s) { const mask=paneMask(n); s = { n, users: 0, size: 0, want: 0, mask, mat: brings(material(mask), mask), at: DATA.at[n] }; s.mat.map = grey(); s.mat.normalMap = flat(); sheets.set(n, s); } return s; }
// Decoded photographs go to the graphics card one per frame, never two at once.
let gpu = null, line = Promise.resolve();
export const setUploader = r => { gpu = r; };
const turn = () => line = line.then(() => new Promise(q => document.hidden ? setTimeout(q,30) : requestAnimationFrame(() => q())));
async function load(s, size) {
  s.want = size; s.busy = true;
  try {
    const b = await (await fetch(`./world/skin/${s.n}.webp`)).blob(), im = await createImageBitmap(b, size === SIZE ? { imageOrientation: 'flipY' } : { imageOrientation: 'flipY', resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' });
    await turn();
    if (!s.users) { im.close(); return; }
    const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = SPARE ? 4 : 8; t.needsUpdate = true; t.onUpdate = () => { im.close(); t.onUpdate = null; }; gpu?.initTexture(t); s.mat.map.dispose(); s.mat.map = t; s.relief ??= new Relief(); if (gpu) s.mat.normalMap = s.relief.carve(gpu, t, size); s.size = size;
  } catch (e) { console.warn('photo sheet ' + s.n + ': ' + e.message); s.next = performance.now() + 5000; } finally { s.busy = false; }
}
/** Sharp sheets near the rider, small ones further off; a few are fetched at a time. */
export function skinStep(x, z) {
  let best = null, bd = 1e9, busy = 0;
  // Borrowed photographs can be kilometres from the atlas centre.
  const ranked=[];
  for(const s of sheets.values()){
    if(!s.users) continue;
    let d=Infinity;
    for(const fronts of s.fronts.values()) for(const f of fronts){
      const dx=f.x1-f.x0,dz=f.z1-f.z0;
      const u=clamp(((x-f.x0)*dx+(z-f.z0)*dz)/(f.L*f.L));
      d=Math.min(d,Math.hypot(x-f.x0-u*dx,z-f.z0-u*dz));
    }
    ranked.push({s,d,rank:d-(s.size===SIZE?12:0)});
  }
  ranked.sort((a,b)=>a.rank-b.rank);
  for(const [i,{s,d,rank}] of ranked.entries()){
    if(s.busy){ busy++; continue; }
    if(s.next>performance.now()) continue;
    const near=d<(s.size>=SIZE/(SPARE?2:1)?170:110);
    const want=SPARE && !FAULT && i<2 && rank<45 ? SIZE : near ? SIZE/(SPARE?2:1) : SIZE/(SPARE?4:2);
    const priority=d+(s.size?200:0);
    if(want!==s.size && priority<bd){bd=priority; best=[s,want];}
  }
  if (best && busy < (PHONE ? 2 : 4)) { load(...best); return true; } return busy > 0;
}
/** The sheets with a front within r of a place, nearest first, for preload.js. */
export const skinsNear = (x, z, r) => Object.entries(DATA?.at ?? {}).map(([n, [a, b, c]]) => [Math.hypot(a - x, b - z) - c, n]).filter(([d]) => d < r).sort((p, q) => p[0] - q[0]).map(([, n]) => n);
/** Waits a little for the pictures round a place, so that nobody arrives before the houses have faces. */
export async function skinSettle(x, z, ms = 6000) { const end = performance.now() + ms; while (performance.now() < end) { skinStep(x, z); if (![...sheets.values()].some(s => s.users && !s.size && Math.hypot(s.at[0] - x, s.at[1] - z) - s.at[2] < 220)) return; await new Promise(q => setTimeout(q, 40)); } }
/** The photographed fronts of one tile, gathered by sheet. */
export class Skins {
  by = new Map();
  constructor(i, j) { this.of = skinsOf(i, j); }
  tint(g, f, k) { const h = i => hash(f.lent, i) - .5, l = f.lent ? 1 + h(1) * .2 : 1, w = f.lent ? h(2) * .12 : 0; for (let i = 0; i < k; i++) g.c.push(l * (1 + w), l, l * (1 - w * 1.3)); }
  quad(f, p, q, y0, y1, u0, u1, n, floor) { // p and q: the left and right foot; y0, y1 above the floor of the house
    const g = this.by.get(f.sheet) ?? this.by.set(f.sheet, { p: [], n: [], t: [], c: [], i: [], fronts:[] }).get(f.sheet), [a, b, c, d] = f.uv, U = u => (a + (c - a) * u) / SIZE, V = y => 1 - (d - (d - b) * clamp((y - f.foot) / (f.top - f.foot))) / SIZE;
    const {wall,windows}=openings(f,PANES[f.sheet]??[],u0,u1,y0,y1);
    const dx=q[0]-p[0], dz=q[1]-p[1], len=Math.hypot(dx,dz)||1;
    g.fronts.push(f);
    const axis=[dx/len,0,dz/len];
    const emit=(corners,normal,shade)=>{
      const start=g.p.length/3;
      for(const [u,y,depth,tu=u,ty=y] of corners){
        const t=(u-u0)/Math.max(1e-8,u1-u0);
        g.p.push(p[0]+dx*t-n[0]*depth,y+floor,p[1]+dz*t-n[2]*depth);
        g.n.push(...normal);
        g.t.push(U(tu),V(ty));
      }
      g.i.push(start,start+1,start+2,start,start+2,start+3);
      this.tint(g,f,4);
      if(shade!==1) for(let j=g.c.length-12;j<g.c.length;j++) g.c[j]*=shade;
    };
    const face=(l,s,r,t,z=0)=>emit([[l,s,z],[r,s,z],[r,t,z],[l,t,z]],n,1);
    for(const rect of wall) face(...rect);
    for(const [l,s,r,t,z] of windows){
      face(l,s,r,t,z);
      // Narrow strips immediately outside the pane supply the reveal colour.
      const du=Math.min(2/Math.abs(c-a),l-u0,u1-r), dy=Math.min(.06,s-y0,y1-t);
      const inner=(u,y,depth,tu,ty)=>[u,y,depth,tu,ty];
      emit([[l,s,0],inner(l,s,z,l-du,s),inner(l,t,z,l-du,t),[l,t,0]],axis,.68);
      emit([inner(r,s,z,r+du,s),[r,s,0],[r,t,0],inner(r,t,z,r+du,t)],axis.map(v=>-v),.68);
      emit([[l,s,0],[r,s,0],inner(r,s,z,r,s-dy),inner(l,s,z,l,s-dy)],[0,1,0],.92);
      emit([inner(l,t,z,l,t+dy),inner(r,t,z,r,t+dy),[r,t,0],[l,t,0]],[0,-1,0],.48);
    }
    // A balcony is its own piece of the photograph, brought forward: a front, two ends, a floor seen from below and a rail.
    const out=juts(f,BALCONIES[f.sheet]??[],u0,u1,y0,y1);
    for(const [l,r,s,t] of out){
      const z=-Math.min(.78,(r-l)*len/(u1-u0)*.42), du=Math.min(12/Math.abs(c-a),(r-l)/3);
      emit([[l,s,z],[r,s,z],[r,t,z],[l,t,z]],n,1);
      emit([[l,s,0,l+du],[l,s,z,l],[l,t,z,l],[l,t,0,l+du]],axis.map(v=>-v),.86);
      emit([[r,s,z,r],[r,s,0,r-du],[r,t,0,r-du],[r,t,z,r]],axis,.86);
      emit([[l,s,0,l,s-.34],[r,s,0,r,s-.34],[r,s,z,r,s-.03],[l,s,z,l,s-.03]],[0,-1,0],.72);
      emit([[l,t,z,l,t-.05],[r,t,z,r,t-.05],[r,t,0,r,t-.09],[l,t,0,l,t-.09]],[0,1,0],.8);
    }
    return {windows,juts:out};
  }
  /** The top of the picture stands forward as a cornice. */
  ledge(f, p, q, y1, u0, u1, n, floor, e = .32, h = .5) {
    const g = this.by.get(f.sheet), [a, b, c, d] = f.uv, U = u => (a + (c - a) * u) / SIZE, V = y => 1 - (d - (d - b) * clamp((y - f.foot) / (f.top - f.foot))) / SIZE, P = (w, o, y, u, v, m) => { g.p.push(w[0] + n[0] * o, y + floor, w[1] + n[2] * o); g.n.push(...m); g.t.push(U(u), V(v)); }, F = (l, m) => { const k = g.p.length / 3; for (const r of l) P(...r, m); this.tint(g, f, 4); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }, y0 = y1 - h;
    F([[p, e, y0, u0, y0], [q, e, y0, u1, y0], [q, e, y1, u1, y1], [p, e, y1, u0, y1]], n); F([[p, 0, y0, u0, y0 - .05], [q, 0, y0, u1, y0 - .05], [q, e, y0, u1, y0], [p, e, y0, u0, y0]], [0, -1, 0]); F([[p, e, y1, u0, y1 - .1], [q, e, y1, u1, y1 - .1], [q, 0, y1, u1, y1 - .2], [p, 0, y1, u0, y1 - .2]], [0, 1, 0]);
  }
  put(tile) {
    for (const [n, g] of this.by) { const s = sheet(n), o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(g.t, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); o.setIndex(g.i); const m = new THREE.Mesh(o, s.mat); m.castShadow = m.receiveShadow = true; tile.own(m); if (SHROUD) tile.own(shroud(m)); s.users++; (s.fronts??=new Map()).set(this,g.fronts); }
    this.used = [...this.by.keys()]; this.by.clear();
  }
  /** Whether every front has a photograph to show. */
  get ready() { return (this.used ?? []).every(n => sheets.get(n)?.size); }
  drop() { for (const n of this.used ?? []) { const s = sheets.get(n); s.fronts.delete(this); if (--s.users <= 0) { s.mat.map.dispose(); s.relief?.dispose(); s.mask.dispose(); s.mat.dispose(); sheets.delete(n); } } this.used = null; }
}

import {cityHour,restDay,homeActivity} from '../buildings/business.js';
import { shopGLSL } from '../buildings/shopRooms.js';
import { showRooms, showHomes, hasDisplays, hasHomes } from '../buildings/displays.js';
import { homeGLSL } from '../buildings/homeRooms.js';
import { near } from '../render/shroud.js';
import { POLES } from '#city/facts';
import { THREE, SPARE, canvas, merge, tint, box, ball, rod, hash } from '../shared/util.js';
import { grain } from '../buildings/textures.js';
import { weathered } from './weathering.js';
import { night } from '../render/night.js';
import { noiseGLSL, wet } from '../sky/weather.js';
import {homeLightGLSL} from '../buildings/homeLight.js';
import { reflects, through } from '../render/glass.js';
import { outward } from '../shared/ring.js';
/* What the well-known buildings are drawn with. Walls are painted on sheets measured in metres, x to the right and y up from the
   pavement; towers, columns and roofs are solid. Panes are painted in GLASS, which the shader knows and makes reflect. */
export const GLASS = '#22364d';
export class Sheet {
  constructor(W, H, ppm = 40) { this.W = W; this.H = H; const s = Math.min(ppm, 2048 / W, 2048 / H); this.c = canvas(Math.round(W * s), Math.round(H * s)); this.g = this.c.getContext('2d'); this.g.setTransform(this.c.width / W, 0, 0, -this.c.height / H, 0, this.c.height); }
  r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(x, y, w, h); return this; }
  /** Courses of ashlar, each block a shade of its own. */
  stone(c, w = .9, h = .42, joint = 'rgba(60,40,20,.28)', x0 = 0, y0 = 0, W = this.W, H = this.H, vary = .09) {
    this.r(x0, y0, W, H, c); const g = this.g;
    for (let j = 0; j * h < H; j++) for (let i = -1; i * w < W; i++) { const k = hash(i, j, 5), x = x0 + (i + (j % 2) * .5) * w, a = Math.max(x0, x), b = Math.min(x0 + W, x + w); if (b <= a) continue; const t = Math.min(h, H - j * h); g.fillStyle = k < .5 ? `rgba(40,22,8,${(.5 - k) * vary * 2.4})` : `rgba(255,245,225,${(k - .5) * vary * 2.4})`; g.fillRect(a, y0 + j * h, b - a, t); g.fillStyle = joint; g.fillRect(a, y0 + j * h, b - a, .025); if (x >= x0) g.fillRect(x, y0 + j * h, .025, t); }
    return this;
  }
  stains(n = 26, a = .07) { for (let i = 0; i < n; i++) { const x = hash(i, 1) * this.W, w = .2 + hash(i, 2) * 1.2, y = hash(i, 3) * this.H, l = 1 + hash(i, 4) * 5; const q = this.g.createLinearGradient(0, y, 0, y - l); q.addColorStop(0, `rgba(35,25,15,${a})`); q.addColorStop(1, 'rgba(35,25,15,0)'); this.g.fillStyle = q; this.g.fillRect(x, y - l, w, l); } return this; }
  path(x, y, w, h, top = 'flat') { // an opening standing on y, w wide and h high
    const g = this.g, a = x + w / 2; g.beginPath(); g.moveTo(x, y);
    if (top === 'round') { const s = y + h - w / 2; g.lineTo(x, s); g.arc(a, s, w / 2, Math.PI, 0, true); }
    else if (top === 'ogive') { const s = y + h - w * .866; g.lineTo(x, s); g.arc(x + w, s, w, Math.PI, Math.PI * 2 / 3, true); g.arc(x, s, w, Math.PI / 3, 0, true); }
    else if (top === 'low') { const s = y + h - w * .16; g.lineTo(x, s); g.quadraticCurveTo(a, y + h + w * .16, x + w, s); }
    else { g.lineTo(x, y + h); g.lineTo(x + w, y + h); }
    g.lineTo(x + w, y); g.closePath(); return g;
  }
  fill(x, y, w, h, top, c) { this.path(x, y, w, h, top); this.g.fillStyle = c; this.g.fill(); return this; }
  /** A window: its frame, the shadow it stands in, the glass, the bars. */
  win(x, y, w, h, { top = 'flat', edge = '#d9c6a2', rim = .16, glass = GLASS, bar = '#4a3b2e', cols = 2, rows = 3, sill = 1, deep = .14 } = {}) {
    if (edge) { this.fill(x - rim, y, w + rim * 2, h + rim, top, edge); if (sill) this.r(x - rim * 1.6, y - .14, w + rim * 3.2, .16, edge).r(x - rim * 1.6, y - .22, w + rim * 3.2, .08, 'rgba(30,18,8,.4)'); }
    this.fill(x, y, w, h, top, '#2a221b'); const g = this.g; g.save(); this.path(x, y, w, h, top); g.clip();
    this.r(x + deep * .6, y, w, h - deep, glass); if (this.lived) this.home(x + deep * .6, y, w - deep * .6, h - deep, this.lived); if (bar) { for (let i = 0; i <= cols; i++) this.r(x + deep * .5 + i * (w - deep * .5) / cols - .035, y, .07, h, bar); for (let j = 1; j < rows; j++) this.r(x, y + j * h / rows, w, .06, bar); }
    g.restore(); return this;
  }
  /** Two lights under one arch with a round eye above, as on the University. */
  twin(x, y, w, h, o = {}) { const { edge = '#e2cba0', col = '#e9d8b4' } = o; this.fill(x - .22, y, w + .44, h + .22, 'round', edge).fill(x, y, w, h, 'round', o.back ?? '#b98f60'); const k = (w - .24) / 2, l = h - w * .42; this.win(x + .04, y, k, l, { top: 'round', edge: null, cols: 1, rows: 3, bar: '#5a3d28' }).win(x + w - .04 - k, y, k, l, { top: 'round', edge: null, cols: 1, rows: 3, bar: '#5a3d28' }); this.r(x + w / 2 - .09, y, .18, l - k * .4, col).disc(x + w / 2, y + h - w * .27, w * .13, GLASS); return this.r(x - .4, y - .2, w + .8, .22, edge).r(x - .4, y - .3, w + .8, .1, 'rgba(30,18,8,.4)'); }
  disc(x, y, r, c) { const g = this.g; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); return this; }
  ring(x, y, r, w, c) { const g = this.g; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); return this; }
  line(pts, w, c) { const g = this.g; g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (const p of pts) g.lineTo(...p); g.stroke(); return this; }
  shape(pts, c) { const g = this.g; g.fillStyle = c; g.beginPath(); for (const p of pts) g.lineTo(...p); g.closePath(); g.fill(); return this; }
  /** A wheel of tracery. */
  rose(x, y, r, c = '#cbb894', n = 12, glass = GLASS) { this.disc(x, y, r * 1.16, c).ring(x, y, r * 1.08, r * .05, 'rgba(40,25,10,.5)').disc(x, y, r, glass); for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; this.line([[x + Math.cos(a) * r * .24, y + Math.sin(a) * r * .24], [x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72]], r * .06, c).ring(x + Math.cos(a + Math.PI / n) * r * .8, y + Math.sin(a + Math.PI / n) * r * .8, r * .16, r * .055, c); } return this.ring(x, y, r * .24, r * .08, c).ring(x, y, r, r * .07, c); }
  /** A ledge with its shadow, on small brackets if there are any. */
  band(y, h, c, brackets = 0) { this.r(0, y - h * .75, this.W, h * .75, 'rgba(35,20,8,.33)'); if (brackets) for (let x = brackets / 2; x < this.W; x += brackets) this.r(x - brackets * .22, y - h * .9, brackets * .44, h * .9, c); return this.r(0, y, this.W, h, c).r(0, y + h * .75, this.W, h * .25, 'rgba(255,250,235,.3)'); }
  text(s, x, y, size, c, font = '600 1px Georgia, serif', wide = 1e9) { const g = this.g; g.save(); g.translate(x, y); g.scale(1, -1); g.font = font.replace('1px', '100px'); const k = Math.min(size / 100, wide / g.measureText(s).width); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); return this; }
  /** Behind the glass painted here one looks into a room: `kind` is 'home', 'office', 'tinted' for offices behind colored glass,
      or 'shop' for a ground floor with no name over it.
      With `lived` set to one of these, every window painted after it has its room. */
  home(x, y, w, h, kind = 'home') { (this.homes ??= []).push([x, y, w, h, ['home', 'office', 'tinted', 'shop'].indexOf(kind)]); return this; }
  /** Behind the glass painted here one looks into a shop: a picture of shopRooms.webp, given real depth. */
  room(x, y, w, h, tile) { (this.rooms ??= []).push([x, y, w, h, tile, this.W, this.H]); return this; }
  mat(o = {}) { if (!this.m) { const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; if (this.tall) t.wrapT = THREE.RepeatWrapping; // `tall`: its floors repeat upwards and down a slope
    t.anisotropy = 8; this.m = weathered(patch(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.6, roughness: .86, side: THREE.DoubleSide, ...o }), true, this.rooms, this.homes, this.W, this.H), { glass: true }); } return this.m; }
}
/** Masonry uses scene lighting alone. Only painted glass can emit room light. */
export const WINDOWS = 24; // rooms upstairs that one sheet can have; all such sheets share one shader
export function patch(m, painted = true, rooms = null, homes = null, W = 1, H = 1) {
  const N = hasDisplays() && rooms?.length || 0, lived = !!(hasHomes() && homes?.length);
  if (!painted) return m;
  const was = m.onBeforeCompile;
  m.onBeforeCompile = (q, r) => {
    was?.call(m, q, r);
    Object.assign(q.uniforms,{uCityHour:cityHour,uRestDay:restDay,uHomeActivity:homeActivity}); q.uniforms.uNight = night; if (N) { showRooms(q); q.uniforms.uShop = { value: rooms.map(([x, y, w, h, , W, H]) => new THREE.Vector4(x / W, y / H, W / w, H / h)) }; q.uniforms.uShopIs = { value: rooms.map(([, , w, h, tile]) => new THREE.Vector3(w, h, tile)) }; }
    if (lived) {
      showRooms(q); showHomes(q);
      const all = Array.from({ length: WINDOWS }, (_, i) => homes[i] ?? [0, 0, 0, 0, 0]);
      q.uniforms.uHome = { value: all.map(([x, y, w, h]) => new THREE.Vector4(x / W, y / H, w / W, h / H)) };
      q.uniforms.uHomeIs = { value: all.map(([, , w, h, kind]) => new THREE.Vector3(w, h, kind)) };
    }
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt;
      uniform float uNight;
      ${lived ? `${homeGLSL} uniform vec4 uHome[${WINDOWS}]; uniform vec3 uHomeIs[${WINDOWS}];` : homeLightGLSL}
      ${lived && !N ? shopGLSL : ''}
      ${N ? `uniform vec4 uShop[${N}]; uniform vec3 uShopIs[${N}];${shopGLSL}` : ''}
      ${through}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float pane=smoothstep(1.7,2.3,diffuseColor.b/max(.004,diffuseColor.r))*(1.-smoothstep(.09,.16,diffuseColor.b));
        roughnessFactor=mix(roughnessFactor,.06,pane);`)
      // Seen edge on, relief can leave a normal of no length. One such pixel in the street's own light would turn everything white.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (!(dot(normal,normal)>.25)) normal=nonPerturbedNormal;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float shine=.22, seen=0.;
        ${N ? `if (pane>0.) for (int i=0;i<${N};i++) {
          vec2 st=(vMapUv-uShop[i].xy)*uShop[i].zw; if (any(lessThan(st,vec2(0.))) || any(greaterThan(st,vec2(1.)))) continue;
          vec3 ray=(vec4(-vViewPosition,0.)*viewMatrix).xyz, n=normalize((vec4(normal,0.)*viewMatrix).xyz); n=normalize(vec3(n.x,0.,n.z));
          diffuseColor.rgb*=1.-.95*pane; shine=shopShine(uNight);
          totalEmissiveRadiance+=pane*.95*shopShows(uNight)*displayInterior(st,ray,n,uShopIs[i].xy,uShopIs[i].z,fract(float(i)*.27+.21),uNight,picturedOpening(uShopIs[i].z))*letThrough(normal,normalize(vViewPosition));
          break;
        }` : ''}
        ${lived ? `if (shine>.1) {
          vec2 tile=floor(vMapUv), at=vMapUv-tile;
          for (int i=0;i<${WINDOWS};i++) {
            if (uHome[i].z<=0.) break;
            vec2 st=(at-uHome[i].xy)/uHome[i].zw; if (any(lessThan(st,vec2(0.))) || any(greaterThan(st,vec2(1.)))) continue;
            float tinted=step(1.5,uHomeIs[i].z)*step(uHomeIs[i].z,2.5), glass=max(pane,tinted);
            if (glass<=0.) break;
            vec3 ray=(vec4(-vViewPosition,0.)*viewMatrix).xyz, n=normalize((vec4(normal,0.)*viewMatrix).xyz); n=normalize(vec3(n.x,0.,n.z));
            float wall=floor(abs(dot(vAt,n))*.5+.5), seed=fract(sin(dot(vec4(tile,float(i),wall),vec4(12.98,78.23,37.7,4.11)))*4375.5);
            if (uHomeIs[i].z>2.5) {
              const float kinds[8]=float[8](0.,2.,3.,4.,7.,12.,14.,22.);
              float stock=kinds[int(seed*7.99)];
              diffuseColor.rgb*=1.-.95*pane; shine=shopShine(uNight); seen=1.;
              totalEmissiveRadiance+=pane*.95*shopShows(uNight)*displayInterior(st,ray,n,uHomeIs[i].xy,stock,fract(seed*7.3),uNight,picturedOpening(stock))*letThrough(normal,normalize(vViewPosition));
              break;
            }
            float detail=1.-smoothstep(70.,150.,length(ray));
            vec3 room=vec3(.22,.17,.12)*(1.-uNight)+homeLight(seed)*.25*uNight*step(seed,.4);
            if (detail>0.) room=mix(room,homeInterior((st-.5)*uHomeIs[i].xy,st,ray,n,uHomeIs[i].z>.5,seed,.2,uNight,${SPARE ? '.7' : '1.'}),detail);
            float weight=glass*mix(mix(.62,.4,tinted),.75,uNight);
            room*=mix(vec3(1.),diffuseColor.rgb*2.4,tinted);
            diffuseColor.rgb*=1.-weight; shine=.3;
            totalEmissiveRadiance+=weight*room*letThrough(normal,normalize(vViewPosition));
            pane=max(pane,.001); seen=1.;
            break;
          }
        }` : ''}
        if (pane*uNight>0. && shine>.1 && seen<.5) {
          vec3 room=floor(vAt/vec3(3.1,3.4,3.1));
          float seed=fract(sin(dot(room,vec3(12.98,78.23,37.7)))*4375.5);
          totalEmissiveRadiance+=pane*uNight*homeLight(seed)*.29*letThrough(normal,normalize(vViewPosition));
        }`)
      .replace('#include <lights_physical_fragment>', reflects('pane', 'shine'));
  };
  m.customProgramCacheKey = () => 'landmarkGlass' + N + (lived ? 'h' : '');
  return m;
}
let solidM = null; export const solidMat = () => solidM ??= weathered(patch(grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 }), 3, .5, .45), false), { courses: 1 });

/** The stretch of a wall as seen from the street: x runs to the right along it, z comes out of it. */
export const front = (x0, z0, x1, z1) => { const w = Math.hypot(x1 - x0, z1 - z0); return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, yaw: Math.atan2((z1 - z0) / w, -(x1 - x0) / w) }; };
/** One landmark being put together. Everything is in the city's own metres. */
export class Work {
  solid = []; faces = new Map();
  constructor(units, base) { this.units = units; this.base = base; }
  /** Solid pieces, given in the axes of a front (or of any {x,z,yaw}). */
  put(F, parts, y = 0) { for (const p of parts) this.solid.push(p.rotateY(F.yaw).translate(F.x, y, F.z)); return this; }
  add(...parts) { this.solid.push(...parts); return this; }
  tri(sheet, pts, uv, n) { const f = this.faces.get(sheet) ?? this.faces.set(sheet, [[], [], []]).get(sheet); for (let i = 1; i < pts.length - 1; i++) for (const j of [0, i, i + 1]) { f[0].push(...pts[j]); f[1].push(...uv[j]); f[2].push(...n); } return this; }
  /** A painted sheet hung before a front, from u0 to u1 and y0 to y1, `out` metres from the wall. */
  hang(F, sheet, u0, u1, y0, y1, out = .1, uv = [0, 0, 1, 1]) { const c = Math.cos(F.yaw), s = Math.sin(F.yaw), p = (u, y) => [F.x + u * c + out * s, y, F.z - u * s + out * c]; return this.tri(sheet, [p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1)], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], [s, 0, c]); }
  /** Every wall of these units under one repeating sheet, up to `top`. */
  clad(units, sheet, top, { from = null, only = null } = {}) { for (const u of units) for (const [x0, z0, x1, z1, lo, kind] of u.walls) { const F = front(x0, z0, x1, z1), up = u.base - this.base, y1 = top(u), y0 = from ? from(u, lo) : lo < .3 ? -6 : lo; if (F.w < .05 || y1 <= y0 || only && !only(F, kind, u)) continue; const n = F.w < sheet.W * .5 ? F.w / sheet.W : Math.round(F.w / sheet.W); if (sheet.tall) { this.hang(F, sheet, -F.w / 2, F.w / 2, y0 + up, y1 + up, 0, [0, y0 / sheet.H, n, y1 / sheet.H]); continue; } this.hang(F, sheet, -F.w / 2, F.w / 2, Math.max(0, y0) + up, y1 + up, 0, [0, Math.max(0, y0) / sheet.H, n, y1 / sheet.H]); if (y0 < 0) this.hang(F, sheet, -F.w / 2, F.w / 2, y0 + up, up, 0, [0, .004, n, .012]); } return this; }
  /** A block standing on any outline, with its own sheet or in one color. */
  block(ring, y0, y1, color, sheet = null, roof = color) { const n = ring.length, r = outward(ring); // the outside is on the left
    for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < .03) continue; const nor = [(b[1] - a[1]) / w, 0, -(b[0] - a[0]) / w], P = [[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]]; if (sheet) { const m = w < sheet.W * .5 ? w / sheet.W : Math.round(w / sheet.W); this.tri(sheet, P, [[0, y0 / sheet.H], [m, y0 / sheet.H], [m, y1 / sheet.H], [0, y1 / sheet.H]], nor); } else this.solid.push(flat(P, nor, color)); }
    return this.cap(r, y1, roof); }
  cap(ring, y, color, holes = []) { const V = r => r.map(p => new THREE.Vector2(...p)), all = [ring, ...holes].flat(), t = THREE.ShapeUtils.triangulateShape(V(ring), holes.map(V)), P = []; for (const f of t) { const [a, b, c] = f.map(i => all[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; for (const p of up ? [a, b, c] : [a, c, b]) P.push(p[0], y, p[1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); this.solid.push(tint(g, color)); return this; }
  roofs(units, top, color) { for (const u of units) this.cap(u.ring, top(u) + u.base - this.base - .05, color, u.holes); return this; }
  /** A tiled ridge roof over a block, along its longer side. */
  ridge(u, y, rise, color) { let best = [0, 1, 0]; u.ring.forEach((p, i) => { const q = u.ring[(i + 1) % u.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best[0]) best = [l, (q[0] - p[0]) / l, (q[1] - p[1]) / l]; }); const [, dx, dz] = best, A = u.ring.map(p => p[0] * dx + p[1] * dz), B = u.ring.map(p => -p[0] * dz + p[1] * dx); let a0 = Math.min(...A), a1 = Math.max(...A), b0 = Math.min(...B), b1 = Math.max(...B), ux = dx, uz = dz; if (b1 - b0 > a1 - a0) { [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; [ux, uz] = [-dz, dx]; }
    const m = (b0 + b1) / 2, w = (b1 - b0) / 2 + .4, P = (a, b, h) => [a * ux - b * uz, h, a * uz + b * ux]; a0 -= .4; a1 += .4; for (const s of [-1, 1]) { const n = new THREE.Vector3(-uz * s * rise, w, ux * s * rise).normalize().toArray(), q = [P(a0, m + s * w, y), P(a1, m + s * w, y), P(a1, m, y + rise), P(a0, m, y + rise)]; this.solid.push(flat(s > 0 ? q.reverse() : q, n, color)); }
    for (const [a, s] of [[a0 + .4, -1], [a1 - .4, 1]]) { const q = [P(a, m - w, y), P(a, m + w, y), P(a, m, y + rise)]; this.solid.push(flat(s > 0 ? q.reverse() : q, [ux * s, 0, uz * s], '#b2623d')); } return this; }
  /** A round roof in strips, for a train shed. */
  vault(u, y, rise, cols) { this.cap(u.ring, y, cols[1], u.holes); return this; }
  /** `thin` sheets lie on something solid that casts the shadow for them. */
  thin = false;
  done(group) { const own = (g, m, keep = true, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.userData.landmark = true; o.userData.keep = keep; group.add(o); };
    for (const l of near(this.solid)) own(slim(merge(l.map(clean))), solidMat());
    for (const [s, [p, u, n]] of this.faces) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); own(g, s.mat(), !!s.keep, !this.thin || !!s.keep); } }
}
/** Which way each corner faces, in bytes: a third of the room, and a city has a million and more of them. */
function slim(g) {
  const from = g.attributes.normal, N = new Int8Array(from.count * 4);
  for (let i = 0; i < from.count; i++) for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, from.array[i * 3 + k])) * 127);
  g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); return g;
}
const clean = g => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; };
export const flat = (pts, n, color) => { const P = [], N = []; for (let i = 1; i < pts.length - 1; i++) for (const j of [0, i, i + 1]) { P.push(...pts[j]); N.push(...n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return tint(g, color); };
/** A many-sided drum standing on y: r at the foot, R at the top. */
export const drum = (r, R, h, x, y, z, c, n = 16, turn = 0) => tint(new THREE.CylinderGeometry(R, r, h, n).rotateY(turn).translate(x, y + h / 2, z), c);
export const cap = (r, h, x, y, z, c, n = 20) => tint(new THREE.SphereGeometry(1, n, 8, 0, 7, 0, Math.PI / 2).scale(r, h, r).translate(x, y, z), c);
export const spire = (r, h, x, y, z, c, n = 8, turn = Math.PI / 8) => drum(r, .04, h, x, y, z, c, n, turn);
export const square = (w, h, x, y, z, c, d = w) => box(w, h, d, x, y + h / 2, z, c);
/** A slim Gothic pinnacle. */
export const pinnacle = (w, h, x, y, z, c) => [square(w, h * .5, x, y, z, c), square(w * 1.25, h * .05, x, y + h * .5, z, c), spire(w * .6, h * .45, x, y + h * .55, z, c, 4, Math.PI / 4)];
// Cloth hanging from a tilted pole: the folds run down through all the stripes.
/** One stripe of a hanging flag, .82 m wide in all: the kth of n from the top, or from the left if `upright`. */
const cloth = (X, y, z, c, i, k, n, h, upright) => { const w = upright ? .82 / n : .82, t = upright ? h : h / n, off = upright ? ((k + .5) / n - .5) * .82 : 0, g = new THREE.PlaneGeometry(w, t, upright ? 3 : 7, 1), p = g.attributes.position; for (let v = 0; v < p.count; v++) p.setZ(v, .07 * Math.sin((p.getX(v) + off) * 9 + i * 1.7)); g.translate(X + off, y - (upright ? h / 2 : t * (k + .5)), z); g.computeVertexNormals(); const b = g.clone(); b.index.array.reverse(); b.attributes.normal.array.forEach((v, q, a) => { a[q] = -v; }); return [tint(g, c), tint(b, c)]; };
/** The flags of a public building, the first `n` of the city's POLES. */
export const flags = (x, y, z, n = 3) => POLES.slice(0, n).flatMap(({ stripes, upright }, i, all) => { const X = x + (i - (all.length - 1) / 2) * 1.1, o = [rod([X, y, z], [X, y + .9, z + 1.7], .025, '#d9d9d6', .02, 5)]; stripes.forEach((c, k) => o.push(...cloth(X, y + .78, z + 1.45, c, i, k, stripes.length, 1.15, upright))); return o; });
export { THREE, box, ball, rod, tint, hash };
/** For drawings with a shader of their own: how dark it is, and rain, wind and the clock. */
export { night, wet, noiseGLSL };
/** The one with the largest ground plan. */
export const largest = units => units.reduce((a, u) => u.area > a.area ? u : a);

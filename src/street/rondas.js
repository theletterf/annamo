import { WORDS } from '#city/facts';
import { THREE, canvas, scatter, box, merge, rod } from '../shared/util.js';
import { photo } from '../buildings/textures.js';
import { stop } from './decks.js';
import { wet, noiseGLSL } from '../sky/weather.js';
import { mix } from '../shared/line.js';
/* The Rondas and every other road that leaves the ground: cuttings, tunnels, flyovers and the ramps between them. tools/build_rondas.py has
   worked out where each surface lies, corner by corner; here they are drawn, and here one asks how high the road is under a wheel. */
const CM = .01;
/* ---- materials */
const LIGHT = 'vec3(1.,.74,.45)';
/** Under a roof daylight fades with every metre from the mouth, and the lamps along the ceiling take over. aS: 1 in the open, 0 deep inside. */
const cave = (m, body = '', head = '') => {
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, wet); if (m.extra) Object.assign(q.uniforms, m.extra);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS; varying vec3 vS; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS; vR=vec3(position.x+modelMatrix[3].x,position.y,position.z+modelMatrix[3].z);');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vS,vR; float gone; ${noiseGLSL}${head}`)
      .replace('#include <map_fragment>', `gone=1.-clamp(vS.x,0.,1.); ${body}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float k=gone; reflectedLight.directDiffuse*=1.-smoothstep(.1,.6,k); reflectedLight.directSpecular*=1.-smoothstep(.1,.6,k); reflectedLight.indirectDiffuse*=1.-.93*k; reflectedLight.indirectSpecular*=1.-.9*k; }`)
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*${LIGHT}*(.36*smoothstep(.12,.8,gone))*vS.y;\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'ronda ' + body.length + head.length; return m;
};
let kit = null;
function materials() {
  const std = o => new THREE.MeshStandardMaterial(o), RA = { value: photo('road_b') }, RS = { value: photo('road_a') }, CO = { value: photo('concrete') };
  const road = std({ color: '#fff', roughness: .9 }); road.extra = { uA: RA, uS: RS }; // not in userData: a copy of the material would write the photographs out as text
  // vS.z: 0 asphalt, 1 the paved strip between carriageways, up to .4 where the asphalt turns into that of the street it meets (groundMaterials.js)
  cave(road, `{ vec3 a=mix(texture2D(uA,vR.xz/2.6).rgb,texture2D(uA,vR.zx/7.3+.4).rgb,.4); float w=n2(vR.xz*.05)*.6+n2(vR.xz*.21+4.)*.4; vec3 c=mix(vec3(dot(a,vec3(.33))),a,.25)*(.68+.26*w)*vec3(.98,1.,1.03); { float k=smoothstep(.02,.36,vS.z)*step(vS.z,.5); if(k>0.){ float big=n2(vR.xz*.043)*.6+n2(vR.zx*.131+7.)*.4; vec3 o=mix(texture2D(uS,vR.xz/1.7).rgb,texture2D(uS,vR.zx/3.9+.3).rgb,.42)*.88, d=texture2D(uA,vR.xz/2.3).rgb*vec3(1.16,1.143,1.206); c=mix(c,mix(o,d,smoothstep(.42,.6,big+(n2(vR.xz*.9)-.5)*.16))*(1.02+.5*n2(vR.xz*.31+3.)*(.7+.6*big))*.7*vec3(1.,.956,.89),k); } } c=mix(c,vec3(.42,.40,.36)*(.7+.7*n2(vR.xz*1.3))*(.85+.3*w),step(.5,vS.z)); c*=1.-.45*uWet*vS.x; snowLess=1.-vS.x; diffuseColor.rgb*=c; }`, 'uniform sampler2D uA,uS; uniform float uWet;');
  const R = road.onBeforeCompile; road.onBeforeCompile = q => { R(q); q.fragmentShader = q.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.88-.1*n2(vR.xz*.4),.3,uWet*vS.x*.85);'); };
  // concrete cast against boards, in panels of 2.5 m; uv runs in metres along the wall and up from the road. vS.z: 0 ribbed wall, 1 smooth, 2 smooth and white
  const wall = std({ color: '#fff', roughness: .93, side: THREE.DoubleSide }); wall.extra = { uC: CO };
  cave(wall, `{ vec2 u=vUv; vec3 c=texture2D(uC,u/3.1).rgb; float g=dot(c,vec3(.33)); c=mix(vec3(g),c,.6)*vec3(1.12,1.07,.97); float px=max(fwidth(u.x),1e-4), rib=max(0.,1.-vS.z); float r=abs(fract(u.x/.36)-.5); c*=1.-rib*.34*(1.-smoothstep(.05,.05+px*2.8,.5-r))*(1.-smoothstep(.12,.5,px)); float p=abs(fract(u.x/2.52)-.5)*2.52; c*=1.-.4*(1.-smoothstep(0.,.02+px,1.26-p))*(1.-smoothstep(.2,1.,px)); float s=n2(vec2(u.x*1.7,u.y*.13))*.6+n2(vec2(u.x*6.,u.y*.3))*.4; c*=1.-.42*smoothstep(.5,.85,s)*(.4+.6*rib); c*=.8+.2*smoothstep(0.,1.1,u.y); c=mix(c,vec3(.8,.79,.76)*(.72+.6*dot(c,vec3(.33))),step(1.5,vS.z)*.9); if(gone>.02) c*=1.+.16*gone*step(u.y,3.1); diffuseColor.rgb*=c*(1.-.3*uWet*vS.x); }`, 'uniform sampler2D uC; uniform float uWet;');
  wall.defines = { USE_UV: '' };
  const paint = cave(std({ color: '#e9e8e1', roughness: .6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.DoubleSide }), 'diffuseColor.rgb*=.82+.18*n2(vR.xz*3.);');
  const steel = cave(std({ color: '#a9adaf', roughness: .42, metalness: .55, side: THREE.DoubleSide }));
  const lamp = std({ vertexColors: true, roughness: .5, metalness: .3 }), glow = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), amber = new THREE.MeshBasicMaterial({ color: '#ffc928', toneMapped: false }), pillar = std({ color: '#8d8b85', roughness: .9 });
  return { road, wall, paint, steel, lamp, glow, amber, pillar };
}
const quadMesh = () => ({ p: [], n: [], s: [], u: [], i: [] });
/** a, b along the foot, c, d above them (c over b): four corners with one normal. */
function face(m, a, b, c, d, s, u0 = 0, u1 = 0, v0 = [0, 0], v1 = [1, 1]) {
  const k = m.p.length / 3, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1;
  m.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { m.n.push(n[0] / l, n[1] / l, n[2] / l); m.s.push(...(Array.isArray(s[0]) ? s[q] : s)); } m.u.push(u0, v0[0], u1, v0[1], u1, v1[1], u0, v1[0]); m.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
const mesh = (m, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m.n), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(m.s), 3)); if (m.u.length) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.u), 2)); g.setIndex(m.i); return new THREE.Mesh(g, mat); };
/* ---- signs: white letters on green, an exit number and an arrow */
function board(ref, lines, dist) {
  const w = 512, h = 96 + 74 * lines.length, c = canvas(w, h), g = c.getContext('2d'), pane = (x, y, a, b) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, a, b, 16); g.fill(); g.fillStyle = '#0b8257'; g.beginPath(); g.roundRect(x + 5, y + 5, a - 10, b - 10, 12); g.fill(); g.fillStyle = '#fff'; };
  const font = (t, size, room) => { do g.font = `600 ${size}px Jost, Arial, sans-serif`; while (g.measureText(t).width > room && (size -= 2) > 16); };
  g.textBaseline = 'middle'; pane(0, 0, 200, 76); font(dist ? dist + ' m' : WORDS.exit, 40, 170); g.fillText(dist ? dist + ' m' : WORDS.exit, 22, 40); pane(206, 0, w - 206, 76);
  if (ref) { font(ref, 46, 120); g.textAlign = 'right'; g.fillText(ref, w - 26, 41); g.textAlign = 'left'; } g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(240, 62); g.lineTo(240, 14); g.moveTo(262, 62); g.lineTo(262, 40); g.lineTo(296, 16); g.stroke();
  pane(0, 82, w, h - 82); lines.forEach((t, i) => { font(t, 58, w - 150); g.fillText(t, 26, 82 + 44 + i * 74); });
  g.save(); g.translate(w - 58, 82 + (h - 82) / 2); g.rotate(Math.PI * .75); g.beginPath(); g.moveTo(0, -34); g.lineTo(26, 0); g.lineTo(9, 0); g.lineTo(9, 34); g.lineTo(-9, 34); g.lineTo(-9, 0); g.lineTo(-26, 0); g.fill(); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [t, h / w];
}
let goods = null;
const wares = () => goods ??= {
  mast: merge([rod([0, 0, 0], [0, 10.4, 0], .11, '#c9ccca', .06), rod([0, 10.2, 0], [0, 10.7, 2.1], .05, '#c9ccca'), box(.34, .12, .8, 0, 10.72, 2.35, '#d7d9d6')]),
  bulb: new THREE.BoxGeometry(.26, .03, .6).translate(0, 10.64, 2.35), strip: new THREE.BoxGeometry(.22, .1, 1.5).translate(0, -.12, 0),
  // the median of the Ronda Litoral: a taller mast with an arm over either carriageway, yellow lights on the walls, round pillars under the roofs
  twin: merge([rod([0, 0, 0], [0, 12, 0], .13, '#dcdedb', .08), ...[-1, 1].flatMap(s => [rod([0, 11.7, 0], [0, 12.1, s * 2], .05, '#dcdedb'), box(.3, .1, .8, 0, 12.1, s * 2.3, '#3b4044')])]),
  twinBulb: merge([-1, 1].map(s => box(.24, .03, .6, 0, 12.03, s * 2.3))), bar: new THREE.CylinderGeometry(.11, .11, 1.15, 8),
  column: new THREE.CylinderGeometry(.42, .42, 1, 18).translate(0, .5, 0), capital: new THREE.CylinderGeometry(.85, .42, .6, 18).translate(0, -.3, 0),
};
/** Round pillars with a capital, where there is a roof for them to carry. */
function pillars(t, road, deck, K, G) {
  const tall = (road.columns ?? []).map(([x, z, y]) => [x * CM, y * CM, z * CM, deck.ceiling(x * CM, z * CM, y * CM)]).filter(r => r[3] < Infinity);
  t.many([G.column, K.pillar, { far: 300 }], tall.map(([x, y, z, top]) => [x, y, z, 0, [1, top - y, 1]])); t.many([G.capital, K.pillar, { far: 300 }], tall.map(([x, , z, top]) => [x, top, z, 0, 1]));
}
/** Draws the roads of a tile. `bulb` is the glowing glass that all the city's lamps share. */
export function* layRoads(t, road, deck, bulb) {
  kit ??= materials(); const K = kit, { v, s, w = [], p = [], c = [], h = [] } = road, own = (m, mat, cast) => { if (!m.i.length) return; const o = mesh(m, mat); o.receiveShadow = true; o.castShadow = !!cast; t.own(o); };
  // surfaces: the road itself, and whatever hangs over or under it
  const top = quadMesh(), lid = quadMesh(), n = v.length / 3; for (let i = 0; i < n; i++) { top.p.push(v[i * 3] * CM, v[i * 3 + 2] * CM, v[i * 3 + 1] * CM); top.n.push(0, 0, 0); top.s.push(i < c.length ? h[i] * .01 : 1, 1, 0); }
  const plain = road.plain ?? 0, strip = new Set(s.m ?? []), twin = new Map();
  for (const [k, l] of Object.entries(s)) for (let i = 0; i < l.length; i += 3) {
    let q = [l[i], l[i + 1], l[i + 2]]; if (k === 'm') q = q.map(a => twin.get(a) ?? (twin.set(a, top.p.length / 3), top.p.push(...top.p.slice(a * 3, a * 3 + 3)), top.n.push(0, 0, 0), top.s.push(1, 1, 1), twin.get(a)));
    top.i.push(q[0], q[2], q[1]);
  } strip.clear();
  // edges of kind 5 are where a street goes on at the same height
  { const joint = new Set(w.filter(e => e[0] === 5).flatMap(e => [e[1] + ',' + e[2], e[3] + ',' + e[4]])); for (let i = 0; i < n; i++) if (joint.has(v[i * 3] + ',' + v[i * 3 + 1])) top.s[i * 3 + 2] = .4; }
  { const P = top.p, M = top.n; for (let i = 0; i < top.i.length; i += 3) { const [a, b, d] = [top.i[i] * 3, top.i[i + 1] * 3, top.i[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], x = P[d] - P[a], y = P[d + 1] - P[a + 1], z = P[d + 2] - P[a + 2], N = [uy * z - uz * y, uz * x - ux * z, ux * y - uy * x]; for (const q of [a, b, d]) for (let e = 0; e < 3; e++) M[q + e] += N[e]; } for (let i = 0; i < M.length; i += 3) { const l = Math.hypot(M[i], M[i + 1], M[i + 2]) || 1; for (let e = 0; e < 3; e++) M[i + e] /= l; } }
  own(top, t.lit(K.road)); yield;
  const slab = (l, y, d) => { const at = new Map(), id = a => at.get(a) ?? (at.set(a, lid.p.length / 3), lid.p.push(v[a * 3] * CM, y(a), v[a * 3 + 1] * CM), lid.n.push(0, -1, 0), lid.s.push(d(a), .8, 1), lid.u.push(v[a * 3] * CM, 3 + v[a * 3 + 1] * CM), at.get(a)); for (let i = 0; i < (l?.length ?? 0); i += 3) lid.i.push(id(l[i]), id(l[i + 1]), id(l[i + 2])); };
  slab(s.t, a => c[a] * CM, a => h[a] * .01); slab(s.b, a => v[a * 3 + 2] * CM - 1.12, () => 1); own(lid, K.wall, true); yield;
  // edges. Walking from a to b, the road is on the left hand and the outside on the right (nx, nz)
  const W = quadMesh(), S = quadMesh(), O = [1, 1, 0], F = [1, 1, 1]; let run = 0, was = null;
  const bar = (a, b, y0, y1, h, sh) => face(S, [a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], y1 + h, b[1]], [a[0], y0 + h, a[1]], sh), post = (a, y, h, dx, dz, sh) => face(S, [a[0] - dx * .05, y, a[1] - dz * .05], [a[0] + dx * .05, y, a[1] + dz * .05], [a[0] + dx * .05, y + h, a[1] + dz * .05], [a[0] - dx * .05, y + h, a[1] - dz * .05], sh);
  const kerbed = (a, b, y0, y1, up, thick, nx, nz, F = [1, 1, 1]) => { const A = [a[0] + nx * thick, a[1] + nz * thick], B = [b[0] + nx * thick, b[1] + nz * thick], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    face(W, [b[0], y1, b[1]], [a[0], y0, a[1]], [a[0], y0 + up, a[1]], [b[0], y1 + up, b[1]], F, run + l, run, [2, 2], [2 + up, 2 + up]); face(W, [A[0], y0 - .3, A[1]], [B[0], y1 - .3, B[1]], [B[0], y1 + up, B[1]], [A[0], y0 + up, A[1]], F, run, run + l, [2, 2], [2.3 + up, 2.3 + up]); face(W, [b[0], y1 + up, b[1]], [a[0], y0 + up, a[1]], [A[0], y0 + up, A[1]], [B[0], y1 + up, B[1]], F, run + l, run, [3, 3], [3.3, 3.3]); if (F[2] > 1) for (const [p, P, y] of [[a, A, y0], [b, B, y1]]) face(W, [p[0], y - .3, p[1]], [P[0], y - .3, P[1]], [P[0], y + up, P[1]], [p[0], y + up, p[1]], F, 0, thick, [2, 2], [3, 3]); };
  let done = 0; for (const [kind, x0, z0, x1, z1, l0, l1, h0, h1] of w) {
    if (++done % 400 === 0) yield; const a = [x0 * CM, z0 * CM], b = [x1 * CM, z1 * CM], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .02) continue; if (was?.[0] !== x0 || was[1] !== z0) run = Math.abs(a[0] * .7 + a[1]) % 2.52; was = [x1, z1];
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = dz, nz = -dx, y0 = l0 * CM, y1 = l1 * CM, Y0 = h0 * CM, Y1 = h1 * CM, side = (s, sm = plain) => { const q = (x, z, y) => { let k = 1, d = 9; if (s) deck.each(x - nx * .15, z - nz * .15, (h, kd, f) => { if (Math.abs(h - y) < d) { d = Math.abs(h - y); k = f; } }); return k; }, e = s ? q(...a, y0) : 1, f = s ? q(...b, y1) : 1; return [[e, 1, sm], [f, 1, sm], [f, .8, sm], [e, .8, sm]]; };
    const wallFace = (sh, r = 0) => face(W, [a[0], y0, a[1]], [b[0], y1, b[1]], [b[0], Y1, b[1]], [a[0], Y0, a[1]], sh, run, run + l, [r, r], [r + Y0 - y0, r + Y1 - y1]);
    if (kind === 3) wallFace(side(true));
    else if (kind === 4 || kind === 0) {
      wallFace(kind === 4 || plain ? F : O);
      if (kind === 4 || (Y0 + Y1 - y0 - y1) / 2 > 1.4) { kerbed(a, b, Y0, Y1, .42, .34, nx, nz); const c0 = [a[0] + nx * .17, a[1] + nz * .17], c1 = [b[0] + nx * .17, b[1] + nz * .17]; for (const [q, h] of plain ? [[.72, .13]] : [[.62, .045], [.82, .045], [1.02, .045]]) bar(c0, c1, Y0 + q, Y1 + q, h, O); for (let e = 1.2; e < l; e += 2.4) { const f = e / l; post(mix(c0, c1, f), Y0 + (Y1 - Y0) * f + .4, .68, dx, dz, O); } }
      else kerbed(a, b, Y0, Y1, .5, .3, nx, nz);
    } else if (kind === 1) { wallFace(F); const c0 = [a[0] - nx * .22, a[1] - nz * .22], c1 = [b[0] - nx * .22, b[1] - nz * .22]; bar(c0, c1, Y0 + .44, Y1 + .44, .13, O); bar(c0, c1, Y0 + .61, Y1 + .61, .13, O); for (let e = Math.min(1, l / 2); e < l; e += 4) { const f = e / l; post([c0[0] + (c1[0] - c0[0]) * f + nx * .06, c0[1] + (c1[1] - c0[1]) * f + nz * .06], Y0 + (Y1 - Y0) * f, .74, dx, dz, O); } }
    else if (kind === 2 || kind === 10) { const pale = kind === 10 ? [1, 1, 2] : F; wallFace(pale); kerbed(a, b, Y0 - .02, Y1 - .02, .82, .26, nx, nz, pale); const c0 = [a[0] + nx * .13, a[1] + nz * .13], c1 = [b[0] + nx * .13, b[1] + nz * .13]; bar(c0, c1, Y0 + 1.02, Y1 + 1.02, .06, O); for (let e = 1.2; e < l; e += 2.4) { const f = e / l; post(mix(c0, c1, f), Y0 + (Y1 - Y0) * f + .8, .25, dx, dz, O); } }
    else if (kind === 7) { const sh = side(true, 1); for (const m of [-1, 1]) { const P = (q, o, y) => [q[0] + nx * o * m, y, q[1] + nz * o * m]; face(W, P(a, .3, Y0 - .05), P(b, .3, Y1 - .05), P(b, .17, Y1 + .32), P(a, .17, Y0 + .32), sh, run, run + l, [0, 0], [.4, .4]); face(W, P(a, .17, Y0 + .32), P(b, .17, Y1 + .32), P(b, .1, Y1 + .86), P(a, .1, Y0 + .86), sh, run, run + l, [.4, .4], [1, 1]); } face(W, [a[0] - nx * .1, Y0 + .86, a[1] - nz * .1], [b[0] - nx * .1, Y1 + .86, b[1] - nz * .1], [b[0] + nx * .1, Y1 + .86, b[1] + nz * .1], [a[0] + nx * .1, Y0 + .86, a[1] + nz * .1], sh, run, run + l, [1, 1], [1.2, 1.2]); }
    else wallFace(F);
    run += l;
    const q = stop(kind, a, b, y0, y1, Y0, Y1); if (q) { q[0] += t.ox; q[1] += t.oz; q[2] += t.ox; q[3] += t.oz; t.solid.push(q); }
  }
  own(W, K.wall, true); own(S, K.steel); yield;
  // paint
  const P = quadMesh(), light = (x, z, y) => { let k = 1; deck.each(x, z, (h, kd, f) => { if (Math.abs(h - y) < .6) k = f; }); return k; };
  for (const [kind, from, ...q] of p) {
    const wd = [.075, .06, .15][kind], on = [0, 3.5, 1][kind], all = [0, 9, 2][kind]; let d = from * CM;
    for (let i = 0; i + 5 < q.length; i += 3) { const a = [q[i] * CM, q[i + 1] * CM, q[i + 2] * CM], b = [q[i + 3] * CM, q[i + 4] * CM, q[i + 5] * CM], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const nx = -(b[1] - a[1]) / l * wd, nz = (b[0] - a[0]) / l * wd, sa = light(...a), sb = light(...b);
      const put = (e, f) => { const m = k => [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k + .025, a[1] + (b[1] - a[1]) * k], A = m(e), B = m(f), u = sa + (sb - sa) * e, w = sa + (sb - sa) * f; face(P, [A[0] + nx, A[1], A[2] + nz], [B[0] + nx, B[1], B[2] + nz], [B[0] - nx, B[1], B[2] - nz], [A[0] - nx, A[1], A[2] - nz], [[u, 1, 0], [w, 1, 0], [w, 1, 0], [u, 1, 0]]); };
      if (!kind) put(0, 1); else for (let k = Math.floor(d / all) * all; k < d + l; k += all) { const e = Math.max(0, k - d) / l, f = Math.min(l, k + on - d) / l; if (f > e) put(e, f); } d += l; }
  } for (let i = 1; i < P.n.length; i += 3) { P.n[i - 1] = 0; P.n[i] = 1; P.n[i + 1] = 0; } P.u = []; own(P, K.paint); yield;
  // lamps, light strips under the roofs, and legs
  const G = wares(), spot = ([x, z, y, a = 0]) => [x * CM, y * CM, z * CM, a, 1], masts = [[], []]; for (const l of road.lamps ?? []) masts[l[4] === 2 ? 1 : 0].push(spot(l));
  for (const [i, mast, glass] of [[0, G.mast, G.bulb], [1, G.twin, G.twinBulb]]) { t.many([mast, K.lamp, { far: 420 }], masts[i]); t.many([glass, bulb, { far: 420, shadow: false }], masts[i]); }
  t.many([G.bar, K.amber, { far: 420, shadow: false }], (road.bars ?? []).map(spot)); pillars(t, road, deck, K, G);
  t.many([G.strip, K.glow, { far: 260, shadow: false }], (road.lights ?? []).map(([x, z, y, a]) => [x * CM, y * CM, z * CM, a, 1])); yield;
  if (road.pillars) { const L = quadMesh(); for (const [x, z, y0, y1, a, w] of road.pillars) { const X = x * CM, Z = z * CM, c = Math.cos(a), s = Math.sin(a), hw = w * CM / 2, box4 = (u, v, lo, hi) => { const q = [[-u, -v], [u, -v], [u, v], [-u, v]].map(([m, k]) => [X + m * c - k * s, Z + m * s + k * c]); q.forEach((e, i) => { const f = q[(i + 1) % 4], l = Math.hypot(f[0] - e[0], f[1] - e[1]); face(L, [e[0], lo, e[1]], [f[0], lo, f[1]], [f[0], hi, f[1]], [e[0], hi, e[1]], F, 0, l, [0, 0], [hi - lo, hi - lo]); }); return q; };
    const lo = y0 * CM, hi = y1 * CM; box4(Math.min(1.5, hw * .45), .5, lo, hi - .8); box4(hw * .92, .65, hi - .9, hi); const q = box4(Math.min(1.5, hw * .45), .5, lo, lo + .01); q.forEach((e, i) => { const f = q[(i + 1) % 4], g = [e[0] + t.ox, e[1] + t.oz, f[0] + t.ox, f[1] + t.oz]; g.lo = lo; g.hi = hi - 1; t.solid.push(g); }); } own(L, K.wall, true); }
  for (const [x, z, y, a, ref, lines, dist] of road.signs ?? []) {
    const [map, r] = board(ref, lines, dist), g = new THREE.Group(), wide = 4.6, high = wide * r, arm = new THREE.Mesh(merge([rod([0, -.5, 0], [0, 6.1 + high, 0], .17, '#8f9698', .13), rod([0, 6 + high * .7, 0], [-5.6, 6 + high * .7, 0], .09, '#8f9698'), rod([0, 6 + high * .3, 0], [-5.6, 6 + high * .3, 0], .09, '#8f9698')]), K.lamp);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).translate(-3.2, 5.7 + high / 2, .13), new THREE.MeshStandardMaterial({ map, roughness: .5, emissive: '#fff', emissiveMap: map, emissiveIntensity: .16 })), back = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).rotateY(Math.PI).translate(-3.2, 5.7 + high / 2, .1), K.lamp); back.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(.55), 3));
    arm.castShadow = pane.castShadow = true; g.add(arm, pane, back); g.position.set(x * CM, y * CM, z * CM); g.rotation.y = -a; g.updateMatrixWorld(true); for (const o of [...g.children]) { o.applyMatrix4(g.matrix); if (o === pane) o.userData.landmark = o.userData.once = true; t.own(o); }
  } yield;
}

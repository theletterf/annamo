import { THREE, REACH, SPARE, canvas, late, merge, rod } from '../shared/util.js';
import { later, oneColor } from '../shared/later.js';
import { night } from '../render/night.js';
import FACES from './signFaces.json';
import { SHEET, placeSigns } from './signPlaces.js';
import { bySquare } from '../shared/lists.js';
/* Traffic signs from the city's inventory, each at its real spot (tools/passes/signs.py). All the usual faces come from one sheet (tools/assets/sign_sheet.mjs), and the posts stand bare until it is here;
   plates with a street's name and numbers and the blades of the pedestrian signposts are painted into a small sheet of the square. */
const quad = new THREE.PlaneGeometry(1, 1);
let ads = null, common = null;
/** A thin plate cut out by the picture's own outline, grey behind, and a little brighter than its surroundings by night as reflecting signs are. */
export function plates(map, lightbox = false) {
  map.colorSpace = THREE.SRGBColorSpace; map.premultiplyAlpha = true; map.anisotropy = 8; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .5, side: lightbox ? THREE.FrontSide : THREE.DoubleSide, roughness: .48, metalness: .05 });
  m.onBeforeCompile = q => {
    q.uniforms.uNight = night; q.vertexShader = 'attribute vec4 cell;\n' + q.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=mix(cell.xy,cell.zw,uv);');
    q.fragmentShader = 'uniform float uNight;\n' + q.fragmentShader.replace('#include <map_fragment>', `
      vec4 face=texture2D(map,vMapUv); if(face.a<.5) discard;
      face.rgb/=pow(face.a,2.2); diffuseColor.rgb=gl_FrontFacing ? face.rgb : vec3(.33,.345,.35);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if(gl_FrontFacing) totalEmissiveRadiance+=diffuseColor.rgb*(.02+${lightbox ? .68 : .2}*uNight);`);
  };
  m.customProgramCacheKey = () => lightbox ? 'shelter-lightbox' : 'roadsigns'; return m;
}
/** What a plate of the square says: `N#C. Rocafort#156/179#r` or `W#Catedral`. Returns [width, height] in metres and paints it at x, y with `k` pixels a metre. */
function paint(g, s, x, y, k, left) {
  const [kind, name, numbers, way] = s.split('#'), walk = kind === 'W', w = walk ? .95 : .92, h = walk ? .15 : .3, W = w * k, H = h * k, font = (b, px) => `${b} ${px}px Arial, Helvetica, sans-serif`;
  const say = (t, cx, cy, px, max, col, b = 700) => { g.font = font(b, px); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, cx, cy, max); };
  const arrow = (x0, x1, cy, t, col) => { const d = Math.sign(x1 - x0); g.strokeStyle = g.fillStyle = col; g.lineWidth = t; g.beginPath(); g.moveTo(x0, cy); g.lineTo(x1 - d * t * 2, cy); g.stroke(); g.beginPath(); g.moveTo(x1, cy); g.lineTo(x1 - d * t * 2.4, cy - t * 1.6); g.lineTo(x1 - d * t * 2.4, cy + t * 1.6); g.fill(); };
  g.save(); g.translate(x, y);
  if (walk) {
    const e = H * .45; g.fillStyle = '#5a3d2b'; g.beginPath(); if (left) { g.moveTo(W, 0); g.lineTo(e, 0); g.lineTo(0, H / 2); g.lineTo(e, H); g.lineTo(W, H); } else { g.moveTo(0, 0); g.lineTo(W - e, 0); g.lineTo(W, H / 2); g.lineTo(W - e, H); g.lineTo(0, H); } g.fill();
    const c = left ? H * .95 : W - H * .95; g.fillStyle = '#f4f3ee'; g.beginPath(); g.arc(c, H / 2, H * .32, 0, 7); g.fill(); arrow(c + (left ? 1 : -1) * H * .2, c - (left ? 1 : -1) * H * .22, H / 2, H * .09, '#5a3d2b'); say(name, left ? W * .56 : W * .44, H * .53, H * .5, W * .7, '#f4f3ee');
  } else {
    g.fillStyle = '#aeb4b6'; g.beginPath(); g.roundRect(0, 0, W, H, H * .07); g.fill(); g.fillStyle = '#f5f6f5'; g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, H * .06); g.fill(); g.fillStyle = '#2c3f5e'; g.beginPath(); g.roundRect(1, 1, W - 2, H * .5, [H * .06, H * .06, 0, 0]); g.fill();
    say(name, W / 2, H * .27, H * .34, W * .9, '#f5f6f5'); const m = way === 'r' ? W * .4 : way === 'l' ? W * .6 : W / 2; say(numbers, m, H * .76, H * .3, W * .6, '#1b1e22'); if (way === 'r' || way === 'lr') arrow(W * .76, W * .94, H * .75, H * .07, '#1b1e22'); if (way === 'l' || way === 'lr') arrow(W * .24, W * .06, H * .75, H * .07, '#1b1e22');
  }
  g.restore(); return [w, h];
}
function own(texts) {
  if (!texts.length) return null;
  const k = 272, col = 262, cells = []; let x = 2, y = [2, 2]; const list = texts.flatMap(s => s[0] === 'W' ? [[s, false], [s, true]] : [[s, false]]), high = s => Math.ceil((s[0] === 'W' ? .15 : .3) * k) + 5;
  const at = list.map(([s]) => { const c = y[0] <= y[1] ? 0 : 1, r = [2 + c * col, y[c]]; y[c] += high(s); return r; }), w = 2 * col + 2, h = Math.max(...y) + 2, c = canvas(w, h), g = c.getContext('2d'); let n = 0;
  for (const s of texts) { const sides = []; for (const left of s[0] === 'W' ? [false, true] : [false]) { const [X, Y] = at[n++], [a, b] = paint(g, s, X, Y, k, left); sides.push([a, b, X / w, 1 - (Y + b * k) / h, (X + a * k) / w, 1 - Y / h]); } cells.push(sides); }
  return { cells, map: new THREE.CanvasTexture(c) };
}
/** Lets go of what hang() made; the shape they share stays. */
export function forget(geos) {
  for (const g of geos) {
    for (const a of ['position', 'normal', 'uv']) g.deleteAttribute(a);
    g.setIndex(null);
    g.dispose();
  }
}
/** Signs in cells of 100 m, seen from `far`. */
export function hang(t, mat, rows, far, shadow) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), plain = quad;
  const list = [...bySquare(rows, 100).values()].map(l => {
    const g = new THREE.BufferGeometry(); g.setIndex(plain.index); for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, plain.attributes[a]);
    const cell = new Float32Array(l.length * 4), m = new THREE.InstancedMesh(g, mat, l.length); l.forEach(([x, y, z, yaw, w, h, ...c], i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), new THREE.Vector3(w, h, 1))); cell.set(c, i * 4); });
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 4)); m.computeBoundingSphere(); m.castShadow = false; m.receiveShadow = shadow; m.matrixAutoUpdate = false; m.visible = false; t.group.add(m); m.matrixWorldNeedsUpdate = true; const s = m.boundingSphere; return [m, s.center.x, s.center.z, s.radius];
  });
  t.ups.push((x, z) => { for (const [m, a, b, r] of list) m.visible = Math.hypot(x - a, z - b) - r < far * REACH.k; }); return list.map(([m]) => m.geometry);
}
export function* hangRoadSigns(t, hi) {
  const { signs, plates: texts } = t.W; if (!signs?.length && !t.adFaces?.length) return; t.W.signs = t.W.plates = null;
  if (!common) {
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35 });
    common = { pole: [rod([0, 0, 0], [0, 1, 0], .03, '#9da2a3', .03, 8), metal, { far: 170, cell: 100 }], arm: [merge([-.1, .1].map(y => rod([-.42, y, 0], [.42, y, 0], .012, '#868b8c'))), metal, { far: 80, cell: 100, shadow: false }], mat: plates(later('./signs.webp', oneColor(0, 0, 0, 0), 1, false, SPARE ? SHEET / 2 : 0)) };
  }
  const mine = own(texts ?? []); mine?.cells.forEach((c, i) => { c.way = { l: -1, r: 1 }[texts[i].split('#')[3]] ?? 0; }); yield;
  const { usual, named, poles, arms } = placeSigns(signs ?? [], (x, z) => t.height(x, z), FACES, mine?.cells); t.many(common.pole, poles); t.many(common.arm, arms); yield;
  const geos = [], shut = [];
  if (t.adFaces?.length) {
    ads ??= plates(late('shelterAds', oneColor(205, 205, 200)), true);
    geos.push(...hang(t, ads, t.adFaces, 120, hi));
    t.adFaces = null;
  }
  geos.push(...hang(t, common.mat, usual, 135, hi)); yield;
  if (mine && named.length) { const mat = plates(mine.map); geos.push(...hang(t, mat, named, 110, hi)); shut.push(() => { mat.dispose(); mine.map.dispose(); }); }
  t.dropSigns = () => { forget(geos); shut.forEach(f => f()); t.dropSigns = null; };
}

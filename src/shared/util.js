import { indexProp } from './propGeometry.js';
import { cullInstances } from './visibility.js';
import * as THREE from 'three';
import { later } from './later.js';
export {tint,shapeFrom,traced,box,rod,ball,merge} from './propGeometry.js';
export { THREE };
import { hash, pick } from './hash.js';
export { hash, pick } from './hash.js';
export { clamp, lerp } from './numbers.js';
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
import { DETAIL, LEAN, MOBILE } from './detail.js';
import { bySquare } from './lists.js';
export const PHONE = matchMedia('(pointer: coarse)').matches;
/** A phone whose player chose less detail: smaller pictures on walls, signs, clothes and in rooms. */
export const SPARE = DETAIL === 'mobile' || (PHONE && DETAIL === 'low');
export const REACH = { k: 1, light: false, fullWebGL: false, hide: false }; // hide: leave out what houses hide, see behind.js
/** With less detail, small and moving things stay out of the street's own reflections: at 64 dots a side nobody can tell. */
export const SMALL = 1;
export const aside = o => { if (REACH.light) o.layers.set(SMALL); return o; };
/** Up to here (metres) small things throw a shadow with less detail. */
const SHADE = MOBILE ? 18 : 45;
/** A mesh of many copies, split into squares so that far ones can be left out. rows: [x, y, z, yaw, scale, color?]. They go on `shelf`
    (shelf.js), which wants to settle after the function that comes back has picked what is near. */
export function scatter(shelf, geo, mat, rows, { cell = 200, far = 300, shadow = true, lod = null, under = 0 } = {}) {
  if (!rows.length) return () => {};
  // Smaller squares leave out more of what is behind the rider or outside the shadows, for a few more draw calls.
  // Where a coarser shape takes over, the size of the square also decides how near, so those stay.
  if (MOBILE && !lod) cell /= 2;
  if (REACH.fullWebGL) {
    indexProp(geo);
    if (lod) indexProp(lod.geo);
  }
  geo.boundingSphere ?? geo.computeBoundingSphere(); const small = REACH.light && geo.boundingSphere.radius < 1.4;
  const slight = small || MOBILE && geo.boundingSphere.radius < 5 && !mat.alphaTest; // lamps and benches do not show in small reflections, trees do
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), out = [];
  for (const l of bySquare(rows, cell).values()) {
    const make = g => {
      const m = new THREE.InstancedMesh(g, mat, l.length);
      l.forEach((r, i) => {
        const s = r[4] ?? 1; M.compose(new THREE.Vector3(r[0], r[1], r[2]), Q.setFromAxisAngle(Y, r[3] || 0), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M);
        if (r[5] !== undefined) m.setColorAt(i, C.set(r[5]));
      });
      m.computeBoundingSphere();
      if (REACH.fullWebGL && l.length > 1) cullInstances(m, mat.sway ? 3 : 1, true);
      m.castShadow = shadow; if (mat.shade) m.customDepthMaterial = mat.shade; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; if (slight) aside(m); shelf.add(m); return m;
    };
    const near = make(geo), c = near.boundingSphere;
    out.push({ near, low: lod ? make(lod.geo) : null, y: c.center.y, x: c.center.x, z: c.center.z, r: c.radius });
  }
  /* `under`: what lies on roofs is drawn only this far for an eye below it, which sees little past the parapets. */
  return (x, z, y) => { for (const c of out) { const d = Math.hypot(x - c.x, z - c.z) - c.r, n = d < (under && y < c.y - 3 ? under : far) * REACH.k; shelf.show(c.near, n); if (small && shadow) c.near.castShadow = d < SHADE; if (c.low) shelf.show(c.low, !n && d < (lod.far ?? 1e9)); } };
}

/** The scanned surfaces that everything is built with. */
export const IMG = {};
const nameOf = k => k.slice(k.lastIndexOf('/') + 1, -5), shared = k => /^(\.|\/src)\/tex\//.test(k); // the city's folder makes Vite write every path from the root
const all = Object.entries(import.meta.glob(['../tex/*.webp', '#city/tex/*.webp'], { eager: true, query: '?url', import: 'default' }));
// A picture in the city's own tex/ takes the place of the shared one with its name.
const small = Object.fromEntries(Object.entries(import.meta.glob(['../tex/small/*.webp', '#city/tex/small/*.webp'], { eager: true, query: '?url', import: 'default' })).map(([k, u]) => [k.replace('/small/', '/'), u]));
/** Half the size: on every phone what it would shrink anyway, the pieces of the house fronts, and the rest where the start has to be lean. */
const fit = (k, u) => LEAN || SPARE && nameOf(k) === 'parts' ? small[k] ?? u : u;
const urls = all.filter(([k]) => !shared(k) || !all.some(([o]) => !shared(o) && nameOf(o) === nameOf(k))).map(([k, u]) => [k, fit(k, u)]);
/** Relief and the like is not waited for: `late` brings it once something asks for it (later.js). The plaster's is: the house fronts have
    it in one picture with the grain (plasterBoth in textures.js). */
const LATE = /(?<!plaster)(_n\d?|road_h|shelterAds\d?)$/, prompt = urls.filter(([k]) => !LATE.test(nameOf(k))), links = new Map(urls.map(([k, u]) => [nameOf(k), u]));
export const late = (n, stand, order = 2) => later(links.get(n), stand, order);
export const loadImages = tick => Promise.all(prompt.map(([k, u]) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[nameOf(k)] = i; tick?.(); ok(); }; i.onerror = () => no(Error('missing ' + k)); i.src = u; })));
export const NIMG = prompt.length;

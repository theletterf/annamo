import { THREE, hash, canvas, tint, merge as joined } from '../../../../src/shared/util.js';
import { tex, reliefOf } from '../../../../src/buildings/textures.js';
import { weathered } from '../../../../src/landmarks/weathering.js';
/* What the basilica is built with. Every part is painted one color and dropped into a bucket; at the end each bucket is one mesh,
   with its picture laid on from the side each face looks to, so that courses of stone run level all round the building. */
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- pictures
/** Blocks of sandstone in courses: close to white, so that each part keeps its own color. */
function ashlar() {
  const c = canvas(1024), g = c.getContext('2d'), rows = 12, h = 1024 / rows;
  g.fillStyle = '#8d877c'; g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < rows; j++) for (let x = -hash(j, 9) * 140, i = 0; x < 1024; i++) {
    const w = 90 + hash(j, i) * 110, l = 80 + hash(j, i, 2) * 17, s = () => { g.fillStyle = `hsl(${32 + hash(j, i, 3) * 14},${10 + hash(j, i, 4) * 16}%,${l}%)`; };
    for (const o of [0, 1024]) { s(); g.fillRect(x + o + 3, j * h + 3, Math.min(w, 1024 - hash(j, 9) * 140 - x) - 5, h - 5); }
    x += w;
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${hash(i) < .5 ? '255,250,235' : '80,62,40'},.16)`; g.fillRect(hash(i, 1) * 1024, hash(i, 2) * 1024, 2 + hash(i, 3) * 6, 2 + hash(i, 4) * 4); }
  return c;
}
/** Weathered carved rock: pits and short downward runs. */
function rock() {
  const c = canvas(512), g = c.getContext('2d'); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = hash(i, 1) * 512, y = hash(i, 2) * 512, r = 2 + hash(i, 3) ** 2 * 11;
    g.fillStyle = `rgba(${hash(i, 4) < .5 ? '255,250,240' : '70,55,38'},${.14 + hash(i, 5) * .18})`;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + ox, y + oy, r * .6, r * 1.4, 0, 0, 7); g.fill(); }
  }
  return c;
}
/** Broken glazed tile, as on the pinnacles. */
function trencadis() {
  const c = canvas(512), g = c.getContext('2d'), n = 14, u = 512 / n; g.fillStyle = '#8a857c'; g.fillRect(0, 0, 512, 512);
  const P = (x, y) => [x * u + (hash((x + n) % n, (y + n) % n, 1) - .5) * u * .8, y * u + (hash((x + n) % n, (y + n) % n, 2) - .5) * u * .8];
  for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
    const q = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], l = 82 + hash((x + n) % n, (y + n) % n, 3) * 18;
    g.fillStyle = `hsl(45,12%,${l}%)`; g.strokeStyle = '#8a857c'; g.lineWidth = 3; g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fill(); g.stroke();
  }
  return c;
}
/** Leaded stained glass, from the cool greens and blues of the east to the reds of the west. */
function leaded() {
  const c = canvas(256, 512), g = c.getContext('2d'); g.fillStyle = '#15181c'; g.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = `hsl(${[210, 190, 160, 45, 20, 225][(hash(x, y) * 6) | 0]},${35 + hash(x, y, 1) * 30}%,${18 + hash(x, y, 2) * 30}%)`;
    g.beginPath(); g.ellipse(x * 32 + 16 + (y % 2) * 8, y * 32 + 16, 13, 14, 0, 0, 7); g.fill();
  }
  return c;
}
/** Words in raised letters, on their own band or ribbon. */
const words_ = new Map();
export function lettering(words, { w = 1024, h = 128, back = null, ink = '#f6f0df', upright = false } = {}) {
  const key = [words, w, h, back, ink, upright].join();
  if (!words_.has(key)) words_.set(key, draw(words, w, h, back, ink, upright));
  return words_.get(key);
}
function draw(words, w, h, back, ink, upright) {
  const c = canvas(w, h), g = c.getContext('2d'); if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (upright) { g.font = `bold ${w * .8}px serif`; [...words].forEach((l, i) => g.fillText(l, w / 2, (i + .5) * h / words.length)); }
  else { g.font = `bold ${h * .72}px serif`; g.fillText(words, w / 2, h / 2, w * .96); }
  return c;
}

export function materials() {
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, ...o });
  const stoneArt = ashlar(), rockArt = rock(), tileArt = trencadis(), glassArt = leaded();
  const faced = (art, k, o) => std({ map: tex(art), normalMap: tex(reliefOf(art, k), { srgb: false }), ...o });
  // The stone has its courses painted and carved already; weather adds only streaks, soot and uneven tones.
  return {
    stone: weathered(faced(stoneArt, 3.2, { normalScale: new THREE.Vector2(1.2, 1.2) }), { amount: .8 }),
    rock: weathered(faced(rockArt, 2.4, {}), { amount: 1 }),
    plain: std({ roughness: .8 }),
    mosaic: faced(tileArt, 2, { roughness: .24 }),
    white: std({ roughness: .3, flatShading: true }),
    gold: std({ roughness: .28, metalness: .75 }),
    dark: std({ roughness: 1 }),
    glass: std({ map: tex(glassArt), roughness: .15, metalness: .2, emissiveMap: tex(glassArt), emissive: '#ffffff', emissiveIntensity: 0 }),
  };
}
/** Meters of wall that one picture covers. */
const SPAN = { stone: 5.4, rock: 3.2, mosaic: 2.6, glass: 3.6 };

export function makeKit() {
  const buckets = new Map(), signs = new Map(), stack = [new THREE.Matrix4()];
  const top = () => stack[stack.length - 1];
  const K = {
    /** Adds a part. `fine`: small things that are left out far away. */
    add(mat, g, color = '#fff', fine = false) {
      g = tint(g, color); g.applyMatrix4(top()); if (!g.attributes.normal) g.computeVertexNormals();
      const key = mat + (fine ? '+' : '');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(g);
    },
    /** Builds what `fn` adds in a space of its own: moved, turned about the upright axis. */
    at(x, y, z, yaw, fn) { stack.push(top().clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(yaw))); fn(); stack.pop(); },
    /** A flat sign with words on it, facing its own +z. */
    sign(art, w, h, x, y, z, yaw = 0, tilt = 0) {
      const g = new THREE.PlaneGeometry(w, h); g.rotateZ(tilt).rotateY(yaw).translate(x, y, z).applyMatrix4(top()); if (!signs.has(art)) signs.set(art, []); signs.get(art).push(g);
    },
    finish(M) {
      const near = new THREE.Group(), all = new THREE.Group();
      for (const [key, parts] of buckets) {
        const name = key.replace('+', ''), g = merge(parts), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, s = SPAN[name];
        if (s) {
          const uv = new Float32Array(p.count * 2);
          for (let i = 0; i < p.count; i += 3) {
            const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
            for (let k = i; k < i + 3; k++) { uv[k * 2] = (ay > ax && ay > az ? p.getX(k) : ax > az ? p.getZ(k) : p.getX(k)) / s; uv[k * 2 + 1] = (ay > ax && ay > az ? p.getZ(k) : p.getY(k)) / s; }
          }
          g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        }
        // What looks down is in its own shade, and stone darkens in streaks down the building.
        if (name !== 'glass' && name !== 'dark') for (let i = 0; i < c.count; i++) {
          const k = (1 + Math.min(0, n.getY(i)) * .3) * (.93 + .14 * hash(Math.round(p.getX(i) / 1.7), Math.round(p.getY(i) / 6), Math.round(p.getZ(i) / 1.7)));
          c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
        }
        const o = new THREE.Mesh(g, M[name]); o.castShadow = !key.endsWith('+') && name !== 'glass'; o.receiveShadow = true; (key.endsWith('+') ? near : all).add(o);
      }
      for (const [art, parts] of signs) {
        const o = new THREE.Mesh(joined(parts), new THREE.MeshStandardMaterial({ map: tex(art, { rep: false }), alphaTest: .4, roughness: .7 })); o.receiveShadow = true; near.add(o);
      }
      return { all, near };
    },
  };
  return K;
}
const merge = parts => {
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of parts) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  for (const g of parts) g.dispose();
  return out;
};

// ---- shapes
/** Flat-faced triangles from a list of corners, three by three. */
export function faces(points) {
  const a = new Float32Array(points.length * 3); points.forEach((p, i) => p.toArray(a, i * 3));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
}
/** A skin over rings of equally many corners, bottom to top, each ring going the way angles grow in x and z. */
export function loft(rings, { cap = true } = {}) {
  const P = [];
  for (let j = 0; j + 1 < rings.length; j++) { const a = rings[j], b = rings[j + 1], n = a.length; for (let i = 0; i < n; i++) { const k = (i + 1) % n; P.push(a[i], b[i], a[k], b[i], b[k], a[k]); } }
  if (cap) { const t = rings[rings.length - 1], b = rings[0]; for (let i = 1; i + 1 < t.length; i++) P.push(t[0], t[i + 1], t[i]); for (let i = 1; i + 1 < b.length; i++) P.push(b[0], b[i], b[i + 1]); }
  return faces(P);
}
export const ring = (x, y, z, r, n, turn = 0, inner = 1, sz = 1) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * Math.PI * 2, k = i % 2 ? inner : 1; return V(x + Math.cos(a) * r * k, y, z + Math.sin(a) * r * k * sz); });
export const boxG = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const ballG = (r, x, y, z, seg = 8, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, seg, Math.max(4, seg * .7 | 0)).scale(sx, sy, sz).translate(x, y, z);
/** A round bar from a to b. */
export function barG(a, b, r, r2 = r, seg = 6) {
  const d = V().subVectors(b, a), g = new THREE.CylinderGeometry(r2, r, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
/** A spike from its foot towards `dir`. */
export const spikeG = (foot, dir, len, r, seg = 4) => barG(foot, V().copy(dir).normalize().multiplyScalar(len).add(foot), r, .02, seg);
/** The outline of a pointed opening: `w` wide, its foot at y0, upright to `spring`, its point at `apex`. */
export function lancet(w, y0, spring, apex, x = 0, n = 7) {
  const P = [[x - w / 2, y0], [x + w / 2, y0]];
  for (let i = 0; i <= n; i++) { const t = i / n; P.push([x + w / 2 * Math.cos(t * Math.PI / 2), spring + (apex - spring) * Math.sin(t * Math.PI / 2) ** .85]); }
  for (let i = n - 1; i >= 0; i--) { const t = i / n; P.push([x - w / 2 * Math.cos(t * Math.PI / 2), spring + (apex - spring) * Math.sin(t * Math.PI / 2) ** .85]); }
  return P;
}
/** A flat piece of wall with holes through it, `depth` thick, its face at z = 0. */
export function slab(outline, holes, depth) {
  const V2 = l => l.map(p => new THREE.Vector2(...p)), s = new THREE.Shape(V2(outline));
  for (const h of holes) s.holes.push(new THREE.Path(V2(h)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth);
}

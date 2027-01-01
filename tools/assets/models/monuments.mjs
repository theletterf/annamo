/* Open models of monuments become light meshes for a city: node monuments.mjs LIST.mjs MODELS_DIR OUT_DIR [NAME ...]
   LIST.mjs exports MONUMENTS: by name { id, heading, drop, keep, whole, near, far, turn, scale, at, plain, dye }, see cities/roma/tools/monuments.mjs. MODELS_DIR holds
   <id>/model.glb, or the file itself if `id` ends in .glb, whose front looks to +z and whose units are metres; one that is not so is brought there by `turn` (degrees about x, then y, then z), `scale` and `at`, the
   place in the turned model that becomes the middle of its foot. `plain` is for a scan, which shows its own stone or bronze and gets no drawn joints. Pictures on a model
   become colors of its corners, and `dye(color, x, y, z, up)` may change those, or the model's own; `up` is 1 on a flat roof and 0 on a wall. The fine ones go to OUT_DIR, the rough ones to OUT_DIR/far.
   What comes out looks where the monument does, in the axes of the game: x east, y up, z south, metres from the model's own middle.
   Needs @gltf-transform/core, @gltf-transform/extensions, meshoptimizer and sharp. src/landmarks/models.js reads the files. */
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptSimplifier as S } from 'meshoptimizer'; import sharp from 'sharp';
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';

const [, , list, models, out, ...only] = process.argv; await Promise.all([S.ready, MeshoptDecoder.ready]); S.useExperimentalFeatures = true;
const { MONUMENTS } = await import(pathToFileURL(path.resolve(list))), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const srgb = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;

/** What a triangle's corner looks like: its own color times that of the picture there, 0 to 1 as on a screen. */
async function painter(prim) {
  const D = prim.getAttribute('COLOR_0'), m = prim.getMaterial(), map = m?.getBaseColorTexture(), uv = map && prim.getAttribute('TEXCOORD_' + m.getBaseColorTextureInfo().getTexCoord()), c = [], q = [], factor = m?.getBaseColorFactor() ?? [1, 1, 1];
  const { data, info } = uv ? await sharp(map.getImage()).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }) : {}, wrap = (v, n) => Math.min(n - 1, Math.floor((v - Math.floor(v)) * n));
  return k => {
    const own = D ? D.getElement(k, c).slice(0, 3) : [1, 1, 1], all = own.map((v, d) => srgb(v * factor[d])); if (!uv) return all;
    uv.getElement(k, q); const i = (wrap(q[1], info.height) * info.width + wrap(q[0], info.width)) * 3; return all.map((v, d) => v * data[i + d] / 255);
  };
}
/** Brings a model onto its feet: a place of the file, or with `way` a direction, in the axes this tool works in. */
function setter({ turn = [0, 0, 0], scale = 1, at = [0, 0, 0] }, m) {
  const [[a, b], [c, d], [e, f]] = turn.map(v => [Math.cos(v * Math.PI / 180), Math.sin(v * Math.PI / 180)]);
  return ([x, y, z], way) => {
    const w = way ? 0 : 1; [x, y, z] = [0, 1, 2].map(k => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k] * w);
    [y, z] = [y * a - z * b, y * b + z * a]; [x, z] = [x * c + z * d, z * c - x * d]; [x, y] = [x * e - y * f, x * f + y * e];
    if (!way) return [x, y, z].map((v, k) => (v - at[k]) * scale); const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
  };
}
/** All triangles worth keeping, corners shared where place, normal and color agree, or in a scan where the place does. */
async function read(model) {
  const { id, drop, keep, whole } = model, doc = await io.read(path.join(models, id.endsWith('.glb') ? id : id + '/model.glb')), P = [], N = [], C = [], I = [], fixed = [], known = new Map(), p = [], n = [];
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh() || /^seat_/.test(node.getName()) || drop?.test(node.getName())) continue; const set = setter(model, node.getWorldMatrix());
    for (const prim of node.getMesh().listPrimitives()) { if (prim.getMode() !== 4) continue; // lines and dots
      const [A, B] = ['POSITION', 'NORMAL'].map(k => prim.getAttribute(k)), paint = await painter(prim), place = k => set(A.getElement(k, p)), ix = prim.getIndices()?.getArray() ?? Array.from({ length: A.getCount() }, (_, i) => i);
      const corner = k => { const at = place(k), up = B ? set(B.getElement(k, n), true) : [0, 0, 0], own = paint(k), q = model.dye?.(own, ...at, up[1]) ?? own, key = [...at.map(v => Math.round(v * 500)), ...(model.plain ? [] : [...up.map(v => Math.round(v * 40)), ...q.map(v => Math.round(v * 60))])].join(); let v = known.get(key); if (v === undefined) { known.set(key, v = P.length / 3); P.push(...at); N.push(...up); C.push(...q); } return v; };
      for (let i = 0; i + 2 < ix.length; i += 3) { const t = [0, 1, 2].map(k => place(ix[i + k])), mid = [0, 1, 2].map(d => (t[0][d] + t[1][d] + t[2][d]) / 3); if (keep && !keep(...mid, node.getName(), paint(ix[i]))) continue; const v = [0, 1, 2].map(k => corner(ix[i + k])); if (v[0] !== v[1] && v[1] !== v[2] && v[2] !== v[0]) (whole?.(...mid) ? fixed : I).push(...v); }
    }
  }
  // where the file says nothing about how the surface looks, the triangles round a corner do
  const bare = new Set(); N.forEach((v, i) => { if (i % 3 === 0 && !v && !N[i + 1] && !N[i + 2]) bare.add(i / 3); });
  if (bare.size) {
    for (const l of [I, fixed]) for (let i = 0; i < l.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => P.slice(l[i + k] * 3, l[i + k] * 3 + 3)), e = b.map((v, d) => v - a[d]), f = c.map((v, d) => v - a[d]), w = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const k of [0, 1, 2]) if (bare.has(l[i + k])) w.forEach((v, d) => { N[l[i + k] * 3 + d] += v; }); }
    for (const k of bare) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); for (let d = 0; d < 3; d++) N[k * 3 + d] = l ? N[k * 3 + d] / l : d === 1 ? 1 : 0; }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), I: new Uint32Array(I), fixed };
}
/** Fewer triangles, off by `error` metres at most as far as the simplifier can tell; loose bits smaller than that go. */
function thin({ P, N, C, I }, error) {
  const at = new Float32Array(P.length * 2); for (let i = 0; i < P.length / 3; i++) for (let d = 0; d < 3; d++) { at[i * 6 + d] = N[i * 3 + d]; at[i * 6 + 3 + d] = C[i * 3 + d]; }
  return S.simplifyWithAttributes(I, P, 3, at, 6, [.12, .12, .12, .25, .25, .25].map(w => w * error), null, 0, error, ['ErrorAbsolute', 'Prune', 'Permissive'])[0];
}
/** At most 255 colors, by splitting the widest box of them until there are enough. */
function palette(C, I) {
  const used = [...new Set(I)].map(i => [C[i * 3], C[i * 3 + 1], C[i * 3 + 2], i]), wide = b => { let w = [0, 0]; for (let d = 0; d < 3; d++) { let a = 9, z = -9; for (const c of b) { a = Math.min(a, c[d]); z = Math.max(z, c[d]); } if (z - a > w[0]) w = [z - a, d, (a + z) / 2]; } return w; };
  const boxes = [[used, wide(used)]]; while (boxes.length < 255) { let k = 0; boxes.forEach((b, i) => { if (b[1][0] > boxes[k][1][0]) k = i; }); const [b, [w, d, m]] = boxes[k]; if (w < .012) break; const l = b.filter(c => c[d] < m), r = b.filter(c => c[d] >= m); if (!l.length || !r.length) break; boxes.splice(k, 1, [l, wide(l)], [r, wide(r)]); }
  const of = new Map(), colors = boxes.map(([b], k) => { for (const c of b) of.set(c[3], k); return '#' + [0, 1, 2].map(d => Math.round(Math.max(0, Math.min(1, b.reduce((s, c) => s + c[d], 0) / b.length)) * 255).toString(16).padStart(2, '0')).join(''); }); return { of, colors };
}
const base64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
/** Places are whole steps of `step` metres, normals are folded onto a square (octahedron), colors are places in `colors`. */
function pack({ P, N, C }, I, { heading, plain }) {
  const h = heading * Math.PI / 180, turn = ([x, y, z]) => [-x * Math.cos(h) + z * Math.sin(h), y, -x * Math.sin(h) - z * Math.cos(h)]; // +z comes to look to the heading
  const { of, colors } = palette(C, I), order = new Map(), key = new Map(), idx = [], v = []; let far = 0;
  for (const i of I) { let k = order.get(i); if (k === undefined) { const p = turn(P.slice(i * 3, i * 3 + 3)), n = turn(N.slice(i * 3, i * 3 + 3)), l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) || 1; let a = n[0] / l, b = n[2] / l; if (n[1] < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)]; for (const c of p) far = Math.max(far, Math.abs(c)); order.set(i, k = v.length); v.push([p, Math.round(a * 127), Math.round(b * 127), of.get(i)]); } idx.push(k); }
  const step = far / 32767, p = new Int16Array(v.length * 3), n = new Int8Array(v.length * 2), c = new Uint8Array(v.length); v.forEach(([q, a, b, k], i) => { q.forEach((x, d) => { p[i * 3 + d] = Math.round(x / step); }); n[i * 2] = a; n[i * 2 + 1] = b; c[i] = k; });
  return { ...plain && { plain }, step, colors, p: base64(p), n: base64(n), c: base64(c), i: base64(v.length < 65536 ? new Uint16Array(idx) : new Uint32Array(idx)), wide: v.length >= 65536 };
}
fs.mkdirSync(path.join(out, 'far'), { recursive: true });
for (const [name, m] of Object.entries(MONUMENTS)) {
  if (only.length && !only.includes(name)) continue; const whole = await read(m), near = Uint32Array.from([...thin(whole, m.near ?? .05), ...whole.fixed]), rough = thin(whole, m.far ?? .5);
  const text = JSON.stringify(pack(whole, near, m)); fs.writeFileSync(path.join(out, name + '.json'), text); const far = JSON.stringify(pack(whole, rough, m)); fs.writeFileSync(path.join(out, 'far', name + '.json'), far);
  console.log(name.padEnd(12), 'triangles', (whole.I.length + whole.fixed.length) / 3, '->', near.length / 3, 'and', rough.length / 3, 'from afar;', Math.round(zlib.gzipSync(text).length / 1024), 'KB packed, afar', Math.round(zlib.gzipSync(far).length / 1024));
}

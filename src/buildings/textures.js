import { THREE, canvas, hash, late, IMG } from '../shared/util.js';
import { spent } from '../shared/spent.js';
import { oneColor } from '../shared/later.js';
import { RETRO, patches } from '../render/retro.js';
/* Pictures laid over surfaces: scans, drawn ones, their relief and grain. The shared drawing tools and the cities use them too, so nothing here may need what a city draws. */
export function tex(c, { srgb = true, rep = true, aniso = 8 } = {}) { const t = c.isTexture ? c : new THREE.Texture(c); t.needsUpdate = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; }
export function speckle(size, base, amt, n = 0, f = null) { const c = canvas(size), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size); f?.(g, size); const d = g.getImageData(0, 0, size, size); for (let i = 0; i < size * size; i++) { const x = i % size, y = i / size | 0, v = (hash(x, y, n) - .5) * amt + (hash(x >> 2, y >> 2, n) - .5) * amt * .6; for (let k = 0; k < 3; k++) d.data[i * 4 + k] += v; } g.putImageData(d, 0, 0); return RETRO ? patches(c, 4) : c; }
/** Pavements of a city with no pattern of its own: plain stone slabs in courses. A city's own is `PAVING` in its scenery.js. */
export function slabPaving() {
  return speckle(1024, '#6d6a65', 7, 5, (g, s) => { const n = 4, h = s / 8; 
    for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) { const w = s / n, x = i * w + (j % 2) * w / 2, l = 52 + hash(i, j, 3) * 13; g.fillStyle = `hsl(36,${4 + hash(i, j, 4) * 5}%,${l}%)`; for (const o of [0, -s]) g.fillRect(x + o + 2, j * h + 2, w - 4, h - 4); }
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .8; g.drawImage(IMG.concrete, 0, 0, s, s); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
}
export const reliefOf = (c, k = 2) => { const s = c.width, a = c.getContext('2d').getImageData(0, 0, s, s).data, o = canvas(s), g = o.getContext('2d'), d = g.createImageData(s, s), H = (x, y) => a[(((y + s) % s) * s + (x + s) % s) * 4]; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const i = (y * s + x) * 4; d.data[i] = 128 + (H(x - 1, y) - H(x + 1, y)) * k; d.data[i + 1] = 128 + (H(x, y + 1) - H(x, y - 1)) * k; d.data[i + 2] = 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return o; };
// One copy each on the graphics card, whichever street asks. Shaders ask again for every tile.
const shared = new Map(), once = (k, make) => { if (!shared.has(k)) shared.set(k, make()); return shared.get(k); };
export const photo = n => once(n, () => tex(RETRO ? patches(IMG[n]) : IMG[n])); export const relief = n => once(n + '_n', () => tex(IMG[n + '_n'] ?? late(n + '_n', oneColor(128, 128, 255)), { srgb: false })); // smooth until it is here
/** The plaster's relief with its grain in the blue channel, as linear light. The house fronts have no texture unit to spare:
    a Mac or a phone gives a shader sixteen, and one more turns every house black. */
export const plasterBoth = () => once('plaster_both', () => { const s = Math.max(IMG.plaster_n.width, IMG.brick.width), c = canvas(s), g = c.getContext('2d', { willReadFrequently: true }), read = i => { g.drawImage(i, 0, 0, s, s); return g.getImageData(0, 0, s, s); }, a = read(IMG.plaster), n = read(IMG.plaster_n);
  const linear = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * (v <= 10 ? v / 3294.6 : ((v / 255 + .055) / 1.055) ** 2.4)));
  for (let i = 0; i < s * s * 4; i += 4) n.data[i + 2] = linear[a.data[i + 1]];
  // Share one sampler with brick so the room geometry fits the 16-unit limit.
  // DataArrayTexture needs bottom-up rows and both layers in linear light.
  const brick = read(IMG.brick).data, layer = s * s * 4;
  const pixels = new Uint8Array(layer * 2);
  for (let y = 0; y < s; y++) {
    const src = y * s * 4, dst = (s - 1 - y) * s * 4;
    pixels.set(n.data.subarray(src, src + s * 4), dst);
    for (let j = 0; j < s * 4; j++) pixels[layer + dst + j] = linear[brick[src + j]];
  }
  const walls = new THREE.DataArrayTexture(pixels, s, s, 2);
  walls.generateMipmaps = true;
  walls.minFilter = THREE.LinearMipmapLinearFilter;
  walls.magFilter = THREE.LinearFilter;
  return spent(tex(walls, { srgb: false }));
});
/** Gives any smooth surface the grain of real plaster or stone, laid on from three sides. */
export function grain(m, size = 2.4, amt = 1, bump = .7) { const c = photo('plaster'), n = relief('plaster'), was = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { was?.call(m, q, r); q.uniforms.gC = { value: c }; q.uniforms.gN = { value: n }; q.vertexShader = 'varying vec3 gP; varying vec3 gQ;\n' + q.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\ngP=position; gQ=normal;'); q.fragmentShader = `uniform sampler2D gC,gN; varying vec3 gP; varying vec3 gQ;\n` + q.fragmentShader.replace('#include <roughnessmap_fragment>', `vec3 gw=pow(abs(normalize(gQ)),vec3(4.)); gw/=gw.x+gw.y+gw.z; vec3 gp=gP/${size.toFixed(2)}; float gg=dot(vec3(texture2D(gC,gp.zy).g,texture2D(gC,gp.xz).g,texture2D(gC,gp.xy).g),gw); diffuseColor.rgb*=mix(1.,gg*1.62,${amt.toFixed(2)});\n#include <roughnessmap_fragment>`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec2 gn=(texture2D(gN,gp.zy).xy*gw.x+texture2D(gN,gp.xz).xy*gw.y+texture2D(gN,gp.xy).xy*gw.z)*2.-1.; vec3 gt=normalize(cross(vec3(.31,.95,.05),normal)); normal=normalize(normal+(gt*gn.x+cross(normal,gt)*gn.y)*${bump.toFixed(2)}); }`); }; m.customProgramCacheKey = () => 'grain' + size + amt + bump + (was || ''); return m; }
/** The mean colour of a scan, so that it can be laid over a house in the house's own colour. */
export const meanOf = n => { const c = canvas(8), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(IMG[n], 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, a = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += (d[i] / 255) ** 2.2 / 64; a += (d[i + 1] / 255) ** 2.2 / 64; b += (d[i + 2] / 255) ** 2.2 / 64; } return new THREE.Vector3(r, a, b); };
export const railing = () => { const c = canvas(512, 256), g = c.getContext('2d'); g.strokeStyle = g.fillStyle = '#4c4b47'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 232, 512, 7); g.fillRect(0, 46, 512, 5); g.lineWidth = 4; for (let i = 0; i < 12; i++) { const x = (i + .5) * 512 / 12; g.fillRect(x - 3, 0, 6, 256); g.beginPath(); g.arc(x + 21.3, 28, 12, 0, 7); g.stroke(); if (i % 2) { g.beginPath(); g.arc(x - 21.3, 196, 15, 0, 7); g.stroke(); } } return c; };

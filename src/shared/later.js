import * as THREE from 'three';
/* Pictures the ride can start without: what the photograph shows of the far town, the rooms behind the windows, the fine relief of
   plaster and asphalt. Each has a plain stand-in, so that whatever wears it can be built, shaded and drawn at once. The real one
   takes its place in the same texture as soon as it is here. The largest are also there as KTX2 (ktx2.js), which takes a fraction of the
   memory on the graphics card; the .webp comes only where that fails. */
const WAITING = 2, RIDING = 6, TRIES = 3; // how many come at a time, before one can ride and after
let queue = [], busy = 0, begun = false, riding = false, gpu = null, idlers = [], line = Promise.resolve(), packs = null, slow = false;

/** A picture of one color. */
export function oneColor(r, g, b, a = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d'); x.fillStyle = `rgba(${r},${g},${b},${a})`; x.fillRect(0, 0, 1, 1);
  return c;
}
/** A texture that shows `stand` until `url` is here. Those with the lowest `order` come first. `packed`: there is a .ktx2 of it too.
    `size`: make it this many dots a side, for a square picture that a phone can do with smaller. */
export function later(url, stand, order = 1, packed = false, size = 0) { const t = plain(stand); bringTo(t, url, order, packed, size); return t; }
/** Only the stand-in, for a picture that may be wanted one day: `bringTo` then brings it. */
export function plain(stand) { const t = new THREE.Texture(stand); t.needsUpdate = true; return t; }
export function bringTo(t, url, order = 1, packed = false, size = 0) { queue.push({ t, url, order, packed, size }); next(); }
/** The ground and the rooftops share a uniform for each aerial photograph.
    On a WebGPU ride an existing bind group can still reference the thumbnail.
    Upload into a separate texture, then switch the uniform in one step. The
    old thumbnail stays valid for cached bindings (at most one per piece). */
export function bringPhoto(uniform, url, order, packed) {
  if (!gpu?.isWebGPURenderer) return bringTo(uniform.value, url, order, packed);
  const t = new THREE.Texture();
  t.anisotropy = uniform.value.anisotropy;
  t.colorSpace = uniform.value.colorSpace;
  t.name = url;
  queue.push({ t, url, order, packed, uniform });
  next();
}
/** What the start waits for has been loaded: the line is free for the rest. Without a `renderer` nothing comes as KTX2. On a slow line
    (`narrow`) the rest waits until one can ride, and then comes one by one, to leave room for the streets ahead. */
export function begin(renderer = null, narrow = false) { begun = true; packs = renderer; slow = narrow; next(); }
/** One can ride. From here on each picture goes to the graphics card in a frame of its own. */
export function ride(renderer) { riding = true; gpu = renderer; next(); }
/** Resolves once nothing is on its way any more. */
export const settled = () => busy || queue.length ? new Promise(ok => idlers.push(ok)) : Promise.resolve();

function next() {
  if (!begun) return;
  queue.sort((a, b) => a.order - b.order);
  while (queue.length && busy < (slow ? +riding : riding ? RIDING : WAITING)) { busy++; bring(queue.shift()).finally(() => { busy--; next(); }); }
  if (!busy && !queue.length) { if (opener) opener.then(m => busy || m.done(), () => {}); for (const ok of idlers) ok(); idlers = []; }
}
const frame = () => line = line.then(() => new Promise(ok => document.hidden ? setTimeout(ok, 30) : requestAnimationFrame(() => ok())));
let opener = null;
/** Puts the packed picture into `t`. False if that cannot be done here. */
async function unpack(t, url) {
  try {
    const p = await (await (opener ??= import('./ktx2.js'))).blocks(url.replace(/\.webp$/, '.ktx2'), packs);
    if (riding) await frame();
    t.dispose();
    Object.assign(t, { image: p.image, mipmaps: p.mipmaps, format: p.format, type: p.type, isCompressedTexture: p.isCompressedTexture === true, generateMipmaps: false, flipY: false, needsUpdate: true });
    t.onUpdate = () => { t.mipmaps = []; t.onUpdate = null; }; // the card has them now
    if (riding) gpu?.initTexture(t);
    return true;
  } catch (e) { console.warn(`${url} comes unpacked: ${e?.message ?? e}`); packs = null; return false; }
}
async function bring(item) {
  const { t, url, packed, size, uniform } = item;
  const ready = await load(t, url, packed, size);
  if (ready && uniform) {
    uniform.value = t;
    for (const material of uniform.materials) material.dispose();
  }
}
async function load(t, url, packed, size) {
  if (packed && packs && await unpack(t, url)) return true;
  for (let n = 1; ; n++) try {
    const r = await fetch(url, { priority: 'low' }); if (!r.ok) throw Error(r.status);
    // Turned and unpacked here, away from the frames, because the graphics card takes a bitmap as it is.
    const im = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: t.premultiplyAlpha ? 'premultiply' : 'none', colorSpaceConversion: 'none', ...(size && { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }) });
    if (riding) await frame();
    t.dispose(); // the stand-in has another size
    t.image = im; t.flipY = false; t.needsUpdate = true;
    t.onUpdate = () => { im.close(); t.onUpdate = null; };
    if (riding) gpu?.initTexture(t);
    return true;
  } catch (e) {
    if (n === TRIES) { console.warn(`${url} is unavailable: ${e.message}`); return; } // its stand-in stays
    await new Promise(ok => setTimeout(ok, 1500 * n));
  }
}

import { THREE } from '../shared/util.js';
import { pictureOf } from './files.js';
/* Which pictures hang in their frames just now. Small ones come as one gets near, large ones only for what one stands in front of: all of them at once
   would be too much for a phone. */
const SIZES = { small: 20, room: 4.5 }; // metres from which each is fetched
const LIT = 1.4; // the film tones of screen.js darken a picture that is shown as it is
const KEEP = 1.5; // times as far before it is let go, so that nothing flickers

export class Pictures {
  #loader = new THREE.TextureLoader(); #kept = new Map(); #gone = false; // the textures, as `<work> <size>`
  /** `frames`: the mesh of each painting, in the order of `hung`. */
  constructor(museum, hung, frames) { Object.assign(this, { museum, hung, frames }); }
  #fetch(key, work, size, again) {
    const kept = { texture: null }; this.#kept.set(key, kept);
    this.#loader.load(pictureOf(this.museum, work.id, size), t => {
      if (this.#gone || this.#kept.get(key) !== kept) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; kept.texture = t; again();
    }, undefined, () => { setTimeout(() => { if (this.#kept.get(key) === kept) this.#kept.delete(key); }, 4000); }); // then it is asked for anew
  }
  /** The best picture that is there goes into the frame. */
  #show(i) {
    const { id } = this.hung[i].work, t = (this.#kept.get(id + ' room') ?? {}).texture ?? (this.#kept.get(id + ' small') ?? {}).texture ?? null, { material } = this.frames[i];
    if (material.map === t) return;
    if (!material.map !== !t) material.needsUpdate = true;
    material.map = t; material.color.set('#2a2019'); if (t) material.color.setScalar(LIT);
  }
  step(you) {
    this.hung.forEach((h, i) => {
      const far = Math.max(0, Math.hypot(h.x - you.x, h.z - you.z) - h.w / 2);
      for (const size in SIZES) {
        const key = h.work.id + ' ' + size, kept = this.#kept.get(key);
        if (!kept && far < SIZES[size]) this.#fetch(key, h.work, size, () => this.#show(i));
        else if (kept && far > SIZES[size] * KEEP) { this.#kept.delete(key); this.#show(i); kept.texture?.dispose(); }
      }
    });
  }
  /** How many are on the graphics card, by size. */
  get count() { const n = { small: 0, room: 0 }; for (const [key, { texture }] of this.#kept) if (texture) n[key.split(' ')[1]]++; return n; }
  dispose() { this.#gone = true; for (const { texture } of this.#kept.values()) texture?.dispose(); this.#kept.clear(); }
}

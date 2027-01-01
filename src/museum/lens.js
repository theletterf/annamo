import { clamp } from '../shared/numbers.js';
/* A picture under a magnifying glass: how large it is shown, which part of it, and which squares of the full picture that takes. No page here. */
export const TILE = 1024; // pixels to a side; tools/fetch/fetch_museum.py cuts them so
const DEEP = 2.5; // pixels of the page for one of the picture, at the most
const PAD = .92;  // of the window that the whole picture takes up

export class Lens {
  x = 0; y = 0; k = 1; // the spot of the picture in the middle of the window, in its own pixels, and pixels of the page for each of them
  constructor(pixels) { this.pixels = pixels; }
  /** The window has another size. What was whole stays whole. */
  fit(w, h) {
    const whole = !this.w || this.k <= this.least * 1.001;
    this.w = w; this.h = h;
    if (whole) this.reset(); else this.limit();
  }
  get least() { const [W, H] = this.pixels; return PAD * Math.min(this.w / W, this.h / H); }
  get most() { return Math.max(DEEP, this.least * 4); }
  /** How often larger than the whole picture. */
  get zoomed() { return this.k / this.least; }
  reset() { this.k = this.least; this.x = this.pixels[0] / 2; this.y = this.pixels[1] / 2; }
  /** No edge comes further in than the middle allows: a side that fits is centred. */
  limit() {
    this.k = clamp(this.k, this.least, this.most);
    const held = (v, size, room) => { const half = room / 2 / this.k; return half * 2 >= size ? size / 2 : clamp(v, half, size - half); };
    this.x = held(this.x, this.pixels[0], this.w); this.y = held(this.y, this.pixels[1], this.h);
  }
  /** Moves the picture by pixels of the page. */
  pan(dx, dy) { this.x -= dx / this.k; this.y -= dy / this.k; this.limit(); }
  /** Larger by `f`. What lies under (px, py), counted from the corner of the window, stays there. */
  zoom(f, px = this.w / 2, py = this.h / 2) {
    const dx = px - this.w / 2, dy = py - this.h / 2, X = this.x + dx / this.k, Y = this.y + dy / this.k;
    this.k = clamp(this.k * f, this.least, this.most);
    this.x = X - dx / this.k; this.y = Y - dy / this.k; this.limit();
  }
  /** Where the corner of the picture lies in the window. */
  get corner() { return [this.w / 2 - this.x * this.k, this.h / 2 - this.y * this.k]; }
  /** The squares in sight as [column, row], from the middle outwards, or none while a picture `had` pixels wide is sharp enough on a screen of `dots` to the pixel. */
  tiles(had, dots = 1) {
    const [W, H] = this.pixels;
    if (this.k * dots <= had / W * 1.05) return [];
    const from = (v, room) => Math.max(0, Math.floor((v - room / 2 / this.k) / TILE)), to = (v, room, size) => Math.min(Math.ceil(size / TILE) - 1, Math.floor((v + room / 2 / this.k) / TILE)), out = [];
    for (let j = from(this.y, this.h); j <= to(this.y, this.h, H); j++) for (let i = from(this.x, this.w); i <= to(this.x, this.w, W); i++) out.push([i, j]);
    const off = ([i, j]) => Math.hypot((i + .5) * TILE - this.x, (j + .5) * TILE - this.y);
    return out.sort((a, b) => off(a) - off(b));
  }
}

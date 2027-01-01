/* Which part of the city the big map shows, and how large. */
export class MapView {
  /** The middle in metres, and pixels to the metre. */
  x = 0; z = 0; k = 1;
  /** The closest look: pixels of the page to the metre. */
  most = 5;
  constructor(cv, rect) { this.cv = cv; this.rect = rect; }
  /** Pixels of the canvas to one of the page. */
  get ratio() { return this.cv.width / Math.max(1, this.cv.clientWidth); }
  /** From metres to pixels, and back. */
  scr(x, z) { return [this.cv.width / 2 + (x - this.x) * this.k, this.cv.height / 2 + (z - this.z) * this.k]; }
  world(sx, sy) { return [this.x + (sx - this.cv.width / 2) / this.k, this.z + (sy - this.cv.height / 2) / this.k]; }
  /** Whether a pixel lies on the canvas, or within `m` of it. */
  sees(x, y, m) { return x > -m && y > -m && x < this.cv.width + m && y < this.cv.height + m; }
  /** Keeps the middle in the city, and the scale between all of it and a street corner. */
  limit() {
    const { cv, rect: [X0, Z0, X1, Z1] } = this, all = Math.min(cv.width / ((X1 - X0) * .9), cv.height / ((Z1 - Z0) * .94));
    this.k = Math.max(all, Math.min(this.most * this.ratio, this.k)); this.x = Math.max(X0, Math.min(X1, this.x)); this.z = Math.max(Z0, Math.min(Z1, this.z));
  }
  to(x, z, k = this.k) { this.x = x; this.z = z; this.k = k; this.limit(); }
  /** What lies under pixel (cx, cy) stays there. */
  zoom(f, cx = this.cv.width / 2, cy = this.cv.height / 2) { const [x, z] = this.world(cx, cy); this.k *= f; this.limit(); this.x = x - (cx - this.cv.width / 2) / this.k; this.z = z - (cy - this.cv.height / 2) / this.k; this.limit(); }
  /** Shows all of a way, clear of the search field above and the buttons below. */
  frame(legs) {
    const X = [], Z = []; for (const l of legs) for (let i = 0; i < l.length; i += 2) { X.push(l[i]); Z.push(l[i + 1]); }
    const { cv, ratio: r } = this, x = [Math.min(...X), Math.max(...X)], z = [Math.min(...Z), Math.max(...Z)];
    this.k = Math.min((cv.width - 90 * r) / (x[1] - x[0]), Math.max(cv.height - 380 * r, cv.height * .4) / (z[1] - z[0])); this.to((x[0] + x[1]) / 2, (z[0] + z[1]) / 2 - 20 * r / this.k);
  }
  /** Gives the canvas the size it has on the page. */
  fit() {
    const { cv } = this, w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight);
    // Keep the 2D backing store within a 4K framebuffer, even on high-DPI displays.
    const r = Math.min(2, devicePixelRatio || 1, 4096 / Math.max(w, h), Math.sqrt(3840 * 2160 / (w * h)));
    const width = Math.max(1, Math.floor(w * r)), height = Math.max(1, Math.floor(h * r));
    if (cv.width !== width) cv.width = width;
    if (cv.height !== height) cv.height = height;
    return width / w;
  }
}

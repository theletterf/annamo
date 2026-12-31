/* The city on paper, in pieces (tools/world/pieces.py) that load when they come into sight. */
import { WORLD } from '../shared/place.js';
export class MapSheets {
  sheets = new Map();
  /** `draw` asks for the map to be drawn again, `shown` says whether it is open. */
  constructor(city, view, g, draw, shown) { Object.assign(this, { rect: city.rect, paper: city.paper, view, g, redraw: draw, shown }); }
  forget(name) {
    const entry = this.sheets.get(name);
    if (!entry) return;
    clearTimeout(entry.retry);
    entry.image.onload = entry.image.onerror = null;
    this.sheets.delete(name);
  }
  /** Asks for a sheet, again and again while the map is open. */
  load(name) {
    const image = new Image(), entry = { image, ready: false, delay: 500, retry: 0 }, ask = () => { image.src = `${WORLD}${name}.webp`; };
    this.sheets.set(name, entry);
    image.onload = () => { entry.ready = true; entry.failed = false; this.redraw(); };
    image.onerror = () => {
      entry.failed = true;
      entry.retry = setTimeout(() => {
        entry.retry = 0;
        if (this.shown()) ask();
        else this.forget(name);
      }, entry.delay);
      entry.delay = Math.min(8000, entry.delay * 2);
      this.redraw();
    };
    ask(); return entry;
  }
  /** Draw only the visible part, even when the whole sheet would span thousands of pixels. */
  sheet(name, [a, b, c, d]) {
    const { view, g } = this, { cv, k } = view, [x, y] = view.scr(a, b), w = (c - a) * k + .5, h = (d - b) * k + .5;
    const left = Math.max(0, x), top = Math.max(0, y);
    const width = Math.min(cv.width, x + w) - left, height = Math.min(cv.height, y + h) - top;
    if (width <= 0 || height <= 0) return false;
    const { image, ready } = this.sheets.get(name) ?? this.load(name); if (!ready) return false;
    const sx = image.naturalWidth / w, sy = image.naturalHeight / h;
    g.drawImage(image, (left - x) * sx, (top - y) * sy, width * sx, height * sy, left, top, width, height);
    return true;
  }
  /** Keep an overview beneath the sharp pieces, and use the pieces if the overview cannot load. */
  draw() {
    this.pieces();
    // A bar on the map while a sheet in sight is still on its way.
    const coming = [...this.sheets.values()].some(s => !s.ready && !s.failed);
    this.g.canvas?.parentElement?.classList.toggle('busy', coming);
  }
  pieces() {
    const { rect, paper, view, sheets } = this; if (!paper) return this.quarters();
    const overview = this.sheet('paper', rect), seen = new Set(['paper']);
    if (view.k * (rect[2] - rect[0]) > paper.over * 1.6 || !overview && sheets.get('paper')?.failed) for (const n of this.inSight()) {
      const name = `paper-${n % paper.nx}_${Math.floor(n / paper.nx)}`;
      seen.add(name); this.sheet(name, paper.rects[n]);
    }
    for (const name of sheets.keys()) if (sheets.size > 13 && !seen.has(name)) this.forget(name);
  }
  inSight() {
    const { view, paper } = this, [a, b] = view.world(0, 0), [c, d] = view.world(view.cv.width, view.cv.height);
    return paper.rects.flatMap((r, n) => r[2] > a && r[0] < c && r[3] > b && r[1] < d ? [n] : []);
  }
  /** A world with the four sheets of before. */
  quarters() {
    const [X0, Z0, X1, Z1] = this.rect, w = (X1 - X0) / 2, h = (Z1 - Z0) / 2;
    for (const a of [0, 1]) for (const b of [0, 1]) this.sheet(`map-${a}_${b}`, [X0 + w * a, Z0 + h * b, X0 + w * (a + 1), Z0 + h * (b + 1)]);
  }
}

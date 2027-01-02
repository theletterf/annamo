import { drawPast } from './pastMap.js';
import { dates } from '../history/plans.js';
import { TRAM } from '#city/facts';
import { paintCave } from './caveMap.js';
import { siteOf } from './mapSearch.js';
import { arrow, dot, metroMark, museumMark, pinMark, short, siteMark, starMark, stopMark, wayLine } from './mapMarks.js';
/* Draws the big map: the sheets, and on them the way ridden, names, stations, landmarks, tours and pins. */
export class MapPainter {
  /** What can be tapped, as [x, y, what] in pixels: stations, landmarks, stops of the tour shown, places below ground. */
  marks = []; finds = []; stops = []; sites = []; olds = [];
  /** `map` is the BigMap, whose state is drawn. */
  constructor(map) { Object.assign(this, { map, view: map.view, g: map.g, city: map.city, stations: map.stations }); }
  paint() {
    const { g, view, map } = this; if (g.isContextLost?.()) return;
    if (map.plan) return paintCave(g, view, map.plan, map.me);
    this.r = view.ratio; this.far = view.k < .42 * this.r; this.captions = [];
    this.ground(); this.past(); this.trail(); if (map.shown) wayLine(g, map.shown.legs, (x, z) => view.scr(x, z), 4.5 * this.r);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (!this.far) this.streets(); if (view.k < 1.1 * this.r) this.hoods();
    this.docks(); this.metro(); this.landmarks(); this.underground(); this.launches(); this.pastNames(); this.tour(); this.pins(); this.rider();
  }
  ground() {
    const { g, view, city: { rect } } = this, { width: W, height: H } = view.cv, [a, b] = view.scr(rect[2], rect[3]);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#8fc0cf'; g.fillRect(0, 0, W, H); g.fillStyle = '#eae6da'; g.fillRect(0, 0, Math.min(a, W), Math.min(b, H));
    this.map.sheets.draw();
  }
  /** What stood here in the time one travels to. */
  past() {
    const { g, r, view, map } = this, past = map.past?.(); if (!past) return;
    const { k } = view, [x, y] = view.scr(0, 0);
    g.save(); g.translate(x, y); g.scale(k, k);
    drawPast(g, past, 0, 0, .8 * r / k, (a, b, size) => { const [p, q] = view.scr(a + size / 2, b + size / 2); return view.sees(p, q, size * k); });
    g.restore();
  }
  pastNames() {
    const { g, r, view, map, far } = this, past = map.past?.(), out = this.olds = []; if (!past) return;
    for (const p of past.places) {
      const [x, y] = view.scr(p.x, p.z); if (!view.sees(x, y, 20)) continue;
      g.fillStyle = '#6d2413'; dot(g, x, y, (far ? 3.5 : 5) * r); g.strokeStyle = '#fff'; g.lineWidth = 1.5 * r; g.stroke();
      out.push([x, y, { name: p.name, x: p.x, z: p.z, kind: 'past', sub: dates(p) }]);
      if (!far) this.caption(p.name, x, y, [-14, 14, -28], 3.6, 12.5, '#6d2413');
    }
  }
  /** Ridden trail breadcrumb line. */
  trail() {
    const { g, r, view, map: { trail } } = this; if (trail.length < 2) return;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [color, w] of [['rgba(255,250,242,.75)', 5 * r], ['rgba(216,35,42,.72)', 2.4 * r]]) {
      g.strokeStyle = color; g.lineWidth = w; g.beginPath();
      let down = false;
      for (const pt of trail) {
        if (!pt) { down = false; continue; }
        const [px, py] = view.scr(pt[0], pt[1]);
        if (down) g.lineTo(px, py); else { g.moveTo(px, py); down = true; }
      }
      g.stroke();
    }
    g.restore();
  }
  text(t, x, y, a, s, c) { const { g } = this; g.save(); g.translate(x, y); g.rotate(a); g.font = `700 ${s}px Jost, system-ui, sans-serif`; g.lineWidth = s * .28; g.strokeStyle = '#fbf8f1'; g.strokeText(t, 0, 0); g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); }
  streets() {
    const { r, view } = this, put = [], s = 12.5 * r;
    for (const [n, x, z, a, l] of this.city.streets) {
      const [p, q] = view.scr(x, z), t = short(n); if (!view.sees(p, q, 90) || l * view.k < t.length * s * .52 || put.some(o => Math.hypot(o[0] - p, o[1] - q) < 46 * r)) continue;
      put.push([p, q]); this.text(t, p, q, a, s, '#5a5148');
    }
  }
  hoods() {
    const { r, view } = this, put = [], s = 14 * r;
    for (const [n, x, z] of this.city.hoods) {
      const [p, q] = view.scr(x, z); if (!view.sees(p, q, 60) || put.some(o => Math.abs(o[0] - p) < 105 * r && Math.abs(o[1] - q) < 20 * r)) continue;
      put.push([p, q]); const w = n.split(' '), h = Math.ceil(w.length / 2), two = n.length > 16 ? [w.slice(0, h).join(' '), w.slice(h).join(' ')] : [n];
      two.forEach((t, i) => this.text(t, p, q + (i - (two.length - 1) / 2) * s * 1.05, 0, s, '#8a3b2c'));
    }
  }
  docks() {
    const { g, r, view } = this, R = Math.max(2.2, Math.min(9, 5 * view.k / r)) * r;
    for (const s of this.stations) { const [x, y] = view.scr(s[0], s[1]); if (!view.sees(x, y, 20)) continue; g.fillStyle = '#d8232a'; dot(g, x, y, R); if (R > 5 * r) { g.lineWidth = 2 * r; g.strokeStyle = '#fff'; g.stroke(); } }
  }
  /** Writes under or over a mark if there is room, `sides` giving the distances to try. Says whether there was. */
  caption(t, x, y, sides, wide, s, color) {
    const { r, captions, view: { cv } } = this, half = t.length * wide * r; if (x < half || x > cv.width - half) return false;
    for (const by of sides) {
      const ty = y + by * r; if (ty < 8 * r || ty > cv.height - 8 * r || captions.some(([a, b, w]) => Math.abs(a - x) < w + half && Math.abs(ty - b) < 18 * r)) continue;
      this.text(t, x, ty, 0, s * r, color); captions.push([x, ty, half]); return true;
    }
    return false;
  }
  metro() {
    const { g, r, view, far, marks } = this, labeled = new Set(); marks.length = 0;
    for (const station of this.city.metro) {
      const [sx, sz, name, lines, kind] = station, [x, y] = view.scr(sx, sz);
      if (!view.sees(x, y, 20) || marks.some(([a, b, s]) => Math.hypot(a - x, b - y) < (s[2] === name ? 88 : 24) * r)) continue;
      marks.push([x, y, station]); metroMark(g, x, y, (far ? 6 : 9) * r, kind === 'tram');
      if (!far && !labeled.has(name) && this.caption(name + ' · ' + lines.join(' '), x, y, [22, -22], 3.6, 12, kind === 'tram' ? TRAM.ink : '#741421')) labeled.add(name);
    }
  }
  /** Gold stars once found, muted markers before discovery. */
  landmarks() {
    const { g, r, view, far, finds } = this; finds.length = 0;
    for (const [name, lx, lz] of this.city.finds ?? []) {
      const [x, y] = view.scr(lx, lz); if (!view.sees(x, y, 24)) continue;
      const discovered = this.map.seen.has(name); starMark(g, x, y, (far ? 6.5 : 9) * r, discovered);
      finds.push([x, y, { name, x: lx, z: lz, kind: 'landmark', sub: 'Landmark' }]);
      if (!far) this.caption(name, x, y, [-18, 18], 3.4, 11.5, discovered ? '#785400' : '#5e5347');
    }
  }
  underground() {
    const { g, r, view, far, sites } = this; sites.length = 0;
    for (const p of [...this.city.sites ?? [], ...this.city.museums ?? []].sort((a, b) => !!a.plan - !!b.plan)) { // those one can enter on top
      const [x, y] = view.scr(...p.front); if (!view.sees(x, y, 24)) continue;
      if (p.museum) museumMark(g, x, y, (far ? 8 : 11) * r); else siteMark(g, x, y, (p.plan ? far ? 8 : 11 : far ? 4.5 : 6.5) * r, !!p.plan);
      sites.push([x, y, siteOf(p)]);
      if (!far) this.caption(p.name, x, y, [p.plan ? 23 : 18, -20], 3.4, 11.5, p.plan ? '#1c6b38' : '#7d6a58');
    }
  }
  launches() {
    const { g, r, view } = this;
    for (const site of this.city.launches ?? []) {
      const [x, y] = view.scr(site.x, site.z);
      if (!view.sees(x, y, 20)) continue;
      g.fillStyle = '#006555';
      dot(g, x, y, 12 * r);
      g.strokeStyle = '#fff'; g.lineWidth = 2 * r; g.stroke();
      g.fillStyle = '#fff'; g.font = 'bold ' + 16 * r + 'px system-ui';
      g.fillText(site.roof ? '↕' : '△', x, y);
    }
  }
  /** The stops of the tour shown. */
  tour() {
    const { g, r, view, stops, map: { shown, guide } } = this; stops.length = 0; if (!shown) return;
    const at = guide.on && guide.tour === shown ? guide.at : -1, last = shown.stops.length - 1, [, x0, z0] = shown.stops[0], [, x1, z1] = shown.stops[last], loop = Math.hypot(x0 - x1, z0 - z1) < 60;
    shown.stops.forEach(([name, x, z, sub], i) => {
      if (loop && i === last && at !== last) return; // it ends where it begins
      const [px, py] = view.scr(x, z); if (!view.sees(px, py, 30)) return;
      stopMark(g, px, py, 11 * r, i + 1, stateOf(i, at)); stops.push([px, py, { name, x, z, kind: 'stop', sub }]);
    });
  }
  /** Where to bring the parcel, the pin, and what is picked. */
  pins() {
    const { g, r, view, map } = this, { pin, picked } = map, job = map.job();
    if (job?.leg) wayLine(g, [job.leg], (x, z) => view.scr(x, z), 4.5 * r);
    if (job) this.pin(job.goal, 16, true);
    if (pin && !pin.tour) this.pin(pin, 14, true);
    if (picked && !picked.tour && !map.isPin(picked) && !(job && near(job.goal, picked))) this.pin(picked, 12, false);
  }
  pin({ x, z }, size, active) { const { view, r } = this, [px, py] = view.scr(x, z); if (view.sees(px, py, 36)) pinMark(this.g, px, py, size * r, active); }
  rider() { const { g, r, map: { me } } = this, [x, y] = this.view.scr(me.x, me.z); g.save(); g.translate(x, y); g.rotate(me.yaw); g.scale(r * 1.15, r * 1.15); arrow(g); g.restore(); }
}
const stateOf = (i, at) => at < 0 ? '' : i < at ? 'done' : i === at ? 'next' : '';
/** Two pins this close are the same one. */
export const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 8;

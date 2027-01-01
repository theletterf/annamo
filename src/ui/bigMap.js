import { WORDS } from '#city/facts';
import { MapPainter, near } from './mapPainter.js';
import { frameOf } from './caveMap.js';
import { buildPlaces, formatDistance, nearestLabel, searchPlaces } from './mapSearch.js';
import { MapSheets } from './mapSheets.js';
import { MapView } from './mapView.js';
import { nearestStop } from '../player/tours.js';
const $ = s => document.querySelector(s);
/** The whole city on paper, with search, waypoints, landmarks and ridden trail. `go` jumps to a station. */
export const bigMap = (city, go, opts) => new BigMap(city, go, opts);
const button = text => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; /* not append(text): some Safari extensions stop on it */ return b; };
const small = text => { const s = document.createElement('span'); s.textContent = text; return s; };
/** Says of a place below ground that one can go in. */
const badge = () => { const e = document.createElement('em'); e.textContent = 'Playable'; return e; };
class BigMap {
  box = $('#map'); cv = $('#map canvas'); search = $('#mapSearch'); hitList = $('#mapHits'); hint = $('#mapHint'); card = $('#mapPick'); cardName = $('#mapPickName'); cardMeta = $('#mapPickMeta');
  autoButton = $('#mapAuto'); goButton = $('#mapGo'); pinButton = $('#mapPin'); trailButton = $('#mapTrail');
  me = null; busy = 0; picked = null; hits = []; chosen = -1; // chosen: which of the hits Enter takes
  plan = null; // the place below ground one is in, drawn instead of the city
  shown = null; // the tour on the map
  cleared = null; // the path ridden so far, once cleared: back with another tap while the map stays open
  constructor(city, go, opts) {
    const { pin, trail, tours, guide, seen, job } = opts; Object.assign(this, { city, go, opts, pin, trail, tours, guide, seen, job });
    this.stations = city.docks; this.g = this.cv.getContext('2d'); this.usual = this.hint.textContent;
    this.view = new MapView(this.cv, city.rect); this.sheets = new MapSheets(city, this.view, this.g, () => this.draw(), () => this.on); this.painter = new MapPainter(this);
    this.chips = tours.map(t => this.chip(t)); $('#mapTours').append(...this.chips); if (city.launches?.length) this.findChip('△ Launch sites', 'launch'); if (city.sites?.length) this.findChip('∩ Underground', 'underground'); if (city.museums?.length) this.findChip('π Museums', 'museums');
    for (const p of opts.places ?? []) { const b = button(p.label); b.addEventListener('click', p.go); $('#mapTours').prepend(b); }
    this.wireSearch(); this.wireCard(); this.wirePointer();
    let ratio = 1; this.fit = () => { const was = ratio; ratio = this.view.fit(); return ratio / was; };
    addEventListener('resize', () => { if (this.on) { this.view.k *= this.fit(); this.view.limit(); this.draw(); } });
  }
  get on() { return !this.box.hidden; }
  draw() { if (this.busy || !this.on) return; this.busy = requestAnimationFrame(() => { this.busy = 0; if (this.on) this.painter.paint(); }); }
  /** `plan`: of the place below ground one is in, if any. */
  open(p, plan = null) {
    const { view } = this;
    this.me = p; this.plan = plan; this.box.hidden = false; this.box.classList.toggle('cave', !!plan); view.rect = plan ? frameOf(plan) : this.city.rect; view.most = plan ? 40 : 5;
    if (plan) return this.openCave(plan);
    this.fit(); this.view.to(p.x, p.z, .55 * this.cv.width / Math.max(1, this.cv.clientWidth));
    this.clearSearch(); this.hitList.hidden = true; this.cleared = null; this.showTrail();
    const { pin, guide } = this, j = this.job(); this.hint.textContent = j?.carrying ? j.hint ?? `Deliver ${j.parcel} · no jumping until then` : this.usual;
    if (j) this.pick({ ...j.goal, kind: 'stop', sub: j.sub ?? (j.carrying ? 'Deliver here' : 'Pick up here') + ' · ' + j.goal.street });
    else if (guide.on) this.showTour(guide.tour, false);
    else this.pick(pin && { ...pin, sub: 'Waypoint' });
    this.draw();
  }
  /** All of it at once; the search, the tours and the pins wait above. */
  openCave(plan) {
    const { view } = this, [x0, z0, x1, z1] = view.rect; view.k = 0; this.fit();
    this.hint.hidden = false; this.hint.textContent = plan.name + (plan.floors.some(([kind]) => kind === 1) ? ' · grey: not certain' : ''); this.hitList.hidden = this.card.hidden = true; this.box.classList.remove('busy');
    view.to((x0 + x1) / 2, (z0 + z1) / 2); this.draw();
  }
  close() { this.box.hidden = true; this.hitList.hidden = true; }
  setPin(p) { this.pin = p; this.draw(); }
  isPin(p) { return !!this.pin && near(this.pin, p); }
  zoom(f, cx, cy) { this.view.zoom(f, cx, cy); this.draw(); }
  pan(x, y, dt) { const { view } = this, rate = 440 * dt * view.ratio / view.k; view.to(view.x + x * rate, view.z + y * rate); this.draw(); }
  recenter(p) { this.view.to(p.x, p.z); this.draw(); }
  pickCenter() {
    if (this.plan) return;
    this.painter.paint(); // refresh hit targets after a pan, even before the next canvas repaint
    this.pickAt(this.cv.width / 2, this.cv.height / 2, true);
  }
  // ---- tours: a row of names under the search; a tap lays the route on the map
  chip(t) {
    const b = button(t.name); b.append(small(`${t.km} km`));
    b.addEventListener('click', () => this.shown === t && this.picked?.tour ? this.pick(null) : this.showTour(t)); return b;
  }
  /** A button that looks for all places of a kind. */
  findChip(name, word) {
    const b = button(name); $('#mapTours').prepend(b);
    b.addEventListener('click', () => { this.pick(null); this.search.value = word; this.search.dispatchEvent(new Event('input')); this.hitList.querySelector('button')?.focus({ preventScroll: true }); });
  }
  /** Whether one is riding along this tour. */
  rides(t) { return !!this.guide.on && this.guide.tour === t; }
  markChips() { this.chips.forEach((b, i) => { const t = this.tours[i]; b.classList.toggle('on', t === this.shown); b.classList.toggle('going', this.rides(t)); }); }
  showTour(t, focus = true) {
    this.shown = t; if (focus) this.view.frame(t.legs); this.hitList.hidden = true;
    const { cardName, cardMeta, goButton, pinButton, autoButton, guide } = this, going = this.rides(t), from = nearestStop(t, this.me.x, this.me.z); this.picked = { tour: t, going, near: from };
    cardName.textContent = t.name; cardMeta.textContent = going ? `Next: ${guide.stop.name} · stop ${guide.stop.step}` : `${t.about} · ${t.stops.length} stops, ${t.km} km`;
    goButton.disabled = false; goButton.textContent = going ? 'Go to next stop' : 'Start at stop 1';
    pinButton.hidden = false; pinButton.classList.remove('on'); pinButton.textContent = going ? 'End tour' : from ? `Join at stop ${from + 1}` : 'Ride to stop 1';
    autoButton.hidden = false; this.waitForJob(); this.card.hidden = false;
    this.markChips(); this.chips[this.tours.indexOf(t)]?.scrollIntoView({ inline: 'center', block: 'nearest' }); this.draw();
  }
  /** With a parcel the map only shows the way; and as long as there is a job, tours wait. */
  waitForJob() {
    const j = this.job(), tour = this.picked.tour; if (!j || !(j.carrying || tour || this.picked.kind === 'launch')) return;
    this.goButton.disabled = true; this.goButton.textContent = j.carrying ? j.refusal ?? 'No jumps with a parcel' : 'Deliver first';
    this.autoButton.hidden = true; if (tour) this.pinButton.hidden = true;
  }
  // ---- the card of what is picked
  /** How far away a place is, after what it is. */
  about(p, ...more) { return [p.sub, formatDistance(Math.hypot(p.x - this.me.x, p.z - this.me.z)), ...more].filter(Boolean).join(' · '); }
  pick(p) {
    this.picked = p; if (!p) this.shown = this.guide.on ? this.guide.tour : null;
    this.markChips(); this.autoButton.hidden = true; this.card.hidden = !p; if (p) this.fillCard(p); this.draw();
  }
  fillCard(p) {
    const { goButton, pinButton } = this, pinned = this.isPin(p), open = this.opts.open(p.x, p.z), launch = p.kind === 'launch';
    this.cardName.textContent = p.name; if (p.playable) this.cardName.append(' ', badge()); this.cardMeta.textContent = this.about(p, p.kind === 'landmark' && this.seen.has(p.name) && 'Found');
    pinButton.hidden = false; pinButton.textContent = pinned ? 'Clear pin' : 'Set pin'; pinButton.classList.toggle('on', pinned);
    goButton.disabled = !open; goButton.textContent = launch ? p.roof ? 'Go to lift' : 'Go to launch' : open ? 'Ride here' : 'Outside city';
    this.waitForJob();
  }
  wireCard() {
    const { opts, guide } = this;
    this.autoButton.addEventListener('click', () => { const p = this.picked; if (p?.tour) opts.onTour(p.tour.id, p.going ? Math.max(0, guide.at - 1) : 0, true, true); });
    this.goButton.addEventListener('click', () => {
      const p = this.picked; if (!p) return;
      if (p.tour) opts.onTour(p.tour.id, p.going ? guide.at : 0, true); else if (p.kind === 'launch') opts.onLaunch(p); else this.go([p.x, p.z, p.name]);
    });
    this.pinButton.addEventListener('click', () => { if (this.picked?.tour) this.joinOrEnd(this.picked); else if (this.picked) this.togglePin(this.picked); });
    $('#mapDrop').addEventListener('click', () => this.pick(null));
    this.trailButton.addEventListener('click', () => {
      const { trail } = this; if (this.cleared) { trail.splice(0, trail.length, ...this.cleared); this.cleared = null; } else this.cleared = trail.splice(0);
      opts.onTrail(trail); this.showTrail();
    });
  }
  joinOrEnd({ tour, going, near }) { if (going) { this.opts.onTour(null); this.showTour(tour, false); } else this.opts.onTour(tour.id, near, false); }
  togglePin(p) { this.pin = this.isPin(p) ? null : { x: p.x, z: p.z, name: p.name }; this.opts.onPin(this.pin); this.pick(p); }
  showTrail() { this.trailButton.hidden = !this.cleared && this.trail.length < 2; this.trailButton.textContent = this.cleared ? 'Bring my path back' : 'Clear my path'; this.draw(); }
  // ---- search
  /** The list of places is made when first needed, and again when stations have been added. */
  catalog() { const n = this.city.metro.length; if (this.known !== n) { this.known = n; this.places = buildPlaces(this.city); } return this.places; }
  clearSearch() { this.search.value = ''; this.hits = []; this.chosen = -1; this.hint.hidden = false; }
  find() {
    const q = this.search.value.trim(); this.hits = q ? searchPlaces(this.catalog(), q, /^(launch|underground|museums)$/i.test(q) ? Infinity : 8, this.me) : []; if (/^underground$/i.test(q)) this.hits.sort((a, b) => !!b.playable - !!a.playable); this.chosen = this.hits.length ? 0 : -1;
    this.hint.hidden = !!q; this.listHits();
  }
  listHits() {
    this.hitList.innerHTML = ''; this.hitList.hidden = !this.hits.length;
    this.hits.forEach((p, i) => {
      const li = document.createElement('li'), b = button(''), name = document.createElement('b'); name.textContent = p.name; if (p.playable) name.append(' ', badge()); b.className = i === this.chosen ? 'on' : ''; b.append(name, small(this.about(p)));
      b.addEventListener('click', () => this.take(p)); li.append(b); this.hitList.append(li);
    });
  }
  take(p) { const { view } = this; this.search.value = p.name; view.to(p.x, p.z, Math.max(view.k, .85 * view.ratio)); this.hitList.hidden = true; this.pick(p); }
  wireSearch() {
    const { search } = this, step = by => { this.chosen = (this.chosen + by + this.hits.length) % this.hits.length; this.listHits(); };
    const keys = { ArrowDown: () => step(1), ArrowUp: () => step(-1), Enter: () => { this.take(this.hits[Math.max(0, this.chosen)]); search.blur(); } };
    search.addEventListener('input', () => this.find());
    search.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); this.escape(); }
      else if (this.hits.length && Object.hasOwn(keys, e.key)) { e.preventDefault(); keys[e.key](); }
    });
  }
  /** First empties the field, then closes the map. */
  escape() { if (this.search.value) { this.clearSearch(); this.listHits(); } else { this.search.blur(); this.opts.onClose(); } }
  // ---- fingers and mouse
  /** Where an event happened, in pixels of the canvas. */
  at(e) { const b = this.cv.getBoundingClientRect(), r = this.view.ratio; return [(e.clientX - b.left) * r, (e.clientY - b.top) * r]; }
  wirePointer() {
    const { cv } = this, down = this.down = new Map(); // the fingers on the map
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const [x, y] = this.at(e); down.set(e.pointerId, { x, y, moved: 0 }); if (down.size > 1) for (const p of down.values()) p.moved = 99; cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => { if (down.has(e.pointerId)) this.drag(e.pointerId, ...this.at(e)); });
    const up = e => { const p = down.get(e.pointerId); down.delete(e.pointerId); if (p && e.type !== 'pointercancel' && p.moved <= 10 * this.view.ratio) this.pickAt(...this.at(e)); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('lostpointercapture', e => down.delete(e.pointerId));
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), ...this.at(e)); }, { passive: false });
    cv.addEventListener('contextrestored', () => this.draw());
  }
  /** One finger pans, two zoom. */
  drag(id, x, y) {
    const { down, view } = this, p = down.get(id);
    if (down.size === 1) { p.moved += Math.abs(x - p.x) + Math.abs(y - p.y); view.to(view.x - (x - p.x) / view.k, view.z - (y - p.y) / view.k); this.draw(); }
    else { const o = [...down].find(([k]) => k !== id)[1], a = Math.hypot(p.x - o.x, p.y - o.y); if (a > 5) this.zoom(Math.hypot(x - o.x, y - o.y) / a, (x + o.x) / 2, (y + o.y) / 2); }
    p.x = x; p.y = y;
  }
  /** Pointer taps jump to stations. The gamepad crosshair previews them before travelling. */
  visit(s, sub, preview) {
    if (!preview && !this.job()?.carrying) return this.go(s);
    this.pick({ name: s[2]?.replace(/^\d+\s*-?\s*/, '') || sub, x: s[0], z: s[1], kind: 'stop', sub });
  }
  /** Picks what is drawn at a pixel, or the street there. */
  pickAt(x, y, preview = false) {
    if (this.plan) return;
    const { view, city, pin, painter } = this, r = view.ratio, close = ([a, b], m) => Math.hypot(a - x, b - y) < m * r, on = (list, m) => list.find(q => close(q, m))?.[2];
    this.hitList.hidden = true;
    const place = city.launches?.find(s => close(view.scr(s.x, s.z), 14)) ?? on(painter.stops, 16) ?? on(painter.sites, 15); if (place) return this.pick(place);
    const metro = on(painter.marks, 15); if (metro) return this.visit(metro, metro[4] === 'tram' ? WORDS.tram : 'Metro', preview);
    const dock = this.dockAt(x, y, 22 * r); if (dock) return this.visit(dock, WORDS.bikes, preview);
    this.pick(on(painter.olds, 16) ?? on(painter.finds, 18) ?? (pin && close(view.scr(pin.x, pin.z), 22) ? { ...pin, sub: 'Waypoint' } : this.street(...view.world(x, y))));
  }
  dockAt(x, y, m) { let n = null; for (const s of this.stations) { const [a, c] = this.view.scr(s[0], s[1]), q = Math.hypot(a - x, c - y); if (q < m) { m = q; n = s; } } return n; }
  street(x, z) { return this.opts.slopeAt(x, z) ?? { name: nearestLabel(this.city, x, z), x, z, kind: 'spot', sub: 'Street' }; }
}

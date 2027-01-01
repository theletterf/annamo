import { Lens, TILE } from '../museum/lens.js';
import { pictureOf } from '../museum/files.js';

const STEP = 1.5; // one press of a zoom button
const KEYS = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/** The full picture in its window: one small copy of all of it, and sharp squares on top where somebody looks. */
class Sheet {
  tiles = new Map(); lens = null;
  constructor(box, sheet) { Object.assign(this, { box, sheet }); }
  open(museum, work) {
    this.close();
    Object.assign(this, { museum, work, lens: new Lens(work.pixels) });
    const [w, h] = work.pixels;
    this.sheet.style.width = w + 'px'; this.sheet.style.height = h + 'px';
    this.had = Math.min(w, w * 1400 / Math.max(w, h)); // pixels across of the small copy
    this.add('room', { left: 0, top: 0, width: w, height: h });
    this.fit();
  }
  add(size, at) {
    const i = new Image(); i.alt = ''; i.draggable = false; i.decoding = 'async';
    Object.assign(i.style, Object.fromEntries(Object.entries(at).map(([k, v]) => [k, v + 'px'])));
    i.onerror = () => { if (this.tiles.get(size) === i) { this.tiles.delete(size); i.remove(); } }; // asked for again at the next move
    i.src = pictureOf(this.museum.id, this.work.id, size);
    this.tiles.set(size, i); this.sheet.append(i);
  }
  fit() { if (!this.lens) return; this.lens.fit(this.box.clientWidth, this.box.clientHeight); this.draw(); }
  draw() {
    const { lens, tiles } = this, [W, H] = lens.pixels, [x, y] = lens.corner;
    this.sheet.style.transform = `translate(${x}px, ${y}px) scale(${lens.k})`;
    const wanted = lens.tiles(this.had, Math.min(2, devicePixelRatio || 1)), keys = new Set(wanted.map(t => t.join('_')));
    // squares out of sight are let go: a phone cannot hold all of a large picture
    for (const [key, i] of tiles) if (key !== 'room' && !keys.has(key)) { i.onerror = null; i.src = ''; i.remove(); tiles.delete(key); }
    for (const [i, j] of wanted) if (!tiles.has(i + '_' + j)) this.add(i + '_' + j, { left: i * TILE, top: j * TILE, width: Math.min(TILE, W - i * TILE), height: Math.min(TILE, H - j * TILE) });
  }
  close() { for (const i of this.tiles.values()) { i.onerror = null; i.src = ''; i.remove(); } this.tiles.clear(); this.lens = null; }
}

/** Fingers, mouse and wheel on the picture. */
function wirePointer(sheet) {
  const { box } = sheet, down = new Map(), at = e => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  box.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; down.set(e.pointerId, at(e)); box.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => {
    const was = down.get(e.pointerId); if (!was || !sheet.lens) return;
    const [x, y] = at(e), other = [...down].find(([id]) => id !== e.pointerId)?.[1];
    if (other) { const a = Math.hypot(was[0] - other[0], was[1] - other[1]); if (a > 5) sheet.lens.zoom(Math.hypot(x - other[0], y - other[1]) / a, (x + other[0]) / 2, (y + other[1]) / 2); sheet.lens.pan((x - was[0]) / 2, (y - was[1]) / 2); }
    else sheet.lens.pan(x - was[0], y - was[1]);
    down.set(e.pointerId, [x, y]); sheet.draw();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(type, e => down.delete(e.pointerId));
  box.addEventListener('wheel', e => { e.preventDefault(); if (!sheet.lens) return; sheet.lens.zoom(Math.exp(-e.deltaY * .0015), ...at(e)); sheet.draw(); }, { passive: false });
  box.addEventListener('dblclick', e => { const { lens } = sheet; if (!lens) return; if (lens.zoomed > 1.2) lens.reset(); else lens.zoom(3, ...at(e)); sheet.draw(); });
  return { drop: () => down.clear() };
}

/** What is written beside a painting: what it is, what there is to see, and whose photograph that is. */
function fill(box, work, site) {
  const line = (tag, text, into = box) => { const e = document.createElement(tag); e.textContent = text; into.append(e); return e; };
  const link = (text, url, into) => { const a = line('a', text, into); a.href = url; a.target = '_blank'; a.rel = 'noopener'; };
  const words = (text, into) => into.append(document.createTextNode(text)), { picture, size: [w, h] } = work, cm = v => +(v * 100).toFixed(1);
  box.textContent = ''; box.scrollTop = 0;
  line('h2', work.title).id = 'artTitle';
  line('p', work.original).lang = 'it';
  line('p', `${work.artist}, ${work.date}`).className = 'by';
  line('p', work.about);
  line('p', `${work.medium}, ${cm(w)} × ${cm(h)} cm · ${site.name}, inventory number ${work.inventory}`);
  const credit = line('p', 'Picture: '); credit.className = 'credit';
  link('Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(picture.file.replaceAll(' ', '_')), credit);
  words(picture.by ? `, photograph by ${picture.by}, ` : ', ', credit); link(picture.license, picture.terms, credit); words(', made smaller' + (picture.crop ? ' and cut to the painting. ' : '. ') + site.reuse, credit);
}

/** The Tab key goes round inside the box. */
function keepInside(box, e) {
  const all = [...box.querySelectorAll('button, a[href], [tabindex]')].filter(x => x.getClientRects().length), last = e.shiftKey ? all[0] : all.at(-1);
  if (document.activeElement !== last && box.contains(document.activeElement)) return;
  e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus();
}

/** A click on a painting, as against a drag that looks round or a thumb that walks. `ready`: whether one counts now. */
function wireClick(view, ready, click) {
  let press = null;
  view.addEventListener('pointerdown', e => { press = ready() ? { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId } : null; });
  view.addEventListener('pointerup', e => {
    if (!press || press.id !== e.pointerId || performance.now() - press.t > 400 || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) return;
    const b = view.getBoundingClientRect(); click((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
  });
}

/** Paintings from close up. In a museum the button offers the one somebody looks at; a click on one opens it too. While it is open nothing moves behind it. */
class ArtViewer {
  offered = null; before = null;
  keydown = e => this.key(e);
  constructor({ $, view, trip, museum, letGo }) {
    const sheet = new Sheet($('#artStage'), $('#artSheet'));
    Object.assign(this, { trip, museum, letGo, sheet, fingers: wirePointer(sheet), box: $('#art'), offer: $('#artOpen'), about: $('#artAbout'), toggle: $('#artInfo'), shut: $('#artClose') });
    const act = { artIn: () => this.zoom(STEP), artOut: () => this.zoom(1 / STEP), artWhole: () => this.whole(), artInfo: () => this.info(), artClose: () => this.close() };
    for (const id in act) $('#' + id).addEventListener('click', act[id]);
    this.offer.addEventListener('click', () => { this.offer.blur(); this.open(museum.aim); });
    addEventListener('resize', () => sheet.fit());
    wireClick(view, () => museum.on && trip.mode === 'ride', (x, y) => this.open(museum.at(x, y)));
  }
  get on() { return !this.box.hidden; }
  change(use) { const { sheet } = this; if (sheet.lens) { use(sheet.lens); sheet.draw(); } }
  zoom(by) { this.change(l => l.zoom(by)); }
  whole() { this.change(l => l.reset()); }
  info() { const { about } = this; about.hidden = !about.hidden; this.toggle.setAttribute('aria-expanded', !about.hidden); this.sheet.fit(); }
  key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyG') { e.preventDefault(); this.close(); }
    else if (KEYS[e.code]) { e.preventDefault(); this.change(l => l.pan(...KEYS[e.code].map(v => v * 90))); }
    else if (e.key === '+' || e.key === '=') this.zoom(STEP);
    else if (e.key === '-') this.zoom(1 / STEP);
    else if (e.key === '0') this.whole();
    else if (e.key === 'Tab') keepInside(this.box, e);
  }
  open(hung) {
    const { trip, museum } = this;
    if (!hung || trip.mode !== 'ride' || !museum.on) return;
    this.before = document.activeElement; trip.mode = 'art'; this.letGo();
    fill(this.about, hung.work, museum.site); this.box.hidden = false; document.body.classList.add('viewing');
    this.sheet.open(museum.site, hung.work); addEventListener('keydown', this.keydown); this.shut.focus({ preventScroll: true });
  }
  close() {
    if (this.box.hidden) return;
    const { trip, before } = this;
    removeEventListener('keydown', this.keydown); this.fingers.drop(); this.sheet.close(); this.box.hidden = true; document.body.classList.remove('viewing');
    if (trip.mode === 'art') trip.mode = 'ride';
    if (before?.isConnected && before !== document.body) before.focus({ preventScroll: true }); else document.activeElement?.blur();
  }
  /** Opens what one looks at. Returns whether there was something. */
  look() { if (!this.offered) return false; this.open(this.offered); return true; }
  /** Offers what one looks at. Called for every picture; outside a museum it offers nothing. */
  step() {
    const { museum, offer } = this, aim = museum.on ? museum.aim : null;
    if (aim === this.offered) return;
    this.offered = aim; offer.hidden = !aim;
    if (aim) offer.querySelector('b').textContent = aim.work.title;
  }
  /** The gamepad: left stick moves the picture, triggers zoom, B closes. */
  pad({ x, y, go, brake }, pressed, dt) {
    if (pressed(1) || pressed(9)) return this.close();
    if (pressed(3)) return this.info();
    if (x || y) this.change(l => l.pan(-x * dt * 900, -y * dt * 900));
    if (go !== brake) this.zoom(Math.exp((go - brake) * dt * 2));
  }
}
export const makeArtViewer = parts => new ArtViewer(parts);

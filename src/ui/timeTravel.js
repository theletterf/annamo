import { basis, dates } from '../history/plans.js';
import { formatDistance } from './mapSearch.js';

const EVERY = .3; // seconds between two looks at where one stands

/** The mode Time travel: its page in the menu with the periods and their places, what is told in the street, and the line on screen. `known` is the city's history.json, or null. */
export function makeTimeTravel({ $, history, known, store, me, here, go, say }) {
  const box = $('#past'), times = $('#pastTimes'), note = $('#pastNote'), list = $('#pastList'), credit = $('#pastCredit'), chip = $('#when'), head = $('#whenPlace'), sub = $('#whenNote');
  const told = new Set();
  let on = false, period = null, failed = false, left = 0, last = null;
  const part = (tag, text, into) => { const e = document.createElement(tag); e.textContent = text; into.append(e); return e; };
  function link(text, url, into) { const a = part('a', text, into); a.href = url; a.target = '_blank'; a.rel = 'noopener'; }

  const buttons = (known?.periods ?? []).map(p => {
    const b = part('button', p.name, times); b.type = 'button';
    b.addEventListener('click', () => pick(p)); return [b, p];
  });
  if (known) { const { name, link: url, license, terms } = known.source; credit.append('Plans: '); link(name, url, credit); credit.append(', '); link(license, terms, credit); credit.append(', adapted.'); }

  function places() {
    const at = here(), far = p => Math.hypot(p.x - at.x, p.z - at.z);
    list.textContent = '';
    for (const p of [...history.places].sort((a, b) => far(a) - far(b))) {
      const b = part('button', '', list); b.type = 'button'; b.className = 'job';
      part('b', p.name, b); part('span', `${dates(p)} · ${basis(p)} · ${formatDistance(far(p))} from here`, b); part('span', p.about, b);
      b.addEventListener('click', () => go(p));
    }
  }
  function draw() {
    box.hidden = !on;
    if (!on) return;
    for (const [b, p] of buttons) b.setAttribute('aria-pressed', p === period);
    note.textContent = failed ? 'The plans did not load. Choose a time to try again.' : history.on ? period.about : 'Fetching the plans…';
    $('#pastMarble').hidden = !period.marble;
    places();
  }
  async function pick(p) {
    period = p; last = null; failed = false; chip.hidden = true;
    store.set('period', p.id);
    const coming = history.show(p.id).catch(() => { if (period === p) failed = true; return false; });
    draw();
    if (await coming && on) say(p.name, 'Drawn over the streets of today', 4200);
    draw();
  }
  function tell(at) {
    const name = at?.name ?? at?.kind;
    chip.hidden = false; head.textContent = name ?? period.name;
    sub.textContent = at ? `${dates(at)} · ${at.name ? basis(at) : ['surveyed', 'supposed', 'a road'][at.drawn]}` : nearest();
    if (at?.name && at !== last && !told.has(period.id + at.name)) { told.add(period.id + at.name); say(at.name, at.about, 5200); }
    last = at;
  }
  function nearest() {
    let best = null, d = Infinity;
    for (const p of history.places) { const q = Math.hypot(p.x - me.x, p.z - me.z); if (q < d) { d = q; best = p; } }
    return best ? `${best.name} ${formatDistance(d)}` : '';
  }
  return {
    draw,
    /** Begins with the time seen last, or `id`. */
    start(id) { on = true; const first = id || store.get('period', 'empire'); pick(known.periods.find(p => p.id === first) ?? known.periods[0]); },
    stop() { on = false; period = null; history.show(''); chip.hidden = true; draw(); },
    /** Call with every picture above ground. `eye`: the camera; `street`: how high the ground lies there. */
    step(dt, eye, street) {
      if (!on || !history.on) return;
      history.step(eye, eye.y - street);
      left -= dt;
      if (left > 0) return;
      left = EVERY; tell(history.at(me.x, me.z));
    },
    hide() { chip.hidden = true; }
  };
}

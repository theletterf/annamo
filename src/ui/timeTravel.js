import { basis, dates } from '../history/plans.js';
import { formatDistance } from './mapSearch.js';
import { leaving } from './wait.js';

const EVERY = .3; // seconds between two looks at where one stands

const part = (tag, text, into) => { const e = document.createElement(tag); e.textContent = text; into.append(e); return e; };
function link(text, url, into) { const a = part('a', text, into); a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
function creditTo({ name, link: url, license, terms }, into) {
  const say = text => into.append(document.createTextNode(text)); // never text itself: some extensions of browsers stop the game there
  say('Plans: '); link(name, url, into); say(', '); link(license, terms, into); say(', adapted.');
}
const away = (p, at) => Math.hypot(p.x - at.x, p.z - at.z);
const byDistance = (places, at) => [...places].sort((a, b) => away(a, at) - away(b, at));
/** The places of the period, nearest first. */
function listPlaces(list, places, at, go) {
  list.textContent = '';
  for (const p of byDistance(places, at)) {
    const b = part('button', '', list); b.type = 'button'; b.className = 'job';
    part('b', p.name, b); part('span', `${dates(p)} · ${basis(p)} · ${formatDistance(away(p, at))} from here`, b); part('span', p.about, b);
    b.addEventListener('click', () => go(p));
  }
}
/** The two lines on screen: what one stands on, or else the time and the nearest place. */
function lines(at, period, places, me) {
  if (at?.name) return [at.name, `${dates(at)} · ${basis(at)}`];
  if (at) return [at.kind, `${dates(at)} · ${['surveyed', 'supposed', 'a road'][at.drawn]}`];
  const [near] = byDistance(places, me);
  return [period.name, near ? `${near.name} ${formatDistance(away(near, me))}` : ''];
}
/** Tells the story of a place, once in each period. */
function makeTeller(say) {
  const told = new Set();
  return (period, at) => {
    if (!at?.name || told.has(period.id + at.name)) return;
    told.add(period.id + at.name); say(at.name, at.about, 5200);
  };
}
function noteOf(failed, history, period) {
  if (failed) return 'The plans did not load. Choose a time to try again.';
  return history.on ? period.about : 'Fetching the plans…';
}

/** The mode Time travel: its page in the menu with the periods and their places, what is told in the street, and the line on screen. `known` is the city's history.json, or null. */
export function makeTimeTravel({ $, history, known, store, me, here, go, say }) {
  const box = $('#past'), times = $('#pastTimes'), note = $('#pastNote'), list = $('#pastList'), credit = $('#pastCredit'), chip = $('#when'), drive = $('#pastDrive'), head = $('#whenPlace'), sub = $('#whenNote');
  const tale = makeTeller(say);
  let on = false, period = null, failed = false, left = 0;

  const buttons = (known?.periods ?? []).map(p => {
    const b = part('button', p.name, times); b.type = 'button';
    b.addEventListener('click', () => pick(p)); return [b, p];
  });
  if (known) creditTo(known.source, credit);

  // that city is a page of its own, so that nothing of it is fetched before
  drive.addEventListener('click', () => { const at = here(); leaving($, () => location.assign('./past.html?from=' + [at.x, at.z, at.yaw ?? 0].map(v => v.toFixed(2)))); });

  function draw() {
    box.hidden = !on;
    if (!on) return;
    for (const [b, p] of buttons) b.setAttribute('aria-pressed', p === period);
    note.textContent = noteOf(failed, history, period);
    $('#pastMarble').hidden = !period.marble;
    drive.hidden = !period.drive; drive.textContent = period.drive ?? '';
    listPlaces(list, history.places, here(), go);
  }
  async function pick(p) {
    period = p; failed = false; chip.hidden = true;
    store.set('period', p.id);
    const coming = history.show(p.id).catch(() => { if (period === p) failed = true; return false; });
    draw();
    if (await coming && on) say(p.name, 'Drawn over the streets of today', 4200);
    draw();
  }
  function tell(at) {
    chip.hidden = false; [head.textContent, sub.textContent] = lines(at, period, history.places, me);
    tale(period, at);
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
    }
  };
}

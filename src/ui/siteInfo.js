import { access } from '../underground/access.js';

/** The card of a place below ground: what it is, who may go there, what of it is drawn from a survey, and whose work that is. */
export function makeSiteInfo({ $, sources, checked }) {
  const box = $('#site'), button = $('#siteAbout');
  let shown = null;
  const line = (tag, text, into = box) => { const e = document.createElement(tag); e.textContent = text; into.append(e); return e; };
  function link(text, url, into) { const a = line('a', text, into); a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
  function fill(p) {
    const from = p.museum ? p.source : sources[p.source], month = new Date((p.checked ?? checked) + 'T12:00').toLocaleDateString('en', { month: 'long', year: 'numeric' });
    box.textContent = '';
    line('h3', p.name); line('p', `${p.kind} · ${p.period}`); line('p', p.about);
    const who = line('p', ''); who.className = 'access ' + p.access; line('b', access(p), who); who.append(' ' + p.note + ` As of ${month}.`);
    if (p.plan) { line('p', 'Real: ' + p.plan.sure); line('p', 'Made up: ' + p.plan.guess + (p.museum ? '' : ' So are the rats, bats, spiders and webs.')); }
    else line('p', 'Only marked on the map: the game has no open survey to build it from.');
    const credit = line('p', (p.plan?.records ? p.plan.records + '. ' : '') + (p.museum ? 'Pictures: ' : 'Source: ')); credit.className = 'credit';
    link(from.name, from.link, credit);
    if (from.terms) { credit.append(', '); link(from.license, from.terms, credit); credit.append(p.plan ? ', adapted.' : '.'); }
    if (p.reuse) credit.append(document.createTextNode('. ' + p.reuse));
    const close = line('button', 'Close'); close.type = 'button'; close.addEventListener('click', () => show(null));
  }
  function show(p) {
    if (p && p !== shown) fill(p);
    shown = p; box.hidden = !p; button.setAttribute('aria-expanded', !!p);
  }
  const card = { show, get on() { return !!shown; }, get place() { return shown; }, toggle(p) { show(shown === p ? null : p); },
    /** The button that opens it below ground. */
    offer(p) { button.hidden = !p; button.onclick = p ? () => { card.toggle(p); button.blur(); } : null; if (!p) show(null); } };
  return card;
}

import { access } from '../underground/access.js';
import { formatDistance } from './mapSearch.js';

/** The page "Modes", Underground: the places below ground, those one can walk through first and then the nearest, each with who may visit it. */
export function makeSiteList({ $, places, here, go }) {
  const box = $('#sites'), list = $('#siteList');
  const part = (tag, text, into) => { const e = document.createElement(tag); e.textContent = text; into.append(e); };
  return { draw(on) {
    box.hidden = !on;
    if (!on) return;
    const at = here(), far = p => Math.hypot(p.front[0] - at.x, p.front[1] - at.z);
    list.textContent = '';
    for (const p of [...places].sort((a, b) => !!b.plan - !!a.plan || far(a) - far(b))) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'job';
      part('b', p.name, b);
      part('span', `${p.plan ? 'Go down and look around' : 'Marked only'} · ${formatDistance(far(p))} from here`, b);
      part('span', `${p.kind}, ${p.period} · ${access(p)}`, b);
      b.addEventListener('click', () => go(p)); list.append(b);
    }
  } };
}

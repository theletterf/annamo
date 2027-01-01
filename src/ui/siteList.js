import { access } from '../underground/access.js';
import { formatDistance } from './mapSearch.js';

/** The page "Modes", Underground and Museums: the places below ground, those one can walk through first and then the nearest, each with who may visit it. */
export function makeSiteList({ box, list, places, here, go, head }) {
  const part = (tag, text, into) => { const e = document.createElement(tag); e.textContent = text; into.append(e); };
  return { draw(on) {
    box.hidden = !on;
    if (!on) return;
    const at = here(), far = p => Math.hypot(p.front[0] - at.x, p.front[1] - at.z);
    list.textContent = '';
    let group = null;
    for (const p of [...places].sort((a, b) => !!b.plan - !!a.plan || far(a) - far(b))) {
      if (group !== !!p.plan) { group = !!p.plan; part('h3', `${head(group)} (${places.filter(q => !!q.plan === group).length})`, list); }
      const b = document.createElement('button'); b.type = 'button'; b.className = p.plan ? 'job' : 'job marked';
      part('b', p.name, b); if (p.plan) { b.firstChild.append(' '); part('em', 'Playable', b.firstChild); }
      part('span', `${formatDistance(far(p))} from here`, b);
      part('span', `${p.kind}, ${p.period} · ${access(p)}`, b);
      b.addEventListener('click', () => go(p)); list.append(b);
    }
  } };
}

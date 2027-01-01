import { arrow, drawSmall } from './plan.js';

/* What lies over the picture: where one is, the small map, the speed, the large map and the menu. */
const EVERY = .06, HINT = 'Hold a thumb to trot, push it up to gallop, slide it to steer', KEYS = 'W or ↑ to trot, Shift to gallop, A and D to steer';
const away = (m, at) => Math.hypot(m.at[0] - at.x, m.at[1] - at.z);
const metres = d => d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';

/** Before the front of a building, looking at it. */
export function inFrontOf({ at: [x, z], front, size: [, l] }) {
  const a = front * Math.PI / 180, d = l / 2 + 16;
  return [x + Math.sin(a) * d, z - Math.cos(a) * d, a + Math.PI];
}

const make = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text, ...more });
function credit(into, what, source) {
  if (!source) return;
  const { name, link, license, terms } = source;
  const a = (text, href) => make('a', text, { href, target: '_blank', rel: 'noopener' }), t = text => document.createTextNode(text);
  into.append(t(what), a(name, link), t(', '), a(license, terms), t(', adapted. '));
}
/** All places, the nearest first. */
function listPlaces(box, city, me, go) {
  box.textContent = '';
  for (const m of [...city.monuments].sort((a, b) => away(a, me) - away(b, me))) {
    const b = make('button', '', { type: 'button' });
    b.append(make('b', m.name), make('span', `${metres(away(m, me))} · ${m.about}`));
    b.addEventListener('click', () => go(m)); box.append(b);
  }
}
/** Writes a name unless another is in its place. */
function label(g, text, [x, z], taken) {
  const w = g.measureText(text).width / 2 + 3, box = [x - w, z - 7, x + w, z + 7];
  if (taken.some(t => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) return;
  taken.push(box); g.strokeStyle = '#f8f3e6e0'; g.lineWidth = 3; g.strokeText(text, x, z + 4); g.fillStyle = '#2d1c10'; g.fillText(text, x, z + 4);
}
/** The large map, with the names of the places; a tap on one tells of it and offers to go there. */
function makeLarge({ $, city, plan: { canvas, at }, names, me, go }) {
  const large = $('#plan'), pick = $('#pick'), box = $('#map'), great = [...city.monuments].sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1]);
  let chosen = null, zoom = 1;
  large.addEventListener('click', e => {
    const x = city.box[0] + e.offsetX / zoom * 2, z = city.box[1] + e.offsetY / zoom * 2, [near] = names.near(x, z);
    chosen = near.d < 40 ? near.m : null; pick.hidden = !chosen;
    if (chosen) { pick.querySelector('b').textContent = chosen.name; pick.querySelector('p').textContent = chosen.about; }
  });
  pick.querySelector('button').addEventListener('click', () => go(chosen));
  return () => {
    const dots = Math.min(2, devicePixelRatio || 1), g = large.getContext('2d'), taken = [], [x, z] = at([me.x, me.z]);
    zoom = Math.max(1, box.clientWidth / canvas.width, box.clientHeight / canvas.height);
    large.width = canvas.width * zoom * dots; large.height = canvas.height * zoom * dots;
    large.style.width = canvas.width * zoom + 'px'; large.style.height = canvas.height * zoom + 'px';
    g.scale(zoom * dots, zoom * dots); g.drawImage(canvas, 0, 0);
    g.font = `700 ${11 / zoom ** .5}px Jost,system-ui,sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
    for (const m of great) label(g, m.name, at(m.at), taken);
    g.save(); g.translate(x, z); g.rotate(me.yaw); arrow(g, 9); g.restore();
    box.scrollTo(x * zoom - box.clientWidth / 2, z * zoom - box.clientHeight / 2);
    pick.hidden = true;
  };
}
/** The links back to today: to where one came from, or to where one is now. */
function homeward(from) {
  if (!from) return;
  const [x, z, yaw = 0] = from;
  for (const a of document.querySelectorAll('.today')) a.href = `./?past=empire&at=${[x, z, yaw].map(v => +v.toFixed(2)).join(',')}`;
}
function wireSound(loud, sound, store) {
  loud.checked = store.get('pastSound', true); sound.set(loud.checked);
  loud.addEventListener('change', () => { sound.set(loud.checked); store.set('pastSound', loud.checked); });
}

/** What one reads on the way: the place, the small map, the speed, and at the start how to drive. */
function makeGauges({ $, plan, names, me }) {
  const [head, sub] = $('#what').children, speed = $('#speed span'), mini = $('#mini canvas'), hint = $('#hint');
  let left = 0, shown = '', hinted = 0;
  function tell({ name, about = '' }) {
    if (name === shown) return;
    shown = name; head.textContent = name; sub.textContent = about; sub.hidden = !about;
  }
  return {
    hint() { hint.textContent = matchMedia('(pointer: coarse)').matches ? HINT : KEYS; hint.hidden = false; hinted = 7; },
    step(dt, { v }) {
      hinted -= dt; left -= dt;
      if (hinted <= 0) hint.hidden = true;
      if (left > 0) return;
      left = EVERY; speed.textContent = Math.round(Math.abs(v) * 3.6); drawSmall(mini, plan, me); tell(names.at(me.x, me.z));
    }
  };
}

export function makePages({ $, city, plan, names, me, trip, sound, jump, store, today }) {
  const hud = ['#what', '#mini', '#speed', '#tools'].map($), pages = { menu: $('#menu'), map: $('#map') };
  const large = makeLarge({ $, city, plan, names, me, go });
  const gauges = makeGauges({ $, plan, names, me });
  let hidden = false;
  const show = on => { for (const e of hud) e.hidden = !on || hidden; };
  const shut = () => { for (const k in pages) pages[k].hidden = true; };
  function on() { shut(); trip.mode = 'ride'; show(true); sound.begin(); $('#view').focus(); }
  function open(name) {
    shut(); trip.mode = name; pages[name].hidden = false; show(false); $('#hint').hidden = true; sound.hush();
    homeward([me.x, me.z, me.yaw]);
  }
  const map = () => { if (trip.mode === 'map') on(); else { open('map'); large(); } };
  const menu = () => { if (trip.mode === 'ride') { open('menu'); listPlaces($('#places'), city, me, go); } else on(); };
  function go(m) { jump(inFrontOf(m)); on(); }

  $('#age').textContent = city.name;
  credit($('#source'), 'Plans: ', city.source); credit($('#source'), 'Shapes of ten great buildings: ', city.shapes); homeward(today);
  wireSound($('#loud'), sound, store);
  for (const [id, f] of [['#pause', menu], ['#on', on], ['#toMap', map], ['#mini', map], ['#map .close', on]]) $(id).addEventListener('click', f);
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.hush(); else if (trip.mode === 'ride') sound.begin(); });

  function begin(start) { $('#cover').classList.add('gone'); show(true); start(); $('#view').focus(); gauges.hint(); }
  return {
    menu, map,
    hide() { hidden = !hidden; show(true); },
    /** The city stands: the button to begin with appears. */
    ready(start) {
      const button = $('#go'); button.hidden = false; $('#bar').hidden = true;
      button.addEventListener('click', () => begin(start), { once: true });
      button.focus();
    },
    step: gauges.step
  };
}

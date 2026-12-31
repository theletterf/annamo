/* The debug panel: every sound that plays with a switch and a level, switches for who is in the street, a few settings of the
   picture that take effect at once, and the way to the WebGPU preview and the speed test. What is set here lasts until the page is left. */
import { heard, source, tune, tuneAll } from '../sound/mixer.js';

const NAMES = {
  voices: 'People talking', zombies: 'Zombies', radio: 'Radio', ambulance: 'Ambulance siren', 'metro-voice': 'Metro announcements', 'stop-voice': 'Stop announcements',
  city: 'City hum', leafrain: 'Rain on leaves', scrub: 'Sliding tyres', web: 'Swinging lines', 'motor-electric': 'Electric scooter motor', 'motor-rail': 'Trains and trams',
  'motor-pedal': 'Pedalling', 'motor-coast': 'Freewheel', 'siren-far': 'Far siren'
};
/** A name for a recording: 'fx-dog' is Dog, 'motor-car' is Car engine. */
export function soundName(key) {
  const plain = key.replace(/-loop$/, '');
  const name = NAMES[plain] ?? plain.replace(/^motor-(.*)/, '$1 engine').replace(/^vortex-(.*)/, 'Vortex $1').replace(/^fx-/, '').replace(/-/g, ' ');
  return name[0].toUpperCase() + name.slice(1);
}

/** The picture's settings: id, name, smallest, largest and usual value in percent, and what sets it. A setting is left out where the
    picture as it is drawn has no such thing. */
function pictureControls({ post, sky, viewSize }) {
  const tuned = key => post?.tune && key in post.tune ? k => { post.tune[key] = k; } : null;
  return [
    ['resolution', 'Resolution', 25, 100, k => viewSize.zoom(k)],
    ['exposure', 'Brightness', 50, 150, tuned('exposure')],
    ['shadows', 'Shadow strength', 0, 100, sky.sun.shadow ? k => { sky.sun.shadow.intensity = k; } : null],
    ['shade', 'Shade in corners', 0, 200, tuned('shade')],
    ['haze', 'Haze', 0, 300, k => { sky.thickness = k; }],
    ['glare', 'Glare', 0, 300, tuned('glare')],
    ['sharpen', 'Sharpening', 0, 200, tuned('sharpen')]
  ].filter(row => row[4]);
}

export function wireDebugPanel({ $, post, sky, viewSize, radio, muted, me, people, traffic, onboard, say }) {
  const box = $('#debug'), door = $('#bug'), list = $('#debugSounds'), empty = $('#debugQuiet'), picture = $('#debugPicture');
  const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
  source('radio', {
    level: () => radio.state === 'on' || radio.state === 'tuning' ? 1 : 0,
    apply: k => radio.trim(k),
    detail: () => radio.station?.name ?? ''
  });

  const sliders = pictureControls({ post, sky, viewSize }).map(([id, name, min, max, set]) => {
    const input = make('input', { type: 'range', id: 'debug-' + id, min, max, step: 5, value: 100 }), out = make('output', { textContent: '100%' });
    input.addEventListener('input', () => { out.textContent = input.value + '%'; set(input.value / 100); });
    picture.append(make('div', { className: 'slide' }, make('label', { htmlFor: input.id, textContent: name }), out, input));
    return input;
  });
  $('#debugReset').addEventListener('click', () => {
    for (const s of sliders) { s.value = 100; s.dispatchEvent(new Event('input')); }
  });

  $('#debugPeople').addEventListener('change', e => people.hide(!e.target.checked));
  $('#debugVehicles').addEventListener('change', e => {
    if (onboard.aboard) { e.target.checked = true; return say('Get off first'); }
    traffic.hide(!e.target.checked, me);
  });

  const rows = new Map();
  function row(key) {
    const name = soundName(key);
    const on = make('input', { type: 'checkbox', checked: true }), what = make('small'), level = make('output');
    const volume = make('input', { type: 'range', min: 0, max: 2, step: .05, value: 1, ariaLabel: name + ' volume' });
    const el = make('div', { className: 'sound' }, make('label', {}, on, make('i'), make('span', { textContent: name }), what), level, volume);
    on.addEventListener('change', () => { tune(key, { on: on.checked }); draw(); });
    volume.addEventListener('input', () => { tune(key, { volume: +volume.value }); draw(); });
    const after = [...list.children].find(other => other.dataset.name.localeCompare(name) > 0);
    el.dataset.name = name;
    list.insertBefore(el, after ?? null);
    const r = { el, on, what, level, volume };
    rows.set(key, r);
    return r;
  }
  /** Brings the list up to date without building it anew, so that a slider stays under the finger. */
  function draw() {
    const now = heard(), shown = new Set();
    for (const s of now) {
      const r = rows.get(s.key) ?? row(s.key);
      shown.add(s.key);
      r.el.hidden = false;
      r.el.classList.toggle('playing', s.playing > 0);
      r.on.checked = s.on;
      r.volume.value = s.volume;
      r.level.textContent = Math.round(s.volume * 100) + '%';
      r.what.textContent = [s.detail, s.playing > 1 ? '×' + s.playing : ''].filter(Boolean).join(' ');
    }
    for (const [key, r] of rows) if (!shown.has(key)) r.el.hidden = true;
    empty.hidden = shown.size > 0 && !muted();
    empty.textContent = muted() ? 'Sound is off. Turn it on in the pause menu.' : 'Nothing is playing.';
  }
  $('#debugMute').addEventListener('click', () => { heard(); for (const s of heard()) tune(s.key, { on: false }); draw(); });
  $('#debugAll').addEventListener('click', () => { tuneAll({ on: true, volume: 1 }); draw(); });

  let timer = null;
  function open(yes) {
    box.hidden = !yes;
    door.setAttribute('aria-expanded', yes);
    clearInterval(timer);
    if (yes) { draw(); timer = setInterval(draw, 250); }
  }
  // Space and the arrows must go on to steer, not press what was last touched.
  box.addEventListener('change', e => e.target.blur());
  box.addEventListener('click', e => e.target.closest('button')?.blur());
  return { open, get on() { return !box.hidden; } };
}

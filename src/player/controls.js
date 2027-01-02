import { clamp } from '../shared/numbers.js';
import { travel } from './travel.js';

const KEYS = { Space: 'hop', KeyB: 'bell', KeyV: 'view', KeyM: 'map', KeyR: 'back', KeyH: 'hide', KeyN: 'time', KeyP: 'pilot', KeyT: 'rain', KeyO: 'radio', KeyI: 'photo', KeyG: 'stairs', KeyJ: 'jobs', KeyL: 'stops', KeyE: 'zip', KeyF: 'push', Comma: 'stationDown', Period: 'stationUp', Escape: 'menu' };
const SCROLLS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const IN_MENU = ['Escape', 'KeyN', 'KeyT', 'KeyO'];

/** Keys, mouse and thumbs on the picture `view`. What they ask for once is done by `act`; what is held is in `key`, `touch` and `look`.
    `busy()` is true while the speed test drives by itself. */
export function makeControls({ $, view, trip, me, act, aranya, busy, changeTravel }) {
  const key = {}, touch = { x: 0, y: 0, on: false }, look = { x: 0, y: 0 }, pointers = new Map();
  const letGo = () => { for (const k in key) key[k] = 0; };

  addEventListener('keydown', e => {
    if (busy() || e.target.matches?.('input,select') ||
      e.target.closest?.('#ridePanel, #skyPanel, #tuner, #pickRide, #light, #tune')) return;
    if (trip.mode === 'photo' || trip.mode === 'art') return; // photo mode and the paintings listen for themselves
    const { mode } = trip;
    if (SCROLLS.includes(e.code) && mode !== 'menu' && mode !== 'cover') e.preventDefault();
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    key[e.code] = 1;
    if (mode === 'fly') { trip.fly = 99; return; }
    if (mode === 'cover') return;
    if (/^Digit[1-9]$/.test(e.code)) { changeTravel(Object.keys(travel)[+e.code.at(-1) - 1]); return; }
    if (mode === 'menu' && !IN_MENU.includes(e.code)) return;
    if (KEYS[e.code]) act[KEYS[e.code]]();
  });
  addEventListener('keyup', e => { key[e.code] = 0; });
  addEventListener('blur', letGo);

  // a thumb: slide to steer, up to ride harder, down to brake; a second thumb flicks up to hop. A mouse looks round.
  view.addEventListener('pointerdown', e => {
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button !== 0 || trip.mode === 'photo') return;
    view.setPointerCapture(e.pointerId);
    if (trip.mode === 'fly') { trip.fly = 99; return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), main: !mouse && !touch.on, mouse, X: e.clientX, Y: e.clientY });
    if (!mouse) touch.on = true;
  });
  function moved(p, e) {
    if (p.mouse) {
      look.x = clamp(look.x + (e.clientX - p.X) * .005, -2.8, 2.8);
      look.y = clamp(look.y + (e.clientY - p.Y) * .003, -.7, .5);
    } else if (p.main) {
      touch.x = clamp((e.clientX - p.x) / 80, -1, 1);
      touch.y = clamp((p.y - e.clientY) / 90, -1, 1);
    } else if (p.y - e.clientY > 45 && !p.did) {
      p.did = true;
      act[me.travel === 'aranya' ? 'zip' : 'hop']();
    }
    p.X = e.clientX;
    p.Y = e.clientY;
  }
  view.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    if (p.mouse && !(e.buttons & 1)) pointers.delete(e.pointerId);
    else moved(p, e);
  });
  function dropThumb() {
    touch.on = false;
    touch.x = touch.y = 0;
  }
  function lift(e) {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (p?.main) dropThumb();
    const tap = e.type === 'pointerup' && p && !p.mouse && !p.main && !p.did;
    if (tap && performance.now() - p.t < 250) act.bell();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, lift);
  function clearPointers() {
    pointers.clear();
    dropThumb();
    aranya.held = false;
    $('#swing').classList.remove('on');
  }
  addEventListener('blur', clearPointers);
  view.addEventListener('contextmenu', () => {
    clearPointers();
    letGo();
    look.x = look.y = 0;
  });

  // Aranya's buttons, for the other thumb.
  function hold(id, on) {
    const b = $(id), set = v => { b.classList.toggle('on', v); on(v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  hold('#swing', v => { aranya.held = v; });
  hold('#zip', v => { if (v) act.zip(); });
  hold('#push', v => { if (v) act.push(); });
  // The drone's, up and down.
  let rise = 0, sink = 0;
  hold('#droneUp', v => { rise = v ? 1 : 0; });
  hold('#droneDown', v => { sink = v ? 1 : 0; });

  return {
    key, touch, look, letGo,
    /** What keys, thumb and gamepad `p` ask of the ride together. */
    steer(p) {
      const down = (...codes) => codes.some(c => key[c]) ? 1 : 0;
      return {
        go: Math.max(p.go, down('KeyW', 'ArrowUp'), touch.on ? clamp(.75 + touch.y) : 0),
        brake: Math.max(p.brake, down('KeyS', 'ArrowDown'), touch.on && touch.y < -.45 ? 1 : 0),
        turn: clamp(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + p.x + touch.x, -1, 1),
        boost: p.stand || down('ShiftLeft', 'ShiftRight') || (touch.on && touch.y > .55)
      };
    },
    /** What keys, thumb and gamepad `p` ask of the drone: on, round and up, each from -1 to 1. A thumb that rests lets it hover. */
    drone(p) {
      const down = (...codes) => codes.some(c => key[c]) ? 1 : 0;
      const thumb = touch.on && Math.abs(touch.y) > .15 ? touch.y : 0;
      return {
        ahead: clamp(down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') + p.go - p.brake - p.y + thumb, -1, 1),
        turn: clamp(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + p.x + touch.x, -1, 1),
        up: clamp((key.Space || p.hop ? 1 : 0) - (key.KeyC || p.skid ? 1 : 0) + rise - sink, -1, 1),
        fast: !!(p.stand || down('ShiftLeft', 'ShiftRight') || thumb > .85)
      };
    },
    /** Eyes ahead again, little by little, once nothing holds the view and one is `moving`. */
    ahead(dt, moving) {
      if (pointers.size || !moving) return;
      const k = Math.exp(-dt * 1.6);
      look.x *= k;
      look.y *= k;
    }
  };
}

/* Photo mode: the ride stops, the camera leaves the rider and goes where one likes, through a lens one can set. */
import { waiting } from './wait.js';
import { clamp } from '../shared/numbers.js';
import { skinSettle } from '../buildings/skin.js';
import { makePhotoCamera, LENS } from '../player/photoCamera.js';
import { makeDepthOfField, FILTERS } from '../render/depthOfField.js';
import { RETRO } from '../render/retro.js';

const STOPS = [22, 16, 11, 8, 5.6, 4, 2.8, 2, 1.4, 1, .7, .5, .35, .25];
const NEAR = .5, FAR = 1000; // metres: where one can focus
const KEYS = { ahead: ['KeyW', 'ArrowUp'], behind: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'], left: ['KeyA', 'ArrowLeft'], up: ['Space', 'KeyE'], down: ['KeyC', 'KeyQ'] };
const SHOVE = 120; // metres the camera may stray before the streets round the rider have to be built again

const share = (v, min, max) => Math.log(v / min) / Math.log(max / min); // of a slider that goes by ratios
const spread = (k, min, max) => min * (max / min) ** k;

export function makePhotoMode({ $, view, trip, me, cam, hi, scene, renderer, native, post, tiles, traffic, people, player, pace, viewSize, opt, say }, game) {
  const box = $('#photo'), panel = $('#photoPanel'), shot = $('#photoShot'), stick = $('#photoStick');
  const camera = makePhotoCamera(), focus = { x: 0, y: 0, z: 0, yaw: 0, v: 0 };
  const look = { mode: 'off', stop: 2.8, focus: 8, filter: 'none' };
  // The lens needs the full finishing of the WebGL picture: not the 1990s look, nor the WebGPU preview.
  const glass = !native && !RETRO && post && 'lens' in post ? makeDepthOfField(renderer, look) : null;
  const held = {}, push = { x: 0, y: 0, up: 0 }, pointers = new Map();
  let was = null, ev = 0, rider = true, moving = false, url = null, file = null, pinch = 0;
  const floor = (x, z, y) => tiles.height(x, z, y);

  for (const [value, { label }] of Object.entries(FILTERS)) $('#photoFilter').add(new Option(label, value));
  if (!glass) box.classList.add('plain');

  const metres = v => v < 10 ? v.toFixed(1) + ' m' : Math.round(v) + ' m';
  const clock = h => `${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
  const tell = (id, text) => { $(id).parentElement.querySelector('output').textContent = text; };
  /** Sliders and labels as things are now. */
  function show() {
    $('#photoMode').value = look.mode;
    $('#photoStop').value = STOPS.indexOf(look.stop);
    tell('#photoStop', 'f/' + look.stop);
    $('#photoFocus').value = share(look.focus, NEAR, FAR);
    tell('#photoFocus', metres(look.focus));
    $('#photoZoom').value = share(camera.focal, LENS.min, LENS.max);
    tell('#photoZoom', Math.round(camera.focal) + ' mm');
    $('#photoRoll').value = Math.round(camera.roll * 180 / Math.PI);
    tell('#photoRoll', Math.round(camera.roll * 180 / Math.PI) + '°');
    $('#photoExpo').value = ev;
    tell('#photoExpo', (ev > 0 ? '+' : '') + ev.toFixed(1));
    $('#photoFilter').value = look.filter;
    for (const row of panel.querySelectorAll('[data-for="lens"]')) row.hidden = look.mode !== 'lens';
  }
  function hour(h) {
    $('#photoHour').value = h;
    tell('#photoHour', clock(h));
  }
  const toRider = () => Math.hypot(me.x - camera.x, me.y + 1.1 - camera.y, me.z - camera.z);
  function focusOn(d) {
    look.focus = clamp(d, NEAR, FAR);
    if (look.mode === 'off') look.mode = 'lens';
    show();
  }

  function on(id, type, f) { $(id).addEventListener(type, f); }
  // Once used with the mouse or a finger, a control gives the keys back to the camera.
  panel.addEventListener('pointerup', e => { if (e.target.matches('input')) e.target.blur(); });
  panel.addEventListener('change', e => { if (e.target.matches('select,input[type=checkbox]')) e.target.blur(); });
  on('#photoMode', 'change', e => { look.mode = e.target.value; show(); });
  on('#photoStop', 'input', e => { look.stop = STOPS[+e.target.value]; show(); });
  on('#photoFocus', 'input', e => { look.focus = spread(+e.target.value, NEAR, FAR); show(); });
  on('#photoZoom', 'input', e => { camera.focal = spread(+e.target.value, LENS.min, LENS.max); show(); });
  on('#photoRoll', 'input', e => { camera.roll = e.target.value * Math.PI / 180; show(); });
  on('#photoExpo', 'input', e => { ev = +e.target.value; post.gain = 2 ** ev; show(); });
  on('#photoFilter', 'change', e => { look.filter = e.target.value; });
  on('#photoHour', 'input', e => { game.dayClock.set(+e.target.value); hour(+e.target.value); });
  on('#photoLive', 'change', e => { moving = e.target.checked; });
  on('#photoRider', 'change', e => { rider = e.target.checked; player.hide(!rider); });
  on('#photoThirds', 'change', e => { $('#photoGrid').hidden = !e.target.checked; });
  on('#photoOnMe', 'click', () => focusOn(toRider()));
  on('#photoMore', 'click', () => more(!box.classList.contains('more')));
  on('#photoExit', 'click', () => exit());
  on('#photoShoot', 'click', () => shoot());
  on('#photoBack', 'click', () => discard());
  on('#photoShare', 'click', () => navigator.share({ files: [file] }).catch(() => {}));
  function more(open) {
    box.classList.toggle('more', open);
    $('#photoMore').setAttribute('aria-expanded', open);
  }

  /** Draws one more picture and keeps it, before the browser clears the canvas. */
  function shoot() {
    if (trip.mode !== 'photo' || !shot.hidden) return;
    place(0);
    game.picture.draw(0, viewSize.height, focus);
    const name = `${document.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.jpg`;
    const wait = waiting($);
    view.toBlob(blob => {
      wait.done();
      if (!blob) return say('No picture', 'The browser would not give it');
      file = new File([blob], name, { type: 'image/jpeg' });
      url = URL.createObjectURL(blob);
      shot.querySelector('img').src = url;
      Object.assign($('#photoSave'), { href: url, download: name });
      $('#photoShare').hidden = !navigator.canShare?.({ files: [file] });
      shot.hidden = false;
      $('#photoSave').focus({ preventScroll: true });
    }, 'image/jpeg', .93);
  }
  function discard() {
    shot.hidden = true;
    if (url) URL.revokeObjectURL(url);
    url = file = null;
  }

  function keydown(e) {
    if (e.metaKey || e.ctrlKey) return;
    if (e.code === 'Escape' || e.code === 'KeyI') {
      e.preventDefault();
      if (e.repeat) return;
      if (!shot.hidden) discard();
      else exit();
      return;
    }
    if (!shot.hidden) return;
    // a slider or a list in use keeps its own keys; the others still move the camera
    if (e.target.matches?.('input,select') && /^(Arrow|Space|Enter)/.test(e.code)) return;
    if (e.code === 'Enter' && e.target.matches?.('button')) return; // the button does its own work
    if (e.code === 'Space') e.preventDefault();
    if (e.code.startsWith('Arrow')) e.preventDefault();
    held[e.code] = 1;
    if (e.repeat) return;
    if (e.code === 'Enter') shoot();
    if (e.code === 'KeyH') box.hidden = !box.hidden;
  }
  const keyup = e => { held[e.code] = 0; };
  function letGo() {
    for (const k in held) held[k] = 0;
    pointers.clear();
    push.x = push.y = push.up = 0;
    stick.firstElementChild.style.transform = '';
  }

  // On the picture: drag to look, tap to focus, two fingers to go nearer or further.
  view.addEventListener('pointerdown', e => {
    if (trip.mode !== 'photo' || e.pointerType === 'mouse' && e.button !== 0) return;
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0, t: performance.now() });
    pinch = 0;
  });
  view.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p || trip.mode !== 'photo') return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    p.far += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 1) {
      const k = cam.fov * Math.PI / 180 / innerHeight * 1.4;
      camera.turn(dx * k, -dy * k);
    } else {
      const [a, b] = [...pointers.values()], apart = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) camera.dolly((apart - pinch) * .05, floor);
      pinch = apart;
      p.far = 99;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, e => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    pinch = 0;
    if (type !== 'pointerup' || trip.mode !== 'photo' || !p || !glass || p.far > 8 || performance.now() - p.t > 400) return;
    glass.pick(e.clientX / innerWidth, 1 - e.clientY / innerHeight, focusOn);
  });
  view.addEventListener('wheel', e => {
    if (trip.mode !== 'photo') return;
    e.preventDefault();
    camera.zoom(Math.exp(-e.deltaY * .001));
    show();
  }, { passive: false });

  // Thumb controls.
  function thumb(e) {
    const r = stick.getBoundingClientRect(), half = r.width / 2;
    let x = (e.clientX - r.left - half) / half, y = (e.clientY - r.top - half) / half;
    const l = Math.max(1, Math.hypot(x, y));
    push.x = x / l;
    push.y = y / l;
    stick.firstElementChild.style.transform = `translate(${push.x * half * .6}px,${push.y * half * .6}px)`;
  }
  const rest = () => { push.x = push.y = 0; stick.firstElementChild.style.transform = ''; };
  stick.addEventListener('pointerdown', e => { e.preventDefault(); stick.setPointerCapture(e.pointerId); thumb(e); });
  stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) thumb(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(type, rest);
  for (const [id, way] of [['#photoUp', 1], ['#photoDown', -1]]) {
    on(id, 'pointerdown', e => { e.preventDefault(); e.target.setPointerCapture(e.pointerId); push.up = way; });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(id, type, () => { push.up = 0; });
    on(id, 'contextmenu', e => e.preventDefault());
  }

  /** Moves the camera as keys and thumb ask, and puts it there. */
  function place(dt) {
    const k = name => KEYS[name].some(c => held[c]) ? 1 : 0;
    if (shot.hidden) camera.move(dt, {
      ahead: clamp(k('ahead') - k('behind') - push.y, -1, 1),
      side: clamp(k('right') - k('left') + push.x, -1, 1),
      up: clamp(k('up') - k('down') + push.up, -1, 1),
      fast: held.ShiftLeft || held.ShiftRight
    }, floor);
    camera.apply(cam);
    Object.assign(focus, { x: camera.x, z: camera.z, y: tiles.height(camera.x, camera.z), yaw: camera.yaw });
  }

  function enter() {
    if (trip.mode !== 'ride') return;
    was = { hour: opt.hour, scale: pace.scale, fov: cam.fov };
    camera.start(cam.position, cam.getWorldDirection(cam.position.clone()), cam.fov, cam.aspect);
    Object.assign(focus, { x: camera.x, z: camera.z, y: me.y, yaw: camera.yaw });
    Object.assign(look, { mode: 'off', stop: 1.4, filter: 'none' });
    look.focus = clamp(toRider(), NEAR, FAR);
    ev = 0;
    moving = false;
    rider = true;
    letGo();
    $('#photoLive').checked = false;
    $('#photoRider').checked = true;
    $('#photoThirds').checked = false;
    $('#photoGrid').hidden = true;
    // on board, the vehicle and its passenger have to stay together
    $('#photoLiveRow').hidden = !!game.onboard.aboard;
    $('#photoHelp').textContent = matchMedia('(pointer: coarse)').matches
      ? `Drag to look, pinch to move in and out${glass ? ', tap to focus' : ''}`
      : `W A S D move, Space and C go up and down, Shift is faster. Drag to look, scroll to zoom${glass ? ', click to focus' : ''}. Enter takes the picture, H hides these, Esc leaves.`;
    hour(opt.hour);
    show();
    more(innerWidth > 600);
    // as sharp as this device draws
    pace.scale = 1;
    viewSize.later();
    if (glass) { post.lens = glass; post.gain = 1; }
    trip.mode = 'photo';
    box.hidden = false;
    document.body.classList.add('shooting');
    document.activeElement?.blur?.();
    addEventListener('keydown', keydown);
    addEventListener('keyup', keyup);
    addEventListener('blur', letGo);
  }

  async function exit() {
    if (trip.mode !== 'photo') return;
    removeEventListener('keydown', keydown);
    removeEventListener('keyup', keyup);
    removeEventListener('blur', letGo);
    letGo();
    discard();
    box.hidden = true;
    if (glass) { post.lens = null; post.gain = 1; glass.drop(); }
    player.hide(false);
    rider = true;
    if (was.hour !== opt.hour) game.dayClock.set(was.hour);
    pace.scale = was.scale;
    viewSize.later();
    if (Math.hypot(camera.x - me.x, camera.z - me.z) > SHOVE) {
      // the streets round the rider were let go while the camera was elsewhere
      trip.mode = 'wait';
      const wait = waiting($, { after: 0, at: .1 });
      await tiles.settle(me.x, me.z, hi ? 300 : 180, p => wait.set(.1 + p * .8));
      await skinSettle(me.x, me.z, 4000);
      traffic.again();
      people.again();
      await wait.done();
    }
    cam.fov = was.fov;
    game.camera.snap();
    game.picture.renew();
    post?.cut();
    game.hud.soon();
    document.body.classList.remove('shooting');
    trip.mode = 'ride';
  }

  return {
    enter, exit, focus, place, camera, look,
    /** Whether the city goes on behind the camera. */
    get moving() { return moving; },
    get riderHidden() { return trip.mode === 'photo' && !rider; },
    /** The gamepad: left stick moves, right stick looks, triggers go up and down, A takes the picture, B leaves. */
    pad(sticks, pressed, dt) {
      if (pressed(1) || pressed(9)) return void (shot.hidden ? exit() : discard());
      if (pressed(0)) return void (shot.hidden ? shoot() : $('#photoSave').click());
      if (!shot.hidden) return;
      camera.turn(sticks.rx * dt * 2, -sticks.ry * dt * 1.5);
      camera.move(dt, { ahead: -sticks.y, side: sticks.x, up: sticks.go - sticks.brake }, floor);
    }
  };
}

import { BUTTON_NAMES, RIDE_BUTTONS, idleRide, makeGamepad, rideBindings } from '../player/gamepad.js';
import { clamp, lerp } from '../shared/numbers.js';
import { activateControl, focusControl, gamepadControls, gamepadSettings, mapKeyboard, moveFocus } from './gamepadUI.js';

const SHORTCUTS = [['#lift', 'stairs'], ['#takeoff', 'hop'], ['#stairs span', 'stairs'], ['#artOpen', 'stairs'], ['#board', 'stairs'], ['#rideOut', 'stairs'], ['#rideStops', 'wheel'], ['#pilot', 'pilot']];
const ONCE = ['menu', 'map', 'stairs', 'wheel', 'hop', 'bell', 'view', 'pilot', 'stationDown', 'stationUp'];

/** Playing with a gamepad: riding, and going through the cover, the menu, the map and the lists. `onboard` is the ride on buses and trams,
    `here()` where the rider is on the map, `busy()` true during the speed test, and `sounds()` lets the browser play once a hand moves. */
export function makeGamepadPlay({ $, store, trip, me, act, pages, big, onboard, photo, art, here, busy, say, sounds }) {
  const gamepad = makeGamepad(() => {
    try { return navigator.getGamepads?.(); } catch { return []; }
  });
  const options = gamepadSettings($, store, { dead: 14, look: 100, rumble: true }, RIDE_BUTTONS, BUTTON_NAMES, rideBindings);
  const cover = $('#cover'), mapBox = $('#map'), menuBox = $('#menu'), stopList = $('#stops'), benchBox = $('#bench');
  const search = $('#mapSearch'), padKeys = $('#padKeys'), reticle = $('#padReticle'), keyboard = mapKeyboard(padKeys, search, $('#mapHits'));
  const { pressed } = gamepad, look = { x: 0, y: 0 };
  let on = false, ride = idleRide, direction = '', repeatAt = 0, lastScreen = '', driveReady = true, rumbleAt = 0, time = 0;
  let focused = document.hasFocus();

  addEventListener('focus', () => { focused = true; });
  addEventListener('blur', () => { focused = false; gamepad.disarm(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) gamepad.disarm(); });

  const buttonName = action => BUTTON_NAMES[options.bindings[action]];
  // The game updates these labels during the ride. Keep the prompts in attributes.
  function prompts() {
    for (const [selector, action] of SHORTCUTS) $(selector).setAttribute('data-pad-shortcut', buttonName(action));
  }
  prompts();
  menuBox.addEventListener('change', prompts);
  $('#padReset').addEventListener('click', prompts);

  function use(it) {
    if (on === it) return;
    on = it;
    document.body.classList.toggle('gamepad', on);
    if (!on) reticle.hidden = true;
  }
  function useDesktop() {
    use(false);
    sounds(); // Browsers may require a keyboard or pointer gesture before they allow audio.
  }
  addEventListener('pointerdown', useDesktop);
  addEventListener('keydown', useDesktop, { capture: true });

  function wanted(rx, ry) {
    if (gamepad.held(12)) return 'up';
    if (gamepad.held(13)) return 'down';
    if (gamepad.held(14)) return 'left';
    if (gamepad.held(15)) return 'right';
    if (Math.max(Math.abs(rx), Math.abs(ry)) <= .42) return '';
    if (Math.abs(rx) >= Math.abs(ry)) return rx < 0 ? 'left' : 'right';
    return ry < 0 ? 'up' : 'down';
  }
  /** From one control of `root` to the next, again and again while the stick is held. */
  function navigate(root, { rx, ry }, spatial) {
    const next = wanted(rx, ry);
    if (next && (next !== direction || time >= repeatAt)) {
      moveFocus(root, next, spatial);
      repeatAt = time + (next === direction ? 115 : 325);
    }
    direction = next;
  }

  function onCover(sticks) {
    const credits = cover.querySelector('details[open]');
    if (pressed(0)) activateControl(cover, $('#go'));
    else if (credits && pressed(1)) {
      credits.open = false;
      focusControl($('#go'));
    } else navigate(cover, sticks, false);
  }
  function onMenu(sticks) {
    const section = menuBox.querySelector('section:not([hidden])'), nav = menuBox.querySelector('nav');
    const inPage = section.contains(document.activeElement) || !$('#on').getClientRects().length, root = inPage ? section : nav;
    if (pressed(9)) act.menu();
    else if (pressed(1)) { if (inPage) pages.back(); else act.menu(); }
    else if (pressed(0)) {
      if (activateControl(root)?.matches('[data-to]')) pages.enter();
    } else navigate(root, sticks, false);
  }
  function onKeyboard(sticks) {
    if (pressed(1)) keyboard.done();
    else if (pressed(0)) activateControl(padKeys);
    else navigate(padKeys, sticks, true);
  }
  function pickOnMap() {
    const picked = activateControl(mapBox, search);
    if (picked === search) keyboard.open();
    else if (picked?.closest('#mapTours, #mapHits') && !$('#mapPick').hidden) focusControl($('#mapAuto').hidden ? $('#mapPin') : $('#mapAuto'));
  }
  function onMap(sticks, dt) {
    const { x, y, go, brake } = sticks;
    if (pressed(8) || pressed(9)) act.map();
    else if (keyboard.on) onKeyboard(sticks);
    else if (pressed(1)) act.map();
    else if (pressed(2)) { big.pickCenter(); focusControl($('#mapPin')); }
    else if (pressed(3)) big.recenter(here());
    else {
      if (x || y) big.pan(x, y, dt);
      if (go !== brake) big.zoom(Math.exp((go - brake) * dt * 2));
      if (pressed(0)) pickOnMap();
      else navigate(mapBox, sticks, true);
    }
  }
  function onStops(sticks) {
    const { wheel, menu } = options.bindings;
    if (pressed(1) || pressed(wheel) || pressed(menu)) onboard.list(false);
    else if (pressed(0)) activateControl(stopList);
    else navigate(stopList, sticks, false);
  }
  function onResults(sticks) {
    if (pressed(0)) activateControl(benchBox);
    else navigate(benchBox, sticks, true);
  }
  function onRide({ x, y, go, brake }) {
    const held = action => gamepad.held(options.bindings[action]);
    if (driveReady) ride = { go, brake, x, y, stand: held('stand'), skid: held('skid'), wheel: held('wheel'), hands: held('hands'), hop: held('hop'), rear: held('rear') };
    // The button of the wheelie has other work on board and on the lines, and none to do at once on the road.
    const meant = button => button !== 'wheel' ? button : onboard.aboard ? 'stops' : me.travel === 'aranya' ? 'zip' : '';
    const button = ONCE.find(b => meant(b) && pressed(options.bindings[b]));
    if (!button) return;
    const action = meant(button);
    act[action]();
    if (trip.mode !== 'ride' || !stopList.hidden) ride = idleRide;
    if (action === 'map' && trip.mode === 'map') focusControl(search);
    if (action === 'stops') focusControl(gamepadControls(stopList)[0]);
  }
  const screens = {
    photo(sticks, dt) { photo()?.pad(sticks, pressed, dt); },
    art(sticks, dt) { art.pad(sticks, pressed, dt); },
    cover: onCover, menu: onMenu, map: onMap, stops: onStops, results: onResults,
    fly() { if (pressed(0) || pressed(9)) trip.fly = 99; },
    ride(sticks) { if (!busy()) onRide(sticks); }
  };

  function plugged() {
    $('#padStatus').textContent = gamepad.connected ? 'Gamepad connected' : 'Gamepad disconnected. Press a button to reconnect.';
    if (!gamepad.connected) use(false);
    if (trip.mode === 'ride' && !busy()) say(gamepad.connected ? 'Gamepad connected' : 'Gamepad disconnected');
  }
  /** What was held on one screen drives the next one only after it was let go. */
  function changed(screen, { x, go, brake }) {
    const holding = go > .05 || brake > .05 || x || gamepad.held(options.bindings.hop);
    if (!holding) driveReady = true;
    if (lastScreen === screen) return;
    if (holding) driveReady = false;
    direction = '';
    if (screen !== 'map') keyboard.close();
    lastScreen = screen;
  }

  return {
    look, buttonName,
    get on() { return on; },
    /** What the gamepad asks of the ride just now. */
    get ride() { return ride; },
    /** Looks at the gamepad once per picture. */
    poll(now, dt) {
      const dead = options.dead / 100;
      time = now;
      if (gamepad.poll(dead, focused && !document.hidden)) plugged();
      if (gamepad.active) use(true);
      const sticks = { x: gamepad.axis(0, dead), y: gamepad.axis(1, dead), rx: gamepad.axis(2, dead), ry: gamepad.axis(3, dead), go: gamepad.value(7), brake: gamepad.value(6) };
      const screen = !benchBox.hidden ? 'results' : trip.mode === 'ride' && !stopList.hidden ? 'stops' : trip.mode;
      changed(screen, sticks);
      ride = idleRide;
      const pan = 1 - Math.exp(-dt * 13);
      const sensitivity = on && screen === 'ride' && !busy() && driveReady ? options.look / 100 : 0;
      look.x = lerp(look.x, sticks.rx * 2 * sensitivity, pan);
      look.y = lerp(look.y, sticks.ry * .54 * sensitivity, pan);
      reticle.hidden = !on || screen !== 'map' || keyboard.on;
      if (on && gamepad.connected) screens[screen]?.(sticks, dt);
    },
    rumble(strength, duration) {
      if (!on || !options.rumble || time < rumbleAt) return;
      rumbleAt = time + duration;
      gamepad.rumble(clamp(strength), duration);
    }
  };
}

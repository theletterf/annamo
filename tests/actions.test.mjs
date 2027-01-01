import test from 'node:test';
import assert from 'node:assert/strict';
import { makeActions } from '../src/ui/actions.js';
import { offRoute } from '../src/player/tours.js';

function setup({ me = {}, trip = {}, ...parts } = {}) {
  const done = [], note = name => (...a) => { done.push([name, ...a].join(' ')); };
  const all = {
    me: { travel: 'bike', h: 0, v: 0, ...me }, trip: { mode: 'ride', view: 0, safe: { x: 1, z: 2, yaw: 0 }, ...trip }, say: note('say'),
    store: { set() {} }, sound: { thud() {}, bell: note('bell'), honk: note('honk') }, weather: {}, flight: { launch: note('launch') }, aranya: { pushNow: note('push') },
    lift: { site: () => null, use: note('lift') }, journeys: { backToLaunch: note('launch site'), jump: note('jump') },
    pilot: { on: false, start: note('start') }, way: { guide: { on: false }, stopPilot: note('stop'), showPilot() {} }
  };
  const game = { below: { on: false, back: note('platform') }, onboard: { hide() {}, leave: note('leave'), sit: note('sit'), board: note('board') }, metro: { descend: note('descend'), art: { look: () => false } }, big: {}, pause: { toggle: note('menu') }, ...parts };
  return { act: makeActions(all, game), done, ...all, game };
}

test('A hop leaves the ground once, and is no hop in a car or in the menu', () => {
  const bike = setup(), car = setup({ me: { travel: 'car' } }), menu = setup({ trip: { mode: 'menu' } });
  for (const { act } of [bike, car, menu]) act.hop();
  assert.deepEqual([bike.me.h, car.me.h, menu.me.h], [.02, 0, 0]);
});

test('Below ground only what makes sense there works', () => {
  const s = setup();
  s.game.below.on = true;
  for (const name of ['hop', 'bell', 'view', 'pilot', 'time', 'rain', 'back', 'menu']) s.act[name]();
  assert.deepEqual([s.done, s.trip.view], [['platform', 'menu'], 0]);
});

test('In front of a painting that button leads closer to it, and nowhere else', () => {
  const s = setup(); let looked = 0;
  s.game.metro.art.look = () => { looked++; return true; };
  s.act.stairs(); assert.deepEqual([looked, s.done], [1, []]);
});

test('One button leads through whatever is here: the lift, a door, a bus at its stop or the stairs', () => {
  const lift = setup({ me: { roof: {} } }), bus = setup(), stairs = setup(), open = setup(), shut = setup();
  bus.game.onboard.offer = {};
  Object.assign(open.game.onboard, { aboard: true, state: { cabin: {}, c: { door: 1 }, side: -1 } });
  Object.assign(shut.game.onboard, { aboard: true, state: { cabin: {}, c: { door: 0 }, side: -1 } });
  const all = [lift, open, shut, bus, stairs];
  for (const { act } of all) act.stairs();
  assert.deepEqual(all.map(s => s.done[0]), ['lift', 'leave -1', 'say Doors closed Get off at the next stop', 'board', 'descend']);
});

test('The autopilot needs a tour, and starts from the last stop when one is off the route', async () => {
  const none = setup(), near = setup({ me: { x: 50, z: 10 } }), far = setup({ me: { x: 50, z: 90 } });
  for (const { way } of [near, far]) way.guide = { on: true, at: 1, leg: [0, 0, 100, 0], tour: { stops: [['A', 0, 0], ['B', 100, 0]], legs: [[0, 0, 100, 0]] } };
  for (const { act } of [none, near, far]) await act.pilot();
  assert.deepEqual([none, near, far].map(s => s.done[0].split(' ')[0]), ['say', 'start', 'jump']);
});

test('The distance to a route is to the nearest point of it, not to its ends', () => {
  const leg = [0, 0, 100, 0, 100, 100];
  assert.deepEqual([{ x: 50, z: -7 }, { x: 108, z: 50 }, { x: -3, z: -4 }].map(me => offRoute(leg, me)), [7, 8, 5]);
  assert.equal(offRoute(null, { x: 0, z: 0 }), Infinity);
});

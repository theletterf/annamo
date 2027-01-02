import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMetroTrips } from '../src/ui/metroTrips.js';
import { makeRoofLift } from '../src/ui/roofLift.js';
import { makeTravelChoice } from '../src/ui/travelChoice.js';
import { makeWay } from '../src/ui/way.js';

const element = () => ({ hidden: true, value: '', textContent: '', setAttribute() {}, blur() {}, addEventListener() {}, querySelector: element });
function page() { const parts = {}; return q => parts[q] ??= element(); }
const memory = () => { const kept = {}; return { kept, get: (k, other) => kept[k] ?? other, set(k, v) { kept[k] = v; } }; };
const journeys = { async shade() {}, lookAhead() {} };

function setup(more = {}) {
  const $ = page(), said = [], me = { travel: 'scooter', h: 0, x: 0, z: 0 }, trip = { mode: 'ride', view: 0, time: 0 };
  $('#travel').options = [];
  const game = { below: {}, onboard: { hide() {} }, courier: null, look: {}, camera: { snap() {} }, riding: { forgetTrick() {} }, hints: { hush() {} }, ...more };
  const flight = { clear() {}, descend() { me.roof = null; me.h = 0; }, ascend(site) { me.roof = site; }, near: () => ({ name: 'Tower' }) };
  const way = { stopPilot() {} }, say = (...a) => said.push(a[0]), tiles = { aloft() {} }, aranya = { start() {} };
  const travel = makeTravelChoice({ $, me, trip, tiles, flight, aranya, way, say }, game);
  return { $, me, trip, game, flight, said, travel, lift: makeRoofLift({ $, me, trip, flight, way, journeys, say }, game) };
}

test('A change of transport is refused on board, in the metro and where a parcel forbids it', () => {
  const aboard = setup({ onboard: { aboard: true } }), below = setup({ below: { on: true } });
  const parcel = setup({ courier: { may: id => id === 'foot', job: { by: 'bike' } } });
  for (const { travel } of [aboard, below, parcel]) travel.change('car');
  assert.deepEqual([aboard, below, parcel].map(s => [s.me.travel, s.said[0]]), [['scooter', 'On board'], ['scooter', 'On foot'], ['scooter', 'You have a parcel']]);
  parcel.travel.change('foot');
  assert.equal(parcel.me.travel, 'foot');
});

test('On a roof one may walk or take the glider, anything else goes down first', () => {
  const s = setup();
  Object.assign(s.me, { travel: 'foot', roof: { name: 'Tower' }, h: 40 });
  s.travel.choose('glider');
  assert.deepEqual([s.me.travel, s.me.h, s.trip.view], ['glider', 40, 1]);
  s.travel.choose('bike');
  assert.deepEqual([s.me.travel, s.me.h, s.me.roof], ['bike', 0, null]);
});

test('The roof lift is for those on foot, and brings them up and down again', async () => {
  const s = setup();
  assert.equal(s.lift.site(), null);
  s.travel.choose('foot');
  await s.lift.use();
  assert.equal(s.me.roof.name, 'Tower');
  s.lift.site = () => null;
  s.flight.near = () => null;
  await s.lift.use();
  assert.deepEqual([s.me.roof, s.trip.mode, s.said], [null, 'ride', ['Tower', 'Back on the street']]);
});

test('Every station of a metro ride brings the map above it, though the station tells its news only once', () => {
  let news = { place: 'Termini' };
  const asked = [], heard = [], below = { you: { v: 0 }, step: () => null, above: () => ({ x: 5, z: 7 }), get news() { const n = news; news = null; return n; } };
  const game = { hud: { station: n => heard.push(n?.place), below() {} }, controls: { ahead() {} } };
  const trips = makeMetroTrips({ $: page(), me: {}, trip: { time: 0 }, below, art: { step() {} }, tiles: { settle: (...a) => asked.push(a) } }, game);
  trips.step(.1, {}, 12);
  trips.step(.1, {}, 12);
  assert.deepEqual([asked, heard], [[[5, 7, 190]], ['Termini', undefined]]);
});

test('A waypoint is kept and shown on the map, and dropped with its label', () => {
  const $ = page(), store = memory(), shown = [];
  const way = makeWay({ $, me: {}, store, tours: [], pilot: {}, map: () => ({ setPin: p => shown.push(p) }) });
  $('#pinHud').hidden = false;
  way.pin = { name: 'Here' };
  assert.deepEqual([store.kept.pin, $('#pinHud').hidden], [{ name: 'Here' }, false]);
  way.pin = null;
  assert.deepEqual([way.pin, store.kept.pin, $('#pinHud').hidden, shown.length], [null, null, true, 2]);
});

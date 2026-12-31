import test from 'node:test';
import assert from 'node:assert/strict';
import { openness, streetKind, nearestSound, bellsFrom, placeSounds } from '../src/sound/places.js';
import { setPlaces, churches } from '../src/buildings/places.js';

const square = r => [-r, -r, r, -r, r, r, -r, r];

test('Walls close by shut a spot in, and none leave it open', () => {
  assert.equal(openness(0, 0, []), 40);
  assert.ok(openness(0, 0, [square(5)]) < 8);
});

test('A wide road makes an avenue, narrow walls a lane, room without traffic a square', () => {
  assert.equal(streetKind([[14, 4]], 30).avenue, 1);
  assert.equal(streetKind([[3, 3]], 6).lane, 1);
  assert.equal(streetKind([], 36).square, 1);
  assert.equal(streetKind([[14, 4]], 36).square, 0);
});

test('A noise is loudest beside its source and gone past its reach', () => {
  const me = { x: 0, z: 0 };
  assert.equal(nearestSound([[10, 0, 12]], me, 40).level, 1);
  assert.equal(nearestSound([[100, 0]], me, 40), null);
  assert.equal(nearestSound([[30, 0], [10, 0]], me, 40).x, 10);
});

test('Bells come from the nearest church, and only from those that ring them', () => {
  setPlaces({ '0_0': [[], [[50, 0, 0, 10, 5, 'Parròquia de Sant Joan Baptista'], [5, 0, 0, 10, 5, 'Església Evangèlica'], [6, 0, 0, 10, 0, 'Escola']], []] });
  assert.deepEqual(churches(), [[50, 0]]);
  assert.equal(bellsFrom({ x: 0, z: 0 }, [[900, 900]]).x, 50);
  setPlaces({});
});

test('By day the sounds of the spot are fetched; an empty city and the night keep them off', async () => {
  const played = () => { const asked = new Set(); return { asked, street: {}, now: 0, place: () => ({ pan: { setTargetAtTime() {} } }), loop: name => ({ set: level => { if (level > 0) asked.add(name); } }) }; };
  const me = { x: 0, z: 0, yaw: 0 }, at = { avenue: 1, square: 0, lane: 0, playground: { x: 5, z: 0, level: 1 }, fountain: null, pitch: null };
  const heard = (hour, empty, own = true) => { const s = played(); placeSounds(s, own)(at, me, hour, empty); return [...s.asked].sort(); };
  assert.deepEqual(heard(12, false), ['avenue-loop', 'playground-loop']);
  assert.deepEqual(heard(2, false), []);
  assert.deepEqual(heard(12, true), []);
  assert.deepEqual(heard(12, false, false), []);
});

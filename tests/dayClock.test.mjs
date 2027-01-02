import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDayClock } from '../src/ui/dayClock.js';

function setup(kept = {}) {
  const parts = {}, moves = [];
  const $ = q => parts[q] ??= { classList: { toggle() {} }, setAttribute() {}, addEventListener(_, f) { this.input = f; } };
  const store = { get: (k, usual) => kept[k] ?? usual, set: (k, v) => { kept[k] = v; } };
  const clock = makeDayClock({ $, store, turn: h => h > 20 ? 1 : 0, moved: (...a) => moves.push(a) });
  return { clock, parts, moves, kept };
}

test('The button goes between the last hour of the day and the last of the night', () => {
  const { clock, parts, kept } = setup();
  clock.set(9.5);
  assert.equal(clock.text, '09:30');
  assert.equal(parts['#hudHourText'].textContent, '09:30');
  assert.equal(parts['#switchTime'].textContent, 'Switch to night');
  assert.equal(kept.hour, undefined); // only what is chosen is kept
  clock.swap(false);
  assert.equal(clock.text, '22:00');
  assert.equal(parts['#hudSwitchTime'].textContent, 'Switch to day');
  clock.swap(true);
  assert.equal(clock.text, '09:30');
  assert.deepEqual(kept, { hour: 9.5, daytime: 9.5, nighttime: 22 });
});

test('Moving the clock by hand tells from which hour to which', () => {
  const { clock, parts, moves } = setup();
  clock.set(11);
  parts['#hour'].value = '12.5';
  parts['#hour'].input();
  parts['#hudHour'].value = '13.5';
  parts['#hudHour'].input();
  assert.equal(parts['#hourt'].textContent, '13:30');
  assert.deepEqual(moves, [[11, 12.5], [12.5, 13.5]]);
});

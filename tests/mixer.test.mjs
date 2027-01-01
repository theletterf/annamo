import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tap, source, tune, heard, reset } from '../src/sound/mixer.js';

const node = (value = 1) => ({ gain: { value }, connect: to => to, disconnect() {} });
const ctx = { createGain: () => node() };

test('a sound is listed while it plays, and its switch and level reach every copy of it', () => {
  reset();
  const a = node(.5), b = node(.5), taps = [];
  const spy = { createGain: () => { const n = node(); taps.push(n); return n; } };
  const release = tap(spy, 'fx-dog', a, node()); tap(spy, 'fx-dog', b, node());
  assert.deepEqual(heard().map(s => [s.key, s.playing]), [['fx-dog', 2]]);
  tune('fx-dog', { volume: .5 });
  assert.deepEqual(taps.map(n => n.gain.value), [.5, .5]);
  tune('fx-dog', { on: false });
  assert.deepEqual(taps.map(n => n.gain.value), [0, 0]);
  assert.equal(heard()[0].playing, 2); // switched off it still counts as playing
  release();
  assert.equal(heard()[0].playing, 1);
});

test('a silent or ended sound leaves the list after a while, unless it was changed', () => {
  reset();
  const loop = node(0);
  tap(ctx, 'sea-loop', loop, node());
  let playing = 0;
  source('radio', { level: () => playing, apply() {} });
  assert.deepEqual(heard(0), []);
  playing = 1; loop.gain.value = .1;
  assert.equal(heard(0).length, 2);
  playing = 0; loop.gain.value = 0;
  tune('radio', { on: false });
  assert.deepEqual(heard(0).map(s => s.key), ['radio']);
});

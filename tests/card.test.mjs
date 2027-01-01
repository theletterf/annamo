import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Doubts, ENOUGH, LIMIT, fromTable, fromTime, tell, timed } from '../src/render/card.js';

test('a timing takes long enough for the clock, and never holds up the start for long', () => {
  for (const each of [.05, .3, 2, 30, 400]) {
    let spent = 0, most = 0;
    const ms = timed(n => { const took = 5 + each * n; spent += took; most = Math.max(most, took); return took; });
    assert.ok(Math.abs(ms * .262144 / each - 1) < (each < 30 ? .4 : .2), `${each} ms came out as ${ms}`);
    assert.ok(spent < 250 + 2 * (each + 5), `${spent} ms for a layer of ${each}`);
  }
});
test('a slow card is told from a quick one, and a hopeless one is not tried again', () => {
  assert.equal(fromTime(LIMIT.phone * .9, true).slow, false);
  assert.deepEqual([fromTime(LIMIT.phone * 1.1, true).slow, fromTime(LIMIT.phone * 1.1, true).settled], [true, false]);
  assert.equal(fromTime(LIMIT.computer * 9, false).settled, true);
  assert.match(tell(fromTime(9, true)), /9 ms.*slow/);
  assert.match(tell(null), /no answer/);
});
test('Android: the tables of detect-gpu tell a slow phone from a quick one', async t => {
  const loadBenchmarks = async f => JSON.parse(readFileSync(new URL('../node_modules/@pmndrs/detect-gpu/dist/benchmarks/' + f, import.meta.url))).slice(1);
  // The library looks for a page when it is loaded.
  globalThis.window = { devicePixelRatio: 1, navigator: { userAgent: 'Android', platform: 'Linux', maxTouchPoints: 5 } };
  t.after(() => { delete globalThis.window; });
  const { getGPUTier } = await import('@pmndrs/detect-gpu');
  const card = async renderer => fromTable(await getGPUTier({ override: { renderer, isMobile: true, isIpad: false, screenSize: { width: 1080, height: 2400 }, loadBenchmarks } }));
  for (const name of ['Adreno (TM) 610', 'Adreno (TM) 506', 'Mali-G52 MC2', 'PowerVR Rogue GE8320']) assert.equal((await card(name)).slow, true, name);
  for (const name of ['Adreno (TM) 740', 'Mali-G78', 'Samsung Xclipse 940']) assert.equal((await card(name)).slow, false, name);
  assert.equal(await card('Some new card 9000'), null, 'then the drawing is timed');
  assert.equal(fromTable({ type: 'BENCHMARK', fps: ENOUGH - 1, gpu: 'x' }).slow, true);
  assert.equal(fromTable({ type: 'BENCHMARK', fps: 90, gpu: 'x' }).slow, false);
  assert.equal(fromTable({ type: 'BLOCKLISTED', gpu: 'x' }).settled, true);
  for (const type of ['FALLBACK', 'BENCHMARK_FETCH_FAILED']) assert.equal(fromTable({ type, tier: 1 }), null);
  assert.equal(fromTable(undefined), null);
});

const ride = (doubts, minutes, dt, roomy, spent) => { for (let t = 0; t < minutes * 60; t += dt) doubts.step(dt, roomy, spent); };
test('the ride has the last word, and never goes back and forth', () => {
  let kept = { by: 'time', value: 1, slow: false, settled: false };
  const keep = c => { kept = c; };
  ride(new Doubts(kept, keep), 5, 1 / 20, false, false);
  assert.equal(kept.slow, false, 'there was still something to give up');
  ride(new Doubts(kept, keep), 2, 1 / 20, false, true);
  assert.deepEqual([kept.slow, kept.settled], [true, false]);
  ride(new Doubts(kept, keep), 9, 1 / 60, true, false);
  assert.equal(kept.slow, true);
  ride(new Doubts(kept, keep), 11, 1 / 60, true, false);
  assert.deepEqual([kept.slow, kept.settled], [false, true]);
  ride(new Doubts(kept, keep), 2, 1 / 20, false, true);
  ride(new Doubts(kept, keep), 60, 1 / 60, true, false);
  assert.deepEqual([kept.slow, kept.settled], [true, true]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { waiting } from '../src/ui/wait.js';

function page() {
  const parts = { '#jumping': { hidden: true }, '#jumpBar i': { style: {} } };
  return Object.assign(q => parts[q], { parts });
}
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

test('A wait too short to notice shows no bar', async () => {
  const $ = page(), wait = waiting($, { after: 30 });
  await wait.done();
  await sleep(50);
  assert.equal($.parts['#jumping'].hidden, true);
});

test('A long wait shows the bar, which stays until the last of those sharing it is over', async () => {
  const $ = page(), box = $.parts['#jumping'];
  const first = waiting($, { after: 5, least: 0 }), second = waiting($, { after: 0, least: 0 });
  await sleep(20);
  first.set(.5);
  assert.deepEqual([box.hidden, $.parts['#jumpBar i'].style.transform], [false, 'translateX(-50%)']);
  await first.done();
  assert.equal(box.hidden, false);
  await second.done();
  assert.equal(box.hidden, true);
});

test('sky changes share the map overlay and finish in order', async () => {
  const { makeSkyLoading } = await import('../src/ui/skyLoading.js');
  const $ = page(), seen = [];
  $.parts['#jumping span'] = {};
  const loading = makeSkyLoading($, assert.fail);
  const a = loading.run('Preparing weather', async bar => {
    assert.equal($.parts['#jumping'].hidden, false);
    assert.equal($.parts['#jumping span'].textContent, 'Preparing weather');
    bar.set(.5);
    seen.push('weather');
  });
  const b = loading.run('Preparing the new light', async () => {
    assert.equal($.parts['#jumping span'].textContent, 'Preparing the new light');
    seen.push('light');
  });
  assert.equal(loading.active, true);
  await Promise.all([a, b]);
  assert.deepEqual(seen, ['weather', 'light']);
  assert.equal(loading.active, false);
  assert.equal($.parts['#jumping'].hidden, true);
});

test('only the first use of a weather effect needs preparation', async () => {
  const { makeSkyLoading, weatherWarmup } = await import('../src/ui/skyLoading.js');
  const $ = page(), seen = [];
  const loading = makeSkyLoading($, assert.fail);
  const mesh = { clone: () => ({ visible: false }) };
  const prepare = weatherWarmup(loading, kind => kind === 'clear' ? [] : [mesh],
    async stand => { assert.equal(stand.visible, true); seen.push(stand); });
  assert.equal(prepare('clear'), undefined);
  const first = prepare('rain');
  assert.equal(prepare('storm'), undefined);
  await first;
  assert.equal(prepare('rain'), undefined);
  assert.equal(seen.length, 1);
});

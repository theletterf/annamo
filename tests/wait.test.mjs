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
  assert.deepEqual([box.hidden, $.parts['#jumpBar i'].style.width], [false, '50%']);
  await first.done();
  assert.equal(box.hidden, false);
  await second.done();
  assert.equal(box.hidden, true);
});

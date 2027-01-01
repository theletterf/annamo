import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { slowLine, speedOf ,fastLine} from '../src/shared/network.js';

/** The game's code, `megabits` a second fast. */
const code = (megabits, transferSize = 1e6) => ({ name: 'https://game.example/game.js?v=1', transferSize, responseStart: 100, responseEnd: 100 + transferSize * 8 / 1000 / megabits });

test('the speed of the line is taken from the game\'s own code', () => {
  assert.ok(Math.abs(speedOf(code(8)) - 8) < 1e-9);
  assert.equal(slowLine([code(1.6)]), true);
  assert.equal(slowLine([code(10)]), false);
  assert.equal(slowLine([{ ...code(1), name: 'https://game.example/models/a.mesh' }]), false, 'another file does not count');
});
test('a file the browser still had says nothing, then only the browser can tell', () => {
  assert.equal(speedOf(code(.01, 300)), null);
  assert.equal(speedOf(undefined), null);
  assert.equal(slowLine([code(.01, 300)]), false);
  assert.equal(slowLine([], { effectiveType: '3g' }), true);
  assert.equal(slowLine([code(10)], { effectiveType: '3g' }), false, 'what was measured wins');
  assert.equal(slowLine([code(50)], { saveData: true }), true);
});
test('every small picture was made from the large one as it is now', () => {
  const file = f => readFileSync(new URL('../' + f, import.meta.url)), list = Object.entries(JSON.parse(file('tools/assets/small.json')));
  assert.ok(list.length > 10);
  for (const [f, mark] of list) {
    assert.equal(createHash('sha256').update(file(f)).digest('hex').slice(0, 16), mark, `${f} has changed: run tools/assets/small.py`);
    const small = f.startsWith('src/tex/') ? f.replace('tex/', 'tex/small/') : f.replace('.webp', '_small.webp');
    assert.ok(file(small).length < file(f).length / 2, small);
  }
});

test('a line is fast only when something says so, and never on mobile data',()=>{
  const file=mbit=>({name:'x/game.js',transferSize:1e6,responseStart:0,responseEnd:8000/mbit});
  assert.equal(fastLine([file(50)],undefined),true);
  assert.equal(fastLine([file(3),file(30)],undefined),true);
  assert.equal(fastLine([file(5)],{downlink:10}),false);
  assert.equal(fastLine([],{downlink:10}),true);
  assert.equal(fastLine([],undefined),false);
  assert.equal(fastLine([file(50)],{type:'cellular'}),false);
  assert.equal(fastLine([file(50)],{saveData:true}),false);
});

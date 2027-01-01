import test from 'node:test';
import assert from 'node:assert/strict';
import {LINES,compare,fpsTable,table,typical} from '../tools/checks/speed_table.mjs';

const run=(more={})=>({...Object.fromEntries(LINES.map(l=>[l.key,10])),...more});

test('Only a clear difference counts: large enough, and no run among those of the other side',()=>{
  assert.equal(compare([12,12.5,13],[10,10.2,10.4],.1),1);
  assert.equal(compare([8,8.1,8.2],[10,10.2,10.4],.1),-1);
  assert.equal(compare([10.5,10.6,10.7],[10,10.2,10.4],.1),0,'too small');
  assert.equal(compare([10.3,13,14],[10,10.2,10.4],.1),0,'one run lies among the others');
  assert.equal(compare([3,3],[0,0],.02),1,'from nothing to something');
  assert.equal(compare([0,0],[0,0],.02),0);
});

test('The table names what got heavier and what got lighter',()=>{
  const text=table('Test',[run({draws:15,late:0}),run({draws:15,late:0})],[run(),run()]);
  assert.match(text,/### Test: 1 heavier, 1 lighter/);
  assert.match(text,/\| Draw calls per frame \| 10 \| 15 \| 🔺 \+50% \|/);
  assert.match(text,/\| Shaders built while riding \| 10 \| 0 \| 🟢 −100% \|/);
  assert.match(table('Test',[run()],[run()]),/no clear difference/);
  assert.match(table('Test',[run({late:3})],[run({late:0})]),/🔺 \+3 \|/);
  assert.doesNotMatch(table('Test',[run()]),/Change/);
});

test('What holds the machine up in one round does not count',()=>{
  assert.equal(typical([[10,20,30],[10,90,30],[80,20,30]]),20);
});

test('Fewer frames per second are slower, and small differences are none',()=>{
  const side=(frame,card)=>({frame:[[frame,frame]],card:card && [[card,card]]});
  const slow=fpsTable('Test',side(25,12),side(20,10));
  assert.match(slow,/### Test: slower/);
  assert.match(slow,/\| Frames per second \| 50\.0 \| 40\.0 \| 🔺 −20% \|/);
  assert.match(slow,/\| Graphics card per frame \| 10\.0 ms \| 12\.0 ms \| 🔺 \+20% \|/);
  assert.match(fpsTable('Test',side(20,10),side(25,12)),/Test: faster[^]*🟢 \+25%[^]*🟢 −17%/);
  assert.match(fpsTable('Test',side(20.8,10),side(20,10)),/no clear difference/);
  assert.doesNotMatch(fpsTable('Test',side(20),side(20,10)),/Graphics card/);
  assert.match(fpsTable('Test',side(20,10)),/This build/);
});

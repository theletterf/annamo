import test from 'node:test';
import assert from 'node:assert/strict';
import {Finer} from '../src/render/finer.js';
import {pictureSize, smoothed} from '../src/shared/detail.js';

const run=(finer,seconds,frame,ready=true)=>{ for(let t=0;t<seconds;t+=frame) finer.step(frame,ready); };

test('an even ride gets a finer picture, a level at a time, up to the top', ()=>{
  const finer=new Finer(0,2,10);
  run(finer,9,1/60); assert.equal(finer.level,0);
  run(finer,6,1/60); assert.equal(finer.level,1);
  run(finer,60,1/60); assert.equal(finer.level,2);
});
test('it waits for what comes first', ()=>{
  const finer=new Finer(0,2,10);
  run(finer,60,1/60,false); assert.equal(finer.level,0);
});
test('a finer picture that is too much goes at once and is not tried again soon', ()=>{
  const finer=new Finer(0,3,10);
  run(finer,14,1/60); assert.equal(finer.level,1);
  run(finer,4,1/40); assert.equal(finer.level,0);
  run(finer,25,1/60); assert.equal(finer.level,0);
  run(finer,15,1/60); assert.equal(finer.level,1);
});
test('a proven level may stumble once', ()=>{
  const finer=new Finer(2,2,10);
  run(finer,1.3,1/40); assert.equal(finer.level,2);
  run(finer,2.6,1/40); assert.ok(finer.level<2);
});
test('no level draws fewer dots than the usual picture', ()=>{
  const phone={share:.7};
  for(const [w,h,dpr,profile] of [[390,844,3,phone],[430,932,3,phone],[800,1280,1,phone],[1440,900,2,null],[3840,2160,1,null],[1920,1080,1,null]]) {
    let last=0;
    for(let level=0;level<=(profile ? 3 : 2);level++) {
      const {ratio,scale}=pictureSize(w,h,dpr,1,profile,1,level);
      assert.ok(ratio*scale>=last-1e-9, `${w}x${h} level ${level}`);
      last=ratio*scale;
    }
  }
  assert.equal(pictureSize(1440,900,2,1,null,1,2).ratio.toFixed(2),'2.01');
  assert.equal(smoothed(3),true);
  assert.equal(smoothed(2),false);
});

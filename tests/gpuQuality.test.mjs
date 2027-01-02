import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { gpuQuality, probeBlend, historyCut } from '../src/render/gpuQuality.js';

test('a single reflection level per frame preserves the average blend rate',()=>{
  for(const levels of [4,5]){
    const batch=Array.from({length:levels},(_,frame)=>probeBlend(levels,frame));
    assert.deepEqual(batch.map(b=>b.level),Array.from({length:levels},(_,i)=>i));
    assert.ok(Math.abs((1-batch[0].share)-.83**(levels/2))<1e-8);
  }
});

test('temporal history survives normal camera motion and cuts during sharp turns',()=>{
  const front=new Vector3(0,0,-1);
  assert.equal(historyCut(front,new Vector3(.1,0,-1).normalize()),false);
  assert.equal(historyCut(front,new Vector3(1,0,0)),true);
  assert.equal(gpuQuality({isWebGPURenderer:false}),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {graphicsLog,graphicsSample} from '../src/shared/graphicsLog.js';
import {guardDevice} from '../src/render/graphics.js';

function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
function tab(sessionStorage=storage(),localStorage=storage()){
  const page=Object.assign(new EventTarget(),{sessionStorage,localStorage,navigator:{userAgent:'test'},performance,
    setInterval(fn){this.tick=fn;},clearInterval(){this.tick=null;}});
  const shown=[];
  const log=graphicsLog(page,'build',(data,announce)=>shown.push({data,announce}));
  return {page,shown,log};
}
test('device loss survives recovery, preserving the first error and a bounded history',()=>{
  const {page,log}=tab();
  let n=0;
  log.begin('WebGPU',()=>({n:n++}));
  for(let i=0;i<30;i++) page.tick();
  const r={backend:{device:new EventTarget()}};
  const fail=guardDevice(r,(error,source)=>log.fail(source,error,true));
  r.onDeviceLost({message:'lost on the road',reason:'unknown'});
  fail(Error('secondary'));
  const {shown}=tab(page.sessionStorage,page.localStorage);
  assert.equal(shown.length,1);
  assert.equal(shown[0].announce,true);
  const {samples,failure}=shown[0].data;
  assert.equal(samples.length,13);
  assert.equal(samples.at(-1).n,31);
  assert.equal(failure.source,'Device lost');
  assert.equal(failure.message,'lost on the road');
  assert.equal(tab(page.sessionStorage,page.localStorage).shown[0].announce,false);
});
test('a killed tab leaves samples, a normal navigation leaves no failure',()=>{
  const {page,log}=tab();
  log.begin('WebGPU',()=>({tiles:45}));
  const {shown}=tab(page.sessionStorage,page.localStorage);
  assert.match(shown[0].data.failure.message,/unknown/);
  assert.equal(shown[0].data.samples[0].tiles,45);
  const normal=tab();
  normal.log.begin('WebGL 2',()=>({}));
  normal.page.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(tab(normal.page.sessionStorage,normal.page.localStorage).shown,[]);
});
test('a frame exception includes the stack and renderer counters with storage blocked',()=>{
  const {log,shown}=tab(null,null);
  log.begin('WebGPU',()=>graphicsSample({info:{memory:{total:42}}},null,'high',17));
  log.fail('Frame exception',Error('bad texture'));
  assert.match(shown[0].data.failure.stack,/bad texture/);
  assert.equal(shown[0].data.samples[0].trackedBytes,42);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {graphicsURL,guardDevice,guardFrame,gpuFrames,gpuRatio,rendererChoice,tryWebGPU,wantsWebGPU} from '../src/render/graphics.js';

test('Explicit renderer links preserve the route, hour, benchmark and hash',()=>{
  const base='https://simbarna.com/?at=50%2C75&t=22&bench=1#where';
  const native=graphicsURL(base,true);
  assert.equal(native.searchParams.get('webgpu'),'1');
  const fallback=graphicsURL(native,false);
  assert.equal(fallback.searchParams.get('webgpu'),'0');
  fallback.searchParams.delete('webgpu');
  assert.equal(fallback.href,base);
});

test('Desktop defaults to WebGPU, touch defaults to WebGL and a recovery URL overrides both',()=>{
  const choice=(search,saved,touch)=>wantsWebGPU(rendererChoice(new URLSearchParams(search),saved),touch);
  assert.equal(choice('',null,false),true);
  assert.equal(choice('',null,true),false);
  assert.equal(choice('','webgl',false),false);
  assert.equal(choice('','webgpu',true),true);
  assert.equal(choice('webgpu=0','webgpu',false),false);
  assert.equal(choice('webgpu=1','webgl',true),true);
});

test('one recovery navigation even if device loss follows a shader error',()=>{
  const device=new EventTarget(), renderer={backend:{device}}, seen=[];
  const fail=guardDevice(renderer,e=>seen.push(e));
  device.dispatchEvent(Object.assign(new Event('uncapturederror'),{error:'shader'}));
  renderer.onDeviceLost('lost');
  fail('again');
  assert.deepEqual(seen,['shader']);
});

test('a later render exception recovers once even if the device also fails',()=>{
  const renderer={backend:{device:new EventTarget()}}, seen=[], times=[];
  const fail=guardDevice(renderer,e=>seen.push(e));
  const error=new Error('render failed');
  const frame=guardFrame(now=>{
    times.push(now);
    if(now>10) throw error;
  },fail);
  frame(10);
  assert.deepEqual(seen,[]);
  frame(20);
  renderer.onDeviceLost('lost');
  assert.deepEqual(times,[10,20]);
  assert.deepEqual(seen,[error]);
});

test('WebGPU fits Retina, ultrawide and ordinary windows within both limits',()=>{
  assert.equal(gpuRatio(1280,720,1.5,8192),1.5);
  assert.equal(gpuRatio(5120,2880,1.5,8192),.5);
  assert.equal(gpuRatio(10000,100,1,8192),8192/10000);
  assert.equal(gpuRatio(2560,1440,.85,8192),.85);
});

test('WebGPU survives ordinary navigation and escapes a killed tab on restore',()=>{
  const data=new Map(), sessionStorage={
    getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)
  };
  const page=()=>Object.assign(new EventTarget(),{
    sessionStorage, location:new URL('https://example.org/?webgpu=1&t=22#here'),
    history:{replaceState(state,title,url){ this.url=url.href; }}
  });
  const first=page();
  assert.ok(tryWebGPU(first));
  first.dispatchEvent(new Event('pagehide'));
  assert.equal(data.size,0);
  first.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
  const restored=page();
  assert.equal(tryWebGPU(restored),false);
  assert.equal(restored.history.url,'https://example.org/?webgpu=0&t=22#here');
  assert.ok(tryWebGPU(page()));
});

test('blocked storage does not prevent WebGPU startup',()=>{
  assert.ok(tryWebGPU(new EventTarget()));
});

test('a busy GPU holds the next animation frame until one picture finishes',async()=>{
  const work=[], queue={onSubmittedWorkDone(){
    return new Promise((resolve,reject)=>work.push({resolve,reject}));
  }};
  let frames=0;
  const failures=[], next=gpuFrames(queue,()=>frames++,e=>failures.push(e));
  next();
  assert.equal(frames,1);
  next();
  assert.equal(frames,1);
  work[0].resolve();
  await Promise.resolve();
  assert.equal(frames,2);
  next();
  work[1].reject('device failed');
  work[2].resolve();
  await Promise.resolve();
  assert.equal(frames,2);
  assert.deepEqual(failures,['device failed']);
});

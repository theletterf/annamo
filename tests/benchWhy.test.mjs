import test from 'node:test';
import assert from 'node:assert/strict';
import {breakdown,worstStretch,lapReport,slowFrom,makeWatch,turnsReport,lapsOf,CUTS,HIDDEN,MIRRORS,LAPS,LAPS_TIME} from '../src/render/benchWhy.js';
import {pictureSize} from '../src/shared/detail.js';

// A minute at 60 a second. Shadows are drawn every third frame and hold up the one after.
const ride=()=>Array.from({length:3600},(_,i)=>({ms:i%3===1 ? 30 : 17,script:i%3===1 ? 9 : 6,logic:2,streets:1,draw:3,shadow:i%3===0,mirror:false,second:i/60}));

test('The breakdown shows which work slow frames follow',()=>{
  const text=breakdown(ride()).join('\n');
  assert.match(text,/Slow frames \(over 23\.0 ms\): 33%/);
  assert.match(text,/9\.0 ms in slow frames, 6\.0 ms in others/);
  assert.match(text,/shadows are drawn: 0%, one frame later 100%, two later 0%/);
  assert.match(text,/reflections are drawn: none/);
  assert.deepEqual(breakdown([]),[]);
  assert.doesNotMatch(breakdown(ride().map(r=>({...r,shadow:true}))).join('\n'),/shadows/);
});

test('Laps go to the slowest stretch whose streets are still standing',()=>{
  const rows=Array.from({length:3600},(_,i)=>({ms:i>=600 && i<900 || i>=2700 && i<3000 ? 40 : 17,second:i/60}));
  assert.ok(Math.abs(worstStretch(rows,5)-45)<=.5);
});

const fake=()=>{ const calls=[], gl={drawElements(){ calls.push('gl'); }};
  for(const n of ['drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']) gl[n]=()=>{};
  const g={fits:0,fit(){ g.fits++; },sky:{probe:{one(){},step(){ calls.push('probe'); }}},
    renderer:{shadowMap:{needsUpdate:true,render(){ calls.push('shadow'); }},renderBufferDirect(){ calls.push('mesh'); },getContext:()=>gl}};
  return {g,gl,calls}; };

test('Each lap leaves out one thing, and afterwards everything is back',()=>{
  const {g,gl,calls}=fake(), w=makeWatch(g,true);
  const draw=()=>{ calls.length=0; gl.drawElements(); g.renderer.shadowMap.render([1]); g.sky.probe.step(); g.renderer.renderBufferDirect(0,0,{},0,{isInstancedMesh:true}); return calls.join(' '); };
  const full='gl shadow probe mesh', gone={card:'gl ',shadow:'shadow ',mirror:'probe ',copies:' mesh'};
  assert.equal(draw(),full);
  LAPS.forEach((k,i)=>{
    const lap=w.lap((i*5.8+1)*1000,40);
    assert.equal(lap.i,i); assert.ok(lap.counts);
    assert.equal(draw(),gone[k] ? full.replace(gone[k],'') : full);
    assert.equal(w.dots,{few:.9,dots:.5}[k] ?? 1); assert.equal(w.still,k==='logic');
  });
  assert.equal(g.fits,4);
  assert.equal(w.lap(LAPS_TIME*1000+1,40),null);
  assert.equal(draw(),full); assert.equal(w.still,false);
});

test('Time is counted to the part at work, and to the frame it belongs to',()=>{
  const {g}=fake(), w=makeWatch(g), wait=ms=>{ const t=performance.now(); while(performance.now()-t<ms); };
  w.begin(0); w.at('logic'); wait(4); w.at('draw'); g.renderer.shadowMap.render([1]); wait(8); w.end();
  assert.equal(w.took(17),null);
  w.begin(1);
  const r=w.took(17);
  assert.ok(r.logic>=4 && r.draw>=8 && r.streets===0 && Math.abs(r.script-r.logic-r.draw)<1e-9);
  assert.ok(r.shadow && !r.mirror && r.ms===17 && r.second===0);
});

test('A lap without most dots draws a quarter of them',()=>{
  const profile={share:.7}, a=pictureSize(393,695,3,1,profile), b=pictureSize(393,695,3,1,profile,.5);
  assert.equal(b.ratio,a.ratio); assert.equal(b.scale*2,a.scale);
});

test('Each cut stands beside the laps with everything on before and after it',()=>{
  const rows=LAPS.flatMap((k,lap)=>Array(60).fill({ms:lap===0 ? 20 : k==='few' ? 10 : 12.5,lap}));
  const lines=lapReport(rows);
  assert.equal(lines.length,CUTS.length+1);
  assert.match(lines[1],/A fifth fewer dots: 100\.0 FPS, 10\.0 ms at 95% \(before 50\.0, after 80\.0\)/);
  assert.ok(LAPS.every((k,i)=>(k==='all')===(i%2===0)));
  assert.ok(slowFrom([{ms:10}])>13);
});

test('With why=hidden, laps draw what houses hide by turns, and it ends left out',()=>{
  const {g}=fake(); g.behind={on:true}; const w=makeWatch(g,'hidden');
  HIDDEN.forEach((k,i)=>{ assert.equal(w.lap((i*5.8+1)*1000,40).i,i); assert.equal(g.behind.on,k==='all'); });
  assert.equal(w.lap(HIDDEN.length*5800+1,40),null); assert.equal(g.behind.on,true);
  const text=turnsReport(HIDDEN.flatMap((k,lap)=>Array(60).fill({ms:k==='all' ? 16 : 20,draw:k==='all' ? 2 : 3,lap}))).join('\n');
  assert.match(text,/left out: 62\.5 FPS, 16\.0 ms at 95%, script for drawing 2\.0 ms \(laps 62\.5, /);
  assert.match(text,/as before: 50\.0 FPS/);
});

test('With why=reflections, only the reflections change by turns, and their frames are told apart',()=>{
  const {g}=fake(); g.behind={on:true,mirrors:true}; const w=makeWatch(g,'reflections');
  MIRRORS.forEach((k,i)=>{ w.lap((i*5.8+1)*1000,40); assert.equal(g.behind.mirrors,k==='all'); assert.equal(g.behind.on,true); });
  assert.equal(w.lap(MIRRORS.length*5800+1,40),null); assert.equal(g.behind.mirrors,true);
  const rows=MIRRORS.flatMap((k,lap)=>Array.from({length:60},(_,i)=>({ms:i<6 ? (k==='all' ? 18 : 30) : 16,draw:2,lap,mirror:i<6})));
  const text=turnsReport(rows,'reflections').join('\n');
  assert.match(text,/left out of reflections: 61\.7 FPS/); assert.match(text,/drawn whole, as before: 57\.5 FPS/);
  assert.match(text,/30 frames, 18\.0 ms typical, 18\.0 ms on average, 0% slow with it left out; 24 frames, 30\.0 ms typical, 30\.0 ms on average, 100% slow as before/);
});

test('WebGPU comparison laps use cuts that work through both renderers',async()=>{
  const {lapsOf,lapReport}=await import('../src/render/benchWhy.js');
  const order=lapsOf(true,false);
  assert.deepEqual(order,['all','few','all','mirror','all','logic','all','dots','all']);
  assert.match(lapReport([],false).join('\n'),/Reflections not renewed/);
  assert.doesNotMatch(lapReport([],false).join('\n'),/Nothing sent to the graphics card/);
});

test('the WebGPU reflection comparison freezes and restores probe updates',()=>{
  let faces=0;
  const probe={one(){faces++;},step(){this.one(0);}};
  const watch=makeWatch({renderer:{isWebGPURenderer:true},sky:{probe}},true);
  watch.begin(0);
  probe.step();
  watch.choose('mirror');
  probe.step();
  assert.equal(faces,1);
  watch.choose('all');
  probe.step();
  assert.equal(faces,2);
  watch.begin(1);
  assert.equal(watch.took(17).mirror,true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {Weather,KINDS,wet} from '../src/sky/weather.js';
import {aim,bolt,SPIRES,NEAR,FAR} from '../src/sky/storm.js';
import {land} from '../src/shared/land.js';

land.load({nx:2,nz:2,x0:0,z0:0,d:[12,0,0,0]});
const dice=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const run=(w,seconds,each)=>{ for(let i=0;i<seconds*60;i++) { w.step(1/60); each?.(i/60); } };

test('A storm brings what a shower has, and more of it',()=>{
  const gust=kind=>{ const w=new Weather(); w.set(kind,true); let m=0; run(w,60,()=>m=Math.max(m,w.gust)); return m; };
  assert.ok(gust('storm')>gust('rain')*1.3);
  const w=new Weather(); w.set('storm'); run(w,10); assert.equal(w.storm,1); assert.equal(w.rain,1); assert.equal(wet.uStorm.value,1);
  w.set('rain'); run(w,10); assert.equal(w.storm,0); assert.equal(w.rain,1);
  w.set('clear'); run(w,10); assert.equal(w.rain,0); assert.equal(w.flash,0);
});

test('Settings saved before storms existed still work',()=>{
  const w=new Weather(); for(const [was,is] of [[true,'rain'],[false,'clear'],['storm','storm'],['hail','clear'],[undefined,'clear']]) { w.set(was,true); assert.equal(w.kind,is); assert.equal(w.on,is!=='clear'); }
  assert.deepEqual(KINDS,['clear','rain','storm','calima','snow']);
});

test('Thunder follows its bolt at the speed of sound, louder when near',()=>{
  for(const [dist,least,most] of [[400,1.2,1.5],[2400,.1,.5]]) {
    const w=new Weather(); let hit; w.strike=()=>{ hit??=now; return dist; }; let now=0,heard; w.set('storm',true);
    run(w,60,t=>{ now=t; const v=w.consumeThunder(); if(v && hit!==undefined && heard===undefined && Math.abs(t-hit-dist/343)<.1) heard=v; });
    assert.ok(hit!==undefined && heard>=least && heard<=most,`${dist} m: ${hit} ${heard}`);
  }
});

test('Lightning never flickers fast, and stays a soft glow for those who ask for less motion',()=>{
  const peaks=calm=>{ const w=new Weather(); w.calm=calm; let bolts=0; w.strike=()=>{ bolts++; return 900; }; w.set('storm',true); const at=[]; let a=0,b=0,top=0;
    run(w,300,t=>{ if(b>a && b>w.flash && b>.05) at.push(t); a=b; b=w.flash; top=Math.max(top,b); }); return {at,bolts,top}; };
  const p=peaks(false); assert.ok(p.bolts>12); assert.ok(p.top>.7);
  for(let i=3;i<p.at.length;i++) assert.ok(p.at[i]-p.at[i-3]>1,'more than three flashes in a second');
  const c=peaks(true); assert.equal(c.bolts,0); assert.ok(c.top>.05 && c.top<.2);
});

test('Bolts reach from the clouds to the ground, and landmarks get their share',()=>{
  const r=dice(7), eye={x:900,y:20,z:-1500}; let spires=0;
  for(let i=0;i<300;i++) {
    const p=aim(eye,{x:0,z:-1},r); assert.ok(p.dist>=NEAR-1 && p.dist<5200 && Number.isFinite(p.y));
    if(SPIRES.some(([x,z])=>x===p.x && z===p.z)) spires++; else assert.ok(p.dist<=FAR+1);
    if(i%10) continue;
    const parts=bolt(p,r); assert.ok(parts.length>=64 && parts.length<900,String(parts.length));
    assert.ok(parts.every(s=>s.length===8 && s.every(Number.isFinite)));
    const [x,y,z]=parts[63].slice(3); assert.deepEqual([x,y,z],[p.x,p.y,p.z]); // the channel comes first and ends at the foot
    assert.ok(parts[0][1]>p.y+900);
  }
  assert.ok(spires>40 && spires<140,String(spires));
});

test('snow settles slowly, wets nothing and melts when it clears', () => {
  const w=new Weather(); w.set('snow');
  for(let i=0;i<600;i++) w.step(.1);
  assert.equal(w.fall,1); assert.equal(w.cover,1); assert.equal(w.rain,0); assert.equal(w.ground,0);
  w.set('clear'); for(let i=0;i<600;i++) w.step(.1);
  assert.equal(w.fall,0); assert.equal(w.cover,0);
  w.set('snow',true); assert.equal(w.cover,1);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {driveBicycle,lands,pedal,rollsAt,stands,WHEEL} from '../src/player/bicycle.js';
import {integrateMove,switchTravel,travel} from '../src/player/travel.js';
import {chainLine} from '../src/traffic/chainLine.js';
import {softAt,softGround} from '../src/street/softGround.js';

function bicycle(more={}){ const me={x:0,z:0,yaw:0,vy:0}; switchTravel(me,'bike'); return Object.assign(me,more); }
function ride(me,seconds,asked,about,each){ for(let i=0;i<Math.round(seconds*100);i++){ driveBicycle(me,.01,asked,about); integrateMove(me,.01); each?.(); } return me; }

test('legs give power: it leaves quickly, gains less and less, and a sprint is faster',()=>{
  const me=bicycle(), at=[]; for(let s=0;s<12;s++){ ride(me,1,{go:1}); at.push(me.v); }
  assert.ok(at[0]>1.4 && at[0]<2.6,`${at[0]} m/s after a second`);
  assert.ok(at[1]-at[0]>at[4]-at[3] && at[11]>7 && at[11]<=7.5,at.map(v=>v.toFixed(1)).join(' '));
  const fast=ride(bicycle(),25,{go:1,boost:true}); assert.ok(fast.v>11.5 && fast.v<=travel.bike.max);
});
test('it rolls on by itself, and the faster it is the sooner the air takes it',()=>{
  const slow=ride(bicycle({v:4}),1,{}), fast=ride(bicycle({v:12}),1,{});
  assert.ok(4-slow.v<.5 && 12-fast.v>.6);
  assert.equal(ride(bicycle({v:4}),60,{}).v,0);
});
test('grass and sand hold it back, and grip less',()=>{
  const top=surface=>ride(bicycle(),30,{go:1},{surface}).v, road=top('road'), grass=top('grass'), sand=top('sand');
  assert.ok(road>grass && grass>sand && sand>1,[road,grass,sand].join(' '));
  const bend=surface=>ride(bicycle({v:7}),1,{go:1,turn:1},{surface}).yaw;
  assert.ok(bend('road')>bend('sand')*1.1);
  assert.ok(ride(bicycle(),6,{go:1},{surface:'cobbles'}).rattle>ride(bicycle(),6,{go:1}).rattle*3);
});
test('the bar first goes a little the other way, then into the turn',()=>{
  const me=bicycle({v:8}); let other=0; ride(me,.25,{go:1,turn:1},{},()=>{ other=Math.min(other,me.bars); });
  assert.ok(other<-.02 && me.lean>0,`${other}`);
  ride(me,1,{go:1,turn:1}); assert.ok(me.bars>.02);
});
test('a wheelie stays up a while, then the front wheel comes down',()=>{
  const me=ride(bicycle({v:5}),2,{go:1,wheel:true}); assert.ok(me.pitch>.45 && me.pitch<.85,`${me.pitch}`);
  ride(me,8,{go:1,wheel:true}); assert.ok(Math.abs(me.pitch)<.05);
  const nose=ride(bicycle({v:9}),.7,{brake:1,wheel:true}); assert.ok(nose.pitch<-.3);
  ride(nose,3,{}); assert.equal(nose.pitch,0);
});
test('a locked rear wheel slides, brakes and finds its grip again',()=>{
  const me=ride(bicycle({v:9}),.7,{turn:1,skid:true}); assert.ok(me.locked && me.v<8 && me.slip>.3);
  ride(me,2,{go:1}); assert.ok(!me.locked && Math.abs(me.slip)<.02);
});
test('a wheel climbs a kerb before it is on it, and the front one first',()=>{
  const kerb=(x,z)=>z<-1 ? .14 : 0;
  assert.equal(rollsAt(kerb,0,0,0,-1),0);
  const on=rollsAt(kerb,0,-.85,0,-1); assert.ok(on>.05 && on<.14,`${on}`);
  assert.ok(.19<WHEEL);
  const me=bicycle({v:5}); let steep=0, fork=0, seat=0, first=null, front=null;
  for(let i=0;i<60;i++){
    me.z-=.05; const s=stands(me,.01,kerb);
    steep=Math.max(steep,s.slope); fork=Math.min(fork,me.fork); seat=Math.min(seat,me.seat);
    if(fork<-.005) front??=i; if(seat<-.005) first??=i;
  }
  assert.ok(steep>.08 && fork<-.01 && seat<-.005 && front<first,`${steep} ${fork} ${seat}`);
  for(let i=0;i<200;i++) assert.ok(Math.abs(stands(me,.01,kerb).bob)<.09);
  assert.ok(Math.abs(me.fork)<.001 && Math.abs(stands(me,.01,kerb).y-.14)<1e-9);
  lands(me,4); stands(me,.02,kerb); assert.ok(me.fork<0);
});
test('an even slope does not shake it, and a jump elsewhere does not either',()=>{
  const me=bicycle({v:8}), hill=(x,z)=>-z*.08; let most=0;
  for(let i=0;i<300;i++){ me.z-=.08; const s=stands(me,.01,hill); if(i>150) most=Math.max(most,Math.abs(s.bob)); }
  assert.ok(most<.002,`${most}`);
  me.z=-4000; assert.equal(stands(me,.01,hill).hit,0);
});
test('pedals turn while one pedals and come level when not',()=>{
  const me=bicycle({v:5}); for(let i=0;i<300;i++) pedal(me,.01,1,false);
  assert.ok(me.stride>2 && me.stride<4); const was=me.stride;
  for(let i=0;i<400;i++) pedal(me,.01,0,false);
  assert.ok(me.stride>was-.05 && Math.abs(Math.abs(Math.sin(me.stride*2*Math.PI))-1)<.01,`${me.stride}`);
  me.v=0; for(let i=0;i<100;i++) pedal(me,.01,0,false); assert.ok(me.down>.99);
});
test('what lies on a square is known by its feel, the uppermost first',()=>{
  const box=(a,b)=>[[a,a,b,a,b,b,a,b]], soft=softGround([['park',box(0,50)],['court',box(5,9)],['gravel',box(10,20)]]);
  assert.equal(softAt(soft,2,2),'grass'); assert.equal(softAt(soft,15,15),'gravel'); assert.equal(softAt(soft,60,2),null); assert.equal(softAt(undefined,1,1),null);
});
test('the chain is one closed line over its wheels',()=>{
  const line=chainLine(); let was=line.at(0);
  for(let s=.005;s<=line.length+.005;s+=.005){ const p=line.at(s); assert.ok(Math.hypot(p.a-was.a,p.b-was.b)<.0055,`${s}`); was=p; }
  assert.ok(line.length>1.2 && line.length<1.6,`${line.length} m`);
});

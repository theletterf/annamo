import {test} from 'node:test';
import assert from 'node:assert/strict';
import {driveCar,driveScooter,kick,bounce,upset} from '../src/player/handling.js';
import {driveBicycle} from '../src/player/bicycle.js';
import {switchTravel} from '../src/player/travel.js';

function player(id){
  const me={x:0,z:0,yaw:0};
  switchTravel(me,id);
  return me;
}
const run=(seconds,step)=>{ for(let i=0;i<Math.round(seconds*100);i++) step(); };
const ride=(me,{go=0,brake=0,turn=0,boost=false,skid=false}={})=>me.travel==='scooter'
  ? driveScooter(me,.01,{go,brake,turn,boost,skid})
  : me.travel==='bike' ? driveBicycle(me,.01,{go,brake,turn,boost,skid})
  : driveCar(me,.01,go,brake,turn,boost,{skid});

test('each gets to speed, stops, and turns the way it is steered',()=>{
  for(const [id,top,boost] of [['bike',12.5,true],['scooter',12.5,false],['car',120/3.6,false]]){
    const me=player(id);
    run(40,()=>ride(me,{go:1,boost}));
    assert.ok(me.v>top*.85 && me.v<=top+1e-9,`${id} reaches ${me.v}`);
    me.v=8;
    run(1.5,()=>ride(me,{go:1,turn:1}));
    assert.ok(me.yaw>.6,`${id} turned ${me.yaw}`);
    assert.ok(id==='car'?me.lean<0:me.lean>.2,`${id} leans ${me.lean}`); // a car rolls out of a turn, two wheels lean in
    run(3,()=>ride(me,{go:1}));
    assert.ok(Math.abs(me.yawRate)<.02 && Math.abs(me.lean)<.02,`${id} straightens`);
    run(8,()=>ride(me,{brake:1}));
    assert.ok(id==='bike'?me.v===0:me.v<=0,`${id} stops`);
  }
});

test('the car pulls away without leaping and a two-wheeler leans before it turns',()=>{
  const car=player('car'); let t=0;
  while(car.v<100/3.6 && t<30){ ride(car,{go:1}); t+=.01; }
  assert.ok(t>7 && t<14,`0-100 in ${t.toFixed(1)} s`);
  const bike=player('bike'); bike.v=7;
  run(.1,()=>ride(bike,{turn:1}));
  assert.ok(bike.yaw<.05 && bike.lean>0);
});

test('the handbrake lets the tail go and it comes back',()=>{
  const car=player('car'); car.v=15;
  run(.8,()=>ride(car,{turn:1,skid:true}));
  assert.ok(Math.abs(car.lat)>1,`lat ${car.lat}`);
  run(2,()=>ride(car,{go:1}));
  assert.ok(Math.abs(car.lat)<.15 && Math.abs(car.slip)<.05);
});

test('a kerb jolts and a hard hit wobbles, and both die away',()=>{
  const me=player('bike'); me.v=7;
  assert.ok(kick(me,.12)>0);
  let high=0; run(.2,()=>{ high=Math.max(high,bounce(me,.01)); });
  assert.ok(high>.01 && high<=.09,`bob ${high}`);
  run(2,()=>bounce(me,.01));
  assert.ok(Math.abs(me.bob)<.002);
  upset(me,10);
  assert.ok(me.v<7 && me.wobble>0);
  run(3,()=>ride(me,{}));
  assert.equal(me.wobble,0);
});

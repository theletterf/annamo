import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  drive,integrateMove,limitSpeed,resolveWalls,
  resolveWallImpact,resolveCarBump,carGearRpm,switchTravel,travel
} from '../src/player/travel.js';
import {driveScooter,driveCar} from '../src/player/handling.js';
import {driveBicycle} from '../src/player/bicycle.js';

function player(id){
  const me={x:0,z:0,yaw:0};
  switchTravel(me,id);
  return me;
}

test('switches retain position and heading, dropping speed, lean and tricks',()=>{
  const me={x:15,z:-24,yaw:.7,v:25,lean:1,pitch:1,vy:1,h:.6,hands:true};
  for(const id of Object.keys(travel)){
    switchTravel(me,id);
    assert.deepEqual([me.x,me.z,me.yaw],[15,-24,.7]);
    assert.deepEqual([me.v,me.h,me.vy,me.lean,me.pitch,me.hands],[0,0,0,0,0,false]);
  }
});

test('foot can turn in place, walk, run, stop and back up',()=>{
  const p=player('foot');
  drive(p,.1,0,0,1,false);
  assert.ok(p.yaw>0 && p.v===0);
  for(const [go,back,run,want] of [[1,0,false,1.55],[1,0,true,5],[0,0,false,0],[0,1,false,-1.65]]){
    for(let i=0;i<60;i++) drive(p,1/60,go,back,0,run);
    assert.equal(p.v,want);
  }
});

test('car reaches 120 km/h, stays capped downhill and brakes into limited reverse',()=>{
  const p=player('car');
  for(let i=0;i<4000;i++) driveCar(p,.01,1,0,0,false);
  assert.ok(Math.abs(p.v*3.6-120)<1e-8);
  assert.equal(limitSpeed('car',p.v+4),120/3.6);
  for(let i=0;i<600;i++) driveCar(p,.01,0,1,0,false);
  assert.equal(p.v,-4);
});

test('bicycle coasts, sprints and cannot reverse under braking',()=>{
  const p=player('bike');
  for(let i=0;i<1200;i++) driveBicycle(p,.01,{go:1,brake:0,turn:0,boost:true});
  assert.ok(p.v>12 && p.v<=12.5);
  const fast=p.v;
  driveBicycle(p,.01,{go:0,brake:0,turn:1,boost:false});
  for(let i=0;i<60;i++) driveBicycle(p,.01,{go:0,brake:0,turn:1,boost:false});
  assert.ok(p.v<fast && p.lean>0);
  for(let i=0;i<300;i++) driveBicycle(p,.01,{go:0,brake:1,turn:0,boost:false});
  assert.equal(p.v,0);
});

test('car nose collides before the player centre reaches a wall',()=>{
  const wall={out(p,r){if(p.z-r < -1.3){p.z=r-1.3;return [0,1];}}};
  const p=player('car');
  assert.deepEqual(resolveWalls(p,wall),[0,1]);
  assert.ok(p.z>.2);
  assert.equal(resolveWalls(player('foot'),wall),undefined);
});

test('car carves Eixample corners briskly with outward roll, brake dive, and handbrake drift',()=>{
  const p=player('car');
  // Launch squat and brisk 0-50 km/h city acceleration.
  for(let i=0;i<250;i++) driveCar(p,.01,1,0,0,false);
  assert.ok(p.v*3.6>35,`expected brisk city launch > 35 km/h in 2.5s, got ${(p.v*3.6).toFixed(1)}`);
  assert.ok(p.dive>0,'accelerating car should squat slightly');

  // Cornering right at 43 km/h should carve 90 deg crisply (< 2 s) and roll outward (lean < 0).
  p.v=12; p.yaw=0; p.steer=0; p.yawRate=0; p.lat=0;
  for(let i=0;i<180;i++){ driveCar(p,.01,1,0,1,false); integrateMove(p,.01); }
  assert.ok(p.yaw>1.2,`expected most of a city corner in 1.8s, got ${(p.yaw*57.3).toFixed(1)} deg`);
  assert.ok(p.lean<0,'turning right in car should roll body outward (lean < 0)');

  // Handbrake drift builds real lateral slip velocity and recovers cleanly on release.
  const drift=player('car'); drift.v=15;
  for(let i=0;i<80;i++) driveCar(drift,.01,0,0,1,false,{skid:true});
  assert.ok(Math.abs(drift.lat)>1.2 && Math.abs(drift.slip)>.15,`expected real handbrake slide, lat=${drift.lat} slip=${drift.slip}`);
  for(let i=0;i<160;i++) driveCar(drift,.01,1,0,0,false,{skid:false});
  assert.ok(Math.abs(drift.lat)<.15 && Math.abs(drift.slip)<.05,'drift should recover cleanly when straight');

  // Braking produces nose dive and brief standstill hold before reverse engages.
  const stop=player('car'); stop.v=5;
  for(let i=0;i<70;i++) driveCar(stop,.01,0,1,0,false);
  assert.ok(stop.v===0,'brief brake-hold prevents instant reverse on stopping');
  assert.ok(stop.dive<0,'hard braking should pitch car nose down');

  // Wet roads lengthen stopping distance compared to dry.
  const dry=player('car'), wet=player('car'); dry.v=wet.v=18;
  for(let i=0;i<100;i++){ driveCar(dry,.01,0,1,0,false,{wet:0}); driveCar(wet,.01,0,1,0,false,{wet:1}); }
  assert.ok(wet.v>dry.v+1,'wet road should reduce car braking deceleration');

  // 5-speed gear ratios progress monotonically from 1 to 5.
  assert.equal(carGearRpm(2).gear,1);
  assert.equal(carGearRpm(32).gear,5);
  assert.ok(carGearRpm(14).rpm>=0 && carGearRpm(14).rpm<=1);
});

test('scooter carves smoothly at speed, slides with skid, self-centers, and keeps stunts',()=>{
  const s=player('scooter');
  // Cruise acceleration and nimble 45 km/h turning.
  for(let i=0;i<600;i++) driveScooter(s,.01,{go:1,turn:0});
  assert.ok(s.v>11.5 && s.v<=12.5,`expected scooter cruise near 45 km/h, got ${(s.v*3.6).toFixed(1)} km/h`);
  s.yaw=0;
  for(let i=0;i<150;i++){ driveScooter(s,.01,{go:1,turn:1}); integrateMove(s,.01); }
  assert.ok(s.yaw>.7,`expected nimble scooter turn at 45 km/h, got ${(s.yaw*57.3).toFixed(1)} deg`);
  assert.ok(s.lean>.3,'scooter should lean inward into right turns');

  // Releasing turn self-centers handlebars quickly.
  const prevSteer=Math.abs(s.steer);
  for(let i=0;i<20;i++) driveScooter(s,.01,{go:1,turn:0});
  assert.ok(Math.abs(s.steer)<prevSteer*.2,'handlebars should self-center rapidly');

  // Powerslide (`skid`) creates real lateral motion and slip angle.
  const sl=player('scooter'); sl.v=11;
  for(let i=0;i<60;i++) driveScooter(sl,.01,{go:0,turn:1,skid:true});
  assert.ok(Math.abs(sl.lat)>.6 && Math.abs(sl.slip)>.3,`expected scooter powerslide, lat=${sl.lat} slip=${sl.slip}`);

  // Boosted speed and wheelie stunt still work.
  const stunt=player('scooter');
  for(let i=0;i<700;i++) driveScooter(stunt,.01,{go:1,boost:true,wheel:true});
  assert.ok(stunt.v>23 && stunt.pitch>.5);
});

test('glancing wall scrapes glide smoothly while head-on crashes stop cleanly',()=>{
  // Wall running along Z (normal +X = [1, 0]), car heading mostly -Z with 15 deg angle into wall (-X).
  const glance=player('car');
  glance.yaw=-.26; glance.v=15;
  const impG=resolveWallImpact(glance,[1,0],.016);
  assert.ok(impG>2 && impG<5,'shallow wall scrape should register moderate normal impact');
  assert.ok(glance.v>11,`shallow scrape should preserve >70% speed, got ${glance.v.toFixed(2)}`);

  // Head-on hit into wall normal [0, 1] while moving -Z.
  const headOn=player('car');
  headOn.yaw=0; headOn.v=15;
  const impH=resolveWallImpact(headOn,[0,1],.016);
  assert.ok(impH>14);
  assert.ok(headOn.v<=0,'head-on wall crash should cancel forward velocity');

  // Traffic sideswipe preserves forward travel while bouncing slightly sideways.
  const swipe=player('car');
  swipe.yaw=0; swipe.v=12; swipe.lat=-2;
  const impB=resolveCarBump(swipe,1,0);
  assert.ok(impB>1.5 && swipe.v>8);
});

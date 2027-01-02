import {streamingHeight, CRUISE_VORTEX, MAX_VORTEX} from '../src/shared/aircraft.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planTiles, mobileBuildBudget} from '../src/street/stream.js';

function street(){
  const files=new Map(), requested=[];
  return {
    near:300, files, requested,
    far(i,j,x){return Math.max(0,Math.abs(i*400+200-x)-200)},
    wanted(x,z,r){
      return [-2,-1,0,1,2,3].map(i=>[this.far(i,0,x),i,0]).filter(([d])=>d<r);
    },
    file(i){
      const k=(i>>1)+'_0';
      if(!files.has(k)){
        requested.push(k);
        files.set(k,{d:{},t:0});
      }
      return files.get(k);
    }
  };
}

test('streamer keeps rider tile first and prefetches beyond the build radius',()=>{
  const t=street();
  planTiles(t,250,0,[160,0],false,10);
  assert.equal(t.queue[0][1],0);
  assert.ok(t.files.has('1_0'));
  assert.ok(t.queue.every(r=>r[1]<2));
});
test('a U-turn reuses downloaded tiles, then expires unused data',()=>{
  const t=street();
  planTiles(t,250,0,[160,0],false,0);
  const count=t.requested.length;
  planTiles(t,250,0,[-160,0],false,200);
  planTiles(t,250,0,[160,0],false,400);
  assert.equal(t.requested.length,count);
  planTiles(t,-350,0,[0,0],false,17000);
  assert.ok(!t.files.has('1_0'));
});
test('station jumps only request the immediate neighborhood',()=>{
  const t=street();
  planTiles(t,250,0,[0,0],true,0);
  assert.ok(!t.files.has('1_0'));
});

test('mobile streaming leaves time for drawing and still progresses after a hitch',()=>{
  assert.equal(mobileBuildBudget(16.7, 2, 60), 1.6);
  assert.equal(mobileBuildBudget(16.7, 7, 60), 1);
  assert.equal(mobileBuildBudget(35, 2, 60), .8);
  assert.equal(mobileBuildBudget(33.3, 5, 30), 2);
  assert.equal(mobileBuildBudget(80, 40, 30), .4);
});

test('full boost still prioritises the next square and fetches the next file',()=>{
  const t=street();
  planTiles(t,150,0,[668,0],false,10);
  assert.deepEqual(t.queue.slice(0,2).map(row=>row[1]),[0,1]);
  assert.ok(t.files.has('1_0'));
});

test('107 m flight prefetches without street builds and restores detail on descent',()=>{
  const t=street();
  planTiles(t,350,0,[668,0],false,10,107);
  assert.ok(t.files.has('0_0') && t.files.has('1_0'));
  assert.deepEqual(t.queue,[]);
  planTiles(t,350,0,[668,0],false,11,78);
  assert.equal(t.queue[0][1],0);
  planTiles(t,350,0,[668,0],false,12,107);
  assert.deepEqual(t.queue,[]);
  planTiles(t,350,0,[668,0],false,13);
  assert.ok(t.queue.length>=2);
});

test('Vortex restores street detail at 138 m when slowing to cruise or hovering',()=>{
  const t=street();
  const me={travel:'vortex', h:138, clearance:138, v:MAX_VORTEX};
  for(const v of [MAX_VORTEX, CRUISE_VORTEX, MAX_VORTEX, 0]){
    me.v=v;
    const height=streamingHeight(me);
    planTiles(t,350,0,[0,0],false,10,height);
    assert.equal(height,v===MAX_VORTEX ? 138 : 0);
    assert.equal(t.queue.length,v===MAX_VORTEX ? 0 : 2);
  }
  assert.equal(streamingHeight({...me,v:MAX_VORTEX,clearance:30}),30);
});

test('Full keeps detailed building tiles below the Vortex at boost speed',()=>{
  const t=street();
  t.world={hi:true};
  planTiles(t,350,0,[668,0],false,10,138);
  assert.deepEqual(t.queue.map(row=>row[1]),[0,1]);
  assert.ok(t.files.has('1_0'),'prefetch still reaches ahead of the detail corridor');
});

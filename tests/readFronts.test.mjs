import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setFronts,frontsOf,onFront,planOf,baysOf,rowOf} from '../src/buildings/readFronts.js';

const world=name=>JSON.parse(readFileSync(`public/world/${name}.json`));

test('every front read off a photograph is complete',()=>{
  const data=world('fronts'); setFronts(data);
  let count=0;
  for(const key of Object.keys(data)){
    for(const fronts of frontsOf(...key.split('_').map(Number)).values()) for(const f of fronts){
      count++;
      assert.ok(f.L>0 && f.floors>=1 && f.bays>=1);
      assert.equal(f.rows.length,f.floors);
      for(const row of f.rows) assert.match(row,new RegExp(`^[.iIcCsSrRuU]{${f.bays}}$`));
      assert.match(f.open,/^[daowWgsDGARPU]$/);
      assert.match(f.color,/^#[0-9a-f]{6}$/);
    }
  }
  assert.ok(count>=300,`${count} fronts`);
});

test('a wall finds its front and the bays of it that it shows',()=>{
  const f={x0:0,z0:0,x1:10,z1:0,L:10,bays:4};
  assert.equal(onFront([f],-.35,0,-.05,0),null);
  assert.equal(onFront([f],10.05,0,10.35,0),null);
  assert.equal(onFront([f],0,2,10,2),null);
  assert.deepEqual(onFront([f],-.2,0,5,0),{f,u0:0,u1:.5});
  assert.deepEqual(baysOf({f,u0:0,u1:1}),{first:0,count:4});
  assert.deepEqual(baysOf({f,u0:.5,u1:1}),{first:2,count:2});
});

test('long balconies stay joined, single ones do not, and doors open onto them',()=>{
  const f={bays:4,floors:2,open:'w',rows:['ii..','.III'],flags:'h',glazed:[]};
  const plan=planOf(f,0,4,2);
  assert.deepEqual(plan.balconies,[[[1,4,'c',1]],[[0,1,'i',1],[1,2,'i',1]]]);
  assert.deepEqual(plan.rects,[[0,1,0,1,'w'],[1,4,0,1,'d'],[0,2,1,2,'d'],[2,4,1,2,'w']]);
  assert.deepEqual(plan.heads,[true,true]);
});

test('a house taller than its photograph repeats the floors between',()=>{
  assert.deepEqual([0,1,2,3,4,5].map(n=>rowOf(4,n,6)),[3,2,2,1,1,0]);
  assert.deepEqual([0,1,2,3].map(n=>rowOf(4,n,4)),[3,2,1,0]);
});

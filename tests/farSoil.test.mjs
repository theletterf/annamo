import test from 'node:test';
import assert from 'node:assert/strict';
import {blocksOf,fill} from '../src/buildings/farSoil.js';

const TRIANGLES=(5*5*2+20*2)*3, CORNERS=36+20;

test('every square of the far ground is in one block, also west and north of the middle',()=>{
  const tiles=[]; for(let i=-9;i<9;i++) for(let j=-9;j<9;j++) tiles.push([i,j]);
  const blocks=blocksOf(tiles,i=>i<1 ? 0 : 1,(i,j)=>i===2 && j===2);
  assert.deepEqual(blocks.flat().map(String).sort(),tiles.map(String).sort());
  for(const b of blocks) {
    assert.ok(b.length<=16); assert.equal(new Set(b.map(([i])=>i<1)).size,1,'one photograph to a block');
    for(const k of [0,1]) assert.ok(Math.max(...b.map(s=>s[k]))-Math.min(...b.map(s=>s[k]))<4);
  }
  assert.equal(blocks.find(b=>b.some(([i,j])=>i===2 && j===2)).length,1);
});

test('a square whose streets stand is left out of its block, and comes back',()=>{
  const index=new Uint16Array(3*TRIANGLES), of=n=>new Set([...index.subarray(0,n)].map(v=>Math.floor(v/CORNERS)));
  assert.equal(fill(index,3,new Set()),3*TRIANGLES); assert.deepEqual([...of(3*TRIANGLES)],[0,1,2]);
  assert.equal(Math.max(...index),3*CORNERS-1);
  assert.equal(fill(index,3,new Set([1])),2*TRIANGLES); assert.deepEqual([...of(2*TRIANGLES)],[0,2]);
  assert.equal(fill(index,3,new Set([0,1,2])),0);
});

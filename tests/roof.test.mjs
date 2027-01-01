import test from 'node:test';
import assert from 'node:assert/strict';
import { matchRoof, measuredRoof } from '../src/buildings/roof.js';
import { CityBlocks, within } from '../src/buildings/blocks.js';
import { area } from '../src/shared/ring.js';
import { existsSync } from 'node:fs';
import { cities, load } from '../tools/city.mjs';

const house = [0,0, 12,0, 12,8, 0,8];
const coverage = roof => roof.faces.reduce((sum,f) => sum + Math.abs(area(f.ring)),0);
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' vs '+b);

test('reject a stale entry after renumbering or changing the footprint', () => {
  const u = { b:123, rings:[house] };
  const id = [0,0,120,0,0,80,-120,0].reduce((n,k) => (31*n+k)>>>0,u.b);
  const row = [id,0,350];
  assert.equal(matchRoof(u,row),row);
  assert.equal(matchRoof(u),undefined);
  assert.equal(matchRoof({...u,b:124},row),undefined);
  assert.equal(matchRoof({...u,rings:[[0,0,12,0,12,8,0,7]]},row),undefined);
  assert.equal(matchRoof({...u,setback:[1]},row),undefined);
});

test('hip pitch comes from the survey in either winding', () => {
  for (const r of [house, [0,8, 12,8, 12,0, 0,0]]) {
    const roof = measuredRoof([r],[0,0,350]);
    assert.equal(roof.faces.length,4);
    near(coverage(roof),96);
    for (const {ring,normal,height} of roof.faces) {
      near(Math.hypot(...normal),1);
      assert.ok(normal[1]>0);
      for (let i=0; i<ring.length; i+=2) {
        const x=ring[i], z=ring[i+1];
        near(height([x,z]),.35*Math.min(x,12-x,z,8-z));
      }
    }
  }
});

test('a gable can have an off-centre ridge and unequal eaves', () => {
  const roof = measuredRoof([house],[0,2,400,900,100]);
  near(coverage(roof),96);
  const [a,b] = roof.faces;
  near(a.height([6,0]),0);
  near(a.height([6,5]),2);
  near(b.height([6,5]),2);
  near(b.height([6,8]),.8);
  assert.equal(roof.ends.length,5);
});

test('a single plane follows the signed uphill direction', () => {
  const roof = measuredRoof([house],[0,1,100,-900]);
  near(coverage(roof),96);
  near(roof.faces[0].height([0,8]),0);
  near(roof.faces[0].height([0,0]),.8);
  assert.equal(roof.ends.length,3);
});

test('three equal gables meet in the valleys', () => {
  const roof=measuredRoof([house],[0,3,300,0,3]);
  assert.equal(roof.faces.length,6);
  near(coverage(roof),96);
  for (let i=0; i<6; i++) {
    near(roof.faces[i].height([2*i,4]),i%2?.6:0);
    near(roof.faces[i].height([2*i+2,4]),i%2?0:.6);
  }
});

test('leave courtyards and notches open across the ridge', () => {
  for (const rings of [[house,[4,2, 8,2, 8,6, 4,6]], [[0,0,12,0,12,8,8,8,8,4,4,4,4,8,0,8]]]) {
    const roof=measuredRoof(rings,[0,2,400,0,0]);
    near(coverage(roof),80);
    const u={rings,base:20,top:5.5,roofSteps:roof.steps};
    const blocks=new CityBlocks().of({W:{units:[u]},ox:400,oz:-400});
    for (const [x,z] of [[.01,1],[1,1],[2,1],[3,1],[6,1],[6,5]]) {
      let y=-Infinity;
      blocks.near(x+400,z-400,.1,b=>{if(within(b,x+400,z-400)) y=Math.max(y,b.hi);});
      if (z===5) assert.equal(y,-Infinity);
      else assert.ok(Math.abs(y-(25.5+.4*x))<.11);
    }
  }
});

test('a photograph of roof tiles comes with its heights and its size', async () => {
  for (const id of cities()) {
    const has = n => existsSync(new URL(`../cities/${id}/tex/${n}.webp`, import.meta.url)), { facts } = await load(id);
    assert.equal(has('roofTiles_h'), has('roofTiles'), id);
    assert.equal(facts.ROOF_SIZE > 0, has('roofTiles'), id);
  }
});

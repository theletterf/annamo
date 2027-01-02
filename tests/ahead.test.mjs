import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ahead} from '../src/street/ahead.js';
import {abs,readUnit} from '../src/street/readUnit.js';
import {planOf} from '../src/buildings/roofPlan.js';
import {ground,landUse,raster} from '../src/nature/forestRules.js';
import {preloader} from '../src/street/preload.js';

const file=JSON.parse(readFileSync('public/world/0_-1.json')), raw=file['1_-1'];
const all=message=>{
  const out={roofs:new Map(),land:undefined};
  for(const lot of ahead(message)) { for(const [i,plan] of lot.roofs??[]) out.roofs.set(i,plan); out.land??=lot.land; }
  return out;
};
const units=raw.units.map((row,i)=>readUnit(row,raw.setbacks?.[i],raw.hoods));
const message=JSON.parse(JSON.stringify({units:raw.units,setbacks:raw.setbacks,hoods:raw.hoods,
  land:{edges:raw.edges,pond:raw.pond,green:raw.green,floor:raw.floor}}));

test('the worker plans the same roofs as the page would',()=>{
  const {roofs}=all(message);
  assert.ok(roofs.size>20,'roofs planned: '+roofs.size);
  for(const [i,plan] of roofs) assert.deepEqual(plan,planOf(units[i],i));
});

test('the worker finds the same open ground for the woods',()=>{
  const P=p=>p.map(r=>abs(r));
  const W={units,trees:[],edges:raw.edges.map(([a,b,c,w,n,p])=>[a,b,c,w*.1,n,abs(p)]),
    pond:(raw.pond??[]).map(([p,y])=>[P(p),y*.1]),green:(raw.green??[]).map(([c,p])=>[c,P(p)]),floor:raw.floor?.map(P)};
  const {land}=all(message);
  assert.deepEqual(land,landUse(W));
  const paved=()=>true, here=ground(W,paved), sent=ground(W,paved,undefined,land);
  for(let x=2;x<400;x+=7) for(let z=2;z<400;z+=7) {
    assert.equal(sent.tree(x,z),here.tree(x,z));
    assert.equal(sent.floor(x,z),here.floor(x,z));
  }
});

const city=()=>({files:new Map([['0_0',{d:{}}]]),wanted:()=>[[0,0,0],[10,2,0],[20,3,1],[30,4,4]]});

test('a fast line fetches the surroundings once each, nearest first, a file at a time',async()=>{
  const got=[], p=preloader(city(),{fast:()=>true,get:async url=>got.push(url)});
  for(let now=0;now<5000;now+=500) { p.step(0,0,now); await new Promise(r=>setImmediate(r)); }
  assert.deepEqual(got,['./world/1_0.json','./world/2_2.json']);
});

test('nothing is fetched ahead on a line that is not known to be fast',()=>{
  const p=preloader(city(),{fast:()=>false,get:()=>assert.fail('fetched')});
  assert.equal(p.step(0,0,0),false);
  assert.equal(p.fetched,0);
});

test('a shape filled only in the rows it reaches covers the same ground',()=>{
  const r=raster(), square=[10,20,30,20,30,40,10,40];
  r.area([square]);
  for(let x=1;x<400;x+=2) for(let z=1;z<400;z+=2) assert.equal(r.at(x,z),x>10&&x<30&&z>20&&z<40);
});

test('fetching ahead waits while the streets wait for a file of their own',()=>{
  const tiles=city(); tiles.files.set('9_9',{});
  assert.equal(preloader(tiles,{fast:()=>true,get:()=>assert.fail('fetched')}).step(0,0,0),false);
});

test('the WebGPU lead favours an approaching street without expanding the prefetch radius',()=>{
  const tiles={
    files:new Map(),
    wanted(x,z,reach){
      assert.deepEqual([x,z,reach],[0,0,800]);
      return [[300,-1,0],[400,2,0]];
    },
    far(i,j,x){ return i===2 ? 400-x : 300+x; }
  };
  const got=[];
  const preload=preloader(tiles,{reach:800,fast:()=>true,get:async url=>got.push(url)});
  preload.step(0,0,0,[160,0]);
  assert.deepEqual(got,['./world/1_0.json']);
});

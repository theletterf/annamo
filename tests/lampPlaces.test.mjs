import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BufferAttribute,BufferGeometry} from 'three';
import {placeLamps} from '../src/traffic/lampPlaces.js';

const bytes=(s,T)=>new T(Uint8Array.from(Buffer.from(s,'base64')).buffer);
function load(name,level){
  const d=JSON.parse(readFileSync(new URL(`../public/models/${name}.json`,import.meta.url))), q=d.lods[level][0], g=new BufferGeometry(), c=bytes(q.c,Uint8Array);
  g.setAttribute('position',new BufferAttribute(Float32Array.from(bytes(q.p,Int16Array),v=>v/d.fine),3));
  g.setAttribute('color',new BufferAttribute(Float32Array.from({length:q.n*3},(_,i)=>c[(i/3|0)*4+i%3]/255),3));
  g.setAttribute('mt',new BufferAttribute(bytes(q.m,Uint8Array),4,true));
  g.setIndex(new BufferAttribute(bytes(q.i,q.n<65536?Uint16Array:Uint32Array),1));
  return g;
}
const lamps=g=>Array.from({length:g.attributes.mt.count},(_,i)=>g.attributes.mt.array[i*4+3]);

test('Modern cars have headlights and tail lights with a place for everything behind the glass',()=>{
  for(const name of ['coupe','estate','tesla','sedan','city','saloon','wagon','mpv','van','highVan','q3']){
    const g=placeLamps(load(name,0),name), l=lamps(g), {color,position}=g.attributes;
    for(const [lamp,way] of [[4,-1],[5,1]]){
      const own=l.flatMap((v,i)=>v===lamp && position.getZ(i)*way>0 ? [i] : []);
      assert.ok(own.length,`${name} lacks lamp ${lamp}`);
      for(const axis of ['getX','getY']){
        const at=own.map(i=>color[axis](i));
        assert.ok(Math.min(...at)>=-1e-6 && Math.max(...at)<=1+1e-6 && Math.max(...at)-Math.min(...at)>.99,`${name} ${lamp} ${axis}`);
      }
    }
    assert.ok(!l.some(v=>v===1 || v===2),`${name} keeps a plain lamp`);
  }
});
test('Older models keep the lamps they have',()=>{
  for(const name of ['kombi','fiat5','quatre']) assert.deepEqual(lamps(placeLamps(load(name,0),name)),lamps(load(name,0)));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {fill,F,SIDE} from '../src/street/pavement.js';
import {TILE} from '../src/shared/land.js';
import {squares,origin,metres,corners,world} from './support.mjs';

// tools/passes/open_roads.py keeps paving out of the roads and lanes out of tram platforms. A street may still be paved from side to side
// on purpose (stone streets of the old town, tunnels): those places are listed in pavedStreets.json. A new one fails here.
// After looking at it on an aerial photograph and finding it right, list them again with UPDATE_PAVED=1.
const LIST=new URL('./pavedStreets.json',import.meta.url);
// Lanes that still run into paving for a short way, mostly where the lane itself was measured a little off. Lower it, never raise it.
const LEFT=457;
const tiles=new Map(squares());
const masks=new Map();
function paved(x,z){
  const i=Math.floor(x/TILE),j=Math.floor(z/TILE),key=i+'_'+j;
  let m=masks.get(key);
  if(m===undefined){
    const t=tiles.get(key); m=null;
    if(t){ m=new Uint8Array(SIDE*SIDE); for(const p of t.raised??[]) fill(m,p.map(metres)); }
    masks.set(key,m);
  }
  return !!m && m[Math.min(SIDE-1,Math.floor((z-j*TILE)*F))*SIDE+Math.min(SIDE-1,Math.floor((x-i*TILE)*F))]===1;
}
/** Every street at street level, with the lanes as offsets to the side of its line. */
function* streets(){
  for(const [key,t] of tiles) for(const [,,one,,name,p,offsets,,ys] of t.edges??[]){
    if(ys || !offsets.length) continue;
    const lanes=(one?offsets:[...new Set(offsets.flatMap(v=>[v,-v]))]).map(v=>v/10);
    yield {name,line:corners(p,...origin(key)),lanes};
  }
}
/** Places a metre apart along a line, each with the direction to its side. */
function* along(line){
  let next=0;
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z,l=Math.hypot(dx,dz);
    if(l<.05) continue;
    for(;next<=l;next++) yield [x+dx*next/l,z+dz*next/l,-dz/l,dx/l];
    next-=l;
  }
}
/** The middle of each stretch of three metres and more on which every lane lies under paving. */
function* blocked(){
  for(const {name,line,lanes} of streets()){
    let run=[];
    const points=[...along(line),null];
    for(const s of points){
      if(s && lanes.every(v=>paved(s[0]+s[2]*v,s[1]+s[3]*v))){ run.push(s); continue; }
      if(run.length>=3){ const [x,z]=run[run.length>>1]; yield [Math.round(x),Math.round(z),name]; }
      run=[];
    }
  }
}
test('no street is closed by paving, save where it is meant to be paved',()=>{
  const found=[...blocked()];
  if(process.env.UPDATE_PAVED) writeFileSync(LIST,'[\n'+found.map(f=>JSON.stringify(f)).join(',\n')+'\n]\n');
  const known=JSON.parse(readFileSync(LIST));
  const fresh=found.filter(([x,z])=>!known.some(([a,b])=>Math.hypot(x-a,z-b)<20));
  assert.ok(tiles.size>700,`${tiles.size} squares`);
  assert.deepEqual(fresh,[]);
});
test('no lane runs into a tram platform',()=>{
  const platforms=world('platforms.json').filter(([,ring])=>ring.length>=6).map(([name,ring])=>({name,ring:corners(ring)}));
  const inside=(x,z,ring)=>ring.reduce((odd,[a,b],i)=>{
    const [c,d]=ring[(i+ring.length-1)%ring.length];
    return (b>z)!==(d>z) && x<a+(z-b)/(d-b)*(c-a) ? !odd : odd;
  },false);
  const found=[];
  for(const {name,line,lanes} of streets()){
    if(!platforms.some(p=>p.ring.some(([a,b])=>line.some(([x,z])=>Math.hypot(a-x,b-z)<200)))) continue;
    for(const v of lanes){
      let metresIn=0,at;
      for(const [x,z,nx,nz] of along(line)) for(const p of platforms)
        if(inside(x+nx*v,z+nz*v,p.ring)){ metresIn++; at=p.name; }
      if(metresIn>2) found.push(`${name} at ${at}: ${metresIn} m`);
    }
  }
  assert.deepEqual(found,[]);
});
/** Short stretches, well inside the paving, where a lane runs into a bulge of it while the rest of its street is open. */
function bulges(){
  let n=0;
  for(const {line,lanes} of streets()){
    const points=[...along(line)];
    for(const v of lanes){
      const at=(s,d)=>paved(s[0]+s[2]*d,s[1]+s[3]*d);
      // deep in the paving, and not on an island or a median, which has roadway close by on both sides
      const deep=points.map(s=>at(s,v) && at(s,v-.5) && at(s,v+.5) && [1,-1].some(side=>[1,2,3,4,5].every(d=>at(s,v+side*d))));
      for(let i=0,run=0;i<=deep.length;i++){
        if(deep[i]){ run++; continue; }
        if(run>=3 && run<=deep.length/2) n++;
        run=0;
      }
    }
  }
  return n;
}
test('paving does not creep back into single lanes',()=>{
  const found=bulges();
  assert.ok(found<=LEFT,`${found} short stretches of lane run into paving, ${LEFT} at most`);
});

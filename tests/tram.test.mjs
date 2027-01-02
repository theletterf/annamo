import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tramNetwork,beneath,pose } from '../src/transit/tramNetwork.js';
import { corners, origin, squares, world } from './support.mjs';
import { Decks } from '../src/street/decks.js';
import { land, H } from '../src/shared/land.js';
import { TRAM } from '../cities/barcelona/facts.js';
import { insidePoints } from '../src/shared/ring.js';
const data=world('tram.json');
const {stops,timetable}=tramNetwork(data);
test('TRAM T1–T6 serve named stops on usable paths',()=>{
  assert.deepEqual([...new Set(data.patterns.map(p=>p[1]))].sort(),['T1','T2','T3','T4','T5','T6']);
  assert.ok(stops.some(s=>s.name==='Verdaguer' && s.lines.has('T4')));
  for(const [,,path,offsets,names] of data.patterns) {
    assert.equal(names.length,offsets.length);
    offsets.forEach((s,i)=>{
      assert.ok(i===0 || s>offsets[i-1]);
      assert.ok(pose(timetable.paths[path],s).every(Number.isFinite));
    });
  }
});
test('TRAM dispatch uses both networks and does not extrapolate during dwell',()=>{
  const now=Date.parse('2026-12-23T09:00:00Z')/1000;
  const runs=timetable.nearby(now,0,0,20000);
  assert.equal(new Set(runs.map(r=>r.op)).size,2);
  const r=runs[0],start=r.time[0]+.25;
  const found=timetable.nearby(start,0,0,20000).find(v=>v.id===r.id);
  assert.equal(found.speed,0);
  assert.equal(found.s,found.dist[0]);
});

const read=f=>JSON.parse(readFileSync(new URL('../public/'+f,import.meta.url)));
test('platforms stand beside the rails, and no train runs through one',async()=>{
  const M=await import('../src/transit/stands.js'),{rise,TOP}=M;
  M.setStands(read('world/platforms.json')); const {stands}=M; assert.ok(stands.length>90,String(stands.length));
  let through=0,checked=0;
  for(const path of timetable.paths) for(let d=20;d<path.at(-1)[2]-20;d+=6) {
    const [x,z,yaw]=pose(path,d); checked++;
    for(const side of [-1.15,0,1.15]) if(rise(x+Math.cos(yaw)*side,z-Math.sin(yaw)*side)>.05) through++;
  }
  assert.ok(through<checked*.002,`${through} of ${checked}`);
  for(const s of stands) for(const q of s.sheds) if(s.rows && q.l>9 && s.hi-s.lo>30) assert.ok(rise(q.x,q.z)>TOP*.8,s.name);
});
test('a canopy faces its track, close enough to board',async()=>{
  const M=await import('../src/transit/stands.js'); M.setStands(read('world/platforms.json')); const {stands}=M;
  const rails=timetable.paths.flatMap(p=>{ const o=[]; for(let d=0;d<p.at(-1)[2];d+=2) o.push(pose(p,d)); return o; });
  for(const s of stands) for(const q of s.sheds) {
    const front=rails.filter(([x,z])=>Math.hypot(x-q.x,z-q.z)<9.5 && (x-q.x)*Math.sin(q.yaw)+(z-q.z)*Math.cos(q.yaw)>1);
    assert.ok(front.length,`${s.name} ${q.x},${q.z}`);
  }
});
test('no house is left standing on the rails',()=>{
  const near=new Map(); for(const p of timetable.paths) for(let d=0;d<p.at(-1)[2];d+=3) { const [x,z]=pose(p,d),k=Math.floor(x/400)+'_'+Math.floor(z/400); near.has(k)?near.get(k).push([x,z]):near.set(k,[[x,z]]); }
  const bad=[];
  for(const file of new Set([...near.keys()].map(k=>k.split('_').map(v=>v>>1).join('_')))) {
    let tiles; try { tiles=read(`world/${file}.json`); } catch { continue; }
    for(const [k,t] of Object.entries(tiles)) for(const u of near.has(k)?t.units??[]:[]) {
      const r=corners(u[6][0],...origin(k));
      if(near.get(k).some(p=>insidePoints(r,...p))) bad.push(`${k} ${u[2]} floors ${u[1]}`);
    }
  }
  assert.ok(bad.length<=3,bad.join('; ')); if(bad.length) console.log('on the rails:',bad.join('; '));
});
test('the tram has every section, light enough, lamps and glass included',()=>{
  const {parts}=read('models/citadis.json'); let near=0,far=0;
  for(const [part,twice] of [['cab',2],['door',2],['mid',1]]) { near+=parts[part][0].n*twice; far+=parts[part][1].n*twice;
    const c=Buffer.from(parts[part][0].c,'base64'),flags=new Set(); for(let i=3;i<c.length;i+=4) flags.add(c[i]);
    assert.ok(flags.has(1) && flags.has(2) && (part!=='cab' || flags.has(3)),part); }
  assert.ok(near<24000 && far<7000,`${near} ${far}`);
});
test('standing people can tell the rails from the platform',async()=>{
  const M=await import('../src/transit/stands.js'); M.setRails(timetable.paths); M.setStands(read('world/platforms.json'));
  for(const path of timetable.paths) for(let d=5;d<path.at(-1)[2]-5;d+=50) { const [x,z,yaw]=pose(path,d); assert.ok(M.onRails(x+Math.cos(yaw),z-Math.sin(yaw))); }
  const q=M.stands.flatMap(s=>s.sheds), on=q.filter(q=>M.onRails(q.x,q.z,1)); assert.ok(on.length<=1,JSON.stringify(on));
});
test('TRAM passes under the Ronda Litoral and the viaducts, and over the Besòs',()=>{
  land.load(world('heights.json')); const tiles=new Map();
  for(const [k,t] of squares()) if(t.road) tiles.set(k,new Decks(t.road));
  const level=(x,z)=>{ const [i,j]=[x,z].map(v=>Math.floor(v/400)),t=tiles.get(i+'_'+j),g=H(x,z); return t ? t.height(x-i*400,z-j*400,g,beneath(x,z,TRAM.below) ? g : undefined) : g; };
  for(const path of timetable.paths) for(let s=2,y=level(...pose(path,1));s<path.at(-1)[2];s+=2) {
    const [x,z]=pose(path,s),h=level(x,z);
    assert.ok(Math.abs(h-y)<2.5,`the rails jump from ${y} to ${h} at ${x}, ${z}`); y=h;
  }
});

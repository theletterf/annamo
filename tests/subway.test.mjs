import test from 'node:test';
import assert from 'node:assert/strict';
import {along} from '../src/shared/line.js';
import {rail,site,inside,outside} from '../src/subway/lines.js';
import {ESC,plan,floor,walk,carried,leaving,arrive,changing,from} from '../src/subway/plan.js';
import {look} from '../src/subway/stations.js';
import {entrances,links} from '../src/subway/net.js';
import {COMES,EVERY,GOES,GONE,POLES,STAY,TRAIN,beside,between,next,room,visit,wait} from '../src/subway/service.js';
import { reach, world } from './support.mjs';
const lines=world('subway.json'), metro=world('metro.json');
const ways=entrances(lines,metro), at=(line,name)=>plan(look(line,name),line,ways.filter(w=>w.line===line&&w.name===name),links(lines,line,name)), urgell=()=>at(lines.find(l=>l.line==='L1'),'Urgell');

test('every line runs from end to end in both directions',()=>{
  const real={L1:30,L2:18,L3:26,L4:22,L5:27,L6:8,L7:7,L8:11,L9S:15,L9N:9,L10S:11,L10N:6,L11:5,L12:2};
  assert.equal(lines.length,14);
  for(const {line,ways} of lines) {
    assert.equal(ways.length,2);
    assert.deepEqual(ways[0].stops.map(s=>s[0]),ways[1].stops.map(s=>s[0]).reverse(),line);
    for(const w of ways) {
      const p=rail(w.track), end=p.at(-1)[2];
      assert.equal(w.stops.length,real[line],line);
      w.stops.forEach((s,i)=>{ assert.ok(s[1]>=0 && s[1]<=end+3,`${line} ${s[0]} ${s[1]} of ${end}`); if(i) assert.ok(s[1]-w.stops[i-1][1]>150,`${line}: ${s[0]} too close to the station before`); });
      for(let i=1;i<p.length;i++) assert.ok(p[i][2]-p[i-1][2]<1100,`${line} has a gap`);
    }
  }
});
test('every station on the map lies near an entrance in the street',()=>{
  const names=new Set(metro.map(e=>e[2])), found=new Set();
  for(const l of lines) { const p=rail(l.ways[0].track); for(const [n,d] of l.ways[0].stops) if(names.has(n)) { found.add(n); const [x,z]=along(p,d); assert.ok(metro.some(e=>e[2]===n && Math.hypot(e[0]-x,e[1]-z)<330),`${l.line} ${n}`); } }
  assert.deepEqual([...names].filter(n=>!found.has(n)),[]);
});
test('trains keep to the right: the first track lies on the right side of a station',()=>{
  for(const l of lines.filter(l=>!['L2','L11','L12'].includes(l.line))) for(const [n] of l.ways[0].stops.slice(1,-1)) {
    const q=site(l,n); if(q.gap>12) continue; const [x,z]=along(rail(l.ways[0].track),l.ways[0].stops.find(s=>s[0]===n)[1]); assert.ok(inside(q,x,z)[1]>0,`${l.line} ${n}`);
  }
});
test('Urgell has the platforms of the real one',()=>{
  const p=urgell(); assert.ok(Math.abs(p.half*2-88)<2); assert.ok(p.wall-p.edge>3 && p.wall-p.edge<5); assert.equal(p.exits.length,4);
  const [x,z]=outside(p,12,-3), [s,t]=inside(p,x,z); assert.ok(Math.abs(s-12)<1e-6 && Math.abs(t+3)<1e-6);
});
test('from every entrance one can reach both platforms and every other exit',()=>{
  const p=urgell();
  for(const from of p.exits) {
    const a=arrive(p,from); assert.equal(leaving(p,a),null); assert.ok(floor(p,a.x,a.z,a.y)!==null,'stands on a floor');
    const {out,decks}=reach(p,a,.25);
    assert.equal(decks.size,2); // over the hall from one side to the other
    assert.equal(out.size,p.exits.length);
  }
});
test('nobody falls on the tracks or walks through a wall',()=>{
  const p=urgell(); for(let i=0;i<400;i++) { const you={x:(i%80)-40,z:(i&1?1:-1)*(p.edge+1),y:0}, a=i*.7; for(let k=0;k<900;k++) { walk(p,you,Math.cos(a)*.05,Math.sin(a)*.05); if(leaving(p,you)) break; assert.ok(you.y>-.01); if(Math.abs(you.x)<p.half) assert.ok(Math.abs(you.z)>p.edge && Math.abs(you.z)<p.wall); } }
});
test('a train brakes softly to its mark, stays, and leaves the tunnel empty',()=>{
  assert.equal(visit(-1),null); assert.equal(visit(GONE),null); let was=visit(0), stood=0;
  for(let u=.05;u<GONE;u+=.05) { const q=visit(u); assert.ok(q.x>=was.x-1e-9,'never backwards'); assert.ok(Math.abs(q.v-was.v)<.06,'no jolt'); assert.ok(Math.abs((q.x-was.x)/.05-q.v)<.1,'speed fits the way'); if(q.open) assert.equal(q.v,0,'doors open only at a stand'); if(q.open===1) stood+=.05; was=q; }
  assert.ok(stood>18 && stood<STAY); assert.ok(GONE<EVERY);
  assert.equal(wait(COMES+3),0); assert.ok(Math.abs(wait(COMES-9)-9)<1e-9); assert.ok(Math.abs(wait(GOES)-(EVERY-STAY))<1e-9);
});
test('a train fits between the platforms and past the other one',()=>{
  const p=urgell(); assert.ok(p.edge-p.gap/2>=TRAIN.wide/2+.05); assert.ok(p.gap>TRAIN.wide+.2); assert.ok(TRAIN.long<=2*p.half); assert.ok(TRAIN.long===TRAIN.cars*TRAIN.car);
});
test('one can walk through the whole train, and out only where a door is open',()=>{
  const half=TRAIN.long/2; for(let x=-half+2;x<half-2;x+=.1) assert.ok(room(x,0),`stands at ${x.toFixed(1)}`);
  assert.ok(!room(half-1,0)); let out=0; for(let x=-half;x<half;x+=.05) { assert.ok(!room(x,1.5),'doors are shut'); assert.ok(!room(x,-1.5,true),'no way out on the far side'); if(room(x,1.5,true)==='sill') out++; }
  assert.ok(Math.abs(out*.05/20-(TRAIN.door-.4))<.06,'twenty doors');
});
test('nobody stands in a pole of the train, and one gets past each of them',()=>{
  const half=TRAIN.long/2; for(let i=0;i<TRAIN.cars;i++) for(const p of POLES) { const pole=(i+.5)*TRAIN.car-half+p, none=!i&&p===POLES[0]||i===TRAIN.cars-1&&p===POLES.at(-1);
    for(const [a,b] of [[0,0],[.1,-.05],[-.2,.1]]) { const [x,z]=beside(pole+a,b); if(none) assert.deepEqual([x,z],[pole+a,b]); else { assert.ok(Math.hypot(x-pole,z)>.239); assert.ok(room(x,z)); } } }
});
test('the escalators carry up to the hall whoever stands on them',()=>{
  const p=urgell(); for(const e of [1,-1]) for(const d of [1,-1]) { const you={x:e*(p.half+3.2),y:0,z:d*(p.shut-ESC.wide/2)}; let n=0; while(carried(p,you)&&n++<4000) walk(p,you,carried(p,you)*ESC.speed/60,0); assert.ok(you.y>p.top-.2,`${e} ${d} ${you.y}`); assert.equal(carried(p,{...you,z:d*(p.lane+.5)}),0); }
});
test('a ride goes on to the next station, up to the end of the line',()=>{
  for(const l of lines) for(const way of [0,1]) { let name=l.ways[way].stops[0][0], n=1, to; while((to=next(l,way,name))) { assert.ok(to.metres>150); assert.ok(between(to.metres)>=0); name=to.name; n++; } assert.equal(n,l.ways[way].stops.length); }
});
test('every station of every line has its platforms, exits and passages within reach',()=>{
  for(const l of lines) for(const [name] of l.ways[0].stops) {
    const p=at(l,name), what=`${l.line} ${name}`, r=reach(p,{x:0,z:p.edge+.6,y:0}); assert.equal(r.decks.size,2,what); assert.equal(r.out.size,p.exits.length,what); assert.equal(r.to.size,p.links.length,what);
    assert.ok(TRAIN.long<=2*p.half+.1,what); assert.ok(p.edge-p.gap/2>=TRAIN.wide/2+.05,what); for(const k of [undefined,...p.exits]) { const a=arrive(p,k); assert.ok(floor(p,a.x,a.z,a.y)!==null,what); }
  }
});
test('every entrance leads down, and one can change lines there and back',()=>{
  assert.equal(ways.length,metro.filter(e=>e[8]==='stairs'||e[8]==='lift').length);
  for(const w of ways) assert.ok(at(w.line,w.name).exits.length,w.name);
  for(const l of lines) for(const [name] of l.ways[0].stops) for(const k of at(l,name).links) { const there=at(k.line,k.name), back=there.links.find(q=>q.line===l); assert.ok(back,`${name} ${l.line} ${k.line.line}`); const a=from(there,back); assert.ok(floor(there,a.x,a.z,a.y)!==null); assert.equal(changing(there,a),null); }
});
test('Rocafort has the platforms, streets and ledges of the real one',()=>{
  const p=at(lines.find(l=>l.line==='L1'),'Rocafort'); assert.ok(!p.spec.generic); assert.ok(Math.abs(p.half*2-88.5)<1); assert.equal(p.exits.length,5); assert.equal(p.exits.filter(k=>k.kind==='lift').length,1);
  for(const k of p.exits) assert.equal(p.spec.halls[k.e],k.e>0?'C. de Calàbria':'C. de Rocafort'); // Urgell, and so Calàbria, lies ahead of the first track
  for(const d of [1,-1]) { assert.equal(p.things.filter(t=>t.kind==='maps'&&t.d===d).length,1); assert.ok(p.things.some(t=>t.kind==='bench'&&t.d===d)); for(let x=-40;x<40;x+=.5) assert.equal(floor(p,x,d*(p.wall-.4),0),null,'nobody walks on the ledge'); }
});
test('at every station one can step from the platform into a train with open doors',()=>{
  for(const l of lines) for(const [name] of l.ways[0].stops) { const p=at(l,name), x=TRAIN.doors[2]; let gap=0; for(let z=p.edge+.6;z>p.gap/2+.9;z-=.01) if(floor(p,x,z,0)===null && !room(x,z-p.gap/2,true)) gap++; assert.equal(gap,0,`${l.line} ${name}`); }
});
test('described stations wear what their description says, and keep to the size of real platforms',async()=>{
  const {SURVEY,PLATFORMS}=await import('#city/facts'), names=new Set(lines.flatMap(l=>l.ways[0].stops.map(s=>l.line+' '+s[0]))); let worn=0;
  for(const [key,s] of Object.entries(SURVEY)) {
    assert.ok(names.has(key),key); assert.ok(s.wall.length,key);
    for(const c of [...s.wall.map(w=>w[3]),...[s.ceiling,s.floor,s.hall,s.ground].filter(Boolean).map(q=>q[1])]) assert.match(c,/^#[0-9a-f]{6}$/,key);
    const l=lines.find(l=>key.startsWith(l.line+' ')), name=key.slice(l.line.length+1), p=at(l,name); if(!p.spec.generic) continue;
    worn++; assert.equal(p.spec.wall,s.wall[0][3],key); assert.ok(p.half<=60 && p.wall-p.edge<=6.01,key); assert.ok(p.spec.vault.crown>=4.3,key);
  }
  assert.ok(worn>180 && Object.keys(PLATFORMS).length);
});

// The doors of the courier mode and the way between any two of them, along the streets of the finished squares.
//   node tools/world/courier.mjs            says what it finds
//   node tools/world/courier.mjs --write    and writes world/courier.json
// The doors are named in COURIER of the city's facts.js, by the name of a public building in world/places.json. Run it again
// after streets or public buildings change. Neither a door nor a route may lie on a highway: those roads, the tunnels and
// their ramps carry heights of their own in the squares, and are left out here with everything called like one. Where
// ordinary streets have such heights as well (STREETS_OVERHEAD in facts.js), only the name counts.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {chosen,load,worldOf} from '../city.mjs';
import {highway} from '../../src/player/courier.js';
import {span} from '../../src/shared/line.js';

const args=process.argv.slice(2), city=await load(chosen()), world=worldOf(city.id);
const read=f=>JSON.parse(readFileSync(new URL(f,world),'utf8')), TILE=400;
if(!city.facts.COURIER) { console.log(`${city.facts.CITY} has no courier mode.`); process.exit(0); }

// Streets of the last squares may run on past them, where there is no ground: no route goes there.
const open=new Set(read('city.json').tiles.map(t=>t.join())), inside=([x,z])=>open.has(Math.floor(x/TILE)+','+Math.floor(z/TILE));
const nodes=new Map(), streets=[], fast=[], walls=[];
for(const f of readdirSync(world)) if(/^-?\d+_-?\d+\.json$/.test(f)) for(const [id,t] of Object.entries(read(f))) {
  const [i,j]=id.split('_').map(Number), ox=i*TILE, oz=j*TILE;
  for(const u of t.units??[]) { let x=0,z=0; const p=[]; for(let k=0;k<u[6][0].length;k+=2) p.push([ox+(x+=u[6][0][k])*.1,oz+(z+=u[6][0][k+1])*.1]); walls.push(p); }
  for(const [a,b,one,width,name,run,lanes,,ys] of t.edges??[]) {
    let x=0,z=0; const p=[]; for(let k=0;k<run.length;k+=2) p.push([ox+(x+=run[k])*.1,oz+(z+=run[k+1])*.1]);
    if(highway(name,city.facts.STREETS_OVERHEAD ? undefined : ys)) { fast.push(p); continue; }
    if(!p.every(inside)) continue;
    const e={a:a.join(),b:b.join(),one,name,p,L:span(p),lanes:lanes.length,width:width*.1}; streets.push(e);
    const add=(n,o)=>nodes.has(n) ? nodes.get(n).push(o) : nodes.set(n,[o]); add(e.a,{to:e.b,e,way:1}); if(!one) add(e.b,{to:e.a,e,way:-1});
  }
}
// Only streets from which one gets everywhere and back: the largest set of corners that all reach each other.
{ const flood=(start,next)=>{ const seen=new Set([start]), todo=[start]; while(todo.length) for(const n of next(todo.pop())) if(!seen.has(n)) { seen.add(n); todo.push(n); } return seen; };
  const into=new Map(); for(const [n,l] of nodes) for(const o of l) into.has(o.to) ? into.get(o.to).push(n) : into.set(o.to,[n]);
  let core=new Set(); const done=new Set(); for(const n of nodes.keys()) { if(done.has(n)) continue; const back=flood(n,k=>into.get(k)??[]), both=new Set([...flood(n,k=>(nodes.get(k)??[]).map(o=>o.to))].filter(k=>back.has(k))); for(const k of both) done.add(k); if(both.size>core.size) core=both; if(core.size>nodes.size/2) break; }
  const all=streets.length; streets.splice(0,all,...streets.filter(e=>core.has(e.a) && core.has(e.b))); console.log(`${streets.length} of ${all} streets lead everywhere`); }
/** Nearest spot of a line: how far off, how far along. */
function spot(p,x,z) {
  let best=[1e9,0,0,0], s=0;
  for(let i=1;i<p.length;i++) { const [ax,az]=p[i-1], dx=p[i][0]-ax, dz=p[i][1]-az, l=Math.hypot(dx,dz); if(!l) continue; const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/l/l)), X=ax+dx*t, Z=az+dz*t, d=Math.hypot(X-x,Z-z); if(d<best[0]) best=[d,s+l*t,X,Z]; s+=l; }
  return best;
}
const cut=(p,from,to)=>{ const o=[]; let s=0; for(let i=0;i<p.length;i++) { const l=i ? Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]) : 0, at=v=>{ const t=(v-s)/(l||1); return [p[i-1][0]+(p[i][0]-p[i-1][0])*t,p[i-1][1]+(p[i][1]-p[i-1][1])*t]; }; if(i) { if(from>s && from<s+l) o.push(at(from)); if(to>s && to<s+l) { o.push(at(to)); break; } } s+=l; if(s>=from && s<=to) o.push(p[i]); } return o; };
const back=p=>[...p].reverse();
/** Every way out of one door, Dijkstra over whole streets. */
function ways(A) {
  const far=new Map(), from=new Map(), heap=[]; const push=(d,n)=>{ heap.push([d,n]); let i=heap.length-1; while(i) { const q=(i-1)>>1; if(heap[q][0]<=heap[i][0]) break; [heap[q],heap[i]]=[heap[i],heap[q]]; i=q; } };
  const pop=()=>{ const top=heap[0], last=heap.pop(); if(heap.length) { heap[0]=last; for(let i=0;;) { let c=2*i+1; if(c>=heap.length) break; if(c+1<heap.length && heap[c+1][0]<heap[c][0]) c++; if(heap[i][0]<=heap[c][0]) break; [heap[c],heap[i]]=[heap[i],heap[c]]; i=c; } } return top; };
  const reach=(n,d,how)=>{ if(d<(far.get(n)??1e9)) { far.set(n,d); from.set(n,how); push(d,n); } };
  reach(A.e.b,A.e.L-A.s,{run:cut(A.e.p,A.s,A.e.L)}); if(!A.e.one) reach(A.e.a,A.s,{run:back(cut(A.e.p,0,A.s))});
  while(heap.length) { const [d,n]=pop(); if(d>far.get(n)) continue; for(const o of nodes.get(n)??[]) reach(o.to,d+o.e.L,{prev:n,run:o.way>0 ? o.e.p : back(o.e.p)}); }
  return B=>{
    const ends=[[B.e.a,B.s,cut(B.e.p,0,B.s)]]; if(!B.e.one) ends.push([B.e.b,B.e.L-B.s,back(cut(B.e.p,B.s,B.e.L))]);
    const [d,n,last]=ends.map(([n,l,r])=>[(far.get(n)??1e9)+l,n,r]).sort((a,b)=>a[0]-b[0])[0]; if(d>1e8) return null;
    const runs=[last]; for(let k=n;k;) { const h=from.get(k); runs.push(h.run); k=h.prev; }
    return {m:d,line:runs.reverse().flat()};
  };
}
const thin=(p,e=2)=>{ if(p.length<3) return p; const [ax,az]=p[0],[bx,bz]=p.at(-1),l=Math.hypot(bx-ax,bz-az); let m=0,at=0; for(let i=1;i<p.length-1;i++) { const [x,z]=p[i], d=l>1 ? Math.abs((x-ax)*(bz-az)-(z-az)*(bx-ax))/l : Math.hypot(x-ax,z-az); if(d>m) { m=d; at=i; } } return m<e ? [p[0],p.at(-1)] : [...thin(p.slice(0,at+1),e).slice(0,-1),...thin(p.slice(at),e)]; };

/** Whether a straight line runs into a house. */
const boxes=walls.map(p=>{ const X=p.map(q=>q[0]), Z=p.map(q=>q[1]); return [p,Math.min(...X),Math.max(...X),Math.min(...Z),Math.max(...Z)]; });
const side=(px,pz,qx,qz,rx,rz)=>Math.sign((qx-px)*(rz-pz)-(qz-pz)*(rx-px));
const blocked=(ax,az,bx,bz)=>boxes.some(([p,x0,x1,z0,z1])=>x0<=Math.max(ax,bx) && x1>=Math.min(ax,bx) && z0<=Math.max(az,bz) && z1>=Math.min(az,bz) &&
  p.some(([cx,cz],i)=>{ const [dx,dz]=p[(i+1)%p.length]; return side(ax,az,bx,bz,cx,cz)!==side(ax,az,bx,bz,dx,dz) && side(cx,cz,dx,dz,ax,az)!==side(cx,cz,dx,dz,bx,bz); }));
const signs=Object.values(read('places.json')).flatMap(t=>t[1]), bad=[];
const doors=city.facts.COURIER.map(([name,parcel])=>{
  const s=signs.find(q=>q[5]===name); if(!s) { bad.push(name+': not in places.json'); return null; }
  const x=s[0]+Math.sin(s[2])*4, z=s[1]+Math.cos(s[2])*4; // The nearest street that can be seen from the door: around some markets nothing drives.
  const near=streets.filter(e=>e.p.some(q=>Math.abs(q[0]-x)<600 && Math.abs(q[1]-z)<600)).map(e=>({e,hit:spot(e.p,x,z)})).filter(q=>q.hit[0]<140).sort((a,b)=>a.hit[0]-b.hit[0]), {e,hit}=near.find(q=>!blocked(x,z,q.hit[2],q.hit[3])) ?? near[0] ?? {};
  if(!e) { bad.push(name+': no street'); return null; }
  if(blocked(x,z,hit[2],hit[3])) bad.push(name+': houses between it and the street');
  const clear=Math.min(...fast.map(p=>spot(p,x,z)[0]));
  console.log(`${name.padEnd(40)} ${x.toFixed(0)},${z.toFixed(0)}  ${hit[0].toFixed(0)} m off ${e.name||'?'} (${e.lanes} lanes), highway ${clear.toFixed(0)} m away`);
  if(clear<80) bad.push(name+': too near a highway'); if(hit[0]>25) bad.push(name+': too far from a street'); if(e.lanes>3) bad.push(name+': on a street with '+e.lanes+' lanes');
  return {name,parcel,x:+x.toFixed(1),z:+z.toFixed(1),street:e.name,e,s:hit[1]};
});
const routes={}; let n=0; for(const [i,A] of doors.entries()) if(A) { const to=ways(A); for(const [j,B] of doors.entries()) if(B && i!==j) { const r=to(B); if(!r) { bad.push(`${A.name} to ${B.name}: no way`); continue; }
  routes[i+'>'+j]=[Math.round(r.m),thin([[A.x,A.z],...r.line,[B.x,B.z]]).flat().map(Math.round)]; n++; const air=Math.hypot(A.x-B.x,A.z-B.z); if(r.m>air*2.2+300) console.log(`  long way round: ${A.name} to ${B.name}, ${r.m.toFixed(0)} m for ${air.toFixed(0)}`); } }
const all=Object.values(routes).map(r=>r[0]).sort((a,b)=>a-b); console.log(`${n} routes, ${all[0]} to ${all.at(-1)} m, half under ${all[n>>1]} m`);
if(bad.length) { console.error('\n'+bad.join('\n')); process.exit(1); }
if(args.includes('--write')) { const text=JSON.stringify({doors:doors.map(({name,parcel,x,z,street})=>({name,parcel,x,z,street})),routes})+'\n'; writeFileSync(new URL('courier.json',world),text); console.log(`written, ${(text.length/1024).toFixed(0)} KB`); }

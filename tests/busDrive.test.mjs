import test from 'node:test';
import assert from 'node:assert/strict';
import {steer,cornering,room,FRONT,BASE} from '../src/traffic/busDrive.js';
import {Transit,point} from '../src/transit/transit.js';
import {fill,F,SIDE} from '../src/street/pavement.js';
import { metres, world } from './support.mjs';

const route=[[0,0,0],[80,0,80],[80,80,160]]; // east, then south: a right turn
const none=()=>false;
const drive=(raised=none)=>{
  const c={s:10,v:6}, log=[];
  while(c.s<140){
    c.v=Math.min(8,cornering(route,c.s));
    c.s+=c.v/30;
    assert.ok(steer(c,route,1/30,[],raised));
    log.push([c.x,c.z,c.yaw,c.v]);
  }
  return log;
};

test('The rear axle rolls and never slides, and the bus turns calmly',()=>{
  const log=drive();
  let fastest=0;
  for(let i=1;i<log.length;i++){
    const at=([x,z,yaw])=>[x+Math.sin(yaw)*(BASE-FRONT),z+Math.cos(yaw)*(BASE-FRONT)];
    const [a,b]=at(log[i-1]),[u,v]=at(log[i]), yaw=log[i][2];
    assert.ok(Math.abs((u-a)*Math.cos(yaw)-(v-b)*Math.sin(yaw))<.02);
    fastest=Math.max(fastest,Math.abs(log[i][2]-log[i-1][2])*30);
  }
  assert.ok(fastest<.75,'turned '+fastest.toFixed(2)+' rad/s');
  const end=log.at(-1)[2];
  assert.ok(Math.abs(Math.abs(end)-Math.PI)<.06,'heads south at '+end);
  assert.ok(Math.min(...log.map(l=>l[3]))<5 && log[0][3]>7);
});

test('It swings out before a right turn',()=>{
  const before=drive().filter(([x])=>x>55 && x<72);
  assert.ok(Math.min(...before.map(l=>l[1]))<-.5);
});

test('It stops at a red light and behind others in its lane',()=>{
  const edge={L:100,cx:50,cz:0,r:62,p:[[0,0,0],[100,0,100]],ax:0,halt:18};
  const c={x:60,z:0,yaw:-Math.PI/2};
  assert.equal(room(c,[edge],[2,0],[]),99);
  assert.ok(Math.abs(room(c,[edge],[0,2],[])-16)<1e-6);
  assert.equal(room({...c,x:86},[edge],[0,2],[]),99,'past the line it clears the junction');
  assert.ok(Math.abs(room(c,[edge],[2,0],[{x:80,z:.5,yaw:-Math.PI/2,half:2,w:1.8}])-10.6)<1e-6);
  assert.equal(room(c,[],[2,0],[{x:80,z:3.4,yaw:-Math.PI/2,half:2,w:1.8}]),99);
  assert.equal(room(c,[],[2,0],[{x:80,z:0,yaw:0,half:2,w:1.8}]),99);
});

test('It skips outside swing-out when a kerb borders the bend and avoids spawning on pavement',()=>{
  // Kerb lies just outside the left side of the eastbound approach (z < -1.5).
  const kerb=(x,z)=>x<74 && z<-1.5;
  const log=drive(kerb);
  const before=log.filter(([x])=>x>55 && x<72);
  assert.ok(Math.min(...before.map(l=>l[1]))>=-.2,'must not swing onto the outside kerb');
  // Bus whose rear overhang lies inside a raised plaza does not spawn.
  const c={s:10,v:6};
  assert.equal(steer(c,route,1/30,[],(x)=>x<10),false);
});

test('Real V5 and 65 corridors stay off the kerb on shipped tiles',()=>{
  const tiles=new Map();
  const getTile=(i,j)=>{
    const k=i+','+j; if(tiles.has(k)) return tiles.get(k);
    let file; try{ file=world(`${i>>1}_${j>>1}.json`); }catch{ tiles.set(k,null); return null; }
    const R=file[i+'_'+j]; if(!R){ tiles.set(k,null); return null; }
    const ox=i*400, oz=j*400, mask=new Uint8Array(SIDE*SIDE), edges=[];
    for(const p of R.raised??[]) fill(mask,p.map(metres));
    for(const [,,ow,w,,pts,lan] of R.edges??[]){
      const P=metres(pts), p=[]; let L=0;
      for(let m=0;m<P.length;m+=2){ const x=P[m]+ox, z=P[m+1]+oz; if(p.length) L+=Math.hypot(x-p.at(-1)[0],z-p.at(-1)[1]); p.push([x,z,L]); }
      if(L<.5) continue;
      const X=p.map(q=>q[0]), Z=p.map(q=>q[1]);
      const e={ow,w:w*.1,p,L,lan:lan.map(v=>v*.1),cx:(Math.min(...X)+Math.max(...X))/2,cz:(Math.min(...Z)+Math.max(...Z))/2,r:Math.max(Math.max(...X)-Math.min(...X),Math.max(...Z)-Math.min(...Z))/2+12};
      edges.push(e); if(!ow) edges.push({...e,p:p.slice().reverse().map(q=>[q[0],q[1],L-q[2]])});
    }
    const t={ox,oz,mask,edges}; tiles.set(k,t); return t;
  };
  const raised=(x,z)=>{ const t=getTile(Math.floor(x/400),Math.floor(z/400)); if(!t) return false; return t.mask[Math.min(SIDE-1,Math.max(0,Math.floor((z-t.oz)*F)))*SIDE+Math.min(SIDE-1,Math.max(0,Math.floor((x-t.ox)*F)))]>0; };
  const near=(x,z)=>{ const i0=Math.floor(x/400), j0=Math.floor(z/400), out=[]; for(let di=-1;di<=1;di++) for(let dj=-1;dj<=1;dj++){ const t=getTile(i0+di,j0+dj); if(t) out.push(...t.edges); } return out; };
  const data=world('buses.json');
  const net=new Transit(data);
  for(const [label,pathIdx,s0,s1,limit] of [['V5',158,5025,5385,.10],['65',88,12065,12425,.03]]){
    const pts=net.path(pathIdx), c={s:s0,v:8}; let steps=0, kerb=0;
    while(c.s<s1){
      const [x,z]=point(pts,c.s); c.v=Math.min(10,cornering(pts,c.s)); c.s+=c.v/30;
      if(!steer(c,pts,1/30,near(x,z),raised)) continue;
      steps++;
      const ex=-Math.sin(c.yaw), ez=-Math.cos(c.yaw);
      if([6,FRONT,0,FRONT-BASE,-6].some(a=>[-1.25,1.25].some(k=>raised(c.x+ex*a-ez*k,c.z+ez*a+ex*k)))) kerb++;
    }
    assert.ok(steps>700,`${label} stayed visible (${steps} steps)`);
    assert.ok(kerb/steps<limit,`${label} kerb rate ${(100*kerb/steps).toFixed(1)}% exceeded ${limit*100}%`);
  }
});



for(const m of ['bus','bendy']) test(m+' keeps its axles through a short gap in mapped pavement',()=>{
  const c={m,s:12,v:7}, gap=(x,z)=>x>24 && x<34;
  let previous, axle;
  for(;c.s<50;c.s+=.25){
    assert.ok(steer(c,route,1/28,[],gap));
    if(previous) assert.ok(Math.hypot(c.x-previous.x,c.z-previous.z)<.27);
    if(axle) assert.equal(c.rear,axle);
    previous={x:c.x,z:c.z};
    axle=c.rear;
  }
  assert.equal(steer({...c,s:25},route,1/28,[],gap,true),false);
  c.s+=20;
  assert.equal(steer(c,route,1/28,[],()=>true),false);
});

test('a narrow lane between metre samples stays visible for the full block',()=>{
  const c={m:'bus',s:10,v:5};
  const pavement=(x,z)=>Math.abs(z-.4)>1.33;
  for(;c.s<60;c.s+=.25){
    assert.ok(steer(c,route,.05,[],pavement));
    assert.ok(Math.abs(c.z-.4)<.08);
  }
});

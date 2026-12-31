import { WORLD } from '../shared/place.js';
import {busColor} from './operators.js';
import {boarding} from '../street/kerb.js';
import { transitNow } from './transitClock.js';
import {isLongBus, followHitch} from '../traffic/articulation.js';
import { side, signals } from '../traffic/signals.js';
import { cornering, room, steer, waitedFor } from '../traffic/busDrive.js';
import { THREE, canvas, merge } from '../shared/util.js';
import { Transit, point } from './transit.js';
import { Bodies, clearway, insist } from '../traffic/solid.js';

// Front, rear and kerb-side LED boards share one number texture per line.
const panel=(w,h,x,y,z,yaw)=>new THREE.PlaneGeometry(w,h).rotateY(yaw).translate(x,y,z);
const boards=[false,true].map(flex=>merge([
  panel(1.86,.34,0,flex?2.52:2.83,flex?-5.998:-5.976,Math.PI),
  panel(1.25,.285,flex?1.279:1.324,flex?2.39:2.62,-3.36,Math.PI/2)
]));
// A shallow vestibule covers the fixed door in the imported body only
// during a stop. The sliding leaves travel past the sides of the opening.
const entrance=new THREE.PlaneGeometry(1.13,1.94).rotateY(Math.PI/2);
const leaf=new THREE.PlaneGeometry(.56,1.94).rotateY(Math.PI/2);
let foyer,glass;
function slide(c){
  if(!c.door){ if(c.entry) c.entry.visible=false; return; }
  if(!c.entry){
    if(!foyer){
      const ctx=canvas(128,256).getContext('2d');
      ctx.fillStyle='#24252b'; ctx.fillRect(0,0,128,256);
      ctx.fillStyle='#b7a787'; ctx.fillRect(5,8,118,8);
      ctx.fillStyle='#5e5651'; ctx.fillRect(10,26,108,49);
      ctx.fillStyle='#dda531';
      for(const x of [13,108]) ctx.fillRect(x,16,5,181);
      for(let j=0;j<3;j++) ctx.fillRect(0,209+j*19,128,4);
      const map=new THREE.CanvasTexture(ctx.canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      foyer=new THREE.MeshBasicMaterial({map});
      glass=new THREE.MeshStandardMaterial({color:0x293839,roughness:.18});
    }
    const flex=c.m==='bendy';
    const entry=c.entry=new THREE.Mesh(entrance,foyer);
    entry.position.set(flex?1.31:1.36,flex?1.28:1.42,flex?-4.88:-5);
    entry.scale.y=flex?.93:1.06;
    for(const side of [-1,1]) entry.add(new THREE.Mesh(leaf,glass));
    c.board.add(entry);
  }
  c.entry.visible=true;
  c.entry.children.forEach((p,i)=>p.position.set(.018,0,(i?1:-1)*(.28+c.door*.55)));
}
const back=panel(1.13,.32,0,2.4,0,0);
export function routeBoards(line,flex,material=numberPlate(line)){
  const board=new THREE.Mesh(boards[+flex],material), rear=new THREE.Mesh(back,material);
  board.add(rear);
  board.matrixAutoUpdate=false;
  return {board,rear};
}
export function alignRearSign(c){
  const rear=c.rearSign;
  rear.rotation.y=c.bend??0;
  rear.position.set(0,0,c.trailer?3.535:6.055);
  if(c.trailer) rear.translateZ(8.53);
}
function numberPlate(line) {
  const c=canvas(256,64),g=c.getContext('2d');
  g.fillStyle='#100e0b'; g.fillRect(0,0,256,64);
  g.fillStyle='#ffbc43'; g.font='bold 54px monospace';
  g.textAlign='center'; g.textBaseline='middle';
  g.fillText(line,128,34,234);
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
}

const CRUISE=11.5; // m/s, about 40 km/h
export function buses(scene) {
  const vehicles=new Map(),plates=new Map(),status=document.querySelector('#transit');
  let network, checked=-Infinity, last=0;
  const solid=new Bodies(), close=[];
  fetch(WORLD + 'buses.json').then(r=>r.json()).then(data=>{
    network=new Transit(data);
    status.textContent='Buses and trams follow a timetable snapshot';
    status.classList?.remove('busy');
  }).catch(()=>{status.textContent='Bus data unavailable'; status.classList?.remove('busy');});

  /** cars: what else is on the road, each with its half length and width. */
  /** Metres the bus may go before its box would meet another: its route ahead, kept at the offset it drives at. */
  function free(c,y,hit) {
    const {points}=c.run, reach=1.5+(c.v??0)*(c.v??0)/6;
    const others=solid.near(c.x,c.z,y,reach+16,c,close);
    if(!others.length) return Infinity;
    const way=s=>{ const [a,b]=point(points,s-3), [u,v]=point(points,s+3); return Math.atan2(a-u,b-v); };
    const [x,z]=point(points,c.s), h=way(c.s), now={x:c.x,z:c.z,yaw:c.yaw,half:c.trailer?3.6:c.half,w:c.w};
    if(c.trailer) { now.x-=Math.sin(c.yaw)*2.4; now.z-=Math.cos(c.yaw)*2.4; }
    return clearway(now,d=>{ const [u,v]=point(points,c.s+d); return {x:now.x+u-x,z:now.z+v-z,yaw:now.yaw+way(c.s+d)-h,half:now.half,w:now.w}; },others,reach,hit);
  }
  function update(me,range,streets,ground,phase,cars=[],folk=[],trams=[]) {
    if(!network) return [];
    const now=transitNow(), dt=now-last;
    last=now;
    if(now-checked>=1 || now<checked || dt>2) {
      checked=now;
      const nearby=network.nearby(now,me.x,me.z,range);
      const keep=new Set(nearby.map(r=>r.id));
      for(const [id,c] of vehicles) // One that is ahead of its timetable is not taken away from before one's eyes.
      if(!keep.has(id) && !c.ridden && !(Math.hypot(c.x-me.x,c.z-me.z)<range && now<c.run.time.at(-1))) {
        scene.remove(c.board);
        vehicles.delete(id);
      }
      for(const r of nearby) {
        let c=vehicles.get(r.id);
        if(!c) {
          if(!plates.has(r.number)) plates.set(r.number,numberPlate(r.number));
          const flex=isLongBus(r);
          const {board,rear}=routeBoards(r.number,flex,plates.get(r.number));
          scene.add(board);
          c={board,rearSign:rear,m:flex?'bendy':'bus',k:'bus',c:new THREE.Color(busColor(r.op,r.number)).toArray(),s:r.s,number:r.number};
          // A slight, stable paint variation also seeds cabin occupancy.
          let tint=0;
          for(const ch of String(r.id)) tint=(31*tint+ch.charCodeAt(0))%997;
          c.c[0]+=tint/57000;
          vehicles.set(r.id,c);
        }
        c.run=r;
        c.target=r.s;
        if(dt>2 && !c.ridden) { c.s=r.s; c.v=Math.min(12,r.speed); c.yaw=c.offset=undefined; }
      }
    }
    const visible=[], buses=[...vehicles.values()];
    for(const c of buses) { c.half=6; c.w=2.5; }
    const road=cars.concat(trams,buses.flatMap(b=>b.trailer?[b,b.trailer]:[b])), others=c=>road.filter(o=>o!==c && o!==c.trailer && Math.abs(o.x-c.x)<42 && Math.abs(o.z-c.z)<42 && Math.abs((o.y??c.y??0)-(c.y??o.y??0))<3);
    solid.clear();
    for(const o of cars.concat(trams)) solid.add(o.half && o.w ? o : {...o,owner:o,half:o.half??2.2,w:o.w??1.8});
    for(const c of buses) if(c.yaw!=null) {
      solid.add(c);
      if(c.trailer) { c.trailer.owner=c; c.trailer.y=c.y; solid.add(c.trailer); }
    }
    for(const c of vehicles.values()) {
      const {points,speed}=c.run;
      const step=Math.min(.25,Math.max(0,dt)), fresh=dt>2;
      c.target+=step*speed;
      // Far behind after a string of red lights: catch up where nobody sees it.
      if(!c.ridden && c.target-c.s>160 && Math.hypot(c.x-me.x,c.z-me.z)>150) { c.s=c.target; c.offset=undefined; }
      if(fresh || c.s>c.run.dist[c.nextStop]+2) { c.nextStop=null; c.boardTime=0; }
      // Appear behind whoever already stands there, never inside them.
      if(c.offset===undefined) for(let i=0;i<9 && c.s>20;i++) {
        const [x,z]=point(points,c.s);
        if(!road.some(o=>o!==c && o!==c.trailer && (o.k!=='bus' || o.offset!==undefined || o.ax!=null) && Math.hypot(o.x-x,o.z-z)<9+o.half)) break;
        c.s-=7;
      }
      const spot=point(points,c.s);
      if(!c.near || fresh || Math.abs(c.s-c.nearAt)>12 || now-c.nearTime>2) {
        c.near=streets.filter(e=>Math.abs(spot[0]-e.cx)<e.r+22 && Math.abs(spot[1]-e.cz)<e.r+22);
        c.nearAt=c.s; c.nearTime=now;
      }
      // Ease toward the timetable without backing a bus up the street. Bends, red lights and whoever is in front come first.
      
      const released=c.unlock>0, hit={}, ahead={}; // released: see traffic/gridlock.js
      let clear=c.yaw===undefined ? 99 : room(c,c.near,phase,released ? [] : others(c),folk,ahead);
      // A rider must not sit in a jam for ever: after half a minute the driver noses through.
      if(c.ridden) { c.stuck=c.v<.3 && !c.door ? (c.stuck??0)+step : Math.max(0,(c.stuck??0)-step/3); if(c.stuck>30) clear=99; }
      // It drives as buses drive. The timetable's average is far slower, so a bus that is ahead waits at its next stop, doors open,
      // and stays true to the arrivals shown there. One with a rider aboard does not wait.
      c.linger=c.ridden || c.nextStop==null || waitedFor(c,road) ? 0 : Math.max(0,Math.min(90,c.run.time[c.nextStop]+5-now));
      const limit=boarding(c,step);
      const gap=c.yaw===undefined || fresh ? Infinity : free(c,c.y??0,hit), through=insist(c,gap<.6 && clear>3 && limit>.5 && (c.v??0)<.3,step,me) || released;
      if(!through) clear=Math.min(clear,gap+.3);
      const desired=Math.max(0,Math.min(limit,CRUISE,cornering(points,c.s),clear*.55));
      c.v ??= Math.min(speed,12);
      const was=c.v;
      c.v+=Math.max((clear<c.v*c.v/5 ? -6 : -2.8)*step,Math.min(1.3*step,desired-c.v));
      const [p,q]=[c.s-3,c.s+3].map(s=>point(points,s)), [u,v]=[c.s+15,c.s+23].map(s=>point(points,s));
      const l=Math.hypot(q[0]-p[0],q[1]-p[1])||1, L=Math.hypot(u[0]-v[0],u[1]-v[1])||1;
      if(!through && gap<=c.v*step+.05) c.v=0; // never into another
      c.touching=!through && gap<.6 && gap+.3<=clear;
      c.by=c.v<.3 && limit>.5 && !through ? c.touching ? hit.by : clear<1 ? ahead.by : null : null;
      signals(c,was,step,side((q[0]-p[0])/l,(q[1]-p[1])/l,(v[0]-u[0])/L,(v[1]-u[1])/L,.45));
      c.s+=step*c.v;
      c.rollStep=step;
      if(!steer(c,points,step,c.near,ground.raised,fresh)) {
        if(!c.ridden && !c.wanted) { c.board.visible=false; [c.x,c.z]=spot; continue; }
        // Never take the bus from under a rider: where the streets leave no room it follows its route as mapped.
        const [a,b]=point(points,c.s-3), [u,v]=point(points,c.s+3);
        [c.x,c.z]=spot; c.yaw=Math.atan2(a-u,b-v); c.steering=0;
        if(c.trailer) followHitch(c,true);
      }
      slide(c);
      alignRearSign(c);
      visible.push(c);
    }
    return visible;
  }
  return {update,get network(){ return network; },vehicles,reset(){
    // A bus with a rider aboard stays; only the others are placed anew.
    for(const [id,c] of vehicles) if(!c.ridden) { scene.remove(c.board); vehicles.delete(id); }
    checked=-Infinity;
    last=0;
  }};
}

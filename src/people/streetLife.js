/* Those who do something in the streets: who waits, crosses, cycles, sits, serves, sells, poses or smokes at a door.
   Walkers are in walkers.js, which draws the bodies, and drivers in src/traffic/drivers.js. */
import {kioskOpen,openness} from '../buildings/business.js';
import { stands, onRails } from '../transit/stands.js';
import {wet} from '../sky/weather.js';
import {reaches} from '../shared/land.js';
import {THREE,clamp,hash,box,rod,merge} from '../shared/util.js';
import {SIT,CYCLE,WAIT,TALK,PHONE,SNAP,CHAT,UMBRELLA,WAIT_UMBRELLA,variants} from './poses.js';
import {fade} from './company.js';
import {BehindGlass} from './behindGlass.js';
import {queue,schoolPair,speaking} from './intentions.js';
import {grip} from './umbrella.js';
import {CROWD} from './crowd.js';
import {guests,serve,waiters,busy} from './terraceLife.js';
import {customers} from '../street/kioskPlaces.js';
import {SIGHTS} from '#city/facts';
import * as FACTS from '#city/facts';
import {seen,shot,visitors} from './sights.js';
import {benchSitters,plazaPairs} from '../street/plaza.js';
import {bikeMat,ridingBike} from '../traffic/bike.js';
import {cross} from '../shared/streets.js';
import {Cyclists} from '../traffic/cycling.js';
import {waiting} from '../transit/stopPlaces.js';

// What a waiter carries on the raised hand, and what the living statues stand on.
const tray=()=>merge([rod([0,.03,0],[0,.045,0],.19,'#b9bdbd',.2,14),
  ...[[-.07,.05,'#e9dfc9'],[.08,.06,'#d9a441'],[.02,-.09,'#7a2f22']].map(([x,z,c])=>rod([x,.045,z],[x,.15,z],.03,c,.034,7))]);
const plinth=()=>merge([box(.72,.42,.72,0,.21,0,'#8f7a4b'),box(.8,.05,.8,0,.44,0,'#b89a58')]);

const GONE=1e9, STATUES=FACTS.STATUES ?? [];
/** Who waits for a bus or a tram may well be reading. */
const idle=seed=>seed*7.3%1<.45 ? PHONE : WAIT;
/** What somebody at a kiosk does: the seller mostly talks. */
const atCounter=p=>p.role==='talks' || p.role==='seller' && p.seed<.6 ? TALK : WAIT;
const AT_SIGHT={takes:SNAP,checks:PHONE,poses:TALK};
/** How a living statue can stand. */
const STILL={talk:TALK,umbrella:WAIT_UMBRELLA,photo:SNAP};
const M=new THREE.Matrix4(), W=new THREE.Matrix4(), T=new THREE.Matrix4();

/** How far off (metres) one still sees who is up on a roof. */
const ROOF_REACH = 60;
class StreetLife {
  sat=[]; where={x:GONE,z:0,changed:-1,hour:-1,rain:-1}; // see seated()
  crowds=new Map(); before=0; onRoad=[]; count=0;
  constructor(scene,ground,tiles,hi){
    const limit=hi?12:7, reach=hi?125:88;
    Object.assign(this,{scene,ground,tiles,world:tiles.world,reach,cap:hi?150:95,seats:hi?230:100,visitors:hi?9:6});
    this.meshes=ridingBike().map((g,i)=>this.add(new THREE.InstancedMesh(g,bikeMat,i===1?2*limit:limit)));
    [this.frames,this.wheels,this.bags]=this.meshes;
    this.cigarettes=this.few(merge([box(.008,.008,.072,0,0,-.036,'#eae5da'),
      box(.009,.009,.009,0,0,-.075,'#f66022')]),12);
    this.trays=this.few(tray(),24); this.plinths=this.few(plinth(),STATUES.length);
    this.inside=new BehindGlass(scene);
    this.cyclists=this.world.cyclists=new Cyclists(limit,reach);
    this.world.traffic.cyclists=this.cyclists.list;
  }
  add(m){ m.frustumCulled=false; m.count=0; m.receiveShadow=true; this.scene.add(m); return m; }
  few(g,n){
    const m=this.add(new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.2}),n));
    m.castShadow=true; this.meshes.push(m); return m;
  }
  away(x,z){ return Math.hypot(x-this.me.x,z-this.me.z); }
  hour(){ return this.world.hour??17; }
  free = (x,z) => this.ground.raised(x,z) && !onRails(x,z,1.8) && !this.world.solid.out({x,z},.28);

  /** One person, unless too far off or one too many; `extra` ones do not count. Leaves where they stand in M. */
  person=(x,z,yaw,pose,seed,phase=this.time*.17+seed,y,lean=0,{tone=.89+.22*seed,from=null,extra=false,size=1}={})=>{
    const d=this.away(x,z);
    if(d>this.reach || !extra && this.count>=this.cap) return false;
    y??=this.ground.height(x,z);
    M.makeRotationY(yaw);
    if(lean) M.multiply(T.makeRotationZ(lean));
    if(size!==1) M.multiply(T.makeScale(size,size,size));
    M.setPosition(x,y,z);
    this.crowd.put(Math.floor(seed*variants),d,M.elements,phase,tone,pose,from);
    this.feet.put(x,y,z,yaw,.54*size,(pose===CYCLE?1.86:.82)*size,d);
    if(!extra) this.count++;
    return true;
  };

  /* ---- on the road ---- */
  /** Moves the cyclists. Returns who and what those who cross have to look out for. */
  ride(me){
    const {traffic,changed}=this.world, {list}=this.cyclists;
    if(traffic.off) list.length=0; // a bicycle is a vehicle too
    else {
      this.cyclists.lanes(this.tiles.ready.flatMap(t=>t.rides),changed);
      this.cyclists.update(this.dt,me,traffic.phase,this.ground.raised,this.onRoad);
    }
    const riders=list.map(c=>({x:c.x,z:c.z,vx:c.dx*c.v,vz:c.dz*c.v}));
    if(!(me.h>1)) riders.push({x:me.x,z:me.z,vx:Math.sin(me.yaw)*me.v,vz:-Math.cos(me.yaw)*me.v});
    const cars=traffic.cars.filter(c=>c.v>1 && Math.abs(c.x-me.x)<this.reach+30 && Math.abs(c.z-me.z)<this.reach+30)
      .map(c=>({x:c.x,z:c.z,vx:-Math.sin(c.yaw)*c.v,vz:-Math.cos(c.yaw)*c.v}));
    return {riders,cars};
  }
  // Short, local exchanges use the same bodies and walk cycles as
  // pedestrians. Only show boarding where the pavement reaches the door.
  boarding(){
    for(const c of this.world.traffic.cars){
      const bus=c.door>.7, taxi=c.k==='taxi' && c.call?.time>0 && !c.call.leaving;
      if(!(bus||taxi) || this.away(c.x,c.z)>45) continue;
      const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
      const along=taxi?.65:c.m==='bendy'?-4.88:-5;
      const x=c.x+sn*along,z=c.z+cs*along;
      const age=taxi?c.call.time:c.boardTime, seed=hash(c.serial??c.nextStop,54);
      const distance=taxi?1.7:2.6, edge=taxi?c.w*.5:1.32;
      const progress=Math.max(0,age-.55)*1.12;
      if(progress>distance || !this.ground.raised(x+cs*(edge+distance),z-sn*(edge+distance))) continue;
      const out=edge+distance-progress;
      this.person(x+cs*out,z-sn*out,c.yaw+Math.PI/2,progress>0?-1:WAIT,seed,progress/1.45);
    }
  }
  cycling(){
    const {frames,wheels,bags}=this;
    for(const c of this.cyclists.list){
      if(!this.person(c.x,c.z,c.yaw,CYCLE,c.seed,c.gone/5.5,undefined,c.lean)) continue;
      frames.setMatrixAt(frames.count++,M);
      for(const offset of [.5,-.56]){
        W.makeRotationX(-c.gone/.34).setPosition(0,.34,offset).premultiply(M);
        wheels.setMatrixAt(wheels.count++,W);
      }
      if(c.seed<.28) bags.setMatrixAt(bags.count++,M);
    }
  }
  crossing(t,{riders,cars}){
    const {ox,oz}=t;
    for(const p of t.crossings){
      if(this.away(ox+p.x,oz+p.z)>this.reach+20) continue;
      const seed=hash(t.seed,p.x), w=cross(p,this.time,this.dt,riders,ox,oz,cars), still=w.v<.15;
      const x=ox+p.x+p.dx*w.s, z=oz+p.z+p.dz*w.s;
      if(w.s>0 && w.s<p.L) this.onRoad.push({x,z,vx:p.dx*w.dir*w.v,vz:p.dz*w.dir*w.v});
      this.person(x,z,Math.atan2(-w.dir*p.dx,-w.dir*p.dz),still?WAIT:-1,seed,still?undefined:w.walked/1.5);
    }
  }

  /* ---- waiting ---- */
  line(x,z,yaw,seed,most=4){
    const fill=this.activity.footfall, count=1+Math.floor(fill*(most-.2)+seed*.85);
    for(const p of queue(x,z,yaw,Math.cos(yaw)*1.12,-Math.sin(yaw)*1.12,count,seed*1e6,this.free))
      this.person(p.x,p.z,p.yaw,idle(p.seed),p.seed);
  }
  atStops(t){
    const {ox,oz}=t, {bus,flag}=t.W.things;
    for(const [x,z,a,side] of bus){
      const yaw=-a+(side>0?Math.PI:0), seed=hash(x,z);
      const X=ox+x+1.35*Math.cos(yaw), Z=oz+z-1.35*Math.sin(yaw);
      if(this.activity && this.away(X,Z)<this.reach) this.line(X,Z,yaw+Math.PI,seed);
      else this.person(X,Z,yaw+Math.PI,idle(seed),seed);
    }
    for(const stop of flag){
      const {x,z,yaw}=waiting(stop), seed=hash(x,z);
      if(this.activity && this.away(ox+x,oz+z)<this.reach) this.line(ox+x,oz+z,yaw,seed,3);
      else this.person(ox+x,oz+z,yaw,idle(seed),seed);
    }
  }
  /** On the platforms of the trams, looking at the track. */
  onPlatforms(){
    for(const stand of stands) for(const {x,z,yaw,l} of stand.sheds){
      if(this.away(x,z)>this.reach) continue;
      for(const k of l>9 ? [-5.1,2.3] : [.9]){
        const X=x+k*Math.cos(yaw)+.45*Math.sin(yaw), Z=z-k*Math.sin(yaw)+.45*Math.cos(yaw), seed=hash(x,k);
        this.person(X,Z,yaw+Math.PI,idle(seed),seed);
      }
    }
  }

  atSchools(t){
    if(!this.activity?.school) return;
    for(const front of t.schools??[]){
      const [x,z]=front;
      if(this.away(x,z)>this.reach) continue;
      for(let side=0;side<2;side++){
        const seed=(hash(x,z,65)*1e6|0)*2+side;
        if(hash(seed,7)>this.activity.school) continue;
        for(const p of schoolPair(front,seed,this.time,this.free)){
          const pose=p.moving?-1:p.size<1?WAIT:TALK;
          this.person(p.x,p.z,p.yaw,pose,p.seed,p.moving?p.phase:undefined,undefined,0,{size:p.size});
        }
      }
    }
  }

  /* ---- shops and terraces ---- */
  /** Shop staff step out of the door now and then: some look at the phone, some smoke. */
  atDoors(t){
    const {me,ground,time,rain,cigarettes}=this;
    for(const p of t.panes){
      if(p.door==null || Math.abs(p.x-me.x)+Math.abs(p.z-me.z)>48 || openness(p.code,this.hour())<.95) continue;
      const seed=hash(p.seed,387), age=(time+seed*119)%79;
      const smoking=p.room===1 && rain<.15 && seed<.5;
      const wait=smoking?23:3.2;
      if(age>wait+4) continue;
      const travel=Math.min(age,wait+4-age,1.65), back=age>wait+2;
      const out=travel*1.14-.32, side=p.door*p.w;
      const X=p.x+p.nz*side,Z=p.z-p.nx*side;
      const x=X+p.nx*out,z=Z+p.nz*out;
      if(!ground.raised(X+p.nx*1.55,Z+p.nz*1.55) || (out>.5 && this.world.solid.out({x,z},.28))) continue;
      const yaw=Math.atan2(-p.nx,-p.nz)+Math.PI*clamp((age-wait-1.65)/.7);
      const pose=travel<1.65?-1:smoking?WAIT:PHONE;
      const phase=pose===-1?(back?4-travel:travel)*.78:time*.14;
      if(this.person(x,z,yaw,pose,seed,phase) && pose===WAIT && cigarettes.count<12) this.cigarette(Math.floor(seed*variants),phase);
    }
  }
  /** At the mouth of the one who stands in M. */
  cigarette(v,phase){
    const head=CROWD.list[v].joints[5], turn=.32*Math.sin(phase*Math.PI*2);
    W.copy(M).multiply(T.makeTranslation(head[0],head[1]+.045,head[2]));
    W.multiply(T.makeRotationY(turn)).multiply(T.makeTranslation(.024,0,-.095));
    this.cigarettes.setMatrixAt(this.cigarettes.count++,W);
  }
  serving(t){
    const {ox,oz}=t, {time,dt,trays,ground}=this;
    t.waiters??=waiters(t.tables,(x,z)=>ground.raised(x+ox,z+oz) && !this.world.solid.out({x:x+ox,z:z+oz},.25));
    for(const w of t.waiters){
      const d=this.away(ox+w.x,oz+w.z);
      const fill=this.activity?.terraces;
      if(fill!==undefined && (fill<.12 || w.seed>.3+fill)) continue;
      if(d>this.reach) continue;
      const v=Math.floor(w.seed*variants), stands=serve(w,dt,CROWD.list[v].stride), pose=stands?WAIT_UMBRELLA:UMBRELLA, phase=stands?time*.13+w.seed:w.ph;
      if(w.yaw===null || !this.person(ox+w.x,oz+w.z,w.yaw,pose,w.seed,phase,undefined,0,{from:fade(w,pose,phase,dt),extra:true}) || d>60 || trays.count>=24) continue;
      const g=grip(CROWD.list[v].joints);
      trays.setMatrixAt(trays.count++,W.copy(M).multiply(T.makeTranslation(g.x,g.y+.03,g.z-.03)));
    }
  }
  atKiosks(t){
    for(const k of t.W.things.kiosk??[]){
      if(this.away(t.ox+k[0],t.oz+k[1])>this.reach) continue;
      const crowd=customers(k);
      if(this.activity){
        const [seller,first]=crowd, draw=p=>this.person(t.ox+p.x,t.oz+p.z,p.yaw,atCounter(p),p.seed,this.time*.13+p.seed);
        draw(seller);
        if(this.rain<.3+first.seed*.4 && first.seed<this.activity.footfall+.18){
          const x=t.ox+first.x,z=t.oz+first.z;
          for(const [i,p] of queue(x,z,first.yaw,.94*Math.sin(first.yaw),.94*Math.cos(first.yaw),
            1+Math.floor(this.activity.footfall*3),first.seed*1e6,this.free).entries()){
            this.person(p.x,p.z,p.yaw,i?WAIT:atCounter(first),p.seed);
          }
        }
      } else for(const p of crowd) if(p.role==='seller' || this.rain<.3+p.seed*.4)
        this.person(t.ox+p.x,t.oz+p.z,p.yaw,atCounter(p),p.seed,this.time*.13+p.seed);
    }
  }
  /* Those who sit at the tables near by: the nearest first, looked up again only when the rider has moved on or the hour has changed. */
  seated(){
    const {hour=16.8,changed,rhythm}=this.world, {me,rain,where,reach}=this, wetter=Math.round(rain*8);
    if(Math.hypot(me.x-where.x,me.z-where.z)<7 && where.changed===changed && where.hour===hour && where.rhythm===rhythm && where.rain===wetter) return this.sat;
    this.where={x:me.x,z:me.z,changed,hour,rhythm,rain:wetter};
    const near=[];
    for(const t of this.tiles.ready){
      const x=me.x-t.ox, z=me.z-t.oz;
      for(const q of t.tables){ const d=Math.hypot(q[0]-x,q[2]-z); if(d<reach+7) near.push([d,q,t]); }
    }
    near.sort((a,b)=>a[0]-b[0]);
    const sat=this.sat=[];
    for(const [,q,t] of near){
      if(sat.length>=this.seats) break;
      for(const p of guests(q,t.ox,t.oz,hour,rain,rhythm?.at(t.ox+q[0],t.oz+q[2]).terraces)) sat.push({...p,y:q[1]});
    }
    return sat;
  }
  atTables(){
    for(const p of this.seated()){
      const talks=this.activity ? p.party>1 && speaking(this.time,p.tableSeed,Math.round(p.turn*p.party),p.party) : p.talks;
      const pose=talks?CHAT:SIT, phase=this.time*.12+p.seed*.2+p.turn;
      this.person(p.x,p.z,p.yaw,pose,p.seed,phase,p.y,0,{extra:true,from:fade(p,pose,phase,this.dt)});
    }
  }

  /* ---- on the roofs ---- */
  /** At home on the azoteas (buildings/roofPlan.js): more of them late in the day, none in the rain. From the street the parapet hides
      who sits, so only those who stand are drawn. */
  onRoofs(t){
    if(this.rain>.15) return;
    const full=busy(this.hour());
    for(const p of t.roofFolk??[]){
      const below=(this.me.y??0)<p.y-3;
      if(below && (p.pose===SIT||p.pose===CHAT) || this.away(p.x,p.z)>(below?ROOF_REACH/2:ROOF_REACH) || hash(p.seed*9973|0,31)>.25+full*.75) continue;
      this.person(p.x,p.z,p.yaw,p.pose,p.seed,p.pose===CHAT||p.pose===TALK?this.time*.12+p.seed:undefined,p.y,0,{extra:true});
    }
  }

  /** Those on the sand look out to sea by day; two together talk. */
  onSand(t){
    const hour=this.hour(); if(this.rain>.1 || hour<9 || hour>20.5) return;
    const full=hour<12?(hour-9)/3:hour>18?(20.5-hour)/2.5:1;
    for(const p of t.sandFolk??[]) if(hash(p.seed*9973|0,31)<.25+full*.6 && this.away(p.x,p.z)<this.reach) this.person(p.x,p.z,p.yaw,p.i?CHAT:SIT,p.seed,p.i?this.time*.12+p.seed:undefined,p.y);
  }

  /* ---- squares and sights ---- */
  onBenches(t){
    const {ox,oz}=t;
    for(const b of t.W.things.bench??[]){
      if(this.away(ox+b[0],oz+b[1])>this.reach) continue;
      for(const s of benchSitters(b,ox,oz,this.rain)) this.person(s.x,s.z,s.yaw,SIT,s.seed);
    }
  }
  chatting(t){
    const {ox,oz}=t;
    for(const p of (t.plazaChat ??= plazaPairs(t,6,!!this.activity))){
      if(this.activity && hash(p.seed*1e6,63)>.2+.8*this.activity.footfall) continue;
      if(this.rain>.45+p.seed*.45 || this.away(ox+p.cx,oz+p.cz)>this.reach) continue;
      if(onRails(ox+p.a.x,oz+p.a.z) || onRails(ox+p.b.x,oz+p.b.z)) continue; // nobody chats on the tracks
      const turn=this.time*.13+p.seed;
      const group=p.c&&!onRails(ox+p.c.x,oz+p.c.z) ? [p.a,p.b,p.c] : [p.a,p.b];
      for(const [i,o] of group.entries()){
        const pose=!this.activity || speaking(this.time,p.seed,i,group.length) ? TALK : WAIT;
        const phase=turn+i*.5;
        this.person(ox+o.x,oz+o.z,o.yaw,pose,o.seed,phase,undefined,0,{from:fade(o,pose,phase,this.dt)});
      }
    }
  }
  /** Visitors stand where the city around a sight is built already. */
  around(s){
    const {changed,solid}=this.world, was=this.crowds.get(s);
    if(was?.changed===changed) return was.list;
    const free=(x,z)=>this.ground.raised(x,z) && !onRails(x,z) && !solid.out({x,z},.4);
    const list=visitors(s,free,(x,z,X,Z)=>solid.ray(x,z,X,Z),this.visitors);
    this.crowds.set(s,{changed,list});
    return list;
  }
  atSights(){
    for(const s of SIGHTS) if(seen(s,this.me,this.reach)) for(const p of this.around(s)){
      const pose=AT_SIGHT[shot(p,this.time)]??WAIT, phase=this.time*.13+p.seed;
      this.person(p.x,p.z,p.yaw,pose,p.seed,phase,undefined,0,{from:fade(p,pose,phase,this.dt)});
    }
  }
  statues(){
    const {ground,plinths}=this, h=this.hour();
    if(h<10 || h>21.5) return;
    STATUES.forEach(([x,z,yaw,still,moment],i)=>{
      if(this.away(x,z)>this.reach || !ground.raised(x,z)) return;
      const y=ground.height(x,z), pose=STILL[still];
      plinths.setMatrixAt(plinths.count++,W.makeTranslation(x,y,z));
      this.person(x,z,yaw,pose,((i*2+Math.floor(i*2/variants))%variants+.5)/variants,moment,y+.465,0,{tone:2.5,extra:true}); // never moves: the phase stands still
      for(let k=0;k<3;k++){ // and a few who look on
        const a=yaw+(k-1)*.62+.1*i, X=x-2.9*Math.sin(a), Z=z-2.9*Math.cos(a), seed=hash(i,k,5);
        if(ground.raised(X,Z)) this.person(X,Z,a+Math.PI,k===i%3?SNAP:k===1?TALK:WAIT,seed,this.time*.13+seed);
      }
    });
  }

  /** At a cinema's doors, from the first showing to the last. */
  waiting(){
    const h=this.hour();
    if(h<15.5 || h>23.5) return;
    for(const [x,z,yaw,does,seed] of FACTS.WAITING??[]){
      if(this.away(x,z)>this.reach) continue;
      this.person(x,z,yaw,does==='talk'?TALK:does==='phone'?PHONE:WAIT,seed,this.time*.13+seed,undefined,0,{extra:true});
    }
  }
  /** One step. The order decides who is left out when it gets too crowded. `quiet` leaves the streets empty; `also(person)` may add more. */
  update(me,crowd,feet,quiet,also){
    const {world,meshes,reach}=this, {traffic}=world, time=traffic.clock??0;
    for(const m of meshes) m.count=0;
    Object.assign(this,{me,crowd,feet,time,dt:Math.min(.1,Math.max(0,time-this.before)),before:time,count:0});
    if(quiet){ this.inside.update(me,[],world,true); this.cyclists.list.length=0; traffic.walkers=[]; return; }
    const rhythm=world.rhythm, last=this.district;
    if(!last || last.rhythm!==rhythm || Math.hypot(me.x-last.x,me.z-last.z)>24){
      this.district={x:me.x,z:me.z,rhythm}; this.activity=rhythm?.at(me.x,me.z);
    }
    const moving=this.ride(me), rain=this.rain=wet.uRain.value, hour=this.hour(), near=[];
    for(const t of this.tiles.at.values()) if(t.ready && reaches(t,me,reach)) near.push(t);
    this.onRoad=[];
    this.boarding(); this.cycling();
    for(const t of near){ this.crossing(t,moving); this.atStops(t); }
    traffic.walkers=this.onRoad; // drivers look out for them
    this.onPlatforms();
    for(const t of near){
      this.atSchools(t); this.atDoors(t);
      if(rain<.2 && (this.activity ? this.activity.terraces>.12 : hour>7)) this.serving(t);
      if(kioskOpen(hour)) this.atKiosks(t);
      this.onBenches(t); this.onSand(t); this.chatting(t); this.onRoofs(t);
    }
    this.inside.update(me,near,world,false);
    this.atTables(); this.waiting();
    if(rain<.3) this.atSights();
    if(rain<.2) this.statues();
    also?.(this.person);
    for(const m of meshes) m.instanceMatrix.needsUpdate=true;
  }
}
/** Returns the step that walkers.js takes with its own. */
export function streetLife(scene,ground,tiles,hi){
  const life=new StreetLife(scene,ground,tiles,hi);
  const step=(me,crowd,feet,quiet,also)=>life.update(me,crowd,feet,quiet,also);
  step.cast=()=>life.inside.one();
  return step;
}

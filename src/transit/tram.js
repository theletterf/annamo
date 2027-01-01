import { WORLD } from '../shared/place.js';
import { RETRO } from '../render/retro.js';
import { retroTram } from '../traffic/retroVehicles.js';
import { TRAM } from '#city/facts';
import { H } from '../shared/land.js';
import { applyCabin } from './cabin.js';
import { THREE, box, canvas, merge, shapeFrom, tint } from '../shared/util.js';
import { tramNetwork, pose } from './tramNetwork.js';
import { stands, setRails } from './stands.js';
import { buildStand } from './tramStop.js';
import { transitNow } from './transitClock.js';
import { drivenStep } from './rideLogic.js';
import { insist, meets } from '../traffic/solid.js';
import { bytes, fetchModel } from '../shared/packed.js';

/* The trams are Alstom Citadis 302, as Barcelona's. The shape is MiguelRamos' model of Adelaide's (CC BY 4.0) made light by tools/assets/models/tram.mjs;
   the livery is painted here after street photographs: a roof edge in the city's color (TRAM) that runs down round the windshield, white doors, light below. */
const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.3});
// Sections from the middle of the train: where each begins and ends, and the middle it was modeled round.
const WIDE=2.65;
const HALF=17.4, SECTIONS=[
  {part:'cab',from:-17.4,to:-9,mid:-14,section:0,front:3.1,back:4.98},
  {part:'door',from:-8.3,to:-2.7,mid:-5.5,section:1,front:2.8,back:2.8},
  {part:'mid',from:-2,to:2.1,mid:.05,section:2,front:2.05,back:2.05},
  {part:'door',from:2.7,to:8.3,mid:5.5,section:3,front:2.8,back:2.8,turned:true},
  {part:'cab',from:9,to:17.4,mid:14,section:4,front:3.1,back:4.98,turned:true}];
const JOINTS=[[-9,-8.3],[-2.7,-2],[2.05,2.75],[8.3,9]];
const AXLES={cab:[.3,1.6],door:[.45,2.4],mid:[]};

const logo=(()=>{
  const c=canvas(512,96),g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,512,96); g.fillStyle=g.strokeStyle='#fff';
  g.font='bold 92px sans-serif'; g.textBaseline='middle'; g.fillText(TRAM.name,96,46,300);
  g.lineWidth=13; g.beginPath(); g.moveTo(18,16); g.lineTo(62,46); g.lineTo(18,78); g.stroke();
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t;
})();
const glsl=c=>c.map(v=>v.toFixed(3)).join();
const LIVERY=`
uniform sampler2D uLogo;
vec3 livery(vec3 p) {
  vec3 green=vec3(${glsl(TRAM.band)}), pale=vec3(${glsl(TRAM.body)}), roof=vec3(.075,.085,.09);
  bool cab=section==0. || section==4.;
  float edge=fwidth(p.y)+.002, band=smoothstep(2.715-edge,2.715+edge,p.y);
  vec3 col=mix(pale,green,band);
  if(cab) {
    float line=-2.88+(p.y-.97)*.365+.09*smoothstep(2.3,2.75,p.y), e=fwidth(p.z-line)+.002;
    col=mix(col,green,1.-smoothstep(line-e,line+e,p.z));
    float cap=smoothstep(.9,.93,1.-abs(p.x)*.1)*step(p.z,-.6)*smoothstep(2.74,2.78,p.y);
    col=mix(col,roof,cap*(1.-smoothstep(.93,.96,abs(p.x))));
    vec2 uv=vec2(p.x>0. ? 3.05-p.z : p.z-1.25,p.y-2.765)/vec2(1.8,.3);
    if(uv.x>0. && uv.x<1. && uv.y>0. && uv.y<1.) col=mix(col,vec3(.86),texture2D(uLogo,uv).r);
  }
  return mix(col,roof,smoothstep(3.17,3.19,p.y));
}`;
const cars=SECTIONS.map(s=>{
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.08});
  m.tramSection={section:s.section,logo};
  m.onBeforeCompile=q=>{
    applyCabin(q,s.section,[s.front,s.back]);
    q.uniforms.uLogo={value:logo};
    q.fragmentShader=q.fragmentShader.replace('void main() {',LIVERY+'\nvoid main() {')
      .replace('#include <color_fragment>','#include <color_fragment>\n  if(vPane>1.5 && vPane<2.5) diffuseColor.rgb=livery(vP);')
      .replace('#include <opaque_fragment>',`if(vPane>2.5) { // white lamps lead, red ones follow
        bool red=vColor.g<.3;
        if(red==(section==4.)) outgoingLight=red ? vec3(1.9,.05,.03) : vec3(2.1,2.,1.75);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'citadis';
  return m;
});
function section(l) {
  const g=new THREE.BufferGeometry(),d=bytes(l.c,Uint8Array),n=d.length/4,c=new Uint8Array(n*3),f=new Uint8Array(n),k=new THREE.Color();
  for(let i=0;i<n;i++) { k.setRGB(d[i*4]/255,d[i*4+1]/255,d[i*4+2]/255,THREE.SRGBColorSpace); c.set([k.r*255,k.g*255,k.b*255],i*3); f[i]=d[i*4+3]; }
  g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(bytes(l.p,Int16Array),v=>v/1000),3));
  g.setAttribute('normal',new THREE.BufferAttribute(bytes(l.d,Int8Array),3,true));
  g.setAttribute('color',new THREE.BufferAttribute(c,3,true)); g.setAttribute('pane',new THREE.BufferAttribute(f,1));
  g.setIndex(new THREE.BufferAttribute(bytes(l.i,Uint16Array),1)); return g;
}
/** The folded skin between two sections, one meter long; an instance squeezes it to its gap. */
function bellows() {
  const round=[]; for(const [x,y,a0] of [[.98,2.86,0],[-.98,2.86,Math.PI/2],[-1.2,.42,Math.PI],[1.2,.42,Math.PI*1.5]]) for(let i=0;i<3;i++) { const a=a0+i*Math.PI/4,r=y>1?.27:.05; round.push([x+Math.cos(a)*r,y+Math.sin(a)*r]); }
  const p=[],c=[],ix=[],N=round.length,rings=13;
  for(let k=0;k<rings;k++) { const s=k%2?1:.955; for(const [x,y] of round) { p.push(x*s,(y-1.6)*s+1.6,k/(rings-1)-.5); const v=k%2?.36:.09; c.push(v,v,v*1.02); } }
  for(let k=0;k+1<rings;k++) for(let i=0;i<N;i++) { const a=k*N+i,b=k*N+(i+1)%N; ix.push(a,b,a+N,b,b+N,a+N); }
  return shapeFrom(p,{colors:c,index:ix});
}
/** How high the rails lie: on the uppermost road, or on the ground below the viaducts where no line of the city runs over one (`below`). */
const level=(ground,x,z)=>ground.height(x,z,TRAM.below ? H(x,z) : undefined);
/** The lit line number and destination over the windshield. */
function sign(number,to) {
  const c=canvas(512,72),g=c.getContext('2d'); g.fillStyle='#0b0f0f'; g.fillRect(0,0,512,72); g.fillStyle='#ffb43c'; g.textBaseline='middle'; g.font='bold 58px monospace'; g.fillText(number,10,38); g.font='bold 44px monospace'; g.fillText(to.replace('|',' · '),110,38,392);
  const map=new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.5,.21).rotateY(Math.PI).rotateX(.72),new THREE.MeshBasicMaterial({map}));
}

function rails(segments,ground) {
  const p=[],idx=[];
  for(const [x,z,u,v,l] of segments) {
    const nx=(z-v)/l,nz=(u-x)/l,n=Math.ceil(l/3); // in pieces of 3 m, or they would cut through the hump of a bridge
    for(const offset of [-.7175,.7175]) {
      const start=p.length/3;
      for(let i=0;i<=n;i++) {
        const X=x+(u-x)*i/n+nx*offset,Z=z+(v-z)*i/n+nz*offset,h=level(ground,X,Z)+.029;
        for(const s of [-.064,.064]) p.push(X+nx*s,h,Z+nz*s);
        if(i) { const k=start+i*2-2; idx.push(k,k+1,k+2,k+1,k+3,k+2); }
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function trams(scene,ground,registerStops,solid) {
  let corridor=false, network,last=-Infinity,lastX=Infinity,lastZ=Infinity,active=[],shapes=null;
  const bodies=[];
  const fleet=new Map(), labels=new Map(), built=new Map(), driven=new Map();
  const doorway=new THREE.MeshBasicMaterial({color:'#151a1c'}), leafs=new THREE.PlaneGeometry(1.3,2.05).rotateY(Math.PI/2);
  let stepped=null;
  const wheel=merge([
    tint(new THREE.CylinderGeometry(.31,.31,.2,RETRO?8:20).rotateZ(Math.PI/2),'#232627'),
    tint(new THREE.CylinderGeometry(.23,.23,.21,RETRO?6:16).rotateZ(Math.PI/2),'#616868'),
    ...Array.from({length:6},(_,i)=>box(.22,.038,.038,0,.165*Math.sin(i*Math.PI/3),.165*Math.cos(i*Math.PI/3),'#2d3335'))
  ]), fold=bellows();
  const local=new THREE.Matrix4(), size=new THREE.Vector3(), turn=new THREE.Quaternion(), place=new THREE.Vector3(), up=new THREE.Vector3(0,1,0);
  function remove(train){
    scene.remove(...train,train.wheels,train.folds);
    train.wheels.dispose(); train.folds.dispose();
  }
  const track=new THREE.MeshStandardMaterial({color:'#706e65',metalness:.65,roughness:.38,side:THREE.DoubleSide});
  fetch(WORLD + 'tram.json').then(r=>r.json()).then(data=>{
    network=tramNetwork(data);
    registerStops?.(network.stops); setRails(network.timetable.paths);
  }).catch(e=>console.warn('TRAM unavailable',e));
  fetchModel('./models/citadis.mesh').then(d=>{
    shapes=RETRO ? retroTram() : Object.fromEntries(Object.entries(d.parts).map(([k,l])=>[k,l.map(section)]));
  }).catch(e=>console.warn('TRAM model unavailable',e));
  function infrastructure(me) {
    lastX=me.x; lastZ=me.z; corridor=false;
    for(const cell of network.cells) {
      const near=Math.hypot(cell.x-me.x,cell.z-me.z)<395;
      if(near) corridor=true;
      if(near && !cell.mesh) {
        cell.mesh=new THREE.Mesh(rails(cell.segments,ground),track);
        cell.mesh.receiveShadow=true;
        scene.add(cell.mesh);
      } else if(!near && cell.mesh) {
        scene.remove(cell.mesh); cell.mesh.geometry.dispose(); cell.mesh=null;
      }
    }
    for(const s of stands) {
      const d=Math.hypot(me.x-s.x,me.z-s.z), b=built.get(s);
      if(d<300 && !b) {
        if(!ground.known(s.x,s.z)) { lastX=Infinity; continue; } // its square is still being built
        const made=buildStand(s,ground); built.set(s,made); scene.add(made.group);
        for(const w of made.walls) solid?.push(w,s);
      } else if(d>340 && b) { scene.remove(b.group); b.drop(); solid?.drop(s); built.delete(s); }
    }
  }
  // A section rests on the rails with both ends, so neighbors meet in curves.
  function between(points,a,b) { const [x,z]=pose(points,a),[u,v]=pose(points,b),l=Math.hypot(u-x,v-z)||1; return [x,z,(u-x)/l,(v-z)/l,l]; }
  /** The box of the front end, `on` metres further along. */
  function nose(points,d,on) {
    const [x,z,dx,dz,l]=between(points,d+HALF+on,d+HALF+on-4);
    return {x:x+dx*l/2,z:z+dz*l/2,yaw:Math.atan2(dx,dz),half:2,w:WIDE};
  }
  /** Would the front run into a vehicle or someone on the track? A tram brakes early and waits. */
  function held(points,d,speed,road,folk) {
    const reach=2+speed*speed/3, y=level(ground,...pose(points,d+HALF)), from=nose(points,d,0);
    const ahead=road.near(from.x,from.z,y,reach+12,null);
    const [fx,fz]=pose(points,d+HALF);
    const people=folk.filter(f=>Math.abs(f.x-fx)<reach+3 && Math.abs(f.z-fz)<reach+3).map(f=>({x:f.x,z:f.z,yaw:0,half:.3,w:.6}));
    if(!ahead.length && !people.length) return false;
    for(let on=1.5;;on+=1.5) {
      const to=nose(points,d,Math.min(on,reach));
      const inWay=ahead.filter(o=>meets(from,to,o));
      for(const o of inWay) if(o.owner) o.owner.tramWaits=true;
      if(inWay.length || people.some(o=>meets(from,to,o,.1))) return true;
      if(on>=reach) return false;
    }
  }
  const update=(me,audio,paused=false,road,folk=[])=>{
    audio.length=0;
    bodies.length=0;
    if(!network) return;
    if(Math.hypot(me.x-lastX,me.z-lastZ)>32) infrastructure(me);
    if(paused || !shapes){
      for(const train of fleet.values()) remove(train);
      fleet.clear();
      active=[];
      driven.clear();
      last=-Infinity;
      return;
    }
    const now=transitNow(), step=stepped===null ? 0 : Math.min(.25,Math.max(0,now-stepped));
    stepped=now;
    if(now-last>.5 || now<last) {
      last=now;
      active=corridor ? network.timetable.nearby(now,me.x,me.z,255) : [];
      for(const d of driven.values()) if(!active.some(r=>r.id===d.run.id)) active.push({...d.run,s:d.s,speed:d.v});
      for(const [id,train] of fleet) if(!active.some(r=>r.id===id)) {
        remove(train); fleet.delete(id);
      }
    }
    for(const r of active) {
      if(!fleet.has(r.id)) {
        const train=SECTIONS.map((s,i)=>new THREE.Mesh(shapes[s.part][0],cars[i])), key=r.number+r.to;
        if(!labels.has(key)) labels.set(key,sign(r.number,r.to));
        for(const i of [0,4]) { const label=labels.get(key).clone(); label.position.set(0,2.715,-2.435); train[i].add(label); }
        for(const m of train) m.castShadow=m.receiveShadow=true;
        train.wheels=new THREE.InstancedMesh(wheel,paint,16);
        train.folds=new THREE.InstancedMesh(fold,paint,4); train.folds.castShadow=true;
        train.wheels.frustumCulled=train.folds.frustumCulled=false;
        fleet.set(r.id,train); scene.add(...train,train.wheels,train.folds);
      }
      const own=driven.get(r.id), train=fleet.get(r.id);
      const clamp=s=>Math.min(r.points.at(-1)[2]-HALF,Math.max(HALF,s));
      const s0=own?.s;
      if(own) drivenStep(own,step);
      let speed=own ? own.v : r.speed;
      let d=clamp(own ? own.s : r.s+(now-last)*r.speed);
      // Where the timetable would have it, unless something is in the way; after a wait it makes up time gently.
      const was=train.at;
      if(!own && was!==undefined && Math.abs(d-was)<200) d=Math.max(was,Math.min(d,was+step*(speed+4)));
      if(road && step && was!==undefined && d>was+.001) {
        const stop=held(r.points,was,speed,road,folk);
        if(stop && !insist(train,true,step,me)) { d=was; speed=0; if(own) { own.s=s0; own.v=0; } }
        else if(!stop) insist(train,false,step,me);
      }
      train.at=d;
      // Doors open where it halts: dark doorways in the two door sections, on both sides.
      const open=own ? own.door : speed ? 0 : 1;
      for(const i of [1,3]) {
        if(open && !train[i].doors) { train[i].doors=[-1,1].map(side=>{ const p=new THREE.Mesh(leafs,doorway); p.position.set(side*1.335,1.4,0); if(side<0) p.rotation.y=Math.PI; train[i].add(p); return p; }); }
        for(const p of train[i].doors??[]) { p.visible=open>.02; p.scale.z=open; }
      }
      train.frames=[];
      let index=0;
      SECTIONS.forEach((s,i)=>{
        const m=train[i],[x,z,dx,dz,l]=between(r.points,d-s.from,d-s.to),k=(s.mid-s.from)/(s.to-s.from)*l;
        const X=x+dx*k,Z=z+dz*k,yaw=Math.atan2(dx,dz);
        if(i===2) {
          const source=m.userData.sound ??= {k:'tram'};
          Object.assign(source,{x:X,z:Z,yaw,v:speed});
          audio.push(source);
        }
        const lod=Math.hypot(X-me.x,Z-me.z)>85 ? 1 : 0; if(m.userData.lod!==lod) { m.userData.lod=lod; m.geometry=shapes[s.part][lod]; }
        m.position.set(X,level(ground,X,Z)+.02,Z);
        m.rotation.y=yaw+(s.turned?Math.PI:0);
        m.updateMatrix();
        train.frames.push({from:-s.to,to:-s.from,mid:-s.mid,x:X,y:m.position.y,z:Z,yaw});
        bodies.push({k:'tram',owner:train,x:x+dx*l/2,y:m.position.y,z:z+dz*l/2,yaw,half:l/2+.4,w:WIDE,v:speed});
        m.visible=train.folds.visible=train.wheels.visible=!train.inside;
        for(const side of [-.76,.76]) for(const axle of AXLES[s.part]){
          local.makeRotationX((s.turned?d:-d)/.31).setPosition(side,.31,axle);
          train.wheels.setMatrixAt(index++,local.premultiply(m.matrix));
        }
      });
      JOINTS.forEach(([a,b],i)=>{
        const [x,z,dx,dz,l]=between(r.points,d-a,d-b); place.set(x+dx*l/2,0,z+dz*l/2); place.y=level(ground,place.x,place.z)+.02;
        train.folds.setMatrixAt(i,local.compose(place,turn.setFromAxisAngle(up,Math.atan2(dx,dz)),size.set(1,1,l+.3)));
      });
      train.wheels.instanceMatrix.needsUpdate=train.folds.instanceMatrix.needsUpdate=true;
    }
  };
  Object.defineProperty(update,'network',{get:()=>network?.timetable});
  return Object.assign(update,{fleet,driven,bodies,
    /** From now on this tram is driven stop by stop instead of by the clock. */
    take(run) { let d=driven.get(run.id); if(!d) { d={run,s:run.s,v:run.speed,door:0,cruise:run.points,ridden:false}; driven.set(run.id,d); } return d; },
    drop(id) { driven.delete(id); },
    runs: () => active});
}

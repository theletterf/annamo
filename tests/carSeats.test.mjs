import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as THREE from 'three';
import {cabinOf,PLATES,sedanGlass} from '../src/traffic/carSeats.js';

const bytes=(s,T)=>new T(Uint8Array.from(Buffer.from(s,'base64')).buffer);
const near=name=>{
  const d=JSON.parse(readFileSync(new URL(`../public/models/${name}.json`,import.meta.url))), q=d.lods[0][0], g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(bytes(q.p,Int16Array),v=>v/d.fine),3));
  g.setAttribute('mt',new THREE.BufferAttribute(bytes(q.m,Uint8Array),4,true));
  return {d,g};
};
test('Every car has its seats under its own roof and its plates on its own bumpers',()=>{
  for(const [name,[yf,zf,yb,zb]] of Object.entries(PLATES)){
    const {d,g}=near(name), c=cabinOf(g,['kombi','deux','q3'].includes(name)); assert.ok(c,name);
    const [roof,head,sill,rear]=[c[0]/80,c[1]/80-1.6,c[2]/80,c[3]/80-1.6];
    assert.ok(roof<d.h+.02 && roof>d.h*.68,`${name}: roof ${roof} of ${d.h}`);
    assert.ok(sill<roof-.35,`${name}: sill ${sill}`);
    assert.ok(head>-d.l/2+.6 && head<.35,`${name}: driver at ${head}`);
    assert.ok(rear>head+.4 && rear<=d.l/2+.05,`${name}: back wall ${rear}`);
    for(const z of [zf,zb]) assert.ok(z>d.l/2-.25 && z<d.l/2+.06,`${name}: plate at ${z} of ${d.l/2}`);
    for(const y of [yf,yb]) assert.ok(y>.3 && y<.95,name);
  }
});

const dir=new URL('../public/world/',import.meta.url);
test('Cars keep off the bike lane separators',()=>{
  // Each separator against the car lanes of its own square, as they are driven.
  let all=0,bad=0;
  for(const f of readdirSync(dir)) if(/^-?\d+_-?\d+\.json$/.test(f)) for(const t of Object.values(JSON.parse(readFileSync(new URL(f,dir))))){
    const lanes=[];
    for(const [,,one,w,,p,off,,ys] of t.edges??[]){ if(ys) continue;
      const own=one?off:off.map(v=>Math.max(v,Math.min(15,w/4)));
      let x=p[0],z=p[1]; for(let i=2;i<p.length;i+=2){ const dx=p[i],dz=p[i+1],l=Math.hypot(dx,dz); if(l) for(const o of one?own:own.flatMap(v=>[v,-v])) lanes.push([x-dz/l*o,z+dx/l*o,dx/l,dz/l,l]); x+=dx; z+=dz; } }
    for(const row of t.seps??[]){ let x=0,z=0; for(let i=1;i<row.length;i+=3){ x+=row[i]; z+=row[i+1]; all++;
      if(lanes.some(([a,b,dx,dz,l])=>{ const u=(x-a)*dx+(z-b)*dz; return u>=0 && u<=l && Math.abs((x-a)*dz-(z-b)*dx)<9; })) bad++; } }
  }
  assert.ok(all>30500,`${all} separators`); assert.equal(bad,0);
});

test('Taxi side panes show the driver but the door, pillar and roof stay opaque',()=>{
  const {d,g}=near('sedan');
  g.setIndex(new THREE.BufferAttribute(bytes(d.lods[0][0].i,Uint16Array),1));
  const mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const mt=g.attributes.mt;
  sedanGlass(g);
  for(const side of [-1,1]){
    const glass=(y,z)=>{
      const ray=new THREE.Raycaster(new THREE.Vector3(side*3,y,z),new THREE.Vector3(-side,0,0));
      const {a,b,c}=ray.intersectObject(mesh)[0].face;
      return [a,b,c].every(i=>mt.array[i*4+1]===10 && !mt.getX(i) && !mt.getZ(i) && !mt.getW(i));
    };
    assert.ok(glass(1.19,-.25),'head');
    assert.ok(glass(1.06,-.25),'shoulders');
    assert.ok(!glass(.9,-.25),'door');
    assert.ok(!glass(1.1,.22),'pillar');
    assert.ok(!glass(1.36,-.25),'roof');
  }
});

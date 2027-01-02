import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {read} from 'three/addons/libs/ktx-parse.module.js';

// Just enough of a browser for the pictures to arrive one by one.
const asked=[], answers=new Map();
Object.assign(globalThis,{
  document:{hidden:false,createElement:()=>({getContext:()=>({fillRect(){}})})},
  requestAnimationFrame:f=>setTimeout(f,0),
  createImageBitmap:async b=>({width:b.size,height:b.size,close(){ this.closed=true; }}),
  fetch:url=>{ asked.push(url); return new Promise(ok=>answers.set(url,good=>ok({ok:good,status:good?200:404,blob:async()=>({size:64})}))); }
});
const {later,begin,ride,settled,oneColor}=await import('../src/shared/later.js');
const tick=()=>new Promise(ok=>setTimeout(ok,5));

test('late pictures wait for the start, come in order and take the place of their stand-ins',async()=>{
  const stand=oneColor(1,2,3), [c,a,b]=[['c',3],['a',0],['b',1]].map(([u,o])=>later(u,stand,o)), up=[];
  await tick(); assert.deepEqual(asked,[],'nothing competes with what the start needs');
  assert.equal(a.image,stand);
  begin(); assert.deepEqual(asked,['a','b'],'two at a time, the first in order first');
  const had=a.version; answers.get('a')(true); await tick();
  assert.equal(a.image.width,64); assert.ok(a.version>had); assert.equal(a.flipY,false); assert.equal(asked[2],'c');
  let done=false; settled().then(()=>{ done=true; });
  ride({initTexture:t=>{ up.push(t); t.onUpdate?.(); }});
  answers.get('b')(true); await tick(); assert.deepEqual(up,[b]); assert.ok(b.image.closed); assert.equal(done,false);
  answers.get('c')(true); await tick(); assert.deepEqual(up,[b,c]); assert.equal(done,true);
});

test('a small sheet of the whole aerial photograph is there for the start',()=>{
  for(const world of ['../public/world/','../cities/roma/public/world/']) {
    const read=f=>readFileSync(new URL(world+f,import.meta.url)), {ortho}=JSON.parse(read('city.json')), b=read('ortho-small.webp');
    assert.equal(b.toString('ascii',12,16),'VP8 ');
    assert.deepEqual([b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff],[ortho.nx*256,ortho.nz*256]);
    assert.ok(b.length<3e5,`${b.length} bytes`);
  }
});

test('a picture that cannot come packed comes as it was',async()=>{
  const warn=console.warn, said=[]; console.warn=m=>said.push(m);
  const t=later('big.webp',oneColor(1,2,3),0,true); await tick();
  assert.equal(asked.at(-1),'big.webp','without a renderer nothing is asked for packed');
  answers.get('big.webp')(true); await settled(); assert.equal(t.image.width,64);
  begin({}); const u=later('big2.webp',oneColor(1,2,3),0,true);
  for(let n=0;n<200 && asked.at(-1)!=='big2.ktx2';n++) await tick();
  assert.equal(asked.at(-1),'big2.ktx2'); answers.get('big2.ktx2')(false); await tick();
  assert.equal(asked.at(-1),'big2.webp'); answers.get('big2.webp')(true);
  for(let n=0;n<200 && u.image.width!==64;n++) await tick();
  assert.equal(u.image.width,64); assert.equal(said.length,1); console.warn=warn;
});

test('every packed picture was made from the one that lies next to it',()=>{
  const file=f=>readFileSync(new URL('../'+f,import.meta.url)), list=JSON.parse(file('tools/assets/ktx2.json'));
  for(const [f,mark] of Object.entries(list)) {
    assert.equal(createHash('sha256').update(file(f)).digest('hex').slice(0,16),mark,`${f} has changed: run tools/assets/ktx2.py`);
    const k=read(file(f.replace('.webp','.ktx2')));
    assert.equal(k.pixelWidth%4+k.pixelHeight%4,0,f); assert.ok(k.levels.length>=Math.log2(Math.max(k.pixelWidth,k.pixelHeight))-1,f+' has its smaller copies');
  }
  for(const world of ['public/world/','cities/roma/public/world/']) { const {nx,nz,bare=[]}=JSON.parse(file(world+'city.json')).ortho; for(let n=0;n<nx*nz;n++) if(!bare.includes(n)) assert.ok(list[`${world}ortho-${n%nx}_${Math.floor(n/nx)}.webp`]); }
  for(const f of ['public/shopRooms','public/shopBehind','public/homeRooms']) assert.ok(list[f+'.webp']);
  for(const f of ['shopRooms','shopBehind','homeRooms']) if(existsSync(new URL(`../cities/roma/public/${f}.webp`,import.meta.url))) assert.ok(list[`cities/roma/public/${f}.webp`]);
});

test('WebGPU streams the aerial photograph without destroying a bound thumbnail',async()=>{
  const {bringPhoto,plain}=await import('../src/shared/later.js');
  const thumbnail=plain(oneColor(1,2,3)), uniform={value:thumbnail,materials:[]};
  thumbnail.anisotropy=4;
  thumbnail.colorSpace='srgb';
  let disposed=false,uploaded,rebuilt=0;
  for(let i=0;i<2;i++) uniform.materials.push({dispose(){ rebuilt++; }});
  thumbnail.addEventListener('dispose',()=>{ disposed=true; });
  ride({isWebGPURenderer:true,initTexture(t){
    assert.equal(uniform.value,thumbnail);
    uploaded=t;
  }});
  bringPhoto(uniform,'aerial.webp',0,false);
  assert.equal(uniform.value,thumbnail);
  answers.get('aerial.webp')(true);
  await settled();
  assert.equal(disposed,false);
  assert.equal(rebuilt,2);
  assert.notEqual(uniform.value,thumbnail);
  assert.equal(uniform.value,uploaded);
  assert.equal(uniform.value.anisotropy,4);
  assert.equal(uniform.value.colorSpace,'srgb');
  assert.equal(uniform.value.image.width,64);
});

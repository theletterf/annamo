import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { land } from '../src/shared/land.js';

globalThis.matchMedia = () => ({ matches: false });
const { makePicture } = await import('../src/render/picture.js');

for (const native of [false,true]) test(`A changed hour prepares the new reflections in ${native ? 'WebGPU' : 'WebGL'}`,async()=>{
  Object.assign(land,{h:new Int16Array(4),x0:0,z0:0,nx:2,nz:2});
  const faces=[], progress=[], U={lod:{value:0},disc:{value:1}};
  let hour=16, work, draws=0;
  const renderer={
    isWebGPURenderer:native, shadowMap:{},
    backend:{device:{queue:{async onSubmittedWorkDone(){}}}}
  };
  const probe={
    step(){},
    *capture(){
      for(let face=1;face<=6;face++) { faces.push(face); yield face; }
    }
  };
  const skyLoading={run(label,prepare){
    assert.equal(label,'Preparing the new light');
    work=()=>prepare({set:p=>progress.push(p),async painted(){}});
  }};
  const picture=makePicture({
    renderer,native,cam:new PerspectiveCamera(),
    sky:{U,probe,sun:{userData:{},shadow:{}},follow(){},waves:{step(){}}},
    post:{draw(){ draws++; }},me:{x:0,y:0,z:0,h:0,yaw:0},
    trip:{mode:'ride'},flight:{},skyLoading,edges:[-1,-1,1,1],limit:{distance:()=>10},
    hour:()=>hour,dark:()=>0
  });
  picture.caught();
  picture.draw(1/60,720);
  assert.equal(draws,1);
  assert.equal(work,undefined);
  hour=22;
  picture.draw(1/60,720);
  assert.equal(draws,1);
  await work();
  assert.equal(faces.length,native ? 6 : 12);
  assert.ok(progress.every((value,i)=>value>(progress[i-1]??0)));
  work=undefined;
  picture.draw(1/60,720);
  assert.equal(draws,2);
  assert.equal(work,undefined);
});

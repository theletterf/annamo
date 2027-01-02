import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aerialDistance} from '../src/buildings/farPhoto.js';

const W=new URL('../public/world/',import.meta.url), city=JSON.parse(readFileSync(new URL('city.json',W)));
/** Width and height from a lossy WebP file. */
const size=f=>{ const b=readFileSync(new URL(f,W)); assert.equal(b.toString('ascii',12,16),'VP8 ',f); return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff]; };

for(const [key,stem,metres] of [['ortho','ortho',3.41],['paper','paper',1.61]]) test(`the ${key} pieces cover the city, stay sharp and fit on a phone`,()=>{
  const p=city[key], [X0,Z0,X1,Z1]=city.rect; assert.equal(p.rects.length,p.nx*p.nz);
  p.rects.forEach((r,n)=>{
    const i=n%p.nx, j=Math.floor(n/p.nx), [w,h]=size(`${stem}-${i}_${j}.webp`);
    assert.ok(w<=2048 && h<=2048,`${stem}-${i}_${j}: ${w}x${h}`);
    assert.ok((r[2]-r[0])/w<metres && (r[3]-r[1])/h<metres);
    // no gap: the piece holds all of its cell that lies in the city
    assert.ok(r[0]<=Math.max(X0,p.x0+i*p.cell)+.1 && r[2]>=Math.min(X1,p.x0+(i+1)*p.cell)-.1);
    assert.ok(r[1]<=Math.max(Z0,p.z0+j*p.cell)+.1 && r[3]>=Math.min(Z1,p.z0+(j+1)*p.cell)-.1);
  });
});

test('aerial lead starts the photo that previously changed at the ride boundary',()=>{
  const {ortho}=city;
  const piece=ortho.rects[2*ortho.nx];
  assert.equal(aerialDistance(piece,735,-551,0),Infinity);
  assert.ok(aerialDistance(piece,735,-551,50)<9050);
  assert.equal(aerialDistance(piece,1000,-551,250),Infinity);
  assert.ok(aerialDistance(piece,707,-556,0)<9000);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {alternatives,variantRoom,displayRoom,roomSeed,ROOMS,pictureWidth,entryDepth,nearness,shopGLSL} from '../src/buildings/shopRooms.js';

test('dining and specialist names select the appropriate interior',()=>{
  for(const [type,name,tile] of [[0,'Restaurant La Plaça',0],[0,'Bar Marina',1],
    [0,'CAFÈ DEL SOL',2],[0,'Pizzeria',3],[1,'Forn del Barri',4],
    [1,'Pastisseria',5],[0,'Celler',6],[14,'ÒPTICA',31],[25,'Pub',1],
    [19,'Bicicletes',28],[15,'Ferreteria',30],[26,'Bar',17],[6,'',24],[21,'',17]]){
    assert.equal(displayRoom(type,name,51),tile,name);
  }
  assert.deepEqual([16,17,18,19].map(seed=>displayRoom(0,'La Plaça',seed)),[0,1,2,0]);
  for(let type=0;type<27;type++) for(const seed of [0,1,2,3,14000]){ const t=displayRoom(type,'',seed); assert.ok(t>=0 && t<32,'every shop has a room: '+type); }
});
test('all display indices round-trip through the signed vertex attribute',()=>{
  for(let i=0;i<ROOMS.length;i++) for(const seed of [0,1023,1024,15999]){
    const [packed]=new Int16Array([roomSeed(i,seed)]);
    assert.ok(packed<0);
    assert.equal((-packed-1)%64,i);
    assert.equal(roomSeed(-1,seed),seed);
  }
});
test('every room has its own size, depth, horizon and height of the eye',()=>{
  assert.equal(ROOMS.length,48);
  for(const [i,[wide,far,horizon,eye]] of ROOMS.entries()){
    assert.ok(wide>.7 && wide<3.2,'width of room '+i); assert.ok(far>0 && far<.7,'depth of room '+i);
    assert.ok(horizon>.4 && horizon<.7,'horizon of room '+i); assert.ok(eye>1 && eye<1.7,'eye of room '+i);
  }
  assert.ok(!/NaN|undefined/.test(shopGLSL));
});
test('the car in the garage is as wide as a car, however wide the window',()=>{
  const [own,far]=ROOMS[24], d=.44; // place of the car in the depth map; it takes up .375 of the picture
  for(const w of [3,3.7,4.4]){ const wide=pictureWidth(24,w,2.4), near=Math.min(1,(far+(1-far)*d)*wide/own), car=.375*wide/near; assert.ok(car>1.7 && car<2,w+' m: '+car); }
});
test('a wide window shows more of a room, up to a limit',()=>{
  assert.ok(pictureWidth(24,4.4,2.7)>pictureWidth(24,3.5,2.7));
  assert.equal(pictureWidth(24,9,2.7),pictureWidth(24,7,2.7));
});

test('each shop leaves an empty entrance and preserves foreground depth at every width',()=>{
  for(let i=0;i<ROOMS.length;i++){
    const entry=entryDepth(i);
    assert.ok(entry>=.75 && entry<=1.1);
    if(i>=32) assert.equal(entry,entryDepth(alternatives[i-32]));
    for(const w of [1.35,2.4,3.7,4.6,8]){
      const wide=pictureWidth(i,w,2.4);
      let previous=Infinity;
      for(let d=0;d<=100;d++){
        const q=nearness(i,d/100,wide), depth=entry+wide*(1/q-1);
        assert.ok(depth>entry && depth<previous,'room '+i+' width '+w+' at '+d);
        previous=depth;
      }
    }
  }
});

test('alternate rooms keep the same trade and selection on reload',()=>{
  assert.equal(new Set(alternatives).size,16);
  for(let base=0;base<32;base++){
    const alt=alternatives.indexOf(base), seen=new Set();
    for(let i=0;i<1000;i++){
      const n=variantRoom(base,i);
      assert.equal(n,variantRoom(base,i));
      seen.add(n);
    }
    assert.deepEqual(seen,new Set(alt<0?[base]:[base,32+alt]));
  }
  assert.equal(variantRoom(-1,37),-1);
});

test('the reconstructed bar fits its room and leaves gaps between stools', async () => {
  const { BAR_INTERIOR: bar } = await import('../cities/barcelona/barInterior.js');
  const [halfWidth, , rear] = bar.size;
  assert.equal(bar.tile, displayRoom(0, 'Bar Marina', 51));
  assert.ok(bar.counter.min[0] > -halfWidth);
  assert.ok(bar.counter.min[2] > 0 && bar.counter.max[2] < rear);
  assert.ok(bar.stools.start + bar.stools.spacing * (bar.stools.count - 1) < rear);
  assert.ok(bar.stools.spacing > .368); // diameter of a seat
  assert.ok(bar.stools.x + .184 < halfWidth);
  for (const [left, bottom, right, top] of bar.patches) {
    assert.ok(0 <= left && left < right && right <= 1);
    assert.ok(0 <= bottom && bottom < top && top <= 1);
  }
});

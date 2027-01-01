import {busLane} from '../src/traffic/busLane.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Transit, dayKind, point } from '../src/transit/transit.js';

const at=Date.parse('2026-12-22T11:05:00Z')/1000; // a Tuesday, five past noon in Barcelona
const data={
  paths:[[0,0,5000,0,0,5000]], times:[[0,300,600]],
  patterns:[['amb','87',0,[0,500,1000]]],
  trips:[[1,43200,0,0],[4,86700,0,0]]
};

test('Barcelona clock, route number, corner and radius culling',()=>{
  const t=new Transit(data);
  const [bus]=t.nearby(at,0,0,1000);
  assert.equal(bus.number,'87');
  assert.deepEqual(point(bus.points,bus.s),[500,0]);
  assert.deepEqual(point(bus.points,700),[500,200]);
  assert.equal(t.nearby(at,0,0,200).length,0);
  assert.equal(t.nearby(at+70*86400,0,0,1000).length,1,'the snapshot never expires');
});

test('Weekday, Saturday, Sunday, holiday and after-midnight service',()=>{
  const kind=d=>dayKind(Date.parse(d));
  assert.deepEqual(['2026-12-22','2027-01-09','2027-01-10','2026-12-25'].map(kind),[1,2,4,4]);
  const t=new Transit(data);
  assert.equal(t.nearby(at+5*86400,0,0,1000).length,0,'no weekday trip on a Sunday');
  // Sunday's last bus leaves at 24:05 and still runs early on Monday.
  assert.equal(t.nearby(Date.parse('2027-01-10T23:10:00Z')/1000,0,0,1000).length,1);
});

test('Every shipped route has timed stops on a usable shape',()=>{
  const d=JSON.parse(readFileSync(new URL('../public/world/buses.json',import.meta.url)));
  const network=new Transit(d);
  for(const [,num,index,dist] of d.patterns) {
    assert.ok(num && network.path(index).length>1);
    assert.ok(dist.at(-1)>dist[0] && dist.every((s,i)=>i===0||s>=dist[i-1]));
  }
  let last=0;
  for(const [days,start,pattern,timing] of d.trips) {
    assert.ok(days>0 && days<8 && start>=last); last=start;
    const times=d.times[timing];
    assert.equal(times.length,d.patterns[pattern][3].length);
    assert.ok(times.every((s,i)=>!i||s>=times[i-1]));
  }
});

test('Kerbside routes select a parallel lane and ignore crossing traffic',()=>{
  const edge={cx:0,cz:0,r:25,p:[[-20,0],[20,0]],lan:[-2,2]};
  const side={...edge,p:[[0,-20],[0,20]]};
  const pavement=(_,z)=>Math.abs(z)>4;
  assert.equal(busLane(0,6,-Math.PI/2,[side,edge],pavement),-4);
  assert.equal(busLane(0,1.7,-Math.PI/2,[side],pavement),0);
  assert.equal(busLane(0,0,0,[],()=>true),null);
  // Never jump across a raised central median onto a parallel carriageway.
  const median=(_,z)=>Math.abs(z)<1 || Math.abs(z)>9;
  const farLane={cx:0,cz:0,r:25,p:[[-20,0],[20,0]],lan:[-5,5]};
  assert.equal(busLane(0,4,-Math.PI/2,[farLane],median,1),1);
  assert.equal(busLane(0,0,-Math.PI/2,[farLane],median,-4),-5);
  // Reject lanes narrower than a 2.5 m bus body.
  const tight=(_,z)=>Math.abs(z)>1.1;
  assert.equal(busLane(0,0,-Math.PI/2,[{cx:0,cz:0,r:25,p:[[-20,0],[20,0]],lan:[0]}],tight),null);
});


test('A place along a packed path is the same as on the unpacked one',()=>{
  const t=new Transit({...data,paths:[[0,0,5000,0,0,5000,-1234,777]]}), points=t.path(0);
  assert.equal(points.length,4);
  for(let d=-20;d<1300;d+=7) assert.deepEqual(t.place(0,d),point(points,d));
});

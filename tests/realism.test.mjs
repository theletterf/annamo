import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seasonAt,leafTint} from '../src/sky/season.js';
import {gutterIndex} from '../src/street/gutters.js';

test('gutter projection follows the nearest paved side, including long diagonals',()=>{
  const index=gutterIndex(),a=Math.SQRT1_2;
  index.add(0,0,320,320,a,-a,320*Math.SQRT2);
  assert.equal(index.nearest(203,201),undefined);
  assert.equal(index.nearest(190,201),undefined);
  const e=index.nearest(201,203);
  assert.ok(Math.abs(e.x+e.d*e.dx-202)<.001);
  assert.ok(Math.abs(e.z+e.d*e.dz-202)<.001);
  index.add(0,1,320,321,a,-a,320*Math.SQRT2);
  assert.equal(index.nearest(201,203).z,1);
});

test('plane trees change tint while evergreen crowns keep their colour',()=>{
  assert.equal(seasonAt(11),'winter');
  assert.equal(seasonAt(5),'summer');
  assert.equal(seasonAt(5,'autumn'),'autumn');
  assert.equal(seasonAt(2,'invalid'),'spring');
  assert.equal(leafTint('q','autumn',.8),null);
  assert.equal(leafTint('p','summer',.5),null);
  assert.ok(leafTint('p','autumn',.5)[0]>1);
});

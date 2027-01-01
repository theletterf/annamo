import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Fans, mood } from '../src/people/fans.js';
import { CLAP, MOODS, OFFER, POSES, PUMP, WAVE, cheerPoses, cupOf } from '../src/people/cheer.js';
import { Marathon } from '../src/player/marathon.js';
import { fences } from '../src/traffic/closed.js';
import { measured } from '../src/shared/line.js';
import { Walls } from '../src/street/walls.js';
import { land } from '../src/shared/land.js';

land.load({ nx: 2, nz: 2, x0: 0, z0: 0, d: [0, 0, 0, 0] }); // flat ground

const line = measured([[0, 0], [0, -600]]); // north
/** A road 12 m wide with pavements 3 m wide, and houses behind. */
function street(half = 6) {
  const solid = new Walls();
  for (const x of [-half - 3, half + 3]) for (let z = 0; z > -600; z -= 10) solid.push([x, z, x, z - 10]);
  return { ready: () => true, raised: x => Math.abs(x) > half, height: () => 0, solid };
}
const fill = (fans, s) => { while (fans.step(s)); return fans.list; };

test('people cheer on both pavements and look at the runners who come', () => {
  const list = fill(new Fans(line, [0, 600], [], street(), 5), 300);
  assert.ok(list.length > 30 && list.length < 400, `${list.length}`);
  for (const q of list) {
    assert.ok(Math.abs(q.x) > 6 && Math.abs(q.x) < 9, `${q.x}`);
    assert.ok(Math.cos(q.yaw) < -.5 && Math.sin(q.yaw) * q.x > 0, 'south, and to the road');
    assert.ok(q.kind >= 0 && q.kind < 5);
  }
  for (const side of [-1, 1]) assert.ok(list.some(q => Math.sign(q.x) === side));
});

test('nobody stands in somebody else', () => {
  const list = fill(new Fans(line, [0, 300, 600], [], street(), 5), 300);
  list.forEach((a, i) => list.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > .3)));
});

test('no twins side by side', () => {
  const fans = new Fans(line, [300], [], street(), 16);
  fill(fans, 300);
  for (const list of fans.parts.values()) list.forEach((q, i) => assert.ok(!list.slice(i + 1, i + 6).some(o => o.kind === q.kind)));
});

test('it is fullest where a stage ends', () => {
  const near = s => fill(new Fans(line, [0, 600], [], street(), 5), s).filter(q => Math.abs(-q.z - s) < 40).length;
  assert.ok(near(560) > near(300) * 1.5);
});

test('behind barriers, not between them and the runners', () => {
  const row = { x: 5, z: -300, ux: 0, uz: -1, n: 4 };
  const list = fill(new Fans(line, [300], [row], street(), 5), 300).filter(q => q.x > 0 && Math.abs(q.z + 300) < 4);
  assert.ok(list.length > 4);
  for (const q of list) assert.ok(q.x > 5.4 && q.x < 6, `${q.x}`);
});

test('the runners keep their room, but a narrow street has its crowd too', () => {
  assert.ok(fill(new Fans(line, [300], [], street(3), 5), 300).every(q => Math.abs(q.x) >= 4.6));
  const tight = street(3.4), alley = new Walls();
  for (const x of [-5, 5]) alley.push([x, -600, x, 0]);
  for (let z = 0; z > -600; z -= 8) for (const x of [-4.9, 4.9]) alley.push([x, z, x, z - 8]);
  const list = fill(new Fans(line, [300], [], { ...tight, solid: alley }, 5), 300);
  assert.ok(list.length > 20 && list.every(q => Math.abs(q.x) > 3.3 && Math.abs(q.x) < 4.9));
});

test('they leave when the race has gone by, and all of them when it is over', () => {
  const world = street(), fans = new Fans(line, [0, 600], [], world, 5);
  fill(fans, 100);
  const walls = world.solid.by.size;
  fill(fans, 500);
  assert.ok(fans.list.every(q => -q.z > 420));
  assert.ok(walls > 1);
  fans.clear();
  assert.equal(fans.list.length, 0);
  assert.deepEqual([...world.solid.by.keys()], [0]);
});

test('nobody stands where the streets are not built yet', () => {
  const fans = new Fans(line, [0], [], { ...street(), ready: () => false }, 5);
  assert.equal(fans.step(100), false);
  assert.equal(fans.list.length, 0);
});

test('along the real course people stand behind the barriers, off the line', async () => {
  const plan = JSON.parse(await readFile(new URL('../cities/roma/public/world/marathon.json', import.meta.url))), race = new Marathon(plan, null);
  const rows = fences(plan), solid = new Walls(), fans = new Fans(race.line, [0, ...race.stages.map(s => s.to)], rows, { ready: () => true, raised: () => false, height: () => 0, solid }, 5);
  assert.equal([...fans.behind.values()].flat().length, rows.length);
  for (const { from } of race.stages) {
    const list = fill(fans, from + 20);
    assert.ok(list.length > 20, `${from}: ${list.length}`);
    for (const q of list) assert.ok(race.line.every(([x, z]) => Math.hypot(q.x - x, q.z - z) > 3), `${q.x},${q.z}`);
  }
});

test('one cheers in every way, most of all at whoever is near', () => {
  const seen = near => new Set(Array.from({ length: 400 }, (_, i) => mood(i / 400, i * 6, near)));
  assert.equal(seen(false).size, MOODS);
  assert.ok(!seen(true).has(CLAP));
});

test('arms go up, hands clap, feet stay', () => {
  const J = Array.from({ length: 22 }, () => [0, 1, 0]);
  J[0] = [0, .95, 0]; J[4] = [0, 1.5, 0]; J[5] = [0, 1.6, 0];
  for (const [s, arm] of [[-1, 7], [1, 15]]) {
    J[arm - 1] = [s * .1, 1.45, 0]; J[arm] = [s * .2, 1.42, 0]; J[arm + 1] = [s * .46, 1.42, 0]; J[arm + 2] = [s * .7, 1.42, 0];
    J[arm + 3] = [s * .1, .9, 0]; J[arm + 4] = [s * .1, .48, 0]; J[arm + 5] = [s * .1, .08, 0]; J[arm + 6] = [s * .1, .02, -.12];
  }
  const frames = 32, data = cheerPoses([{ joints: J }], frames);
  assert.ok(data.every(Number.isFinite));
  const at = (pose, f, j) => { const o = ((pose * frames + f) * 22 + j) * 12, p = J[j]; return [0, 1, 2].map(r => data[o + r * 4] * p[0] + data[o + r * 4 + 1] * p[1] + data[o + r * 4 + 2] * p[2] + data[o + r * 4 + 3]); };
  const gaps = Array.from({ length: frames }, (_, f) => at(CLAP, f, 17)[0] - at(CLAP, f, 9)[0]);
  assert.ok(Math.min(...gaps) < .12 && Math.max(...gaps) > .3, `${gaps}`);
  for (let f = 0; f < frames; f++) {
    for (const j of [9, 17]) assert.ok(at(WAVE, f, j)[1] > 1.75);
    const hand = at(OFFER, f, 17), cup = cupOf({ joints: J });
    assert.ok(hand[2] < -.4 && hand[1] > 1.2 && Math.hypot(hand[0] - cup.x, hand[1] - cup.y, hand[2] - cup.z) < .16, `${hand}, ${cup.toArray()}`);
    assert.ok(at(PUMP, f, 9)[1] < 1.3 && at(PUMP, f, 17)[1] > 1.55);
    for (let pose = 0; pose < POSES; pose++) for (const j of [12, 20]) assert.ok(Math.abs(at(pose, f, j)[1] - .08) < .01);
  }
});

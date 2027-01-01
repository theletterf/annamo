import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNT, FRESH, Marathon, TIRED, WIDE, long, perKm } from '../src/player/marathon.js';
import { Autopilot } from '../src/player/autopilot.js';
import { drive, integrateMove, travel } from '../src/player/travel.js';
import { along } from '../src/shared/line.js';
import { world } from './support.mjs';

const ROME = new URL('../cities/roma/public/world/', import.meta.url), plan = world('marathon.json', ROME);
/** Runs a stage along its line at `v(t)` metres a second and gives all that was said. */
function runStage(m, at, v = () => FRESH.walk, dt = .1) {
  const said = [];
  m.start(at);
  let { s } = m.run;
  for (let k = 0; m.on && k < 40000; k++) {
    if (m.run.wait <= 0) s += v(m.run) * dt;
    const [x, z] = along(m.line, Math.min(s, m.length)), news = m.step(dt, x, z, v(m.run));
    if (news) said.push(news);
  }
  return said;
}

for (const [city, dir] of [['Rome', 'roma'], ['Barcelona', 'barcelona']]) test(`the course of ${city} is a marathon on open squares, without leaps`, () => {
  const at = dir === 'barcelona' ? undefined : ROME, course = world('marathon.json', at);
  const m = new Marathon(course), open = new Set(world('city.json', at).tiles.map(t => t.join()));
  assert.ok(Math.abs(m.length - 42195) < 42, `${m.length} m`);
  assert.equal(m.stages.length, 12);
  for (let s = 0; s < m.length; s += 20) { const { x, z } = m.place(s); assert.ok(open.has(`${Math.floor(x / 400)},${Math.floor(z / 400)}`), `km ${s / 1000}`); }
  for (const { name } of m.stages) assert.ok(name.length > 5 && name.length < 50, name);
});
test('every stage can be run from its start to its finish, and all of them make the marathon', () => {
  const m = new Marathon(plan);
  m.stages.forEach((stage, i) => {
    assert.equal(m.total, null); assert.equal(m.next, i);
    const said = runStage(m, i), end = said.at(-1).finish;
    assert.ok(said[0].go && end, stage.name);
    assert.ok(Math.abs(end.t - (stage.to - stage.from) / FRESH.walk) < 5, `${stage.name}: ${end.t} s`);
    assert.equal(end.whole, i === m.stages.length - 1);
  });
  assert.ok(m.total > 10000 && m.total < 12000);
  assert.equal(runStage(m, 3).at(-1).finish.whole, false, 'said once only');
});
test('nobody moves before the start', () => {
  const m = new Marathon(plan), me = { travel: 'foot', v: 0, yaw: 0 };
  m.start(0); me.legs = m.legs;
  drive(me, .1, 1, 0, 0, true); assert.equal(me.v, 0);
  const { x, z } = m.run.near;
  for (let t = 0; t < COUNT + .1; t += .1) m.step(.1, x, z, 0);
  me.legs = m.legs; for (let i = 0; i < 20; i++) drive(me, .1, 1, 0, 0, true);
  assert.equal(me.v, FRESH.run);
});
test('a sprint costs the strength, and an even pace brings it back', () => {
  const m = new Marathon(plan); let tired = 0;
  const said = runStage(m, 0, run => { if (run.spent) { tired++; assert.equal(m.legs, TIRED); } return run.spent ? TIRED.run : FRESH.run; });
  assert.ok(said.some(n => n.tired) && tired > 100);
  assert.ok(said.at(-1).finish.t > (m.stages[0].to - m.stages[0].from) / FRESH.run + 20);
  assert.ok(said.some(n => n.water), 'the table at 2.5 km');
});
test('off the course no distance counts, and where it passes again is no short cut', () => {
  const m = new Marathon(plan), { x, z } = m.start(0);
  for (let i = 0; i < 40; i++) m.step(.1, x, z, 0);
  assert.ok(m.step(.1, x + 300, z, 5).off);
  const far = m.place(41000); m.step(.1, far.x, far.z, 5);
  assert.ok(m.done < 1 && m.run.off > WIDE);
  assert.ok(m.step(.1, x, z, 5).back);
});
test('best times are kept, and bad saves are ignored', () => {
  const m = new Marathon(plan, { best: [900, 'x', -4] });
  assert.deepEqual(m.record.best.slice(0, 3), [900, null, null]); assert.equal(m.next, 1);
  m.record.best[0] = 5000;
  assert.ok(runStage(m, 0).at(-1).finish.record); assert.ok(m.record.best[0] < 1000);
  for (const bad of [null, {}, { best: 3 }]) assert.equal(new Marathon(plan, bad).finished, 0);
});
test('the way on starts where one is and ends at the finish', () => {
  const m = new Marathon(plan); m.start(4);
  const leg = m.leg, { goal } = m;
  assert.deepEqual([leg.at(-2), leg.at(-1)], [goal.x, goal.z]);
  assert.equal(m.leg.length % 2, 0); m.stop(); assert.equal(m.leg, null); assert.equal(m.goal, null);
});
test('times are written as runners write them', () => {
  assert.equal(long(75.9), '1:15'); assert.equal(long(11103), '3:05:03');
  assert.equal(perKm(263, 1000), '4:23 /km'); assert.equal(perKm(3, 10), '');
});
test('the autopilot runs every stage at the pace of the race, and its time is not kept', () => {
  const solid = { out() {} }, red = () => 5, dt = 1 / 15;
  const m = new Marathon(plan);
  m.stages.forEach((stage, i) => {
    const me = { travel: 'foot', v: 0, steer: 0, lean: 0, ...m.start(i) }, pilot = new Autopilot(solid, red, () => 3);
    me.legs = m.legs; m.help(); pilot.start(m.track, me, true);
    let end = null, far = 0;
    for (let k = 0; !end && k < 20000; k++) {
      me.legs = m.legs; pilot.step(me, dt, travel.foot); integrateMove(me, dt);
      end = m.step(dt, me.x, me.z, me.v)?.finish;
      if (!end) { far = Math.max(far, m.run.off); if (m.run.wait > 0) assert.equal(me.v, 0); }
    }
    assert.ok(end?.helped && !end.record, stage.name);
    assert.ok(far < 4, `${stage.name}: ${far} m off`);
    assert.ok(end.t < (stage.to - stage.from) / FRESH.walk * 1.12, `${stage.name}: ${end.t} s`);
  });
  assert.equal(m.finished, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { Field, GRID } from '../src/people/field.js';
import { FRESH, Marathon } from '../src/player/marathon.js';
import { along } from '../src/shared/line.js';
import { world } from './support.mjs';

const plan = world('marathon.json', new URL('../cities/roma/public/world/', import.meta.url));
let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const open = { free: () => {}, lift: () => 0 };
/** Runs along stage `at` with the field for some seconds. `watch` sees every step. */
function race(at, seconds, watch = () => {}, count = 40) {
  const m = new Marathon(plan), { line, stages, gates } = m, wait = m.grid(at, GRID), field = new Field(line, count, 10, rnd), from = stages[at].from;
  field.gather(from, gates[at]);
  for (let t = 0; t < seconds; t += .1) {
    const running = t > 3, s = from - GRID + Math.max(0, t - 3) * FRESH.walk, [a, b] = along(line, s), { x, z } = running ? { x: a, z: b } : wait;
    field.step(.1, Math.max(from, s), running, { x, z, v: running ? FRESH.walk : 0 }, open);
    watch(field.list, s, t, { x, z });
  }
  return field;
}
test('everybody waits behind the start, and nobody stands on the player', () => {
  for (const at of [0, 2, 11]) race(at, 3, (list, s, t, me) => list.forEach(q => { assert.equal(q.go, 0); assert.ok(q.s < s + GRID - .5, 'behind the line'); assert.ok(Math.hypot(q.x - me.x, q.z - me.z) > .6); }));
});
test('in a narrow street the rows stay between the legs of the arch', () => {
  const { line } = new Marathon(plan), field = new Field(line, 40, 10, rnd);
  field.gather(1000, { mid: 1, reach: 2.2 });
  assert.ok(field.list.every(q => Math.abs(q.w - 1) <= 2.2 && Math.abs(q.lane) <= 2.2));
});
test('all are off soon after the start, and the field stays round the player', () => {
  let overtakes = 0; const before = new Map();
  race(1, 240, (list, s, t) => {
    if (t < 9) return;
    let near = 0;
    for (const q of list) {
      assert.ok(q.go > .5 && q.s > s - 90 && q.s < s + 165, `${q.s - s}`);
      if (Math.abs(q.s - s) < 60) near++;
      const ahead = q.s > s;
      if (before.has(q) && before.get(q) !== ahead) overtakes++;
      before.set(q, ahead);
    }
    assert.ok(near >= 5, `${near} near at ${t}`);
  });
  assert.ok(overtakes > 20, `${overtakes}`);
});
test('they stay on the course and seldom run through each other', () => {
  const m = new Marathon(plan); let close = 0, all = 0;
  race(11, 200, (list, s, t) => {
    if (t < 15) return;
    for (const q of list) {
      const [x, z] = along(m.line, q.s);
      assert.ok(Math.hypot(q.x - x, q.z - z) < 9, 'near its place');
      for (const o of list) if (o !== q) { all++; if (Math.hypot(o.x - q.x, o.z - q.z) < .35) close++; }
    }
  });
  assert.ok(close / all < .002, `${close} of ${all}`);
});
test('at the ends of the course nobody runs off the line', () => {
  for (const at of [0, 11]) race(at, 60, list => list.forEach(q => assert.ok(Number.isFinite(q.x + q.z + q.yaw) && q.s > -25)));
  const m = new Marathon(plan), field = new Field(m.line, 30, 10, rnd);
  field.gather(m.length - 20);
  for (let t = 0; t < 60; t += .1) field.step(.1, m.length - 5, true, { ...m.place(m.length - 5), v: 0 }, open);
  assert.ok(field.list.every(q => q.s <= m.length + 1));
});

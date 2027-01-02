import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { land } from '../src/shared/land.js';
import { basis, CELL, dates, MARBLE, readPlans, standingOn } from '../src/history/plans.js';
import { DRAWN, raise } from '../src/history/raise.js';

const world = new URL('../cities/roma/public/world/', import.meta.url), file = name => JSON.parse(readFileSync(new URL(name, world)));
const list = file('history.json'), told = JSON.parse(readFileSync(new URL('../cities/roma/history.json', import.meta.url)));
land.load(file('heights.json'));
const read = Object.fromEntries(list.periods.map(p => [p.id, readPlans(file(`history-${p.id}.json`))]));

test('the periods follow one another, and each has plans and places with names', () => {
  list.periods.forEach((p, i) => { assert.ok(p.from < p.to); if (i) assert.equal(p.from, list.periods[i - 1].to); });
  for (const { id } of list.periods) { assert.ok(read[id].squares.size > 10, id); assert.ok(read[id].places.length > 10, id); }
  assert.match(list.source.license, /CC BY-SA 4\.0/);
});
test('what is drawn is dated to its period, and is no more than the survey has', () => {
  for (const { id, from, to } of list.periods) for (const s of read[id].squares.values()) for (const p of s.plans) {
    if (p.drawn === MARBLE) { assert.equal(id, 'empire'); continue; }
    assert.ok(p.from < to && p.to >= from, `${id}: ${p.kind} ${p.from} to ${p.to}`);
    assert.ok(p.kind, 'a kind in words');
    assert.ok(!['Church', 'Convent', 'Monastery'].includes(p.kind) || p.from >= 200, `a church of ${p.from}`);
  }
});
test('every place of the list is shown in some period', () => {
  const shown = new Set(Object.values(read).flatMap(r => r.places.map(p => p.name)));
  for (const p of told.places) assert.ok(shown.has(p.name), p.name);
});
test('in Piazza Navona one stands in the Stadium of Domitian, and only under the Empire', () => {
  assert.equal(standingOn(read.empire, 595, 1100).name, 'Stadium of Domitian');
  for (const id of ['kings', 'republic', 'middle']) assert.notEqual(standingOn(read[id], 595, 1100)?.name, 'Stadium of Domitian');
});
test('walls stand on the ground at one height, and a square stays within reach', () => {
  const high = Math.max(...Object.values(DRAWN).map(([h]) => h));
  let most = 0;
  for (const { squares } of Object.values(read)) for (const s of squares.values()) {
    const g = raise(s), p = g.attributes.position; most = Math.max(most, g.index.count / 3);
    for (let i = 0; i < p.count * 3; i++) if (!Number.isFinite(p.array[i])) assert.fail('a point without a place');
    assert.ok(g.boundingSphere.radius < CELL * 3, `${s.x},${s.z}: ${g.boundingSphere.radius}`);
  }
  assert.ok(high < 1.5, 'one can look over them');
  assert.ok(most < 60000, `${most} triangles in a square`);
});
test('dates are told in words', () => {
  assert.equal(dates({ from: -509, to: -27 }), '509 to 27 BC');
  assert.equal(dates({ from: -61, to: 525 }), '61 BC to AD 525');
  assert.equal(dates({ from: 85, to: 86 }), 'AD 85 to 86');
  assert.equal(dates({ from: 315, to: 315 }), 'AD 315');
  assert.equal(dates({ from: 801, to: 1566 }), 'AD 801 to 1566');
  assert.equal(dates({ from: 72, to: 2018 }), 'AD 72 to today');
  assert.equal(dates({ from: 801, to: 1925 }), 'AD 801 to 1925');
  assert.equal(dates({}), 'Roman, no closer date');
  assert.equal(basis({ sure: true, guess: true }), 'part surveyed, part supposed');
});
test('only a city with plans offers the mode', () => assert.ok(!existsSync(new URL('../public/world/history.json', import.meta.url))));

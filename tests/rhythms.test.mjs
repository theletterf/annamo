import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOCK, RHYTHMS } from '../cities/barcelona/facts.js';
import * as other from '../cities/roma/facts.js';
import { localDay, rhythms } from '../src/shared/rhythms.js';
import { schedule, openness } from '../src/buildings/business.js';

test('city-local weekends and holidays do not depend on the browser time zone', () => {
  const day = date => localDay(CLOCK, new Date(date));
  assert.equal(day('2026-07-10T21:59:59Z'), 'weekday');
  assert.equal(day('2026-07-10T22:00:00Z'), 'saturday');
  assert.equal(day('2026-07-11T22:00:00Z'), 'sunday');
  assert.equal(day('2026-09-11T10:00:00Z'), 'sunday');
});

test('pedestrian, terrace and residential routines follow the game hour and district', () => {
  const at = (day, hour, x = 17, z = 2) => rhythms(RHYTHMS, day, hour).at(x, z);
  assert.ok(at('weekday', 8.5).footfall > 3 * at('weekday', 4).footfall);
  assert.ok(at('weekday', 8.5).footfall > at('sunday', 8.5).footfall);
  assert.ok(at('saturday', 20).terraces > at('saturday', 6).terraces);
  assert.ok(at('weekday', 21).home > at('weekday', 3).home);
  assert.ok(at('weekday', 19).footfall > at('weekday', 19, -4882, -4044).footfall);
  assert.deepEqual(at('weekday', 1), at('weekday', 25));
  assert.ok(at('weekday', 8.7).school > 0);
  assert.equal(at('saturday', 8.7).school, 0);
  assert.ok(rhythms(other.RHYTHMS, 'weekday', 8.5).school > 0);
  assert.ok(rhythms(other.RHYTHMS, 'weekday', 18).at(-132, 2172).footfall > 0);
});

test('Sunday shopfronts share a closure flag without changing weekday or overnight hours', () => {
  const clothes = schedule(3, 0, 25), cafe = schedule(0, 1, 25);
  assert.equal(Int16Array.of(clothes)[0], clothes);
  assert.equal(openness(clothes, 13, 0), 1);
  assert.equal(openness(clothes, 13, 1), 0);
  assert.equal(openness(cafe, 13, 1), 1);
  assert.equal(openness(cafe, 1, 1), 1);
  assert.equal(openness(schedule(5, 0, 8), 3, 1), 1);
});

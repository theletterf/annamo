import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS } from '../src/buildings/places.js';
import { POST, KINDS as SHOPS } from '../src/buildings/trades.js';
import { CIVIC, TRADES } from '../cities/roma/facts.js';
import * as first from '../cities/barcelona/facts.js';

const read = n => JSON.parse(readFileSync(new URL('../cities/roma/public/world/' + n + '.json', import.meta.url)));
const places = read('places'), id = k => KINDS[k].id;

test('the second city has its post offices, police, theatres, museums, markets and schools', () => {
  const houses = {}, names = {};
  for (const [key, [own, signs, halls]] of Object.entries(places)) {
    const [i, j] = key.split('_').map(Number), there = new Set(read(`${i >> 1}_${j >> 1}`)[key].units.map(u => u[2])), kind = new Map(own);
    assert.equal(kind.size, own.length, key + ': a house is one thing');
    for (const [b, k] of own) { assert.ok(there.has(b) && KINDS[k], `${key}: ${b}`); houses[id(k)] = (houses[id(k)] ?? 0) + 1; }
    for (const [x, z, yaw, w, k, n, b, mine] of signs) { assert.ok([x, z, yaw].every(Number.isFinite) && w > 0 && n && there.has(b)); if (mine) assert.ok(kind.has(b), n); names[id(k)] = (names[id(k)] ?? 0) + 1; }
    for (const h of halls) { assert.ok(kind.get(h[0]) === h[1] && [3, 5].includes(h[1])); assert.ok(Math.abs(Math.hypot(h[4], h[5]) - 1) < .01 && h[6] >= h[7] * .5); }
  }
  for (const [k, n] of Object.entries({ school: 400, police: 20, theatre: 40, museum: 40, market: 20, post: 5 })) assert.ok(houses[k] > n, `${k}: ${houses[k]}`);
  assert.ok(names.police > 30 && names.theatre > 60);
  const shops = read('trades'), of = k => shops.filter(r => r[2] === k).length;
  assert.ok(of(POST) > 100 && of(20) > 100, 'post offices and tobacconists');
});

test('the nurseries and preschools of the city have their names on schools', () => {
  const own = Object.values(places).flatMap(p => p[1]).filter(s => /^(Nido|Scuola dell'infanzia) \S/.test(s[5]) && s[7]);
  assert.ok(own.length > 100, `${own.length}`);
  for (const [, , , , k, n] of own) { assert.equal(id(k), 'school', n); assert.doesNotMatch(n, /0\/6|\s{2}|' /, n); }
});

test('a city says how its public buildings look by the names of the kinds', () => {
  assert.ok(!('CIVIC' in first)); assert.equal(TRADES.length, SHOPS.length);
  const ids = new Set(KINDS.map(k => k.id));
  for (const [k, { look, alt, colors }] of Object.entries(CIVIC)) { assert.ok(ids.has(k), k); for (const c of [look, alt]) assert.match(c, /^[daowWgs][pbst][n]$/); for (const c of colors) assert.match(c, /^#[0-9a-f]{6}$/); }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { cities, HOME, load, worldOf } from '../tools/city.mjs';
import { clip, inWords, spoken, spokenStop, LEAD } from '../src/subway/voice.js';
import { namer, stopIndex, tidy } from '../src/transit/rideLogic.js';
import { stopNames } from '../tools/transit/stop_names.mjs';
import { Transit, point } from '../src/transit/transit.js';

for (const id of cities()) {
  const { facts } = await load(id), read = f => JSON.parse(readFileSync(new URL(f, worldOf(id)))), tiles = new Set(read('city.json').tiles.map(t => t.join()));
  const open = (x, z) => tiles.has(Math.floor(x / 400) + ',' + Math.floor(z / 400));

  test(`${id}: every metro entrance leads to a station of lines that have a color`, () => {
    const stations = new Set(read('subway.json').flatMap(l => l.ways.flatMap(w => w.stops.map(s => s[0]))));
    const metro = read('metro.json').filter(m => m[4] !== 'tram'); assert.ok(metro.length > 10);
    for (const [x, z, name, lines] of metro) { assert.ok(open(x, z), name); assert.ok(stations.has(name) || Object.keys(facts.HUBS ?? {}).includes(name), `${name}: no such station`); for (const l of lines) assert.ok(facts.LINES[l], `line ${l}`); }
  });

  test(`${id}: buses and trams run every kind of day, forward along their way`, () => {
    for (const file of ['buses.json', 'tram.json']) {
      const data = read(file), net = new Transit(data), days = data.trips.reduce((a, t) => a | t[0], 0);
      assert.equal(days, 7, file);
      for (const [op, line, path, dist] of data.patterns) {
        const end = net.path(path).at(-1)[2]; assert.ok(dist.length > 1 && line, `${file} ${op} ${line}`);
        dist.forEach((s, i) => assert.ok(s <= end + 2 && (!i || s >= dist[i - 1]), `${file} ${line}: stop ${i}`));
      }
      assert.ok(data.patterns.some(([, , path, dist]) => dist.some(s => open(...point(net.path(path), s)))), `${file}: no stop on the map`);
    }
  });

  test(`${id}: bus stops have names a person can read`, () => {
    const names = read('bus_names.json').map(r => r[2]).filter(Boolean); assert.ok(names.length > 100);
    assert.ok(names.filter(n => n.length > 5 && n === n.toUpperCase()).length < names.length / 50);
  });

  if (facts.METRO.voice) test(`${id}: stations have their recording, most stops on the street too, and none is left over`, () => {
    const waiting = new Set((id === HOME ? JSON.parse(readFileSync(new URL('./awaitingVoice.json', import.meta.url))) : []).map(n => clip(n) + '.mp3'));   // tram stops not recorded yet, see ride.test.mjs
    const stations = [...new Set(read('subway.json').flatMap(l => l.ways.flatMap(w => w.stops.map(s => s[0]))))], stops = [LEAD, ...stopNames(2, id)];
    for (const [folder, names, say] of [['metro', stations, spoken], ['stops', stops, spokenStop]]) {
      const files = readdirSync(new URL(`../${folder}/`, worldOf(id))), wanted = names.map(n => clip(n) + '.mp3');
      const trams = new Set(stopIndex(new Transit(read('tram.json')), namer(read('bus_names.json')), open).stops.map(s => clip(tidy(s.name)) + '.mp3')), missing = wanted.filter(f => !files.includes(f));
      // Without a recording a stop is only written on the screen. New bus stops may wait for one, and a city that grows also the trams' stops.
      assert.deepEqual(missing.filter(f => folder === 'metro' || id === HOME && trams.has(f) && !waiting.has(f)), [], folder); assert.ok(missing.length < wanted.length * (id === HOME ? 1 / 3 : .7), `${missing.length} stops without a recording`); assert.deepEqual(files.filter(f => !wanted.includes(f)), [], folder);
      if (id !== HOME) for (const n of names) assert.doesNotMatch(say(n, facts).slice(0, -1), /[|0-9]|\.(?! )|\b(?!CTO)[IVX]{2,}\b/, n);
    }
  });
}

test('roma: numbers in the names of stops are read as words', async () => {
  const { facts } = await load('roma');
  assert.deepEqual([8, 21, 38, 93, 101, 874, 1036, 2300].map(n => inWords(n, facts.WORDS.counting)), ['otto', 'ventuno', 'trentotto', 'novantatré', 'centouno', 'ottocentosettantaquattro', 'milletrentasei', 'duemilatrecento']);
  assert.equal(spokenStop('Storta / Civico86', facts), 'Storta, civico ottantasei.');
});

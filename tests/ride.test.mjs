import { snap } from '../tools/transit/snap_stops.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PACE, SHAPES, boardWait, busFrames, drivenStep, lastInside, namer, nearest, passengers, place, stopAhead, stopIndex, walkIn } from '../src/transit/rideLogic.js';
import { boarding } from '../src/street/kerb.js';
import { Transit } from '../src/transit/transit.js';
import { clip, spokenStop, LEAD } from '../src/subway/voice.js';
import { stopNames } from '../tools/transit/stop_names.mjs';
import { searchPlaces, buildPlaces } from '../src/ui/mapSearch.js';

// One street going east with three stops, and a second pattern coming back along it.
const data = {
  paths: [[0, 0, 6000, 0], [6000, 50, -6000, 0]], times: [[0, 60, 120]],
  patterns: [['tmb', 'H1', 0, [0, 300, 600], []], ['tmb', 'H1', 1, [0, 300, 600], []]],
  trips: [[1, 43200, 0, 0], [1, 43500, 0, 0], [1, 43200, 1, 0]]
};
const transit = new Transit(data), noon = Date.parse('2026-12-22T11:00:00Z') / 1000;

test('Facing sides of a street are two stops, and arrivals come soonest first', () => {
  const { stops, near } = stopIndex(transit, () => 'Somewhere');
  assert.equal(stops.length, 6);
  const east = near(300, -3, 20);
  assert.deepEqual(east.refs, [[0, 1]]);
  assert.deepEqual(transit.arrivals(noon, east.refs).map(a => a.at - noon), [60, 360]);
  assert.equal(lastInside(transit, 0, 0, x => x < 400), 1, 'the ride ends at the last stop inside the map');
});

test('The yellow and blue lines cannot be boarded: they have no stops to wait at', () => {
  const amb = new Transit({ ...data, patterns: data.patterns.map(p => ['amb', ...p.slice(1)]) });
  assert.equal(stopIndex(amb, () => '').stops.length, 0);
});

test('A driven tram halts at each stop with its doors open and stays at the last', () => {
  const run = { dist: [0, 300, 600], time: [0, 60, 120], points: transit.path(0) };
  const c = { run, s: 1, v: 0, door: 0, dwell: 9, ridden: true }, halts = new Set();
  for (let i = 0; i < 4000; i++) { drivenStep(c, .05); if (c.door > .9) halts.add(Math.round(c.s / 100)); }
  assert.ok(halts.has(3) && halts.has(6), [...halts].join());
  assert.equal(c.door, 1);
  assert.ok(Math.abs(c.s - 600) < 2 && c.v === 0);
});

test('Doors stay open while someone stands in them', () => {
  const c = { run: { dist: [0, 100, 200] }, s: 100, v: 0, keepOpen: true };
  for (let i = 0; i < 400; i++) boarding(c, .1);
  assert.equal(c.door, 1);
  c.keepOpen = false;
  for (let i = 0; i < 60; i++) boarding(c, .1);
  assert.equal(c.door, 0);
});

test('Aboard one walks the aisle and leaves only by an open door', () => {
  const shape = SHAPES.bus, door = shape.doors[0];
  assert.equal(walkIn(shape, 2, 0, 0, 2, [1]).u, .34, 'seats beside the aisle');
  assert.equal(walkIn(shape, door, 1, 0, .5, []).out, 0, 'closed doors');
  assert.equal(walkIn(shape, door, 1, 0, .5, [1]).out, 1);
  assert.equal(walkIn(shape, 0, 0, 100, 0, []).a, shape.to - .5);
  const [f] = [{ from: -6, to: 6, mid: 0, x: 10, y: 0, z: 20, yaw: 0 }];
  assert.deepEqual(place([f], 2, 1), { x: 11, y: 0, z: 18, yaw: 0 });
});

test('Stops are announced by name, short forms in full', () => {
  assert.equal(spokenStop(LEAD), 'Pròxima parada…');
  assert.equal(spokenStop('Pg de Sant Joan - Pl Tetuan'), 'Passeig de Sant Joan, Plaça Tetuan.');
  assert.equal(spokenStop('Z.Universitària'), 'Zona Universitària.');
});

// awaitingVoice.json: bus and tram stops that came with Cornellà and its neighbors, not recorded yet for lack of ElevenLabs credits (they reset on
// 2027-01-08). Record them with tools/assets/metro_voice.mjs --stops --tier 2 and empty the list; it may only get shorter.
test('Every tram stop and stop of the red lines has its recording, or waits for it', () => {
  const recorded = n => existsSync(new URL(`../public/stops/${clip(n)}.mp3`, import.meta.url)), waiting = JSON.parse(readFileSync(new URL('./awaitingVoice.json', import.meta.url)));
  assert.deepEqual([LEAD, ...stopNames(2)].filter(n => !recorded(n) && !waiting.includes(n)), []);
  assert.deepEqual(waiting.filter(recorded), [], 'recorded by now: take them off awaitingVoice.json');
});

test('Bus stops have names and are found on the map', () => {
  const rows = JSON.parse(readFileSync(new URL('../public/world/bus_names.json', import.meta.url)));
  assert.ok(rows.filter(r => !r[2]).length < 20);
  const [x, z, name] = rows.find(r => r[2].includes(' - '));
  assert.equal(namer(rows)(x, z), name);
  assert.ok(searchPlaces(buildPlaces({ busStops: rows }), name).some(p => p.kind === 'bus'));
});

test('A bus halts beside its shelter, between its front doors, and ignores one across the street', () => {
  const road = [[0, 0, 0], [200, 0, 200]];   // going east: the kerb side is +z
  const [a, b] = snap(road, [50, 150], [[72, 5], [150, -5]]);
  assert.ok(Math.abs(a - (72 - (SHAPES.bus.doors[0] + SHAPES.bus.doors[1]) / 2)) <= .3);
  assert.equal(b, 150);
});

test('A bus ahead of its timetable waits at the stop with its doors open, then leaves', () => {
  const c = { run: { dist: [0, 100, 200] }, s: 100, v: 0, nextStop: 1, linger: 30 };
  for (let i = 0; i < 200; i++) boarding(c, .1);
  assert.equal(c.nextStop, 1); assert.equal(c.door, 1);
  c.linger = 0;
  for (let i = 0; i < 60; i++) boarding(c, .1);
  assert.equal(c.nextStop, 2);
});

test('The wait shown is until the bus can be boarded', () => {
  const dist = [0, 300, 600], a = { stop: 2, at: 1200, before: 1100 }, due = 1125 + 300 / PACE;
  assert.equal(boardWait(a, 1000, dist, null, true), due - 1000, 'pulls in soon after leaving the stop before');
  assert.equal(boardWait(a, 1000, dist, null, false), 200, 'a tram keeps to its timetable');
  assert.equal(boardWait(a, 1150, dist, { s: 600, door: 1 }, true), 0, 'standing there, waiting for its time');
  assert.equal(boardWait(a, 1000, dist, { s: 100, door: 0 }, true), due - 1000, 'waits at the stop before');
  assert.equal(boardWait(a, 1300, dist, { s: 480, door: 0 }, true), 120 / PACE, 'late, and still on its way');
  assert.equal(boardWait(a, 1300, dist, { s: 620, door: 0 }, true), null, 'gone');
});

test('A stop counts as ahead until the vehicle has clearly left it', () => {
  const dist = [0, 100, 200];
  assert.deepEqual([-5, 102, 104, 199, 900].map(s => stopAhead(dist, s)), [0, 1, 2, 2, 2]);
  assert.equal(stopAhead(dist, 102.5, 2), 2);
});

test('A bendy bus is two pieces that meet at the joint, any other bus one', () => {
  const c = { x: 1, y: 2, z: 3, yaw: .5, trailer: { x: 4, z: 9, yaw: .1 } }, [front, rear] = busFrames(c, true);
  assert.equal(busFrames(c, false).length, 1); assert.equal(front.from, rear.to); assert.equal(rear.y, 2, 'level with the front until it has a height of its own');
  assert.equal(place([front, rear], -9, 0).yaw, .1);
});

test('The same bus has the same people inside, each in a seat or by a door, and a driver', () => {
  for (const shape of Object.values(SHAPES)) {
    const list = passengers('bus 7', shape); assert.deepEqual(passengers('bus 7', shape), list); assert.notDeepEqual(passengers('bus 8', shape), list);
    for (const p of list.slice(0, -1)) assert.ok(Math.abs(nearest(p.does === 'sits' ? shape.seats : shape.doors, p.a) - p.a) <= .5);
    assert.deepEqual([list.at(-1).does, list.at(-1).a], ['sits', shape.to - .75]);
  }
});

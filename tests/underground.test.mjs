import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { storeys, SUPPOSED, SURVEYED, fine } from '../src/underground/cave.js';
import { makeBelow } from '../src/underground/below.js';
import { BAT, RAT, Runner, chance, settle } from '../src/underground/dwellers.js';
import { access } from '../src/underground/access.js';
import { buildPlaces, searchPlaces } from '../src/ui/mapSearch.js';

const world = new URL('../cities/roma/public/world/', import.meta.url), read = name => JSON.parse(readFileSync(new URL(name, world)));
const { places, sources, checked } = read('underground.json'), plans = places.filter(p => p.plan).map(p => [p, read(`underground-${p.id}.json`)]);

/** Every spot, on a grid of half a metre, that someone gets to on foot from the door. */
function reached(cave, step = .5) {
  const start = cave.arrive(cave.way ?? cave.stairs[0].way), key = (i, j) => i + ',' + j, seen = new Map([[key(0, 0), { x: start.x, z: start.z }]]), todo = [[0, 0]];
  while (todo.length) {
    const [i, j] = todo.pop(), from = seen.get(key(i, j));
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(i + di, j + dj); if (seen.has(k)) continue;
      const you = { ...from }, to = { x: start.x + (i + di) * step, z: start.z + (j + dj) * step };
      for (let n = 0; n < 12; n++) cave.walk(you, (to.x - you.x) / 4, (to.z - you.z) / 4);
      if (Math.hypot(you.x - to.x, you.z - to.z) < step * .6) { seen.set(k, you); todo.push([i + di, j + dj]); }
    }
  }
  return [...seen.values()];
}

test('Every place below ground says who may go there, by what source, and under which terms', () => {
  assert.match(checked, /^\d{4}-\d\d-\d\d$/);
  assert.equal(new Set(places.map(p => p.id)).size, places.length);
  for (const p of places) {
    for (const k of ['name', 'sign', 'kind', 'period', 'about', 'note']) assert.ok(p[k], `${p.id}: ${k}`);
    assert.ok(access(p), `${p.id}: access`);
    assert.ok(sources[p.source]?.license && sources[p.source].link.startsWith('https://'), `${p.id}: source`);
    if (p.plan) assert.ok(p.plan.records && p.plan.sure && p.plan.guess && (sources[p.source].terms || /facts only/.test(sources[p.source].license)), `${p.id}: what is real and what is not`);
  }
});

test('Each sign stands in a square that is built, and one reads it from the street', () => {
  const built = new Set(readdirSync(world).join(' ').match(/-?\d+_-?\d+/g));
  for (const p of places) {
    assert.ok(Math.hypot(p.post[0] - p.front[0], p.post[1] - p.front[1]) < 4, p.id);
    if (built.size) assert.ok([0, 1].some(half => built.has(p.post.slice(0, 2).map(v => half ? Math.floor(v / 800) : Math.floor(v / 400)).join('_'))), p.id);
  }
});

for (const [p, plan, cave] of plans.flatMap(([p, plan]) => storeys(plan).map((cave, i) => [{ ...p, name: p.name + (i ? ', ' + cave.name : '') }, plan, cave]))) {
  const spots = reached(cave);
  test(`${p.name}: all of it is reached on foot from the door, and the walls hold`, () => {
    assert.ok(spots.every(s => cave.open(s.x, s.z)));
    let room = 0, near = 0;
    const xs = cave.sides.map(s => s.x0), zs = cave.sides.map(s => s.z0);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += .8) for (let z = Math.min(...zs); z < Math.max(...zs); z += .8) {
      if (!cave.open(x, z) || cave.clear(x, z) < .3) continue;
      room++; if (spots.some(s => Math.hypot(s.x - x, s.z - z) < .8)) near++;
    }
    assert.ok(near / room > .97, `${near} of ${room} spots`);
  });
  test(`${p.name}: surveyed galleries and supposed ones are told apart`, () => {
    const kinds = spots.map(s => cave.kind(s.x, s.z));
    // a place built from its measurements alone is all supposed
    if (cave.floors.every(([kind]) => kind === SUPPOSED)) assert.match(p.plan.records, /measurements/);
    else assert.ok(kinds.filter(k => k === SURVEYED).length > kinds.length * .3);
    // a plan drawn in full has nothing that is only supposed; where there is some, the player is told
    if (cave.floors.some(([kind]) => kind === SUPPOSED)) { assert.ok(kinds.includes(SUPPOSED)); assert.match(p.plan.guess, /smooth pale walls/i); }
  });
  if (cave.stairs.length) test(`${p.name}: the stairs lead to the other levels and back`, () => {
    const all = storeys(plan);
    for (const s of cave.stairs) {
      const there = all[s.to], you = there.arrive(s.there), back = there.stairs.find(t => String(t.way) === String(s.there));
      assert.ok(there.open(you.x, you.z) && !there.climbing(you)); // not up and down without end
      assert.deepEqual(back.there, s.way); assert.equal(back.down, !s.down);
      for (let i = 0; i < 40; i++) there.walk(you, -Math.sin(you.yaw) * .1, Math.cos(you.yaw) * .1);
      assert.equal(there.climbing(you), back);
    }
    const met = new Set([0]); for (const k of met) for (const s of all[k].stairs) met.add(s.to);
    assert.equal(met.size, all.length);
  });
  if (cave.way) test(`${p.name}: the door leads out, but not at once`, () => {
    const you = cave.arrive();
    assert.ok(cave.open(you.x, you.z) && !cave.leaving(you));
    for (let i = 0; i < 40; i++) cave.walk(you, -Math.sin(you.yaw) * .1, Math.cos(you.yaw) * .1);
    assert.ok(cave.leaving(you));
  });
}

test('A plan traced from print keeps its size and is not mirrored', () => {
  const sheet = JSON.parse(readFileSync(new URL('../cities/roma/priscilla-1864.json', import.meta.url))), { floors } = read('underground-priscilla.json');
  const area = ring => { let n = 0; for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length; n += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]; } return Math.abs(n / 2); };
  const size = ([outline, ...holes]) => area(outline) - holes.reduce((n, h) => n + area(h), 0);
  const ratio = floors.reduce((n, [, rings]) => n + size(rings), 0) / size(sheet.floor);
  assert.ok(ratio > .97 && ratio < 1.12, ratio);
  // the long gallery to the right of the top of the sheet lies in the north east, the one at its foot in the south west
  const xs = floors.flatMap(([, [outline]]) => outline.filter((_, i) => !(i % 2)).map((x, i) => [x, outline[i * 2 + 1]]));
  const east = xs.reduce((a, b) => (b[0] > a[0] ? b : a)), west = xs.reduce((a, b) => (b[0] < a[0] ? b : a));
  assert.ok(east[1] < -15 && west[1] > 15);
});

test('The hall of the mithraeum of Santa Prisca is as long as its published size', () => {
  const [cave] = storeys(read('underground-santa-prisca.json')), along = [Math.cos(.376), -Math.sin(.376)];
  // from a spot in the hall to its two ends
  const [ahead, back] = [1, -1].map(way => { let d = 0; while (d < 20 && cave.open(1 + along[0] * way * d, 4 + along[1] * way * d)) d += .05; return d; });
  assert.ok(ahead + back > 10.7 && ahead + back < 12, ahead + back);
});

test('Floors are cut small without gaps or overlaps', () => {
  const area = ts => ts.reduce((n, [a, b, c]) => n + ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2, 0), big = [[[0, 0], [9, 1], [2, 7]], [[9, 1], [9.5, 8], [2, 7]]], small = fine(big, 1);
  assert.ok(Math.abs(area(small) - area(big)) < 1e-9);
  assert.ok(small.every(t => t.every((a, i) => Math.hypot(a[0] - t[(i + 1) % 3][0], a[1] - t[(i + 1) % 3][1]) <= 1)));
});

test('What is below ground answers as one, and a door stays the same door', () => {
  const part = (name, x) => { const p = { on: false, near: at => at === x ? p.door : null, door: { name }, enter() { p.on = true; }, leave() { p.on = false; }, arrival: { title: name } }; return p; };
  const metro = part('Metro', 1), cave = part('Cave', 2), below = makeBelow(metro, cave);
  assert.equal(below.near(3, 0), null); assert.equal(below.site, null); assert.equal(below.near(2, 0), below.near(2, 0));
  below.near(2, 0).enter();
  assert.ok(below.on && cave.on && !metro.on); assert.equal(below.arrival.title, 'Cave');
  below.leave(); assert.ok(!below.on);
});

test('The map finds places below ground by name, by kind and all at once', () => {
  const all = buildPlaces({ streets: [], hoods: [], landmarks: [], sites: places });
  assert.equal(searchPlaces(all, 'underground', 50).length, places.length);
  assert.equal(searchPlaces(all, 'randanini')[0].name, 'Jewish Catacomb of Vigna Randanini');
  // those one can walk through are told apart from those that are only a sign
  for (const p of places) { const hit = all.find(q => q.name === p.name); assert.equal(hit.playable, !!p.plan); assert.equal(hit.sub.startsWith('Sign only'), !p.plan); }
  assert.match(searchPlaces(all, 'catacomba ebraica')[0].sub, /booking/);
});

test('A city without such places has no file, and nothing that names one', () => assert.ok(!existsSync(new URL('../public/world/underground.json', import.meta.url))));

test('Rats and bats stay within the walls, run from whoever comes near, and turn up only in the dark', () => {
  let met = 0;
  for (const [p, plan] of plans) for (const cave of storeys(plan)) {
    const roll = chance(p.id), you = cave.arrive(cave.way ?? cave.stairs[0].way), all = [RAT, RAT, RAT, BAT].map(way => new Runner(cave, way, roll));
    for (let i = 0; i < 2400; i++) {
      if (!cave.walk(you, Math.sin(you.yaw) * .06, -Math.cos(you.yaw) * .06)) you.yaw += 1.3;
      for (const a of all) {
        const was = a.here; a.step(.04, you);
        if (!a.here) continue;
        const d = Math.hypot(a.x - you.x, a.z - you.z);
        if (!was) assert.ok(d >= 9 && !a.scared, `${p.id}: one appears ${d} m away`);
        if (a.scared && a.way === RAT) met++;
        if (i % 20 === 0) assert.ok(cave.open(a.x, a.z), `${p.id}: one is in the rock`);
      }
    }
  }
  assert.ok(met > 500, `only ${met} steps of a rat running away`);
});

test('Webs and spiders are in the same spots on every visit, and inside', () => {
  for (const [p, plan] of plans) for (const cave of storeys(plan)) {
    const all = settle(cave, chance(p.id));
    assert.deepEqual(all, settle(cave, chance(p.id)));
    assert.ok(all.corners.length + all.walls.length, p.id);
    for (const s of [...all.spiders, ...all.crumbs]) assert.ok(cave.open(s.x, s.z));
  }
});

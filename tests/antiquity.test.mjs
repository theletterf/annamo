import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gait } from '../src/antiquity/biga.js';
import { drive, newRide, PACE, settle, turning } from '../src/antiquity/driving.js';
import { dice, fit, Fronts } from '../src/antiquity/fronts.js';
import { HOUSE, packWall } from '../src/antiquity/houses.js';
import { Mesher, Part } from '../src/antiquity/mesher.js';
import { readModels } from '../src/antiquity/models.js';
import { kinds } from '../src/antiquity/monuments.js';
import { inFrontOf } from '../src/antiquity/pages.js';
import { footprint, inside, makeNames } from '../src/antiquity/plan.js';
import { fits, roomNear, within } from '../src/antiquity/room.js';
import { Solid } from '../src/antiquity/solid.js';
import { gather } from '../src/antiquity/world.js';

const city = JSON.parse(readFileSync(new URL('../cities/roma/public/ancient/city.json', import.meta.url))), told = JSON.parse(readFileSync(new URL('../cities/roma/ancient.json', import.meta.url)));
const work = gather(city);
let step = work.next();
while (!step.done) step = work.next();
const world = step.value, { ground, solid } = world, great = name => city.monuments.find(m => m.name === name);
const go = { go: 1, brake: 0, turn: 0, boost: true };

test('the finished file is that of the list written by hand', () => {
  for (const k in told) assert.deepEqual(city[k], told[k], k);
  assert.ok(world.houses.length > 8000);
  assert.match(city.source.license, /CC BY-SA 4\.0/);
});
test('every great building has a kind that can be drawn, a story, and lies within the city', () => {
  const [a, b, c, d] = city.box;
  for (const m of city.monuments) {
    assert.ok(kinds.includes(m.kind), m.name); assert.ok(m.about, m.name);
    for (const [x, z] of footprint(m)) assert.ok(x > a && x < c && z > b && z < d, m.name);
  }
  assert.equal(new Set(city.monuments.map(m => m.name)).size, city.monuments.length);
});
test('no house stands in a great building or in the river', () => {
  const great = city.monuments.map(footprint);
  for (const { ring } of world.houses) for (const [x, z] of ring) { assert.ok(!great.some(r => inside(r, x, z)), `${x}, ${z}`); assert.ok(!ground.wet(x, z), `${x}, ${z}`); }
});
test('all shapes are whole numbers away from nothing: no corner is lost', () => {
  for (const p of world.mesh.parts.values()) { assert.ok(p.at.every(Number.isFinite)); assert.ok(p.face.every(Number.isFinite)); assert.ok(Math.max(...p.index.slice(-3)) < p.count); }
});
test('the biga begins in the street, and finds room before every place of the list', () => {
  assert.ok(fits(roomNear(city.start, world), world));
  for (const m of city.monuments) {
    const at = roomNear(inFrontOf(m), world);
    assert.ok(fits(at, world), m.name); assert.ok(Math.hypot(at[0] - m.at[0], at[1] - m.at[1]) < m.size[1] / 2 + 75, m.name);
  }
});
test('from the start one can drive to the forums, over the river, and into the circus and the arena', () => {
  const STEP = 1.5, key = (i, j) => i * 4096 + j, [sx, sz] = roomNear(city.start, world), [a, b] = city.box, seen = new Set(), todo = [[Math.round((sx - a) / STEP), Math.round((sz - b) / STEP)]];
  const goals = new Map([['Circus Maximus', [20, 0]], ['Colosseum', [0, 0]], ['Forum of Trajan', [0, 0]], ['Saepta Julia', [0, 0]], ['Pantheon', [0, 60]]].map(([n, [u, v]]) => { const m = great(n), t = m.front * Math.PI / 180; return [n, [m.at[0] + Math.cos(t) * u + Math.sin(t) * v, m.at[1] + Math.sin(t) * u - Math.cos(t) * v]]; }));
  goals.set('Trastevere', [800, 2156]);
  const edge = { x: 0, z: 0 };
  while (todo.length && goals.size) {
    const [i, j] = todo.pop(), x = a + i * STEP, z = b + j * STEP;
    if (seen.has(key(i, j))) continue;
    seen.add(key(i, j));
    Object.assign(edge, { x, z });
    if (!solid.free(x, z, 1.25) || ground.out(edge, 1)) continue;
    for (const [n, [p, q]] of goals) if (Math.hypot(p - x, q - z) < 4) goals.delete(n);
    todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  assert.deepEqual([...goals.keys()], []);
});
test('at a gallop against a wall the horses stop, and the biga stays outside', () => {
  const walls = new Solid(); walls.wall(-40, -60, 40, -60);
  const flat = { solid: walls, ground: { height: () => 0, slope: () => 0, out: () => null } }, me = newRide([0, 0, 0]);
  let fastest = 0;
  for (let i = 0; i < 900; i++) { drive(me, go, 1 / 60, flat); fastest = Math.max(fastest, me.v); assert.ok(me.z > -57, `at ${me.z}`); }
  assert.ok(fastest > 9); assert.ok(me.v < 2.5, `still ${me.v}`);
});
test('a minute of wild driving leaves the biga out of houses and water', () => {
  const me = newRide(roomNear(city.start, world)); settle(me, ground, 0);
  for (let i = 0; i < 3600; i++) {
    const t = i / 60;
    drive(me, { go: 1, brake: t % 9 > 7.5 ? 1 : 0, boost: t % 5 > 1, turn: Math.sin(t * .9) + Math.sin(t * 2.3) * .5 }, 1 / 60, world);
    assert.ok(Object.values(me).every(Number.isFinite));
  }
  assert.ok(me.gone > 120, `only ${me.gone} m`); assert.ok(!within(me.x, me.z, solid)); assert.ok(!ground.wet(me.x, me.z));
});
test('the biga turns slowly on the spot, and in a wide bow at a gallop', () => {
  assert.ok(turning(0) < .6); assert.ok(turning(4) > turning(0)); assert.ok(PACE.gallop / turning(PACE.gallop) > 20);
  assert.notDeepEqual(gait(1).steps, gait(5).steps); assert.ok(gait(12).stride > gait(5).stride);
});
test('one is told where one is', () => {
  const names = makeNames(city);
  assert.equal(names.at(2190, 2022).name, 'Colosseum'); assert.equal(names.at(1600, 1775).name, 'Roman Forum'); assert.equal(names.at(1293, 1100).name, 'Via Lata');
});

const models = readModels(JSON.parse(readFileSync(new URL('../cities/roma/public/ancient/models.json', import.meta.url))));
/** How far the walls of a model reach across and along: its middle 98 in a hundred corners, from knee to head. */
function reach({ corners }) {
  const low = [[], []];
  for (let i = 0; i < corners.length; i += 3) if (corners[i + 1] > 50 && corners[i + 1] < 400) { low[0].push(corners[i] / 100); low[1].push(corners[i + 2] / 100); }
  return low.map(l => { l.sort((a, b) => a - b); return [l[Math.floor(l.length * .01)], l[Math.floor(l.length * .99)]]; });
}
test('every open model stands for one great building, is whole, and is as large as what one bumps into', () => {
  const used = city.monuments.filter(m => m.model);
  assert.deepEqual(used.map(m => m.model).sort(), Object.keys(models).sort());
  for (const m of used) {
    const { corners, triangles, stuff, skins } = models[m.model], n = corners.length / 3;
    assert.equal(stuff.length, n, m.name); assert.ok(triangles.length > 3000 && triangles.length % 3 === 0, m.name);
    assert.ok(triangles.every(i => i < n) && stuff.every(k => skins[k]), m.name);
    const [w, l] = m.size;
    reach(models[m.model]).forEach(([from, to], i) => { const half = [w, l][i] / 2; assert.ok(from > -half - 11 && to < half + 11, `${m.name}: ${from} to ${to}, ours ${half}`); });
  }
});
test('the models change what one sees and not what one bumps into', () => {
  const again = gather(city, models);
  let s = again.next();
  while (!s.done) s = again.next();
  assert.deepEqual(s.value.solid.walls, solid.walls); assert.deepEqual(s.value.solid.discs, solid.discs);
  const count = w => [...w.mesh.parts.values()].reduce((n, p) => n + p.index.length / 3, 0), more = count(s.value) - count(world);
  assert.ok(more > 50000 && more < 260000, `${more} triangles more`);
  for (const p of s.value.mesh.parts.values()) assert.ok(p.at.every(Number.isFinite) && p.face.every(Number.isFinite));
});
test('the height of a wall and the run of its street come back out of one number, as the shader reads them', () => {
  for (const [high, lift, climb, bay] of [[17.3, -.4, .12, 0], [21, 1.9, -1.1, 14], [9.5, -3, 1.55, 3], [51, 40, 9, 60], [4, -40, -9, 60]]) {
    const { pack, street } = packWall(high, lift, climb, bay), rest = Math.floor(pack / 512), b = rest % 64 - 32, a = Math.floor(rest / 64) - 256;
    assert.ok(Number.isInteger(pack) && pack >= 0 && pack < 2 ** 24 && Math.fround(pack) === pack);
    assert.ok(Math.abs(pack % 512 / 10 - high) < .06);
    assert.ok(Math.abs(a / 10 + b * .05 * (bay + .5) - street(bay)) < 1e-9);
    if (Math.abs(lift) < 5) assert.ok(Math.abs(street(bay) - lift - climb / 2) < .1);
  }
});
test('the game and the shader throw the same dice', () => {
  const shader = readFileSync(new URL('../src/antiquity/surface.js', import.meta.url), 'utf8');
  assert.match(shader, /mod\(\(34\.\*x\+1\.\)\*x,289\.\)/);
  const seen = new Set();
  for (let seed = 0; seed < 251; seed++) for (const bay of [0, 7, 90]) { const d = dice(bay, 50, seed); assert.ok(d >= 0 && d < 1); seen.add(d); }
  assert.ok(seen.size > 150);
});
/** How far a point lies outside an outline; 0 within. */
const beyond = (ring, x, z) => inside(ring, x, z) ? 0 : Math.min(...ring.map(([a, b], i) => {
  const [c, d] = ring[(i + 1) % ring.length], t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
  return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t);
}));
test('what stands out from a house stays by its walls, and on its own height', () => {
  let built = 0;
  for (const house of world.houses.filter((h, i) => i % 40 === 0)) {
    const part = new Part(), { ring, street, high, kind } = house, low = Math.min(...ring.map(([x, z]) => ground.land(x, z)));
    fit(house, { mesh: new Mesher(), part, solid, around: [] });
    if (kind !== HOUSE.flats) assert.equal(part.count, 0);
    built += part.count > 0;
    for (let i = 0; i < part.at.length; i += 3) {
      const [x, y, z] = part.at.slice(i, i + 3);
      assert.ok(beyond(ring, x, z) < 1.6, `${x}, ${z}`);
      assert.ok(y > low - 2 && y < street + high + .5, `${x}, ${z}: ${y}`);
    }
  }
  assert.ok(built > 50);
});
test('fronts are built round the rider, and thrown away behind', () => {
  const fronts = new Fronts(world.houses, { solid }, null), me = { x: 1876, z: 1526 };
  fronts.update(me);
  assert.equal(fronts.made.size, 1);
  for (let i = 0; i < 60; i++) fronts.update(me);
  const here = [...fronts.made.keys()], thrown = [];
  assert.ok(here.length > 3 && here.length < 30);
  for (const mesh of fronts.group.children) mesh.geometry.addEventListener('dispose', () => thrown.push(mesh));
  const standing = fronts.group.children.length;
  fronts.update({ x: 2584, z: 1135 }, 9);
  assert.equal(thrown.length, standing);
  assert.ok(here.every(k => !fronts.made.has(k)));
});

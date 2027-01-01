import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { BENCH, Floor, WALL, faced, outlines } from '../src/museum/plan.js';
import { Lens, TILE } from '../src/museum/lens.js';
import { registerHooks } from 'node:module';
import { access } from '../src/underground/access.js';
import { cities } from '../tools/city.mjs';
import { buildPlaces, searchPlaces } from '../src/ui/mapSearch.js';

// textures need a browser; here only shapes matter
registerHooks({ resolve: (s, c, next) => /\/(kit|textures|weathering)\.js$/.test(s) ? { url: 'data:text/javascript,export const ' + ['Sheet', 'drum', 'cap', 'box', 'ball', 'rod', 'tint', 'flat', 'patch', 'grain', 'weathered', 'GLASS', 'Work', 'front', 'solidMat', 'largest'].map(n => n + '=0').join() + ';export * as THREE from "' + import.meta.resolve('three') + '"', shortCircuit: true } : s.endsWith('.json') ? { ...next(s, { ...c, importAttributes: { type: 'json' } }), importAttributes: { type: 'json' } } : next(s, c) });
const { unpack } = await import('../src/landmarks/models.js');
const root = new URL('../', import.meta.url), homes = cities().map(id => new URL(id === 'barcelona' ? 'public/museums/' : `cities/${id}/public/museums/`, root)).filter(existsSync);
const read = url => JSON.parse(readFileSync(url));
const museums = homes.flatMap(home => { const { places, checked } = read(new URL('index.json', home)); return places.map(p => ({ p, checked, home: new URL(p.id + '/', home), m: read(new URL(p.id + '/museum.json', home)) })); });

test('A floor of boxes has one outline, and what stands on it another', () => {
  const rings = outlines([[0, 0, 4, 4], [4, 1, 5, 2], [5, 0, 9, 4]], [[1, 1, 2, 2]]);
  assert.equal(rings.length, 2);
  const bench = rings.find(([, kinds]) => kinds.includes(BENCH)), walls = rings.find(r => r !== bench);
  assert.equal(bench[0].length, 8); assert.ok(bench[1].every(k => k === BENCH)); assert.ok(walls[1].every(k => k === WALL));
  for (const [ring, kinds] of rings) assert.equal(ring.length, kinds.length * 2);
});

test('The glass keeps the spot under the finger, and the picture in the window', () => {
  const lens = new Lens([3000, 2000]); lens.fit(900, 600);
  assert.ok(lens.corner[0] > 0 && lens.corner[1] > 0); assert.deepEqual(lens.tiles(1400), []);
  lens.zoom(4, 200, 150);
  const under = (px, py) => [lens.x + (px - 450) / lens.k, lens.y + (py - 300) / lens.k], before = under(500, 320);
  lens.zoom(1.5, 500, 320); under(500, 320).forEach((v, i) => assert.ok(Math.abs(v - before[i]) < 1e-6));
  lens.pan(1e5, 1e5); assert.ok(lens.corner.every(v => Math.abs(v) < 1e-6));
  for (let i = 0; i < 40; i++) lens.zoom(2);
  assert.equal(lens.k, lens.most);
  for (let i = 0; i < 40; i++) lens.zoom(.5);
  assert.equal(lens.k, lens.least); assert.equal(lens.x, 1500);
});
test('Only the squares in sight are asked for, the middle first', () => {
  const lens = new Lens([3840, 5294]); lens.fit(390, 500); lens.zoom(12);
  const tiles = lens.tiles(1015, 2);
  assert.ok(tiles.length > 0 && tiles.length <= 4, String(tiles.length));
  assert.deepEqual(tiles[0], [Math.floor(lens.x / TILE), Math.floor(lens.y / TILE)]);
});

for (const { p, checked, home, m } of museums) {
  const floor = new Floor(m, [p.x, p.z]), { cave } = floor;
  test(`${p.name}: says what it is, what is real, and how one may use the pictures`, () => {
    assert.match(checked, /^\d{4}-\d\d-\d\d$/); assert.ok(access(p));
    for (const k of ['name', 'sign', 'kind', 'period', 'about', 'note', 'reuse']) assert.ok(p[k], k);
    assert.ok(p.plan.sure && p.plan.guess && p.source.link.startsWith('https://'));
    assert.ok(Math.hypot(p.post[0] - p.front[0], p.post[1] - p.front[1]) < 9);
    const places = buildPlaces({ museums: [{ ...p, museum: true }], sites: [] }); assert.equal(searchPlaces(places, 'museums')[0].name, p.name); assert.equal(searchPlaces(places, p.name)[0].name, p.name);
  });
  test(`${p.name}: every painting has its facts, its source and its licence`, () => {
    assert.equal(new Set(m.works.map(w => w.id)).size, m.works.length);
    assert.equal(new Set(m.works.map(w => w.inventory)).size, m.works.length, 'a painting hangs twice');
    for (const w of m.works) {
      for (const k of ['title', 'original', 'artist', 'date', 'medium', 'inventory', 'about']) assert.ok(w[k], `${w.id}: ${k}`);
      const { file, license, terms, by } = w.picture;
      assert.ok(file && terms.startsWith('https://creativecommons.org/'), w.id); assert.ok(license === 'public domain' || by, `${w.id}: who took the photograph`);
      assert.doesNotMatch(license, /NC|ND/);
    }
  });
  test(`${p.name}: the pictures are there in all sizes, and look like the paintings`, () => {
    for (const w of m.works) {
      const [W, H] = w.pixels, files = new Set(readdirSync(new URL(w.id + '/', home)));
      assert.ok(Math.abs(W / H / (w.size[0] / w.size[1]) - 1) < .1, `${w.id}: proportions`);
      assert.ok(files.has('small.webp') && files.has('room.webp'), w.id);
      for (let j = 0; j * TILE < H; j++) for (let i = 0; i * TILE < W; i++) assert.ok(files.has(`${i}_${j}.webp`), `${w.id}: ${i}_${j}`);
      assert.equal(files.size, 2 + Math.ceil(W / TILE) * Math.ceil(H / TILE), `${w.id}: nothing left over`);
    }
  });
  test(`${p.name}: paintings hang on a wall, clear of doors, corners and each other, and one can walk up to each`, () => {
    for (const h of floor.hung) {
      const tx = h.nz, tz = -h.nx, spot = (a, out) => [h.x + tx * a + h.nx * out, h.z + tz * a + h.nz * out], half = h.w / 2 + .15;
      for (const a of [-half, 0, half, h.w / 2 + .6]) { assert.ok(cave.open(...spot(a, .1)), `${h.work.id}: in front`); assert.ok(!cave.open(...spot(a, -.1)), `${h.work.id}: no wall behind`); }
      assert.ok(h.y - h.h / 2 > .6 && h.y + h.h / 2 + .15 < h.high - .45, `${h.work.id}: height`);
      for (const o of floor.hung) if (o !== h && o.nx === h.nx && o.nz === h.nz && o.work.room === h.work.room) assert.ok(Math.hypot(o.x - h.x, o.z - h.z) > (o.w + h.w) / 2 + .8, `${h.work.id} and ${o.work.id}`);
      const [x, z] = spot(0, 1.8 + h.w / 3); assert.ok(cave.open(x, z) && cave.clear(x, z) > .2, `${h.work.id}: room to stand`);
      assert.equal(floor.faced({ x, z }, Math.atan2(-h.nx, h.nz)), h, h.work.id); assert.notEqual(faced(floor.hung, { x, z }, Math.atan2(h.nx, -h.nz)), h);
    }
  });
  test(`${p.name}: the real walls, ceilings and sculptures have their files, their source and their licence`, () => {
    const free = s => { assert.match(s.license, /^(CC BY( |-SA )\d\.\d|CC0|public domain)/, s.id); assert.ok(s.terms.startsWith('https://creativecommons.org/') && (s.by || s.license === 'public domain'), s.id); };
    const list = dir => existsSync(new URL(dir, home)) ? readdirSync(new URL(dir, home)).sort() : [], photos = m.photos ?? [], sculptures = m.sculptures ?? [];
    for (const s of photos) { free(s); assert.ok(s.file && (s.wide || s.id.endsWith('ceiling')), s.id); }
    for (const s of sculptures) { free({ id: s.id, ...s.scan }); for (const k of ['title', 'original', 'artist', 'date', 'inventory', 'about']) assert.ok(s[k], `${s.id}: ${k}`); assert.ok(s.scan.link.startsWith('https://')); }
    assert.deepEqual(list('rooms/'), photos.map(s => s.id + '.webp').sort()); assert.deepEqual(list('sculptures/'), sculptures.map(s => s.id + '.json').sort());
    assert.deepEqual([...new Set(m.rooms.flatMap(r => [r.ceiling, r.panel]).filter(Boolean))].sort(), photos.map(s => s.id).sort());
    for (const s of sculptures) {
      const g = unpack(read(new URL(`sculptures/${s.id}.json`, home))); g.computeBoundingBox(); const { min, max } = g.boundingBox, turned = Math.abs(Math.sin(s.turn)) > .7, [w, d] = turned ? [s.plinth[1], s.plinth[0]] : s.plinth;
      assert.ok(Math.abs(min.y) < .02 && max.y > .3 && max.y < 3, s.id); assert.ok(max.x - min.x < w + .02 && max.z - min.z < d + .02, `${s.id}: hangs over its plinth`); assert.ok(g.index.count / 3 <= 3e4, s.id);
    }
  });
  test(`${p.name}: stairs lead to the other floor, clear of the stairs there, and the map shows one floor at a time`, () => {
    for (const s of cave.stairs) {
      const you = cave.arrive(s.there); assert.ok(cave.open(you.x, you.z) && cave.clear(you.x, you.z) > .2 && !cave.climbing(you)); assert.notEqual(floor.level(...s.way), floor.level(you.x, you.z));
      const here = floor.plan(p.name, ...s.way), all = here.rings.flat(); assert.ok(here.rings.length && here.rings.length < cave.rings.length && here.stairs.length);
      assert.ok(Math.hypot(here.origin[0] + all[0] - p.x, here.origin[1] + all[1] - p.z) < 45, 'over the house');
    }
  });
  test(`${p.name}: every room is reached from the door, and the door leads out`, () => {
    const you = cave.arrive(), met = new Set(), seen = new Set(['0,0']), todo = [[0, 0, you.x, you.z]], step = .5, up = new Set();
    assert.ok(cave.open(you.x, you.z) && !cave.leaving(you));
    while (todo.length) {
      const [i, j, x, z] = todo.pop(); met.add(floor.room(x, z)?.id);
      const stair = cave.climbing({ x, z }); if (stair && !up.has(stair)) { up.add(stair); const at = cave.arrive(stair.there), key = `${up.size * 1000},0`; seen.add(key); todo.push([up.size * 1000, 0, at.x, at.z]); }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = `${i + a},${j + b}`, at = { x, z }; if (seen.has(key)) continue; for (let n = 0; n < 5; n++) cave.walk(at, a * step / 5, b * step / 5); if (Math.hypot(at.x - x - a * step, at.z - z - b * step) < .05) { seen.add(key); todo.push([i + a, j + b, at.x, at.z]); } }
    }
    assert.deepEqual(floor.rooms.map(r => r.id).filter(id => !met.has(id)), []);
    for (let n = 0; n < 40; n++) cave.walk(you, -Math.sin(cave.way[2]) * .1, Math.cos(cave.way[2]) * .1);
    assert.ok(cave.leaving(you));
  });
}

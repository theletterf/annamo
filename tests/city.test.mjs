import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { HOME, OWN, chosen, cities, fill, load, mentions, outDir, withoutNote, worldOf } from '../tools/city.mjs';
import { reading } from '../tools/pages.mjs';
import * as plain from '../src/landmarks/plainScenery.js';

const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const sources = readdirSync(new URL('src/', root), { recursive: true }).filter(f => f.endsWith('.js')).map(f => [f, read('src/' + f)]);
/** All names the game cannot do without. */
const asked = part => new Set(sources.flatMap(([, s]) => [...s.matchAll(new RegExp(`import \\{([^}]*)\\} from '#city/${part}'`, 'g'))]).flatMap(m => m[1].split(',').map(n => n.trim().split(' as ')[0]).filter(Boolean)));
/** Names of facts it looks up as FACTS.NAME: a city without one goes without what it is for. */
const optional = new Set(sources.flatMap(([, s]) => [...s.matchAll(/\bFACTS\??\.([A-Z_]+)/g)].map(m => m[1])));
const all = await Promise.all(cities().map(load));

test('Every city knows all the game asks for', () => {
  const names = asked('facts'); assert.ok(names.size > 15);
  for (const c of all) for (const n of names) assert.ok(n in c.facts, `${c.id}/facts.js lacks ${n}`);
});

test('What a city lacks it leaves out: no null, no empty list, and no name the game does not know', () => {
  const names = asked('facts'); assert.ok(optional.size > 10);
  for (const n of optional) assert.ok(!names.has(n), `${n} is asked for as if every city had it, and as if some had not`);
  for (const { id, facts } of all) {
    const own = readdirSync(new URL(`cities/${id}/`, root), { recursive: true }).filter(f => f.endsWith('.js') && f !== 'facts.js').map(f => read(`cities/${id}/${f}`));
    const known = [...sources.map(([, s]) => s), ...readdirSync(new URL('tools/', root), { recursive: true }).filter(f => /\.(mjs|py)$/.test(f) && !f.startsWith('.venv')).map(f => read('tools/' + f)), ...own];
    for (const [name, value] of Object.entries(facts)) {
      assert.ok(value !== null && value !== undefined && (typeof value !== 'object' || Object.keys(value).length), `${id}: ${name} is empty; leave it out`);
      assert.ok(known.some(s => new RegExp(`\\b${name}\\b`).test(s)), `${id}: nobody reads ${name}`);
    }
  }
});

/** The ways to all functions within a value. */
function functions(value, path, seen = new Set()) {
  if (typeof value === 'function') return [path];
  if (!value || typeof value !== 'object' || seen.has(value)) return []; seen.add(value);
  const inside = value instanceof Map || value instanceof Set ? [...value] : value;
  return Object.entries(inside).flatMap(([k, v]) => functions(v, `${path}.${k}`, seen));
}
test('The facts of a city are values, not functions', () => {
  assert.deepEqual(functions({ a: [{ b: () => 1 }], c: new Map([['d', () => 2]]) }, 'x'), ['x.a.0.b', 'x.c.0.1']);
  for (const { id, facts } of all) assert.deepEqual(functions({ ...facts }, id), []);
});

test('A city without drawings of its own can do without any', () => {
  const names = asked('scenery'); assert.ok(names.size > 15);
  for (const n of names) assert.ok(n in plain, `plainScenery.js lacks ${n}`);
});

test('The page of every city is complete and has its own address', () => {
  const html = read('index.html');
  for (const c of all) {
    const page = fill(html, c);
    assert.ok(!page.includes('{{')); assert.ok(page.includes(`<title>${c.site.title}</title>`)); assert.ok(page.includes(`<link rel="canonical" href="${c.site.url}">`));
    assert.ok(c.site.title.includes(c.facts.GAME), c.id);
  }
  for (const f of [c => c.site.url, c => c.facts.GAME, c => c.facts.STORE, c => outDir(c.id)]) assert.equal(new Set(all.map(f)).size, all.length);
  assert.throws(() => fill('{{nothing}}', all[0]), /nothing/);
});

test('Pages to read beside the game are in the sitemap, lead to each other, and the game leads to them', () => {
  const html = read('index.html');
  for (const c of all) {
    const files = reading(c), { url } = c.site, page = fill(html, c); if (!c.pages) { assert.deepEqual(files, {}); continue; }
    const paths = Object.values(c.pages).map(p => p.path); assert.ok(c.pages.en, c.id);
    assert.deepEqual([...files['sitemap.xml'].matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), ['', ...paths].map(p => url + p), c.id);
    assert.ok(files['robots.txt'].includes(`Sitemap: ${url}sitemap.xml`), c.id);
    for (const p of paths) {
      const text = files[p + '.html']; assert.ok(page.includes(`href="/${p}"`), `${c.id}: ${p}`);
      assert.ok(text.includes(`<link rel="canonical" href="${url}${p}">`), `${c.id}: ${p}`); assert.ok(!/undefined|\{\{/.test(text), `${c.id}: ${p}`);
      for (const o of paths) if (o !== p) assert.ok(text.includes(`href="/${o}"`), `${c.id}: ${p} to ${o}`);
      for (const n of text.match(/\d+ (guided|giri|rutas|rutes)/g)) assert.equal(parseInt(n), c.tours.length, `${c.id}: ${p} counts the tours wrong`);
    }
    for (const [lang, p] of Object.entries(c.pages)) if (lang !== 'en') assert.deepEqual(Object.keys(p.tours), c.tours.map(t => t.id), `${c.id}: ${lang}`);
    assert.deepEqual(mentions(Object.entries(files).map(([name, text]) => ({ name, text })), all.filter(o => o !== c)), []);
    assert.ok(JSON.parse(/<script type="application\/ld\+json">(.*)<\/script>/.exec(page)[1])['@graph'].every(d => d.url === url), c.id);
  }
});

test('Every city ships its own favicons and the page links them', () => {
  const html = read('index.html'), icons = ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'];
  for (const f of icons) {
    assert.ok(html.includes(`href="./${f}"`), `index.html lacks ./${f}`);
    assert.ok(OWN.includes(f), `tools/city.mjs OWN lacks ${f}`);
  }
  const svgs = new Set();
  for (const { id } of all) {
    const base = id === HOME ? 'public/' : `cities/${id}/public/`;
    for (const f of icons) assert.ok(existsSync(new URL(base + f, root)), `${id} lacks ${base + f}`);
    const svg = read(base + 'favicon.svg');
    assert.match(svg, /^<svg\b[^>]*viewBox="/, `${id}: invalid favicon.svg`);
    svgs.add(svg);
  }
  assert.equal(svgs.size, all.length, 'each city should have its own favicon');
});

test('A city with domains of its own is published at one of them', () => {
  for (const { id, site } of all) {
    const domains = site.domains ?? [];
    if (domains.length) { assert.ok(site.worker, `${id}: domains without a Worker`); assert.ok(domains.includes(new URL(site.url).host), `${id}: its address is not among its domains`); }
    else if (site.worker) assert.match(site.url, /\.workers\.dev\/$/, `${id}: an address nobody points at its Worker`);
  }
  const every = all.flatMap(c => c.site.domains ?? []); assert.equal(new Set(every).size, every.length);
});

test('The shared page names no city', () => {
  assert.ok(!/barcelona|simbarna/i.test(read('index.html')));
});

test('Without a choice it is Barcelona, and a wrong one stops the build', () => {
  assert.equal(chosen({}), 'barcelona'); assert.equal(outDir('barcelona'), 'dist');
  assert.throws(() => chosen({ CITY: '../secrets' }), /no city/);
});

test('A page that names another city is found out', () => {
  const other = { facts: { CITY: 'Atlantis', GAME: 'SimAtlantis' }, site: { url: 'https://ride-atlantis.example.dev/' } };
  const found = (name, text) => mentions([{ name, text }], [other]).length;
  assert.ok(found('index.html', '<a href="https://ride-atlantis.example.dev/">')); assert.ok(found('game.js', 'title="SimAtlantis"')); assert.ok(found('game.js', 'Bus Atlantis'));
  assert.ok(found('world/places.json', 'ride-atlantis.example.dev'));
  assert.equal(found('world/places.json', '["Carrer d’Atlantis",3,4]'), 0, 'a street may be called after a city');
  assert.equal(found('game.js', 'atlantisch'), 0);
  assert.equal(found('game.js', '`Europe/Atlantis`,`rne_r5_atlantis_main.m3u8`'), 0, 'time zones and streams are not mentions');
  assert.ok(found('index.html', '<a href="/atlantis">'), 'a link on the page is');
});

test('Only the note about the original game may name another city', () => {
  const other = { facts: { CITY: 'Atlantis', GAME: 'SimAtlantis' }, site: { url: 'https://ride-atlantis.example.dev/' } };
  const original = '<p>Made from <a href="https://simatlantis.example/">SimAtlantis</a>.</p>', found = text => mentions([{ name: 'index.html', text: withoutNote(text, { original }) }], [other]).length;
  assert.equal(found(`<h2>About</h2>${original}`), 0); assert.ok(found(`<h1>SimAtlantis</h1>${original}`)); assert.ok(found(original + original), 'once');
  assert.equal(all.find(c => c.id === 'barcelona').site.original, '');
});

test('Every city has words of its own for the torn posters on its walls', () => {
  for (const { id, facts } of all) { assert.equal(facts.WORDS.posters.length, 8, id); assert.equal(new Set(facts.WORDS.posters).size, 8, id); }
});

test('Every city letters all trades and places to eat', () => {
  const kinds = all.find(c => c.id === 'barcelona').facts.TRADES;
  for (const { id, facts } of all) {
    assert.equal(facts.DINING.length, 4, id);
    assert.deepEqual(facts.TRADES.map(t => t !== ''), kinds.map(t => t !== ''), `${id}: a sign where no trade is named, or none where one is`);
  }
});

test('Every other city with a Worker is published by GitHub', () => {
  const listed = /city: \[([^\]]*)\]/.exec(read('.github/workflows/cities.yml'))[1].split(',').map(s => s.trim());
  assert.deepEqual(listed, all.filter(c => c.id !== 'barcelona' && c.site.worker).map(c => c.id));
});

test('Every quarter of every city has houses to build', async () => {
  const { mix } = await import('../src/buildings/quarters.js');
  for (const { id, facts } of all) for (const [name] of JSON.parse(readFileSync(new URL('city.json', worldOf(id)))).hoods) assert.equal(mix(name, facts.QUARTERS).length, 3, `${id}: ${name}`);
  const here = all.find(c => c.id === 'barcelona').facts.QUARTERS;
  assert.deepEqual(mix('el Poblenou', here), ['mills', 'mixed', 'now']); assert.deepEqual(mix('Provençals del Poblenou', here), ['shed', 'now', 'now']); assert.deepEqual(mix('', here), ['low', 'mid', 'mid']);
});

test('Pictures a city shows instead of shared ones exist and stand on their own', async () => {
  const { ROOMS } = await import('../src/buildings/shopRooms.js'), parts = JSON.parse(read('src/buildings/parts.json'));
  for (const { id, facts: { INSIDE = {}, GLASS, FLAG, POLES } } of all) {
    const { WINDOWS = {}, DOORS = {} } = existsSync(new URL(`cities/${id}/windows.js`, root)) ? await import(`../cities/${id}/windows.js`) : {};
    for (const [from, to] of Object.entries(INSIDE)) { assert.ok(ROOMS[from] && to.length, id); for (const n of to) assert.ok(ROOMS[n] && !(n in INSIDE), `${id}: room ${n}`); }
    for (const [k, draw] of Object.entries(WINDOWS)) assert.ok('daowWgsDGARPU'.includes(k) && typeof draw === 'function', `${id}: ${k}`);
    for (const [k, draw] of Object.entries(DOORS)) assert.ok(/^doo/.test(k) && k in parts && typeof draw === 'function', `${id}: ${k}`);
    assert.ok(FLAG.stripes.length > 1, id); assert.ok(POLES.length === 3 && POLES.every(f => f.stripes.length), id);
    assert.deepEqual(Object.keys(GLASS), Object.keys(all[0].facts.GLASS), id); assert.equal(GLASS.menu.length, 5);
  }
});

test('Street furniture of a city stands on the ground and is light enough to be copied', async () => {
  for (const { id } of all) {
    if (!existsSync(new URL(`../cities/${id}/props.js`, import.meta.url))) continue;
    const { PROPS } = await import(`../cities/${id}/props.js`);
    for (const [name, make] of Object.entries(PROPS)) {
      if (name === 'bollards') assert.equal(make().length, 7, `${id}: one bollard for every kind`);
      if (name === 'men') { assert.equal(make.length, 2, id); continue; }
      if (name === 'waste') { assert.equal(make.length, 5, id); continue; }
      for (const g of /^(bin|topBin)$/.test(name) ? [0, 1, 2, 3, 4].map(k => make('#888888', k)) : name === 'binFar' ? ['side', 'top', 'bell'].map(make) : [make()].flat()) {
        g.computeBoundingBox(); if (name !== 'lampGlow') assert.ok(Math.abs(g.boundingBox.min.y) < .025 || name === 'bollards' && Math.abs(g.boundingBox.min.y + .1) < .001, `${id}: ${name} ${g.boundingBox.min.y}`);
        assert.ok(g.attributes.position.count / 3 < 1500, `${id}: ${name}`); for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), `${id}: ${name}`);
      }
    }
    if (PROPS.binFar) for (const [shape, near] of [['side', PROPS.bin], ['top', PROPS.topBin], ['bell', PROPS.bin]]) {
      const far = PROPS.binFar(shape); far.computeBoundingBox(); assert.ok(far.attributes.position.count / 3 < 70, `${id}: ${shape}`);
      for (const kind of shape === 'bell' ? [4] : [0, 1, 2, 3]) { const g = near('#888888', kind); g.computeBoundingBox(); assert.ok(g.boundingBox.containsBox(far.boundingBox), `${id}: the far ${shape} shows through ${kind}`); }
    }
    if (PROPS.lampFar) {
      const [near, far] = [PROPS.lamp(), PROPS.lampFar()]; for (const g of [near, far]) g.computeBoundingBox();
      assert.ok(far.attributes.position.count * 4 < near.attributes.position.count, `${id}: the far lamp is hardly lighter`);
      for (const k of ['min', 'max']) assert.ok(near.boundingBox[k].distanceTo(far.boundingBox[k]) < .06, `${id}: the far lamp has another outline`);
    }
  }
});

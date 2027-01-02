import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { changes, ensureMap, listing, nameOf, pack, state, summary, unreleased } from '../tools/maps.mjs';

/** A town with two published maps, and an empty place to fetch them to. */
function town(t) {
  const at = mkdtempSync(join(tmpdir(), 'maps-test-')); t.after(() => rmSync(at, { recursive: true, force: true }));
  const publish = (release, files) => {
    const from = join(at, release), archive = from + '.tar.gz'; mkdirSync(join(from, 'deep'), { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(from, name), text);
    pack(from, archive);
    return { named: { release, sha256: createHash('sha256').update(readFileSync(archive)).digest('hex') }, urls: [pathToFileURL(archive).href] };
  };
  const place = { folder: join(at, 'public/world/'), note: join(at, '.map.json') };
  const get = ({ named, urls }) => ensureMap('town', named, place, urls), read = f => readFileSync(join(place.folder, f), 'utf8');
  return { place, get, read, one: publish('one', { '0_0.json': '{}', 'deep/a.txt': 'a', 'old.json': '1' }), two: publish('two', { '0_0.json': '{"b":1}', 'deep/a.txt': 'a' }) };
}

test('a map is fetched once, and again when maps.json names another', t => {
  const { place, get, read, one, two } = town(t);
  assert.equal(state(place), 'missing');
  assert.equal(get(one), 'fetched'); assert.equal(read('deep/a.txt'), 'a');
  assert.equal(get(one), 'there');
  assert.equal(get(two), 'fetched'); assert.equal(read('0_0.json'), '{"b":1}');
  assert.ok(!existsSync(join(place.folder, 'old.json')), 'nothing of the last map is left');
});

test('a map with changes of one\'s own is never replaced', t => {
  const { place, get, read, one, two } = town(t); t.mock.method(console, 'warn', () => {});
  get(one); writeFileSync(join(place.folder, '0_0.json'), 'mine');
  assert.equal(get(two), 'own'); assert.equal(read('0_0.json'), 'mine');
  rmSync(place.note); assert.equal(get(two), 'own', 'nor one that came from elsewhere');
  rmSync(place.folder, { recursive: true }); assert.equal(get(two), 'fetched');
});

test('an archive with another checksum is refused and the old map stays', t => {
  const { place, get, read, one, two } = town(t);
  get(one);
  assert.throws(() => get({ ...two, named: { ...two.named, sha256: '0'.repeat(64) } }), /is not the map that maps.json names/);
  assert.equal(read('0_0.json'), '{}'); assert.equal(state(place), 'fetched');
  assert.ok(!existsSync(place.folder.replace(/\/$/, '.new')));
});

test('a map that has no release yet comes from the waiting room', t => {
  const { get, read, one, two } = town(t); t.mock.method(console, 'log', () => {});
  const nowhere = one.urls[0] + '.gone';
  assert.equal(get({ ...one, urls: [nowhere, ...one.urls] }), 'fetched'); assert.equal(read('deep/a.txt'), 'a');
  assert.throws(() => get({ ...two, urls: [nowhere, ...one.urls] }), /is not the map that maps.json names/, 'and is checked there too');
});

test('only maps without a release are released', () => {
  const list = { roma: { release: 'map-roma-2' }, milan: { release: 'map-milan-1' } };
  assert.deepEqual(unreleased(list, ['map-roma-1', 'map-milan-1', '2027.01.02.1218']), [['roma', { release: 'map-roma-2' }]]);
});

test('a city that maps.json does not name keeps its map in git', () => assert.equal(ensureMap('town', undefined), 'in git'));

test('what a new map changes is said in a few lines', t => {
  const { get, place, one, two } = town(t);
  get(one); const before = listing(place.folder); get(two); const after = listing(place.folder);
  assert.deepEqual(changes(before, after), { added: [], gone: ['old.json'], changed: ['0_0.json'] });
  assert.match(summary(before, after), /1 files changed, 1 of them with squares\n- 0 files new.*\n- 1 files gone, 0 .*\n- Not squares or pictures: old\.json$/);
  assert.equal(summary({}, after), '2 files, 0 MB.');
});

test('maps of one day are told apart by the time in their names', () => {
  assert.equal(nameOf('roma', Date.parse('2027-01-02T11:18:05Z')), 'map-roma-2027.01.02.1218');
  assert.equal(nameOf('roma', Date.parse('2027-07-02T22:05:00Z')), 'map-roma-2027.07.03.0005');
});

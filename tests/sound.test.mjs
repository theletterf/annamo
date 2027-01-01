import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { Samples, bearing, file } from '../src/sound/samples.js';
import { motorClips, nearest } from '../src/sound/motorClips.js';
import { Cheering } from '../src/sound/cheering.js';
import { bell, horn, thunder } from '../src/sound/soundCalls.js';

// Just enough of a sound card: it keeps every player of a recording.
function card() {
  const played = [], param = () => new Proxy({ value: 0 }, { get: (o, k) => k in o ? o[k] : () => {} });
  const node = () => { const o = { connect: to => to, start() {}, stop() { o.stopped = true; } }; for (const p of ['Q', 'gain', 'frequency', 'pan', 'playbackRate']) o[p] = param(); return o; };
  const c = { currentTime: 0, destination: {}, decodeAudioData: () => Promise.resolve({ duration: 2, getChannelData: () => [.1] }) };
  for (const k of ['BiquadFilter', 'Gain', 'StereoPanner', 'DynamicsCompressor']) c['create' + k] = node;
  c.createBufferSource = () => { const s = node(); played.push(s); return s; };
  return { c, played };
}
const fetched = t => { const urls = []; t.mock.method(globalThis, 'fetch', async url => { urls.push(url); return { ok: true, arrayBuffer() {} }; }); return urls; };
const settle = () => new Promise(resolve => setImmediate(resolve));

test('Something to the right of the rider is heard on the right, whichever way the rider looks', () => {
  assert.ok(bearing({ x: 5, z: 0 }, { x: 0, z: 0, yaw: 0 }).side > .99);
  assert.ok(bearing({ x: 5, z: 0 }, { x: 0, z: 0, yaw: Math.PI }).side < -.99);
  assert.equal(bearing({ x: 3, z: 4 }, { x: 0, z: 0, yaw: 0 }).d, 5);
});

test('No new sound begins while it is silent', async t => {
  fetched(t);
  const { c, played } = card(); let silent = true; const s = new Samples(c, 1, () => silent);
  bell(s); thunder(s, 2); await settle(); assert.equal(played.length, 0);
  silent = false; bell(s); await settle(); assert.equal(played.length, 1);
});

test('A loop is fetched only when it is first to be heard', async t => {
  const urls = fetched(t), { c, played } = card(), s = new Samples(c, 1, () => false), rain = s.loop('rain-loop', s.out);
  rain.set(0); await settle(); assert.deepEqual(urls, []);
  rain.set(.2); rain.set(.2); await settle(); assert.deepEqual(urls, ['./sfx/rain-loop.mp3']); assert.equal(played.length, 1);
});

test('A crowd is heard from where its people stand, and never the same piece twice', async t => {
  const urls = fetched(t), { c, played } = card(), starts = [], make = c.createBufferSource;
  c.createBufferSource = () => { const s = make(); s.start = (...a) => starts.push(a); return s; };
  const s = new Samples(c, 1, () => false), crowd = new Cheering(s), me = { x: 0, z: 0, yaw: 0 }, people = Array.from({ length: 30 }, (_, i) => ({ x: 4, z: i, d: Math.hypot(4, i), seed: i / 30 }));
  await settle();
  assert.deepEqual(urls.sort(), ['./sfx/claps.mp3', './sfx/crowd.mp3']);
  for (; c.currentTime < 20; c.currentTime += .05) crowd.step(people, [], me);
  assert.ok(starts.length > 15 && starts.length < 60, `${starts.length}`);
  assert.equal(new Set(starts.map(a => a[1])).size, starts.length);
  for (const [, from, length] of starts) assert.ok(Math.floor(from / 4.8) === Math.floor((from + length) / 4.8), 'within one recording');
  played.length = 0;
  crowd.step([], [{ x: 0, z: .01, d: .01, seed: .4 }, { x: 0, z: 90, d: 90, seed: .4 }], me);
  assert.equal(played.length, 1, 'a clap next to one, and none from far away');
});

test('A car keeps its own horn', () => {
  const s = new Samples(card().c, 1, () => true), loud = { ...s, silent: () => false, from: () => ({ d: 9 }), shot() {} };
  const me = { x: 0, z: 0, yaw: 0 }, car = { x: 9, z: 0, k: 'car' };
  horn(loud, car, me); const { voice } = car; assert.ok(voice >= .9 && voice <= 1.12); horn(loud, car, me, 'angry'); assert.equal(car.voice, voice);
});

test('The six nearest engines are heard, and one stops when its car has gone', async t => {
  fetched(t);
  const { c, played } = card(), tick = motorClips(c, {}), me = { x: 0, z: 0, yaw: 0, v: 0 };
  const cars = Array.from({ length: 9 }, (_, i) => ({ x: 40 - i * 4, z: 0, yaw: 0, v: 5, k: 'car' })), near = nearest([...cars, { x: 80, z: 0 }], me);
  assert.deepEqual(near.map(o => o.x), [8, 12, 16, 20, 24, 28]);
  tick(me, near, true); await settle(); tick(me, near, true); assert.equal(played.length, 6);
  tick(me, near.slice(1), true); assert.equal(played.filter(p => p.stopped).length, 1);
});

test('An ambulance on call has its siren on top of its engine', async t => {
  const urls = fetched(t), { c, played } = card(), tick = motorClips(c, {}), me = { x: 0, z: 0, yaw: 0, v: 0 };
  const near = [{ x: 9, z: 0, yaw: 0, v: 8, k: 'car', responding: true }];
  tick(me, near, true); await settle(); tick(me, near, true);
  assert.equal(played.length, 2); assert.ok(urls.includes('./sfx/ambulance.mp3'));
});

test('Every recording the code asks for is there and has its source written down', () => {
  const sources = readFileSync('docs/sounds.md', 'utf8'), shipped = readdirSync('public/sfx');
  for (const name of shipped) assert.ok(sources.includes('`' + name + '`'), name + ' has no source in docs/sounds.md');
  for (const source of ['sound.js', 'soundCalls.js', 'motorClips.js', 'cheering.js']) {
    const code = readFileSync('src/sound/' + source, 'utf8');
    for (const [, name] of code.matchAll(/(?:shot|load)\('([\w-]+)'/g)) assert.ok(existsSync('public/' + file(name).slice(2)), name);
  }
  for (const loop of [...readFileSync('src/sound/sound.js', 'utf8').matchAll(/\['(\w+)', [\d.]+, '(?:out|street)'\]/g)]) assert.ok(shipped.includes(loop[1] + '-loop.mp3'), loop[1]);
});

test('Vortex layers run once, pivot on speed changes and stop on exit', async t => {
  const urls = fetched(t), { c, played } = card(), tick = motorClips(c, {});
  const me = { travel: 'vortex', v: 0, vy: 0, h: 4 };
  const update = () => tick(me, [], true);
  update(); await settle(); update(); update();
  assert.equal(urls.length, 7);
  for (const url of urls) assert.ok(existsSync('public/' + url));
  assert.equal(played.filter(p => p.loop).length, 3);
  assert.equal(played.length, 5);
  me.v = 65; update(); update();
  assert.equal(played.length, 6);
  me.v = 0; me.h = 1.2; update(); update();
  assert.equal(played.length, 8);
  me.travel = 'foot'; update();
  assert.ok(played.every(p => p.stopped));
});

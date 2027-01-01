import { vortexClips } from '../src/sound/vortex.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { streetClips } from '../src/sound/streetClips.js';

test('speech follows the walker, fades and stops when disabled', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return { ok: true, arrayBuffer() {} };
  });
  const param = () => ({ setTargetAtTime(v) { this.value = v; } });
  let stopped = false;
  const gain = param(), pan = param();
  const node = { connect(n) { return n; }, gain, pan, start() {}, stop() { stopped = true; } };
  const ctx = { currentTime: 3, createGain: () => node, createStereoPanner: () => node,
    createBufferSource: () => node, decodeAudioData: () => ({ getChannelData: () => [.1] }) };
  const tick = streetClips(ctx, {});
  const me = { x: 0, z: 0, yaw: 0, v: 6 };
  const person = { jump: { age: .1 }, ...me, x: -1, r: true };
  const step = enabled => tick(enabled, me, [person], {}, 12);
  step(false);
  assert.equal(calls.length, 0);
  step(true);
  await new Promise(resolve => setImmediate(resolve));
  step(true);
  assert.match(calls[0], /(warn|alert|bcn)-/);
  assert.ok(pan.value < 0);
  const close = gain.value;
  person.x = 8;
  step(true);
  assert.ok(pan.value > 0 && gain.value < close);
  // From the air the talk fades, and from 15 metres up there is none.
  person.x = -1;
  const up = height => tick(true, me, [person], {}, 12, false, [], height);
  up(0);
  const below = gain.value;
  up(12.5);
  assert.equal(gain.value, below / 2);
  up(20);
  assert.equal(gain.value, 0);
  step(false);
  assert.ok(stopped);
  assert.equal(calls.length, 1);
});

test('nobody starts talking to ears high above the street', t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', url => { calls.push(url); return new Promise(() => {}); });
  const tick = streetClips({ currentTime: 30 }, {});
  const person = { x: 1, z: 0, yaw: 0, r: true, jump: { age: .1 } };
  tick(true, { x: 0, z: 0, yaw: 0 }, [person], { trees: 0 }, 12, false, [], 40);
  assert.ok(!calls.some(url => !url.includes('/fx-')));
});

import { lines, sayings, surroundings, undead } from '../src/sound/streetClips.js';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { cities } from '../tools/city.mjs';

test('speech and effects cover the complete shipped script', () => {
  const effects = new Set(['fx-snow','fx-horn','fx-beep','fx-tram','fx-cricket']);
  for (const at of [{ sea: 1 }, { park: 1 }, { trees: 1, cafe: { x: 0, z: 0 } }]) {
    for (const k of surroundings(at, 12, { x: 0, z: 0 }).effects) effects.add('fx-' + k);
  }
  const clips = [...Object.values(lines).flat(), ...Object.values(undead).flat(), ...motors.map(k => 'motor-' + k), ...vortexClips.map(k => 'vortex-' + k), ...effects].sort();
  assert.equal(clips.length, 212);
  assert.deepEqual(clips, Object.keys(JSON.parse(readFileSync('tools/assets/street-audio.json'))).sort());
  assert.deepEqual(clips.map(k => k + '.mp3'), readdirSync('public/audio').sort());
});

test('a city with lines of its own has a recording of every one', async () => {
  for (const id of cities()) {
    const home = new URL(`../cities/${id}/`, import.meta.url), script = new URL('voices.json', home);
    if (!existsSync(script)) continue;
    const { voices, lines: own } = JSON.parse(readFileSync(script)), { VOICES } = await import(new URL('facts.js', home));
    assert.ok(voices.length);
    const heard = Object.values(sayings(VOICES)).flat(), audio = readdirSync(new URL('public/audio/', home));
    assert.deepEqual(heard.filter(n => !n.startsWith('en-')).sort(), Object.keys(own).sort());
    for (const n of Object.keys(own)) assert.ok(audio.includes(n + '.mp3'), `${id}: ${n} is not recorded`);
  }
});

test('local topics depend on the street and speaker proximity', () => {
  const at = { cafe: { x: 1, z: 0 }, sea: .8 };
  assert.equal(surroundings(at, 12, { x: 2, z: 0 }).topic, 'terrace');
  assert.equal(surroundings(at, 12, { x: 12, z: 0 }).topic, 'coast');
  assert.equal(surroundings({ park: 1 }, 12).topic, 'park');
  assert.ok(!surroundings({ park: 1 }, 2).effects.includes('boules'));
});

import { motors } from '../src/sound/motorClips.js';
import { dodge } from '../src/traffic/spacing.js';

test('jump away from an approaching rider, avoid walls and return to route', () => {
  const me = { x: 0, z: 0, v: 9, yaw: 0 };
  const q = { x: 0, z: -5, yaw: 0, ph: 0 };
  const advance = () => dodge(q,me,.06,{ raised: () => true },{ out: p => p.x > 0 });
  assert.equal(advance(), 0); // load before leaving the pavement
  advance();
  advance();
  assert.ok(advance() > .15);
  assert.ok(q.x < 0);
  me.z = -12;
  for (let i=0;i<31;i++) advance();
  assert.equal(q.jump, null);
  assert.ok(Math.abs(q.x) < .1);
  assert.equal(advance(), undefined);
  me.z = 0;
  me.x = 3;
  assert.equal(advance(), undefined);
});

test('zombies use distant groans and close growls without human voices', t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', url => { calls.push(url); return new Promise(() => {}); });
  const ctx = { currentTime: 8 };
  const tick = streetClips(ctx, {});
  const p = { r: true, hunt: true, x: 9, z: 0, yaw: 0 };
  const step = enabled => tick(enabled, {x:0,z:0}, [p], {}, 12, true);
  step(true);
  step(false);
  p.x = 2;
  ctx.currentTime += 8;
  step(true);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /zombie-[1-4]/);
  assert.match(calls[1], /zombie-[5-8]/);
});

import { motorClips } from '../src/sound/motorClips.js';

test('traffic shares decoded loops and fades out while the rider keeps moving', async t => {
  const calls = [], stops = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return { ok: true, arrayBuffer() {} };
  });
  const param = { setTargetAtTime() {} };
  const ctx = { currentTime: 0, decodeAudioData: () => ({ getChannelData: () => [.1], duration: 6 }),
    createBufferSource: () => ({ connect(n) { return n; }, playbackRate: param, start() {}, stop() { stops.push(this); } }),
    createGain: () => ({ gain: {...param}, connect(n) { return n; } }),
    createStereoPanner: () => ({ pan: param, connect() {} }) };
  const tick = motorClips(ctx, {});
  const me = { x: 0, z: 0, v: 5, yaw: 0, travel: 'scooter' };
  const cars = [1,2].map(x => ({ x, z: 0, v: 4, k: 'car' }));
  tick(me, cars, true);
  await new Promise(resolve => setImmediate(resolve));
  tick(me, cars, true);
  assert.equal(calls.length, 2);
  tick(me, [], true);
  assert.equal(stops.length, 2);
  tick(me, [], false);
  assert.equal(stops.length, 3);
});

test('bike changes from chain to freehub on release and stops at rest', async t => {
  const calls = [], stops = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(url);
    return {ok:true, arrayBuffer(){}};
  });
  const param = {setTargetAtTime(){}};
  const ctx = { currentTime: 0, decodeAudioData: () => ({ getChannelData: () => [.1], duration: 5 }),
    createBufferSource: () => ({connect(n){return n;}, playbackRate:param, start(){}, stop(){stops.push(this);}}),
    createGain: () => ({gain:{...param}, connect(n){return n;}}),
    createStereoPanner: () => ({pan:param, connect(){}}) };
  const tick=motorClips(ctx,{}), me={travel:'bike',v:6,pedaling:true};
  const step=async()=>{
    tick(me,[],true);
    await new Promise(resolve=>setImmediate(resolve));
    tick(me,[],true);
  };
  await step();
  me.pedaling=false;
  await step();
  assert.equal(stops.length,1);
  me.v=0;
  await step();
  assert.equal(stops.length,2);
  assert.deepEqual(calls,['./audio/motor-pedal.mp3','./audio/motor-coast.mp3']);
});

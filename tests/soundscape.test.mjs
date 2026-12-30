import test from 'node:test';
import assert from 'node:assert/strict';
import { RHYTHMS, SOUNDSCAPE } from '../cities/barcelona/facts.js';
import { rhythms } from '../src/shared/rhythms.js';
import { cutoff, occlusion, soundscape, transmission } from '../src/sound/acoustics.js';
import { aircraftAudio, flightSound, jetNoise, overflight } from '../src/sound/aircraft.js';
import { surroundings } from '../src/sound/streetClips.js';

test('city beds distinguish a quiet hillside from a traffic corridor', () => {
  const rhythm = rhythms(RHYTHMS, 'weekday', 15);
  const levels = (x, z) => soundscape(SOUNDSCAPE.districts, rhythm.at(x, z));
  assert.ok(levels(-4882, -4044).road < levels(350, -1310).road);
  assert.ok(levels(-4882, -4044).nature > levels(350, -1310).nature);
  assert.deepEqual(soundscape(undefined, undefined), { road: 1, cafe: 1, nature: 1 });
  const hour = 10, active = { activity: rhythm.at(17, 2), shutter: { x: 0, z: 0 } };
  assert.ok(surroundings(active, hour).effects.includes('shutter'));
  assert.ok(!surroundings({ ...active, shutter: null }, hour).effects.includes('shutter'));
});

test('walls muffle sound with at most one ray per source per hearing update', () => {
  const listener = { x: 0, z: 0, y: 1 };
  let walls = 0, rays = 0;
  const ray = (...args) => { rays++; assert.deepEqual(args, [0, 0, 10, 0, 2.4, true]); return walls ? .3 : 1; };
  const hearing = occlusion(ray, listener), source = { x: 10, z: 0 };
  assert.equal(hearing.at(source), 1);
  assert.equal(hearing.at(source), 1);
  assert.equal(rays, 1);
  walls = 1;
  hearing.refresh();
  assert.equal(hearing.at(source), .32);
  assert.ok(cutoff(.32) < cutoff(1));
  assert.equal(transmission(ray, { ...listener, h: 12 }, source), 1);
  assert.equal(rays, 2);
});

test('distant passes pan, fade, and change pitch without assets', () => {
  const paths = SOUNDSCAPE.aircraft;
  assert.equal(overflight(paths, 0, 12), undefined);
  const at = overflight(paths, 42, 12), later = overflight(paths, 56, 12);
  assert.ok(at.y < later.y);
  const me = { x: at.x + 1500, z: at.z, yaw: 0, y: 0 };
  const one = flightSound(at, me), other = flightSound(at, { ...me, yaw: Math.PI });
  assert.equal(one.pan, -other.pan);
  assert.ok(one.speed > 1);
  assert.ok(flightSound(at, { ...me, x: at.x - 1500 }).speed < 1);
  assert.ok(one.gain < flightSound(at, { ...me, x: at.x }).gain);
  const noise = jetNoise(new Float32Array(4000));
  assert.deepEqual(noise, jetNoise(new Float32Array(4000)));
  assert.ok(noise.some(n => n > .25) && noise.some(n => n < -.25));
  assert.ok(Math.abs(noise[0] - noise.at(-1)) < .19);
});

test('aircraft starts one source and stops it when street audio is disabled', () => {
  let voices = 0, stop = 0;
  const param = () => ({ setTargetAtTime() {} });
  const node = () => ({ gain: param(), frequency: param(), pan: param(), playbackRate: param(), connect: x => x, start() {}, stop() { stop++; } });
  const ctx = { currentTime: 0, createGain: node, createStereoPanner: node, createBiquadFilter: node,
    createBufferSource: () => { voices++; return node(); }, createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const tick = aircraftAudio(ctx, {}), flight = overflight(SOUNDSCAPE.aircraft, 42, 12), me = { x: -3400, z: 500, yaw: 0 };
  tick(flight, me, false);
  assert.equal(voices, 0);
  tick(flight, me, true);
  tick(flight, me, true);
  assert.equal(voices, 1);
  tick(flight, me, false);
  assert.equal(stop, 1);
});

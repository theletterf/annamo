import test from 'node:test';
import assert from 'node:assert/strict';
import { Weather, wet } from '../src/sky/weather.js';
import { drawShelter } from '../src/street/roadFields.js';
import { moonDirection } from '../src/sky/skyMath.js';
import { seaProximity, parkProximity, masterGain } from '../src/sound/ambience.js';

test('Weather produces bounded wind gusts, distant lightning flashes, and delayed thunder during rain', () => {
  const w = new Weather();
  w.set(false, true);
  w.step(.5);
  assert.equal(w.gust, 0);
  assert.equal(w.flash, 0);
  assert.equal(w.consumeThunder(), 0);

  w.set(true, true);
  let maxGust = 0, minGust = 1, maxFlash = 0, thunders = 0;
  for (let i = 0; i < 60 * 40; i++) {
    w.step(1 / 60);
    if (w.gust > maxGust) maxGust = w.gust;
    if (w.gust < minGust) minGust = w.gust;
    if (w.flash > maxFlash) maxFlash = w.flash;
    if (w.consumeThunder() > 0) thunders++;
  }
  assert.ok(maxGust > minGust + .2, `expected gust variation, got ${minGust}..${maxGust}`);
  assert.ok(maxGust <= 1 && minGust >= 0);
  assert.ok(maxFlash > .4 && maxFlash <= 1, `expected distant flash during 40s storm, got ${maxFlash}`);
  assert.ok(thunders >= 1, `expected delayed thunder rumble after flash, got ${thunders}`);
  assert.equal(wet.uGust.value, w.gust);
});

test('drawShelter produces dry canopy circles under trees and roofs under bus shelters', () => {
  const size = 256;
  const field = drawShelter([[100, 100, 0]], [[200, 200, 0, 1]], 'p', 123, size);
  const at = (x, z) => field[Math.floor(z * size / 400) * size + Math.floor(x * size / 400)] / 255;
  assert.ok(at(100, 100) > .8, 'center under plane tree should be strongly sheltered');
  assert.ok(at(102.5, 100) < at(100, 100), 'canopy rim should taper off');
  assert.equal(at(120, 100), 0, 'open pavement away from trees stays unsheltered');
  assert.ok(at(200, 200) > .85, 'center under bus shelter should be dry');
  assert.equal(at(210, 200), 0, 'open ground outside bus shelter stays unsheltered');
});

test('moonDirection yields unit vectors arching above the skyline at night', () => {
  for (const h of [21, 23, 1, 3]) {
    const [x, y, z] = moonDirection(h);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-6);
    assert.ok(y > .25, `expected visible moon at ${h}:00, got y=${y}`);
  }
});

test('Barcelona ambience proximity distinguishes coast, parks/hills, and tab-blur ducking', () => {
  assert.ok(seaProximity(2635, 338) > .85, 'Barceloneta beach should have strong surf');
  assert.ok(seaProximity(3135, -551) > .8, 'Port Olímpic should have strong surf');
  assert.equal(seaProximity(0, 0), 0, 'Eixample inland should have zero surf');

  assert.ok(parkProximity(2091, -695, 5, 0) > .9, 'Parc de la Ciutadella should have strong park ambience');
  assert.ok(parkProximity(-690, -3608, 110, 0) > .9, 'Park Güell should have strong park/hill ambience');
  assert.ok(parkProximity(0, 0, 15, 0) === 0, 'treeless inland flat street has no park ambience');

  assert.equal(masterGain({ on: true, hidden: false, blurred: false }), .8);
  assert.equal(masterGain({ on: true, hidden: false, blurred: true }), .2);
  assert.equal(masterGain({ on: true, hidden: true, blurred: false }), 0);
  assert.equal(masterGain({ on: false, hidden: false, blurred: false }), 0);
  assert.equal(masterGain({ on: true, map: true, hidden: false, blurred: false }), 0);
});

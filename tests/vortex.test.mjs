import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { makeVortex } from '../src/player/vortex.js';

test('Vortex geometry stays finite as the rotors tilt and the gear folds', () => {
  const jet = makeVortex();
  for (const speed of [0, 150, 250]) {
    jet.pose({x:0, y:0, z:0, pitch:0, yaw:0, lean:0, h:speed ? 5 : 1.2, v:speed/3.6}, 1/60);
    const bounds = new Box3().setFromObject(jet, true);
    assert.ok(bounds.min.x < -3.5 && bounds.max.x > 3.5);
    assert.ok(bounds.min.z < -4 && bounds.max.z > 3.5);
    assert.ok(bounds.min.y < -1 && bounds.max.y > 1.4);
  }
});

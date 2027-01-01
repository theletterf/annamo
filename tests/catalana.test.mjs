import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECE } from '../cities/barcelona/drawings/catalanaPlan.js';
const at = (u, v) => [5036.53 - .72112 * u + .69276 * v, -4603.62 + .69276 * u + .72112 * v];
test('The terraces on the square of la Catalana are walled, and nothing grows on them or is missing in between', () => {
  assert.equal(PIECE.walls.length, 6);
  for (const v of [1.3, 49.6]) assert.ok(PIECE.taken(...at(30, v)));
  for (const v of [6, 25, 45]) assert.ok(!PIECE.taken(...at(30, v)));
  for (const [a, b, c, d] of PIECE.walls) for (const [x, z] of [[a, b], [c, d]]) assert.ok(Math.hypot(x - 5036.53, z + 4603.62) < 90);
});

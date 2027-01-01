import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchPicture } from '../src/render/lostPicture.js';

/** A page and its canvas, and what was asked of the game. */
function watched(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const canvas = new EventTarget(), page = Object.assign(new EventTarget(), { visibilityState: 'visible' }), said = [];
  watchPicture(canvas, { lost: () => said.push('lost'), back: () => said.push('back'), gone: () => said.push('gone') }, page);
  return { said, tell: name => canvas.dispatchEvent(new Event('webglcontext' + name)), see(state) { page.visibilityState = state; page.dispatchEvent(new Event('visibilitychange')); }, later: ms => t.mock.timers.tick(ms) };
}
test('a picture that comes back starts the game anew', t => {
  const { said, tell, later } = watched(t);
  tell('lost'); later(1000); tell('restored'); later(20000);
  assert.deepEqual(said, ['lost', 'back']);
});
test('a picture that stays away is told of', t => {
  const { said, tell, later } = watched(t);
  tell('lost'); later(20000);
  assert.deepEqual(said, ['lost', 'gone']);
});
test('a page out of sight may wait for its picture until one returns', t => {
  const { said, tell, see, later } = watched(t);
  see('hidden'); tell('lost'); later(60000);
  assert.deepEqual(said, ['lost']);
  see('visible'); later(1000); tell('restored'); later(20000);
  assert.deepEqual(said, ['lost', 'back']);
});

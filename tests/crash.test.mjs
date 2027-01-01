import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeReporter } from '../src/shared/crash.js';
import worker, { read } from '../worker/report.js';

/** As much of a window as the reporter touches. */
function fakePage(kept = new Map()) {
  const sent = [], heard = {};
  const listen = (type, f) => { heard[type] = f; };
  return {
    sent, heard, kept,
    navigator: { sendBeacon: (url, body) => sent.push(JSON.parse(body)) },
    localStorage: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) },
    document: { visibilityState: 'visible', addEventListener: listen },
    addEventListener: listen,
    setInterval() {}
  };
}

test('says each fault once, at most five a visit, with the place only roughly', () => {
  const page = fakePage(), crash = makeReporter('/report', page, 'v1');
  crash.ride(() => ({ quality: 'Mobile', mode: 'ride', x: 1234, z: -567 }));
  crash.drawsWith('Some card');
  const error = new Error('broke');
  page.heard.error({ error });
  page.heard.error({ error });
  page.heard.error({ error, filename: 'chrome-extension://x/y.js' });
  page.heard.unhandledrejection({ reason: { name: 'NotAllowedError' } });
  assert.equal(page.sent.length, 1);
  assert.deepEqual([page.sent[0].kind, page.sent[0].x, page.sent[0].z, page.sent[0].version, page.sent[0].card], ['error', 1200, -600, 'v1', 'Some card']);
  for (let i = 0; i < 10; i++) crash.report('error', new Error('other ' + i));
  assert.equal(page.sent.length, 5);
});

test('what the browser and its extensions put into the page is not reported, the game\'s own errors are', () => {
  const page = fakePage(); makeReporter('/report', page, 'v1');
  const broke = (message, stack) => Object.assign(new Error(message), { stack });
  page.heard.unhandledrejection({ reason: broke('Safari extension', '@webkit-masked-url://hidden/:12:34\nasync*init@webkit-masked-url://hidden/:5:6') });
  page.heard.unhandledrejection({ reason: broke('Chrome extension', 'Error: x\n    at f (chrome-extension://abc/content.js:1:2)') });
  page.heard.error({ error: broke('Brave', 'global code@https://game.example/:1:20') });
  assert.equal(page.sent.length, 0);
  page.heard.error({ error: broke('Safari', 'f@https://game.example/assets/game-1.js:2:3\nglobal code@https://game.example/:1:1') });
  page.heard.error({ error: broke('Chrome', 'Error: x\n    at f (https://game.example/assets/game-1.js:2:3)') });
  page.heard.unhandledrejection({ reason: broke('wrapped', 'fetch@webkit-masked-url://hidden/:1:1\nload@https://game.example/assets/game-1.js:2:3') });
  page.heard.unhandledrejection({ reason: broke('no place', '') });
  page.heard.unhandledrejection({ reason: 'only words' });
  assert.deepEqual(page.sent.map(r => r.message), ['Safari', 'Chrome', 'wrapped', 'no place', 'only words']);
});

test('a ride that was cut off is told of at the next visit, one that was left or hidden is not', () => {
  const kept = new Map(), first = fakePage(kept);
  makeReporter('/report', first, 'v1').ride(() => ({ mode: 'ride' }));
  const next = fakePage(kept);
  makeReporter('/report', next, 'v2');
  assert.deepEqual([next.sent[0].kind, next.sent[0].version], ['ride cut off', 'v1']);

  for (const leave of [p => p.heard.pagehide(), p => { p.document.visibilityState = 'hidden'; p.heard.visibilitychange(); }]) {
    const page = fakePage(kept);
    makeReporter('/report', page, 'v1').ride(() => ({}));
    leave(page);
    const after = fakePage(kept);
    makeReporter('/report', after, 'v1');
    assert.equal(after.sent.length, 0);
  }
});

test('without an address nothing is heard or kept', () => {
  const page = fakePage(), crash = makeReporter('', page, 'v1');
  crash.ride(() => ({}));
  crash.report('error', new Error('x'));
  assert.deepEqual([page.sent.length, page.kept.size, Object.keys(page.heard).length], [0, 0, 0]);
});

test('the server writes what the game and the browser send as errors', async t => {
  const written = t.mock.method(console, 'error', () => {});
  const post = (body, headers) => worker.fetch(new Request('https://game.example/report', { method: 'POST', body, headers }));
  assert.equal((await post(JSON.stringify({ kind: 'error', message: 'broke', stack: 'Error: broke\n    at f (game.js:1:2)' }))).status, 204);
  assert.equal(written.mock.calls[0].arguments[0].stack, 'Game error: broke\n    at f (game.js:1:2)');
  assert.equal(read([{ type: 'deprecation' }, { type: 'crash', body: { reason: 'oom' } }])[0][0].message, 'the browser says the tab died (oom)');
  assert.equal(written.mock.calls[0].arguments[1].what, 'broke');
  const ours = agent => read({ kind: 'start failed', message: 'missing sky_day' }, agent).length;
  assert.equal(ours('Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)'), 0);
  assert.equal(ours('Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) Chrome/156.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), 0);
  assert.equal(ours('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'), 1);
  assert.equal(ours('Mozilla/5.0 (Linux; Android 12; CUBOT X50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36'), 1);
  assert.equal(ours(null), 1);
  assert.equal((await post('{', {})).status, 400);
  assert.equal((await post('x'.repeat(20000))).status, 413);
  assert.equal((await post('{}', { Origin: 'https://elsewhere.example' })).status, 403);
  assert.equal((await worker.fetch(new Request('https://game.example/nothing'))).status, 404);
  assert.equal(written.mock.callCount(), 1);
});

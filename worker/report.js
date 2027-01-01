/* The only code that runs on the server, for a city with `reports` in its site.js: it takes what the game sends when it breaks
   (src/shared/crash.js) and what Chrome and Edge send when a whole tab dies, and writes each as an error. Cloudflare's Workers
   Issues groups those by itself. Nothing is stored anywhere else. */
const MOST = 16384;
/** Search engines open the page too, without everything it needs, and give up half way. That is not the game breaking. */
const CRAWLER = /compatible;[^)]*(bot|crawl|spider|slurp)|\+https?:/i; // not just "bot": there are phones called Cubot
const text = (v, n) => String(v ?? '').slice(0, n);

/** An error under the name, message and stack that came from the browser, so that Issues puts alike ones together. */
function asError(kind, message, stack) {
  const e = new Error(text(message, 500) || 'no message');
  e.name = 'Game ' + text(kind, 40);
  e.stack = `${e.name}: ${e.message}\n` + text(stack, 4000).split('\n').filter(l => /:\d+:\d+/.test(l)).join('\n');
  return e;
}

/** What one request says, as [error, details] pairs. */
export function read(body, agent) {
  if (CRAWLER.test(agent)) return [];
  // The Reporting API of the browser sends a list; only its crashes are of interest.
  if (Array.isArray(body)) return body.filter(r => r?.type === 'crash').slice(0, 5)
    .map(r => [asError('tab crash', `the browser says the tab died (${text(r.body?.reason, 40) || 'no reason'})`), { browser: text(r.user_agent || agent, 300) }]);
  if (!body?.kind) return [];
  const { version, card, quality, mode, x, z, after } = body;
  return [[asError(body.kind, body.message, body.stack), {
    // Cloudflare shows only the lines of the stack once there are any.
    what: text(body.message, 500), version: text(version, 60), card: text(card, 120), quality: text(quality, 20), mode: text(mode, 20), x: Number(x) || 0, z: Number(z) || 0, after: Number(after) || 0, browser: text(agent, 300)
  }]];
}

export default {
  async fetch(request) {
    const { pathname, origin } = new URL(request.url);
    if (pathname !== '/report') return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    const from = request.headers.get('Origin');
    if (from && from !== origin) return new Response(null, { status: 403 });
    if (+request.headers.get('Content-Length') > MOST) return new Response(null, { status: 413 });
    const raw = await request.text();
    if (raw.length > MOST) return new Response(null, { status: 413 });
    let body;
    try { body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
    for (const [error, details] of read(body, request.headers.get('User-Agent'))) console.error(error, details);
    return new Response(null, { status: 204 });
  }
};

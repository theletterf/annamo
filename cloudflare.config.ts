import { defineConfig } from 'cf/config';
import { chosen, load } from './tools/city.mjs';
import * as entrypoint from './worker/report.js' with { type: 'cf-worker' };

/* The Worker that publishes the chosen city: its built page, and the little code of worker/report.js. `cf` builds both
   itself, with Cloudflare's Vite plugin (tools/city.mjs), so every city is published the same way:
     CITY=<city> npx cf deploy             from main
     CITY=<city> npx cf previews deploy    from other branches
   See "More than one city" in the README. */
export default defineConfig(async () => {
  const { id, site } = await load(chosen());
  if (!site.worker) throw new Error(`${id} has no Worker: cities/${id}/site.js does not name one.`);
  // With a domain of its own the game has no second address at workers.dev, unless site.js keeps the old one (`workersDev`).
  // Only its previews do. The domains are not handed over: they were attached once in the Cloudflare account and stay, and
  // setting them would take a stronger token.
  const address = site.domains?.length ? { workersDev: !!site.workersDev, previewUrls: true } : {};
  // Workers Issues groups what worker/report.js writes. No log of each request: nobody needs to know who came.
  const observability = { issues: { enabled: true }, logs: { enabled: true, invocationLogs: false } };
  // The code runs for /report alone: any other address is a file, or the 404.html that tools/city.mjs writes.
  const assets = { notFoundHandling: '404-page', runWorkerFirst: ['/report'] };
  return { ...(site.account && { accountId: site.account }), worker: { name: site.worker, compatibilityDate: '2026-12-01', ...address, entrypoint, assets, observability } };
});

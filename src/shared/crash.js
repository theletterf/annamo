/* Tells the city's own server when the game breaks: errors nobody caught, a picture that was lost, and a ride that ended without
   the page being closed, which on a phone mostly means the browser ran out of memory. Only for a city with `reports` in its
   site.js; in any other this does nothing. worker/report.js takes it from there.

   Loaded before everything else in main.js, so that what breaks while the rest loads is heard too. */
const MOST = 5, OPEN = 'ride-open', EVERY = 10000;

/** Whether an error comes from something the browser put into the page: an extension, a password manager, Brave's own scripts.
    The game is all in .js files, so a stack that names places, but none in such a file outside an extension, is not the game's.
    Safari hides where an extension's code is from (webkit-masked-url). A stack that names no place is taken for ours. */
export function foreign(error, file = '') {
  const inserted = /(?:^|[(@\s])(?:[a-z-]+-extension|webkit-masked-url):/;
  if (inserted.test(file)) return true;
  const places = String(error?.stack ?? '').split('\n').filter(l => /[a-z-]+:\/\/\S*:\d+/.test(l));
  return places.length > 0 && !places.some(l => !inserted.test(l) && /\.m?js\b/.test(l));
}

/** `url` is where reports go, `page` the window. */
export function makeReporter(url, page, version) {
  const told = new Set();
  let context = () => ({}), riding = false, cutOff = false;
  let card = '';
  // Not Date.now(): the speed test stops that clock at a day of its own.
  const after = () => Math.round(performance.now() / 1000);
  const details = () => {
    try {
      const { quality, mode, x = 0, z = 0 } = context();
      // to the nearest 100 m: enough to find the corner, not where someone stood
      return { card, quality, mode, x: Math.round(x / 100) * 100, z: Math.round(z / 100) * 100 };
    } catch { return { card }; }
  };
  function send(report) {
    try { page.navigator.sendBeacon(url, JSON.stringify(report)); } catch { /* a report must never break the game */ }
  }
  function report(kind, error) {
    const message = String(error?.message ?? error ?? '').slice(0, 500);
    if (!url || told.size >= MOST || told.has(kind + message)) return;
    told.add(kind + message);
    send({ kind, message, stack: String(error?.stack ?? '').slice(0, 4000), version, after: after(), ...details() });
  }

  // The note that a ride is open. It is taken down whenever the page is hidden or left, where a phone may drop it without it being a fault.
  const note = () => {
    try {
      if (riding && page.document.visibilityState === 'visible') page.localStorage.setItem(OPEN, JSON.stringify({ version, after: after(), ...details() }));
      else page.localStorage.removeItem(OPEN);
    } catch { /* storage is closed to us: no such reports */ }
  };
  const forget = () => { try { page.localStorage.removeItem(OPEN); } catch { /* as above */ } };

  if (url) {
    try {
      const left = JSON.parse(page.localStorage.getItem(OPEN));
      cutOff = !!left;
      if (left) send({ ...left, kind: 'ride cut off', message: 'the last ride ended without the page being closed' });
    } catch { /* nothing to read */ }
    forget();
    page.addEventListener('error', e => {
      // Scripts of other sites give no error to read.
      if (e.error && !foreign(e.error, e.filename)) report('error', e.error);
    });
    page.addEventListener('unhandledrejection', e => {
      // Turned down by the browser, not broken: sound before a first touch, a fetch that was called off.
      if (!['AbortError', 'NotAllowedError'].includes(e.reason?.name) && !foreign(e.reason)) report('promise', e.reason);
    });
    page.addEventListener('pagehide', forget);
    page.addEventListener('pageshow', note);
    page.document.addEventListener('visibilitychange', note);
  }
  return {
    report,
    /** Whether the last ride ended that way. */
    get cutOff() { return cutOff; },
    /** What draws: some faults happen on one kind of graphics card only. */
    drawsWith(name) { card = String(name ?? '').slice(0, 120); },
    /** The city is up. From here on `say()` tells where the ride is and how it is drawn. */
    ride(say) {
      context = say;
      if (!url || riding) return;
      riding = true;
      note();
      page.setInterval(note, EVERY);
    }
  };
}

const ENDPOINT = typeof __REPORTS__ === 'string' ? __REPORTS__ : '';
export const crash = makeReporter(typeof window === 'undefined' ? '' : ENDPOINT, globalThis.window, typeof __VERSION__ === 'string' ? __VERSION__ : '');

import { store } from './store.js';
/* When a phone or computer starts lighter than it could: after a ride that the browser cut off or whose picture it took away, which mostly means
   that memory ran out, and while the browser holds the page to 30 pictures a second, as an iPhone or a MacBook does in low power
   mode. Only the second goes for computers too. No browser tells either, so both are seen from outside. Who picks a detail in the menu gets just that. */
const KEY = 'lighter', LOST = 'picture-lost', MINUTES = 30;

/** Less of everything that fills memory or keeps the graphics card busy. As sharp as before. */
export const lighten = b => ({ ...b, cars: Math.min(b.cars, 10), people: Math.min(b.people, 22), shadow: Math.min(b.shadow, 640), near: Math.min(b.near, 170), reach: Math.min(b.reach, .44) });

/** What to remember after a fault. `kept` says how many there were and how many minutes went well since. */
export const fell = kept => ({ falls: (kept?.falls ?? 0) + 1, good: 0 });
/** Half an hour that goes well brings the full picture back, after a second fault an hour, and so on. */
export const careful = kept => !!kept && kept.good < MINUTES * kept.falls;

/** Whether the browser holds back, from the times of some pictures while nothing is drawn: at 30 a second hardly any two are closer
    than 25 ms. A page that is merely busy still gets some at the usual pace. */
export function heldTo30(times) {
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  return gaps.length >= 8 && gaps.filter(g => g < 25).length * 8 < gaps.length;
}
/** Looks at that for ten pictures, a sixth of a second or a third. A page out of sight gets none, and does not wait for them. */
export function watchPace(page = globalThis, most = 1000) {
  return new Promise(done => {
    const times = [], end = () => { page.clearTimeout(limit); done(heldTo30(times)); };
    const limit = page.setTimeout(end, most);
    page.requestAnimationFrame(function look(now) {
      times.push(now);
      if (times.length > 10) end();
      else page.requestAnimationFrame(look);
    });
  });
}

/** The picture is gone while somebody looks at it. The next start knows. */
export function pictureLost() { if (document.visibilityState === 'visible') store.set(LOST, true); }

/** Notes a fault of the last ride, and says whether this one should make up for it. */
export function wary(cutOff) {
  let kept = store.get(KEY, null);
  if (cutOff || store.get(LOST, false)) {
    store.set(KEY, kept = fell(kept));
    store.set(LOST, false);
  }
  return careful(kept);
}
/** Counts the minutes that go well. */
export function countGood(riding) {
  setInterval(() => {
    const kept = store.get(KEY, null);
    if (careful(kept) && riding() && document.visibilityState === 'visible') store.set(KEY, { ...kept, good: kept.good + 1 });
  }, 60000);
}

/* The loading bar over whatever keeps one waiting long enough to notice. Several waits may share it. */
const SEEN = 200; // ms: what takes less passes unnoticed
const UP = new WeakMap(); // the waits that show the bar now
const frame = () => new Promise(ok => typeof requestAnimationFrame === 'function' && !document.hidden ? requestAnimationFrame(() => setTimeout(ok, 0)) : setTimeout(ok, 0));

/** Starts a wait. The bar comes `after` ms if it is not over by then; `after: 0` shows it at once, for work that holds up the page.
    Once shown it stays `least` ms, so that it can be read. `at`: how full it is to begin with, from 0 to 1. */
export function waiting($, { after = SEEN, least = 400, at = .3, label = 'Reticulating splines' } = {}) {
  const box = $('#jumping');
  let p = at, since = 0, timer = 0;
  const fill = () => { $('#jumpBar i').style.transform = `translateX(${(p - 1) * 100}%)`; };
  const show = () => {
    since = performance.now();
    UP.set(box, (UP.get(box) ?? 0) + 1);
    fill();
    const text = $('#jumping span');
    if (text) text.textContent = label;
    box.hidden = false;
  };
  if (after) timer = setTimeout(show, after);
  else show();
  return {
    set(to) { p = to; if (since) fill(); },
    /** Resolves once the bar is on screen. Await it before work that leaves the browser no time to draw. */
    painted: frame,
    async done() {
      clearTimeout(timer);
      if (!since) return;
      this.set(1);
      await new Promise(ok => setTimeout(ok, Math.max(0, least - (performance.now() - since))));
      await frame(); // what was waited for is drawn under it
      const left = UP.get(box) - 1;
      UP.set(box, left);
      if (!left) box.hidden = true;
      since = 0;
    }
  };
}

/** Shows the bar, then leaves for another page with `go()`. The bar stays up until the browser has the new one. */
export async function leaving($, go) {
  const wait = waiting($, { after: 0 });
  // One who comes back with the browser's button finds the page as it was left, without the bar.
  addEventListener('pageshow', e => { if (e.persisted) wait.done(); }, { once: true });
  await wait.painted();
  go();
}

/** Covers the game with why it stopped. */
export function stuck($, why) {
  const box = $('#jumping');
  box.querySelector('span').textContent = why;
  $('#jumpBar').hidden = true;
  box.hidden = false;
}

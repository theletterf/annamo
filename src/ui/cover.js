import { ROUTE } from '../render/bench.js';
import { graphicsURL } from '../render/graphics.js';
import { leaving } from './wait.js';

/** The cover starts the opening flight, or the speed test at once. */
export function makeCover({ $, trip, view, camera, sound, native, quality, benched, skipFlight }) {
  const go = $('#go'), settings = $('#coverSettings'), show = (...names) => document.body.classList.add(...names);
  go.addEventListener('click', () => {
    if (trip.mode !== 'cover') return;
    sound.start();
    show('gone');
    view.focus({ preventScroll: true });
    camera.leaveCover();
    if (benched) {
      trip.view = 0;
      trip.mode = 'ride';
      show('riding');
      return;
    }
    trip.mode = 'fly';
    if (skipFlight) trip.fly = 1;
    else trip.fly = matchMedia('(prefers-reduced-motion: reduce)').matches ? .97 : 0;
  });
  $('#speedtest').addEventListener('click', () => {
    const url = graphicsURL(new URL(location.pathname, location.href), native);
    url.searchParams.set('bench', '');
    url.searchParams.set('q', quality);
    leaving($, () => location.assign(url));
  });
  return {
    /** The city is there: one may start. */
    open() {
      if (benched) {
        const where = ROUTE.speed ? 'along ' + ROUTE.street + ' on a fixed route' : 'at the starting point';
        $('#cover h1').textContent = 'Speed test';
        $('#where').textContent = `One minute ${where}. Keep this page in view and leave the controls alone.`;
        go.textContent = 'Start the test';
      }
      go.disabled = false;
      settings.disabled = benched;
      settings.hidden = benched;
    }
  };
}

import { powered } from '../shared/aircraft.js';
import { makeFeedback, spotLink } from './feedback.js';
import { makeMenu } from './menu.js';

export const VIEWS = ['First person', 'Chase view', 'From above'];

/** The menu that pauses the ride, and what it says each time it opens. */
export function makePauseMenu({ $, me, trip, city, flight, store, act, found, seen, hour }, game) {
  const box = $('#menu'), cover = $('#cover'), camera = $('#camera'), display = $('#display'), resume = $('#on'), map = $('#toMap');
  let returnTo = 'ride';
  const pages = makeMenu({
    box,
    changed: page => game.debug?.open(page === 'debug'),
    resume() {
      document.activeElement?.blur();
      act.menu();
    },
    map() {
      act.menu();
      act.map();
    }
  });
  const feedback = makeFeedback(() => ({ version: __VERSION__, place: $('#here').textContent, link: spotLink(location.href, { ...me, hour: hour() }) }));
  VIEWS.forEach((name, i) => camera.add(new Option(name, i)));
  camera.addEventListener('change', e => {
    trip.view = +e.target.value;
    store.set('cam', trip.view);
  });
  display.addEventListener('change', act.hide);
  $('#version span').textContent = __VERSION__;
  $('#resetRide').addEventListener('click', () => {
    act.menu();
    act.back();
  });

  function open() {
    $('#returnLabel').textContent = me.travel === 'vortex' ? 'Return to launch' : powered(me.travel) ? 'Bring the drone back' : flight.start && me.travel === 'glider' ? 'Return to launch' : 'Return to the street';
    feedback();
    $('#finds').textContent = `${found.size} of ${city.count} streets ridden, ${seen.size} of ${city.finds.length} landmarks found.`;
    camera.value = trip.view;
    display.checked = !trip.bare;
    game.modes.draw();
    pages.open();
    resume.focus({ preventScroll: true });
  }
  function show() {
    returnTo = trip.mode;
    const before = returnTo === 'cover';
    trip.coverMenu = before;
    box.classList.toggle('before', before);
    map.hidden = before;
    resume.textContent = before ? 'Back to start' : 'Resume';
    trip.mode = 'menu';
    cover.inert = true;
    box.hidden = false;
    open();
  }
  function close() {
    trip.mode = returnTo;
    trip.coverMenu = false;
    box.hidden = true;
    cover.inert = false;
    pages.notify();
    $(returnTo === 'cover' ? '#coverSettings' : '#view').focus({ preventScroll: true });
  }
  return {
    pages,
    /** Opens from the cover or on a ride, and goes back to where it opened. */
    toggle() {
      if (trip.mode === 'menu') close();
      else if (trip.mode === 'ride' || trip.mode === 'cover') show();
    }
  };
}

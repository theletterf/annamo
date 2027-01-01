import { powered } from '../shared/aircraft.js';
import { makeFeedback, spotLink } from './feedback.js';
import { makeMenu } from './menu.js';

export const VIEWS = ['First person', 'Chase view', 'From above'];

/** The menu that pauses the ride, and what it says each time it opens. */
export function makePauseMenu({ $, me, trip, city, flight, store, act, found, seen, hour }, game) {
  const box = $('#menu'), camera = $('#camera'), display = $('#display');
  const pages = makeMenu({
    box,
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
    $('#on').focus({ preventScroll: true });
  }
  return {
    pages,
    /** Opens or closes it, where the ride can pause. */
    toggle() {
      if (trip.mode !== 'ride' && trip.mode !== 'menu') return;
      trip.mode = trip.mode === 'ride' ? 'menu' : 'ride';
      box.hidden = trip.mode === 'ride';
      if (!box.hidden) open();
    }
  };
}

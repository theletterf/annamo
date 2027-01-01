import { Guide } from '../player/tours.js';

/** Where one is heading: the waypoint, the tour and the autopilot that can drive it. `map()` is the big map. */
export function makeWay({ $, me, store, tours, pilot, map }) {
  let racing = false;
  const guide = new Guide(tours, store.get('tour', null)), label = $('#pinHud'), button = $('#pilot');
  let pin = guide.on ? guide.stop : store.get('pin', null);

  function keep(p) {
    pin = p;
    store.set('pin', p);
    if (!p) label.hidden = true;
  }
  function showPilot() {
    button.hidden = !guide.on && !pilot.on && !racing;
    button.setAttribute('aria-pressed', pilot.on);
    button.textContent = pilot.on ? 'Autopilot on' : 'Autopilot';
  }
  return {
    guide,
    keep,
    showPilot,
    /** During a race the autopilot is offered too. */
    race(on) {
      if (racing && !on) pilot.off(me);
      racing = on;
      showPilot();
    },
    get pin() { return pin; },
    set pin(p) {
      keep(p);
      map().setPin(p);
    },
    /** Heads for the stop the tour is at now, or for nothing once it is over. */
    follow() {
      store.set('tour', guide.state);
      this.pin = guide.stop;
      showPilot();
    },
    /** The autopilot, if it drives, gives the wheel back. */
    stopPilot() {
      if (!pilot.on) return;
      pilot.off(me);
      showPilot();
    }
  };
}

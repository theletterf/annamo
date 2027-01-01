import { powered } from '../shared/aircraft.js';
import { WORDS } from '#city/facts';
import { ordinary, switchTravel, travel } from '../player/travel.js';

const GO = { foot: 'on foot', bike: 'by bicycle', scooter: 'by scooter', car: 'by car' };

/** What one travels by. `game` holds the parts that are made later. */
export function makeTravelChoice({ $, me, trip, tiles, flight, drone, aranya, lizard, way, say, post }, game) {
  const selector = $('#travel'), lines = $('#lines'), label = $('#travelLabel');
  const takeoff = $('#takeoff'), lift = $('#lift'), instruments = $('#flightInfo');

  /** Off the roof or out of the air, unless one stays on the roof on foot or with the glider. */
  function comeDown(staysUp) {
    if (staysUp) return;
    if (me.roof) flight.descend();
    else if (me.travel === 'glider') flight.clear();
  }
  /** `name`: what to call it on screen. */
  function choose(id, name = travel[id]?.label) {
    if (!Object.hasOwn(travel, id)) { id = 'bike'; name = travel[id].label; }
    if (me.travel === 'aranya' && me.h > .5) Object.assign(me, trip.safe); // from the roofs back to the street
    if (powered(me.travel) && me.travel !== id) drone.leave();
    const staysUp = me.roof && (id === 'foot' || id === 'glider');
    comeDown(staysUp);
    const height = me.h, swings = id === 'aranya';
    if (me.travel === 'lizard' && id !== 'lizard') lizard.leave(me);
    switchTravel(me, id);
    if (staysUp) me.h = height;
    else lift.hidden = instruments.hidden = true;
    if (!ordinary(id)) {
      way.stopPilot();
      trip.view ||= 1; // none of them is seen by the rider's own eyes at first
    }
    if (id !== 'glider') takeoff.hidden = true;
    $('#droneKeys').hidden = !powered(id);
    if (powered(id)) {
      game.onboard?.hide();
      instruments.hidden = false;
      drone.launch();
    }
    selector.value = id;
    lines.hidden = !swings;
    if (swings) aranya.start();
    else tiles.aloft(!!me.roof);
    if (id === 'lizard') lizard.start(me);
    label.textContent = id === 'scooter' ? '' : ' · ' + name;
  }

  /** Why one cannot change to `id` now: what to say about it. */
  function obstacle(id) {
    if (game.below.on) return ['On foot', 'Whatever you ride waits upstairs'];
    if (game.onboard.aboard) return ['On board', 'Get off first'];
    if (game.bench || me.travel === id || !['menu', 'ride'].includes(trip.mode)) return [];
    if (me.flight || flight.running) return ['Land or return to launch first'];
    if (game.race?.running) return ['You are in a race', 'On foot to the finish, or give up in the menu'];
    const { courier } = game;
    if (!courier || courier.may(id)) return null;
    return ['You have a parcel', ['aranya', 'lizard', 'drone', 'vortex'].includes(id) ? `${travel[id].label} takes no parcels` : `Go on ${GO[courier.job.by]} or on foot`];
  }
  function change(id) {
    const why = obstacle(id);
    if (why) {
      if (!why.length) return;
      selector.value = me.travel;
      say(...why);
      return;
    }
    choose(id);
    game.riding.forgetTrick();
    game.look.x = game.look.y = 0;
    game.camera.snap();
    post?.cut();
    game.hints.hush();
    say(travel[id].label);
  }
  selector.onchange = () => {
    change(selector.value);
    selector.blur();
  };
  return { choose, change };
}

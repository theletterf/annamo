import { powered } from '../shared/aircraft.js';
import { ordinary, travel } from '../player/travel.js';
import { heading, offRoute } from '../player/tours.js';
import { KINDS } from '../sky/weather.js';
import { WORDS } from '#city/facts';
import { VIEWS } from './pauseMenu.js';

const ABOVE = ['hop', 'zip', 'push', 'bell', 'view', 'pilot', 'time', 'rain', 'back', 'photo']; // what makes no sense below ground
const FORECAST = { clear: 'Clearing up', rain: 'Here comes the rain', storm: 'A thunderstorm is rolling in', calima: `${WORDS.dust}: dust from the Sahara is on its way`, snow: 'It is starting to snow' };

/** What the keys, the buttons and the gamepad can do, by name. `game` holds the parts that are made later. */
export function makeActions({ me, trip, store, flight, drone, aranya, lizard, way, pilot, journeys, lift, weather, sound, say }, game) {
  const riding = () => trip.mode === 'ride', swings = () => me.travel === 'aranya';

  function hop() {
    const { onboard } = game;
    if (me.travel === 'glider') {
      if (!riding()) return;
      flight.launch();
      if (flight.running) onboard.hide();
      return;
    }
    if (me.roof || !riding() || me.spill || powered(me.travel)) return; // Space takes the drone up
    if (me.travel === 'lizard') return lizard.roar(); // too heavy to hop
    if (onboard.aboard) {
      onboard.sit();
      return;
    }
    if (swings() || me.travel === 'car' || me.h > .01) return;
    me.vy = 2.7 + Math.min(1, Math.abs(me.v) / 10);
    me.h = .02;
    me.spin = 0;
    sound.thud(.4);
  }
  /** Back to where the ride last was all right. */
  function back() {
    const { onboard } = game;
    if (!riding()) return;
    if (powered(me.travel)) {
      drone.leave();
      drone.launch();
      return void say(me.travel === 'vortex' ? 'Vortex back at launch' : 'Drone brought back');
    }
    if (flight.start && me.travel === 'glider') return void journeys.backToLaunch('Back at launch');
    if (me.roof) return void lift.use();
    if (onboard.aboard) return void onboard.leave(onboard.state.side);
    Object.assign(me, trip.safe, { v: 0, h: 0, vy: 0, pitch: 0 });
    say('Back on the street');
  }
  /** Whatever leads in or out here: a lift, a door or the stairs. */
  function stairs() {
    const { onboard, metro } = game;
    if (metro.art.look()) return; // in a museum: closer to the painting
    if (me.roof || lift.site()) lift.use();
    else if (flight.elevated || powered(me.travel)) return;
    else if (onboard.aboard) stepOut(onboard);
    else if (onboard.offer) onboard.board();
    else metro.descend();
  }
  function stepOut(onboard) {
    const { cabin, c, side } = onboard.state;
    if (!cabin) return;
    if (c.door > .75) onboard.leave(side);
    else say('Doors closed', 'Get off at the next stop');
  }

  /** Why the autopilot cannot drive now, or null. */
  function noPilot() {
    if (powered(me.travel)) return ['Autopilot', 'Fly by hand'];
    if (flight.elevated || me.travel === 'glider') return ['Choose street transport for autopilot'];
    if (!ordinary(me.travel)) return ['Autopilot', travel[me.travel].label + ' finds the way alone. Choose another way to travel'];
    return way.guide.on ? null : ['Autopilot', 'Pick a tour on the map first'];
  }
  async function autopilot() {
    if (!riding() || game.bench || game.onboard.aboard) return;
    if (pilot.on) {
      way.stopPilot();
      say('Autopilot off', game.race?.running ? 'You run by yourself again' : 'The wheel is yours');
      return;
    }
    if (game.race?.running) {
      pilot.start(game.race.track(), me, true);
      way.showPilot();
      say('Autopilot on', 'It runs to the finish for you. Steer or brake to take over. This time will not count as your best', 4200);
      return;
    }
    const why = noPilot();
    if (why) {
      say(...why);
      return;
    }
    const { leg, tour, at } = way.guide;
    if (offRoute(leg, me) > 25) { // from the last stop
      const last = Math.max(0, at - 1), [name, x, z] = tour.stops[last];
      await journeys.jump([x, z, name], { yaw: heading(tour.legs[last]) });
    }
    pilot.start(leg, me);
    way.showPilot();
    say('Autopilot on', 'Steer or brake to take over');
  }

  const act = {
    hop,
    photo() {
      game.panels?.close();
      if (trip.mode === 'menu') act.menu();
      if (riding() && !game.bench) game.photo.enter();
    },
    back,
    stairs,
    pilot: autopilot,
    zip() { if (swings() && riding()) aranya.zipNow(); },
    push() { if (swings() && riding()) aranya.pushNow(); },
    bell() {
      if (swings()) act.push();
      else if (me.travel === 'lizard') lizard.roar();
      else if (me.travel === 'car') sound.honk();
      else if (powered(me.travel)) return;
      else sound.bell();
    },
    view() {
      trip.view = (trip.view + 1) % 3;
      store.set('cam', trip.view);
      say(VIEWS[trip.view]);
    },
    map() {
      game.panels?.close();
      if (game.big.on) {
        game.big.close();
        trip.mode = 'ride';
      } else if (riding()) {
        trip.mode = 'map';
        game.big.open(game.below.on ? game.below.above() : me, game.below.plan);
      }
    },
    hide() {
      game.panels?.close();
      trip.bare = !trip.bare;
      document.body.classList.toggle('bare', trip.bare);
    },
    stops() { if (riding() && game.onboard.aboard) game.onboard.list(); },
    jobs() {
      if (trip.mode === 'map') act.map();
      if (riding()) act.menu();
      if (trip.mode !== 'menu') return;
      game.modes.draw();
      game.pause.pages.show('modes', true);
    },
    time() {
      if (!riding() && trip.mode !== 'menu') return;
      game.dayClock.swap(game.climate.dark >= .5);
      if (riding()) say(game.dayClock.text);
    },
    rain() {
      game.settings.weather(KINDS[(KINDS.indexOf(weather.kind) + 1) % KINDS.length]);
      if (riding()) say(FORECAST[weather.kind]);
    },
    radio() {
      if (game.radio.on) game.radio.off();
      else game.radio.play();
    },
    stationDown() { game.radio.turn(-1); },
    stationUp() { game.radio.turn(1); },
    menu() {
      if (game.bench) return;
      game.panels?.close();
      if (game.big.on) act.map();
      else game.pause.toggle();
    }
  };
  for (const name of ABOVE) {
    const above = act[name];
    act[name] = () => {
      if (!game.below.on) return above();
      if (name === 'back' && riding()) game.below.back();
    };
  }
  return act;
}

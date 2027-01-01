import { powered } from '../shared/aircraft.js';
import { nearby } from '../buildings/places.js';
import { miniCave } from './caveMap.js';
import { formatDistance, recordTrail } from './mapSearch.js';
import { mini, streetFinder } from './ui.js';

const EVERY = .12; // seconds between two looks at it

/** The labels over the picture: speed, street, places, the little map, the way to the waypoint and what may be used here.
    `way` holds the waypoint and the tour, `doors` the entrances to the metro. */
export function makeHud({ $, drone, trip, me, city, tiles, store, say, sound, aranya, flight, onboard, below, delivery, courier, hunt, race, pilot, way, doors, found, seen, trail, liftSite, past }) {
  const map = $('#mini'), speed = $('#speed'), here = $('#here'), spot = $('#spot');
  const pin = $('#pinHud'), pinName = $('#pinName'), pinFar = $('#pinFar');
  const lift = $('#lift'), takeoff = $('#takeoff'), instruments = $('#flightInfo'), streets = streetFinder(tiles);
  let left = 0;
  function due(dt) {
    left -= dt;
    if (left >= 0) return false;
    left = EVERY;
    return true;
  }
  const fast = v => { speed.textContent = Math.round(v * 3.6); };

  /** Whether the rider is off the streets. */
  const aloft = () => flight.elevated || powered(me.travel);
  function wings() {
    if (powered(me.travel)) {
      const { home } = drone;
      lift.hidden = takeoff.hidden = true;
      instruments.hidden = false;
      instruments.textContent = `${Math.max(0, Math.round(me.h))} m up · ${formatDistance(Math.hypot(me.x - home.x, me.z - home.z))} from ${me.travel === 'vortex' ? 'launch' : 'you'}`;
      return;
    }
    if (me.travel !== 'glider' && me.travel !== 'foot') return;
    lift.hidden = !(liftSite() || me.roof) || flight.running;
    const label = me.roof ? 'Lift down' : 'Roof lift';
    if (!lift.hidden && label !== lift.textContent) lift.textContent = label;
    const f = me.flight;
    takeoff.hidden = me.travel !== 'glider' || !!f || flight.running || !flight.canLaunch();
    instruments.hidden = !f && !me.roof;
    if (instruments.hidden) return;
    const height = Math.round(me.h) + ' m above ground';
    instruments.textContent = f ? height + ' · ' + (me.vy > 0 ? '+' : '') + me.vy.toFixed(1) + ' m/s' + warning(f) : height;
  }
  const warning = f => f.stalled ? ' · Stall' : me.h < 6 && me.vy < 0 ? ' · Flare' : '';

  function place() {
    const name = me.deck ? null : nearby(me.x, me.z, spot.hidden ? null : spot.textContent);
    spot.hidden = !name;
    if (name && name !== spot.textContent) spot.textContent = name;
  }
  function tour() {
    const reach = !pilot.on ? undefined : pilot.ended(me, 9) ? 12 : 5, stop = way.guide.step(me.x, me.z, reach);
    if (!stop) return;
    if (pilot.on) pilot.arrive(stop.done ? null : way.guide.leg, stop.sight);
    if (stop.done) say(stop.name + ' · tour complete', stop.note, 5200);
    else say(stop.name, `${stop.note}. Next: ${stop.next.name}`, 5200);
    way.follow();
  }
  function waypoint() {
    const to = way.pin;
    pin.hidden = !to;
    if (!to) return;
    const d = Math.hypot(to.x - me.x, to.z - me.z);
    if (!aloft() && !way.guide.on && d < 35) {
      say(to.name, 'Arrived');
      way.pin = null;
      return;
    }
    pinName.textContent = (to.step ? to.step + ' ' : '★ ') + to.name;
    pinFar.textContent = formatDistance(d);
  }
  function street() {
    const name = streets(me.x, me.z, me.deck ? me.gy : null);
    if (flight.elevated) {
      here.textContent = me.roof?.name ?? name ?? '';
      trip.street = '';
    } else if (name && name !== trip.street) {
      here.textContent = trip.street = name;
      if (found.has(name)) return;
      found.add(name);
      store.set('streets', [...found]);
    }
  }
  function landmarks() {
    for (const [name, x, z, r] of city.finds) if (!seen.has(name) && Math.hypot(me.x - x, me.z - z) < r) {
      seen.add(name);
      store.set('lands', [...seen]);
      say(name, `Landmark ${seen.size} of ${city.finds.length}`);
    }
  }

  return {
    /** Shows everything anew with the next picture. */
    soon() { left = 0; },
    /** Above ground. */
    ride(dt) {
      if (!due(dt)) return;
      wings();
      if (!onboard.aboard) {
        doors.look(aloft() || me.travel === 'lizard' || hunt.on || race.running ? null : below.near(me.x, me.z));
        place();
      }
      if (!aloft() && recordTrail(trail, me.x, me.z)) store.set('trail', trail);
      if (onboard.aboard) delivery.show();
      else delivery.step(trip.time);
      mini(map, tiles, me, city.docks, city.metro, hunt.pin ?? race.goal ?? courier()?.goal ?? way.pin, race.leg ?? courier()?.leg ?? way.guide.leg, past());
      if (!aloft()) tour();
      waypoint();
      fast(me.travel === 'aranya' ? aranya.swing.speed : Math.abs(me.v));
      street();
      if (!aloft()) landmarks();
    },
    /** Below ground. In the metro the map shows what is above, elsewhere the place itself. */
    below(dt) {
      if (!due(dt)) return;
      if (below.plan) miniCave(map, below.plan, below.above());
      else mini(map, tiles, below.above(), city.docks, city.metro, hunt.pin ?? courier()?.goal ?? way.pin, null);
      delivery.show();
      hunt.show();
      fast(Math.abs(below.you.v));
    },
    /** What a station says: its name on arriving, and what comes next. */
    station(news) {
      if (!news) return;
      if (news.place) {
        here.textContent = trip.street = news.place;
        return;
      }
      say(news.title, news.text);
      const stop = news.stop ?? news.soon;
      if (stop) sound.announce(stop, !!news.stop);
    },
    /** The speed test. */
    test(seconds, metres) {
      if (seconds === left) return;
      left = seconds;
      fast(metres);
      here.textContent = `Speed test, ${seconds} s left`;
    }
  };
}

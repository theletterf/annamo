import { skinSettle } from '../buildings/skin.js';
import { makeRide } from '../transit/ride.js';
import { waiting } from './wait.js';

const PARTS = { board: 'board', boardText: 'board', stop: 'stop', stopName: 'stopName', rows: 'arrivals', bar: 'ride', barText: 'rideNext', out: 'rideOut', list: 'stops', listRows: 'stopRows' };

/** Buses and trams: wait at a stop, step in, ride and step out. */
export function makeBoarding({ $, me, trip, cam, hi, scene, tiles, traffic, people, names, metro, post, sound, say, way, travel, journeys, steer }, game) {
  const el = Object.fromEntries(Object.entries(PARTS).map(([part, id]) => [part, $('#' + id)]));
  const onboard = makeRide({
    scene, traffic, tiles, me, hi, say, sound, metro, names, el,
    onBoard() {
      way.stopPilot();
      game.metro.hide();
      $('#spot').hidden = true;
      document.body.classList.add('aboard');
      game.look.x = game.look.y = 0;
    },
    onLeave() {
      document.body.classList.remove('aboard');
      trip.safe = { x: me.x, z: me.z, yaw: me.yaw, gy: me.gy };
      post?.cut();
    },
    /** The clock of the buses has moved on: a delivery pays for it, and a long way ahead is built before it is shown. */
    async onSkip(seconds, moved) {
      game.courier?.tick(seconds);
      game.hunt?.tick(seconds);
      if (!moved) return;
      trip.mode = 'wait';
      await journeys.shade(true);
      traffic.again();
      people.again();
      const stay = () => onboard.step(0, steer(), trip.view !== 0);
      stay();
      traffic.update(.016, me, cam);
      stay();
      const wait = waiting($);
      await tiles.settle(me.x, me.z, hi ? 260 : 170, p => wait.set(.1 + p * .75));
      await skinSettle(me.x, me.z, 4000);
      await wait.done();
      game.picture.renew();
      post?.cut();
      trip.mode = 'ride';
      await journeys.shade(false);
    },
    travelFoot() { if (me.travel !== 'foot') travel.choose('foot'); }
  });
  const press = (id, use) => $(id).addEventListener('click', e => {
    use();
    e.currentTarget.blur();
  });
  press('#board', () => onboard.board());
  press('#rideStops', () => onboard.list());
  press('#rideSit', () => onboard.sit());
  press('#rideOut', () => game.act.stairs());
  return onboard;
}

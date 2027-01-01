import { powered } from '../shared/aircraft.js';
import { heading } from '../player/tours.js';
import { ordinary } from '../player/travel.js';
import { skinSettle } from '../buildings/skin.js';
import { nearestRoad } from '../traffic/nearestRoad.js';
import { waiting } from './wait.js';

/** Being carried somewhere at once: to a place on the map, a tour or a place to launch from. `game` holds the parts that are made later. */
export function makeJourneys({ $, me, trip, hi, still, tiles, traffic, people, flight, drone, way, pilot, travel, post, sound, say }, game) {
  const dim = $('#dim');

  /** Darkens the picture, or lets it come back. */
  async function shade(on) {
    dim.classList.toggle('on', on);
    await new Promise(r => setTimeout(r, still ? 0 : 320));
  }
  const keepSafe = gy => { trip.safe = { x: me.x, z: me.z, yaw: me.yaw, gy }; };
  const land = () => { me.y = me.gy = tiles.height(me.x, me.z, me.gy); };
  /** Looks straight ahead again, with the camera where it belongs. */
  function lookAhead() {
    const { look, pad } = game;
    look.x = look.y = pad.look.x = pad.look.y = 0;
    game.camera.snap();
    post?.cut();
    game.hud.soon();
  }

  /** Onto the nearest road, along it. */
  function toRoad(x, z, name = '') {
    Object.assign(me, nearestRoad(traffic.streets(), x, z, name, (x, z) => tiles.tile(x, z)) ?? { x, z, gy: undefined });
    keepSafe(me.gy);
  }
  /** Leaves whatever one is in or on. */
  function letGo() {
    const { onboard, below } = game;
    if (flight.elevated || flight.start) flight.clear();
    if (onboard.aboard) onboard.leave(1, true);
    onboard.hide();
    if (below.on) game.metro.surface();
    game.big.close();
  }
  /** To `[x, z, name]`. `exact`: just there, with this heading, even where no cars drive. */
  async function jump([x, z, name], exact) {
    letGo();
    trip.mode = 'wait';
    const quiet = !!exact?.quiet; // under a dark screen or in mid-air: the bar only if it takes a while
    if (!quiet) say(name ? name.replace(/^\d+\s*-?\s*/, '') : 'Bike station', 'On our way there');
    const wait = waiting($, quiet ? {} : { after: 0, least: 600, at: .05 });
    Object.assign(me, { v: 0, h: 0, vy: 0, pitch: 0, slip: 0, spin: 0 });
    await tiles.settle(x, z, hi ? 300 : 180, p => wait.set(.1 + p * .75));
    wait.set(.88);
    await skinSettle(x, z, 4000);
    toRoad(x, z, name);
    if (exact) {
      Object.assign(me, { x, z, yaw: exact.yaw ?? me.yaw, gy: undefined });
      keepSafe(undefined);
    }
    traffic.again();
    people.again();
    land();
    if (powered(me.travel)) drone.launch(); // it comes along, and takes off anew
    game.camera.snap();
    game.picture.renew();
    post?.cut();
    trip.mode = 'ride';
    await wait.done();
  }

  /** To a place to launch from. */
  async function toLaunch(site) {
    if (game.race?.running) {
      say('Finish your stage first');
      return;
    }
    if (game.courier?.on || game.hunt?.running) {
      say(game.courier?.on ? 'Finish your parcel first' : 'Catch the van first');
      return;
    }
    await jump([site.x, site.z, site.name], { yaw: site.yaw });
    travel.choose('glider');
    if (site.custom && !flight.clearSlope(site)) {
      toRoad(site.x, site.z);
      land();
      lookAhead();
      say('Launch spot blocked', 'Try an open hillside');
      return;
    }
    lookAhead();
    say(site.name, site.roof ? 'Take the roof lift' : 'Face downhill and launch');
  }
  async function backToLaunch(reason) {
    const from = flight.start;
    if (!from || trip.mode !== 'ride') return;
    if (reason !== 'Back at launch') {
      sound.thud(.65);
      game.pad.rumble(.5, 120);
    }
    const entry = from.exit ?? from;
    await jump([entry.x, entry.z, ''], { yaw: entry.yaw, quiet: true });
    flight.restore(from);
    lookAhead();
    say(reason, 'Ready to launch');
  }

  /** Starts a tour at a stop, or ends it without `id`. `there`: carried to the stop, not just shown the way; `auto`: and driven from it. */
  async function tour(id, at, there, auto = false) {
    const { guide } = way;
    pilot.off(me);
    if (!id) {
      guide.end();
      way.follow();
      say('Tour ended');
      return;
    }
    const stop = guide.start(id, at);
    way.follow();
    if (!there) {
      game.act.map();
      say(guide.tour.name, `First to ${stop.name}`);
      return;
    }
    await jump([stop.x, stop.z, stop.name], { yaw: heading(guide.tour.legs[at]) });
    if (auto) {
      if (!ordinary(me.travel)) travel.choose('bike');
      pilot.start(null, me);
    }
    way.showPilot();
  }
  return { shade, jump, toRoad, lookAhead, toLaunch, backToLaunch, tour };
}

import { waiting } from './wait.js';

/** The stairs to the metro and to other places below ground, and the time spent down there. The picture goes dark for a moment, and the city stays as it was
    until one comes up again. */
export function makeMetroTrips({ $, me, trip, cam, below, info, tiles, sound, say, way, travel, journeys }, game) {
  const stairs = $('#stairs'), here = $('#here'), mark = stairs.querySelector('i'), leads = stairs.querySelector('span');
  let door = null;

  const arrive = name => { here.textContent = trip.street = name; };
  const lookAhead = () => { game.look.x = game.look.y = 0; };
  /** The entrance in front of the rider, or null. */
  function look(entrance) {
    if (entrance === door) return;
    door = entrance;
    stairs.hidden = !door;
    if (info.on && info.place !== door?.site) info.show(null);
    if (!door) return;
    const { site } = door;
    mark.textContent = site ? '∩' : 'M';
    mark.classList.toggle('site', !!site);
    leads.firstChild.data = !site || site.plan ? 'Go down to ' : 'About ';
    stairs.querySelector('b').textContent = door.name;
  }

  async function descend() {
    if (!door || trip.mode !== 'ride' || below.on || game.bench) return;
    const entrance = door;
    if (entrance.site && !entrance.site.plan) return info.toggle(entrance.site);
    trip.mode = 'wait';
    stairs.hidden = true;
    info.show(null);
    way.stopPilot();
    if (me.travel !== 'foot') travel.choose('foot');
    await journeys.shade(true);
    Object.assign(me, { x: entrance.front[0], z: entrance.front[1], yaw: entrance.look, gy: undefined, v: 0, h: 0, vy: 0 });
    trip.safe = { x: me.x, z: me.z, yaw: me.yaw };
    lookAhead();
    // Building a station holds up the page, so the bar has to be there before.
    const wait = waiting($, { after: 0, least: 0 });
    await wait.painted();
    door = null;
    try {
      await entrance.enter();
    } catch {
      await wait.done();
      trip.mode = 'ride';
      say(entrance.name, 'The way down is blocked. Try again later');
      return void await journeys.shade(false);
    }
    await wait.done();
    document.body.classList.add('below');
    const { arrival, site } = below;
    arrive(arrival.place);
    if (!site) sound.below(true); // under the earth it is quiet: no trains, no voices
    info.offer(site);
    trip.mode = 'ride';
    say(arrival.title, arrival.text);
    await journeys.shade(false);
  }
  /** Leaves the metro behind, wherever one goes from here. */
  function surface() {
    below.leave();
    document.body.classList.remove('below');
    trip.street = '';
    sound.below(false);
    info.offer(null);
    cam.near = .2;
  }
  async function ascend(exit) {
    trip.mode = 'wait';
    const name = exit.hall ?? exit.name ?? below.arrival.place;
    await journeys.shade(true);
    surface();
    lookAhead();
    await journeys.jump([...exit.front, ''], { yaw: exit.look, quiet: true });
    say(name, 'Back on the street');
    await journeys.shade(false);
  }
  /** Along a passage to another line. */
  async function change(link) {
    trip.mode = 'wait';
    await journeys.shade(true);
    const wait = waiting($, { after: 0, least: 0 });
    await wait.painted();
    below.change(link);
    await wait.done();
    arrive(link.name);
    trip.mode = 'ride';
    say(link.name, 'Now at ' + link.line.line);
    await journeys.shade(false);
  }

  /** A moment down there: walk, and hear what the station says. Returns whether one left the platform. */
  function step(dt, asked, hour) {
    const { hud, controls } = game;
    trip.time += dt;
    game.courier?.tick(dt);
    game.hunt?.tick(dt);
    const exit = below.step(dt, asked, hour);
    if (exit) {
      if (exit.front) ascend(exit);
      else change(exit);
      return true;
    }
    const { news } = below; // told once
    hud.station(news);
    if (news?.place) { // the map above, and a quicker way up
      const { x, z } = below.above();
      tiles.settle(x, z, 190);
    }
    controls.ahead(dt, Math.abs(below.you.v) > .3);
    hud.below(dt);
    return false;
  }
  stairs.addEventListener('click', () => {
    game.act.stairs();
    stairs.blur();
  });
  return { look, descend, ascend, surface, step, hide() { stairs.hidden = true; door = null; } };
}

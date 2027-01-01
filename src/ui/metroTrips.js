import { waiting } from './wait.js';

/** What the button says in front of an entrance: of the metro, of a museum, of a place below ground, or of one that is only marked. */
function label(stairs, { site, name }) {
  const mark = stairs.querySelector('i');
  mark.textContent = site ? site.museum ? 'π' : '∩' : 'M';
  mark.classList.toggle('site', !!site);
  stairs.querySelector('span').firstChild.data = site?.museum ? 'Enter ' : !site || site.plan ? 'Go down to ' : 'About ';
  stairs.querySelector('b').textContent = name;
}
/** Whether one may go down now. */
const free = (trip, below, game) => trip.mode === 'ride' && !below.on && !game.bench;
/** What the way out is called. */
const nameOf = (exit, below) => exit.hall ?? exit.name ?? below.arrival.place;
/** What else goes on while one is down there. */
function goesOn({ courier, hunt }, dt) {
  courier?.tick(dt);
  hunt?.tick(dt);
}
/** What is told once, such as the next station. */
function hear(below, hud, tiles) {
  const { news } = below;
  hud.station(news);
  if (!news?.place) return;
  const { x, z } = below.above(); // the map above, and a quicker way up
  tiles.settle(x, z, 190);
}
/** Goes in. Returns whether the way was open: a plan may fail to load. */
async function enters(entrance) {
  try {
    await entrance.enter();
    return true;
  } catch {
    return false;
  }
}

/** The stairs to the metro and to other places below ground, and the time spent down there. The picture goes dark for a moment, and the city stays as it was
    until one comes up again. */
export function makeMetroTrips({ $, me, trip, cam, below, info, art, tiles, sound, say, way, travel, journeys }, game) {
  const stairs = $('#stairs'), here = $('#here');
  let door = null;

  const arrive = name => { here.textContent = trip.street = name; };
  const lookAhead = () => { game.look.x = game.look.y = 0; };
  /** The entrance in front of the rider, or null. */
  function look(entrance) {
    if (entrance === door) return;
    door = entrance;
    stairs.hidden = !door;
    if (info.on && info.place !== door?.site) info.show(null);
    if (door) label(stairs, door);
  }

  async function descend() {
    if (!door || !free(trip, below, game)) return;
    const entrance = door;
    if (entrance.site && !entrance.site.plan) return info.toggle(entrance.site);
    trip.mode = 'wait';
    stairs.hidden = true;
    game.onboard.hide(); // no bus stops down there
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
    const open = await enters(entrance);
    await wait.done();
    if (!open) {
      trip.mode = 'ride';
      say(entrance.name, (entrance.site?.museum ? 'The doors are' : 'The way down is') + ' blocked. Try again later');
      return void await journeys.shade(false);
    }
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
    art.close();
    art.step();
    cam.near = .2;
  }
  async function ascend(exit) {
    trip.mode = 'wait';
    const name = nameOf(exit, below);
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
    goesOn(game, dt);
    const exit = below.step(dt, asked, hour);
    if (exit) {
      if (exit.front) ascend(exit);
      else change(exit);
      return true;
    }
    hear(below, hud, tiles);
    art.step();
    controls.ahead(dt, Math.abs(below.you.v) > .3);
    hud.below(dt);
    return false;
  }
  stairs.addEventListener('click', () => {
    game.act.stairs();
    stairs.blur();
  });
  return { look, art, descend, ascend, surface, step, hide() { stairs.hidden = true; door = null; } };
}

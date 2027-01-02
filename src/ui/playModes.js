import { Courier } from '../player/courier.js';
import { ordinary } from '../player/travel.js';
import { cityFile } from '../street/cityFiles.js';
import { makeDelivery } from './delivery.js';
import { wireModes } from './modes.js';
import { makeMarathon } from './marathon.js';
import { makeSiteList } from './siteList.js';
import { makeTimeTravel } from './timeTravel.js';
import { makeVanHunt } from './vanHunt.js';

/** What one plays, one mode at a time: free, courier, underground, the marathon, time travel, the last van or zombies. The courier has its jobs in the menu, the parcel in the street
    and what is left of the time on screen. */
export function makePlayModes({ $, me, trip, store, traffic, people, flight, way, travel, act, journeys, sites, museums, history, past: known, here, sound, say, stage }, game) {
  let mode = people.zombies ? 'zombies' : 'free';
  const courier = () => game.courier, head = $('#jobHead');
  const delivery = makeDelivery({ $, courier, me, here, store, sound, say });

  function take(route) {
    if (me.flight || flight.running) {
      head.textContent = 'Land before taking a parcel';
      return;
    }
    if (way.guide.on) {
      way.guide.end();
      way.follow();
    }
    way.stopPilot();
    if (me.roof) flight.descend();
    game.courier.take(route);
    if (!ordinary(me.travel)) travel.choose('bike');
    act.menu();
    delivery.show();
    say(`Pick up ${route.parcel}`, `${route.from.name}, ${route.from.street}`, 5200);
  }
  const jobs = wireModes({ $, courier, by: () => me.travel, here, choose, drop: () => delivery.drop(), take });
  const hunt = makeVanHunt({ $, me, trip, store, traffic, sound, say, here });
  const past = makeTimeTravel({ $, history, known, store, me, here, say, go(p) { act.menu(); journeys.jump([p.x, p.z, p.name]); } });
  const list = (box, name, places, yaw, head, words) => makeSiteList({ box: $(box), list: $(name), places, here, head, async go(p) {
    act.menu();
    await journeys.jump([...p.front, p.name], { yaw: yaw(p) });
    say(p.name, words(p));
  } });
  const down = list('#sites', '#siteList', sites, p => -p.post[2], open => open ? 'Playable: go down and walk around' : 'Only a sign in the street, nothing to enter', p => p.plan ? 'The way down is here' : 'The sign tells more');
  const halls = list('#museums', '#museumList', museums, p => p.look + Math.PI, () => 'Playable: go in and look around', () => 'The door is here');
  const race = makeMarathon({ $, me, trip, store, flight, way, travel, act, sound, say, stage }, game);
  const draw = () => { jobs(mode); hunt.draw(); race.draw(); down.draw(mode === 'under'); halls.draw(mode === 'museum'); past.draw(); };

  /** Who is out: the usual, only walkers after the rider (zombies), nobody at all (the last van, and the marathon, which
      brings its own people). `closed`: nothing is parked either. */
  function setStreets(zombies, deserted, closed) {
    const were = people.zombies || people.deserted;
    if (people.zombies !== zombies) {
      people.zombies = zombies;
      if (zombies) people.clearExtras();
    }
    people.desert(deserted || closed);
    traffic.desert(deserted || closed);
    traffic.setQuiet(zombies || deserted || closed, me);
    if (were && !zombies && !people.deserted) people.again();
  }
  async function openOffice() {
    const board = $('#jobs');
    board.classList.add('busy');
    try {
      const plan = await cityFile('courier.json');
      game.courier ??= new Courier(plan, store.get('courier', null));
      draw();
    } catch {
      head.textContent = 'No parcels today';
    } finally {
      board.classList.remove('busy');
    }
  }
  /** `more`: with time travel, the period to begin with. */
  function choose(to, more) {
    if (mode === 'past') past.stop();
    mode = to;
    if (mode !== 'courier') delivery.drop();
    // Asked for in the address, a mode begins before there is a bus to leave.
    const gone = ['zombies', 'van', 'marathon'].includes(mode); // no buses, no trams
    if (gone && game.onboard?.aboard) game.onboard.leave(1);
    if ((mode === 'van' || mode === 'marathon') && game.below?.on) game.metro.surface(); // and no metro
    setStreets(mode === 'zombies', mode === 'van', mode === 'marathon');
    if (mode === 'van') hunt.start();
    else hunt.stop();
    if (mode === 'marathon') race.start();
    else race.stop();
    if (mode === 'past') past.start(more);
    draw();
    if (mode === 'courier' && !game.courier) openOffice();
  }
  return { get selected() { return mode; }, choose, draw, delivery, hunt, race, past };
}

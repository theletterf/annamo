import { Courier } from '../player/courier.js';
import { ordinary } from '../player/travel.js';
import { cityFile } from '../street/cityFiles.js';
import { makeDelivery } from './delivery.js';
import { wireModes } from './modes.js';
import { makeTimeTravel } from './timeTravel.js';
import { makeVanHunt } from './vanHunt.js';

/** What one plays, one mode at a time: free, courier, time travel, the last van or zombies. The courier has its jobs in the menu, the parcel in the street
    and what is left of the time on screen. */
export function makePlayModes({ $, me, trip, store, traffic, people, flight, way, travel, act, here, sound, say, journeys, history, past: known }, game) {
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
  const draw = () => { jobs(mode); hunt.draw(); past.draw(); };

  /** Who is out: the usual, only walkers after the rider (zombies), or nobody at all (the last van). */
  function setStreets(zombies, deserted) {
    const were = people.zombies || people.deserted;
    if (people.zombies !== zombies) {
      people.zombies = zombies;
      if (zombies) people.clearExtras();
    }
    people.desert(deserted);
    traffic.desert(deserted);
    traffic.setQuiet(zombies || deserted, me);
    if (were && !zombies && !deserted) people.again();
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
    const gone = mode === 'zombies' || mode === 'van'; // no buses, no trams
    if (gone && game.onboard.aboard) game.onboard.leave(1);
    if (mode === 'van' && game.below.on) game.metro.surface(); // and no metro
    setStreets(mode === 'zombies', mode === 'van');
    if (mode === 'van') hunt.start();
    else hunt.stop();
    if (mode === 'past') past.start(more);
    draw();
    if (mode === 'courier' && !game.courier) openOffice();
  }
  return { choose, draw, delivery, hunt, past };
}

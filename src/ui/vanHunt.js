import { powered } from '../shared/aircraft.js';
import { clock } from '../player/courier.js';
import { LastVan, compass } from '../player/lastVan.js';
import { travel } from '../player/travel.js';
import { cityFile } from '../street/cityFiles.js';
import { PHONE } from '../shared/util.js';
import { formatDistance } from './mapSearch.js';

const SEEN = 60; // metres within which the van is in sight, and the map stops saying where it last honked

/** The hunt for the last van: it starts the van, keeps the time, tells where the last honk came from and notices the catch. */
export function makeVanHunt({ $, me, trip, store, traffic, sound, say, here }) {
  const chip = $('#van'), time = $('#vanTime'), head = $('#vanHead'), far = $('#vanFar');
  const box = $('#hunt'), note = $('#huntNote'), again = $('#huntAgain');
  let on = false, van = null, heard = null, t = 0, fresh = false, caughtAfter = null, shown = 0, plan = null;
  const best = () => store.get('vanBest', null);

  function hide() { chip.hidden = true; }
  function draw() {
    box.hidden = !on;
    if (!on) return;
    again.hidden = !van || fresh;
    const record = best() === null ? '' : ` Your best time is ${clock(best())}.`;
    if (!van) note.textContent = 'Listening for the van…';
    else if (caughtAfter !== null) note.textContent = `You caught it in ${clock(caughtAfter)}.${record}`;
    else note.textContent = `The city is empty but for one orange van. Follow its horn and run into it.${record}`;
  }
  /** A new van, a good way off. */
  function begin() {
    fresh = true; caughtAfter = null; heard = null; t = 0;
    draw();
  }
  async function start() {
    on = true;
    if (van) return begin();
    draw();
    try {
      plan ??= await cityFile('courier.json');
    } catch {
      note.textContent = 'No van today';
      return;
    }
    if (!on) return;
    van ??= new LastVan(plan);
    begin();
  }
  function stop() {
    on = false; van = null; traffic.van = null; heard = null; caughtAfter = null;
    hide(); draw();
  }
  again.addEventListener('click', () => { begin(); note.textContent = 'A new van is on its way. Resume to hear it.'; });

  function show() {
    if (!on || !heard) return hide();
    chip.hidden = false;
    const at = here(), d = Math.hypot(heard.x - at.x, heard.z - at.z);
    chip.classList.toggle('hurry', trip.time - heard.at < .8 && caughtAfter === null);
    time.textContent = clock(Math.floor(caughtAfter ?? t));
    if (caughtAfter !== null) {
      head.textContent = 'Van caught';
      far.textContent = PHONE ? 'The menu has another' : 'J for another';
    } else if (Math.hypot(van.x - at.x, van.z - at.z) < SEEN) {
      head.textContent = 'The van is here!';
      far.textContent = 'Run into it';
    } else {
      head.textContent = 'The last van';
      far.textContent = `Honk ${formatDistance(d)} ${compass(heard.x - at.x, heard.z - at.z)}`;
    }
  }
  function honked() { heard = { x: van.x, z: van.z, at: trip.time }; }
  function caught() {
    van.caught = true; caughtAfter = t; honked();
    const was = best(), record = was === null || t < was;
    if (record) store.set('vanBest', Math.round(t));
    sound.thud(1); sound.bell(); trip.shake = Math.max(trip.shake, .2);
    say('You caught the last van!', `${clock(t)} min${record && was !== null ? ', your best time' : ''}`, 7000);
    me.v *= .2;
    show(); draw();
  }

  return {
    start, stop, draw, show,
    get on() { return on; },
    get van() { return van; },
    /** What the little map points to: where the last honk came from, while the van is out of sight. */
    get pin() {
      if (!on || !heard || caughtAfter !== null) return null;
      const at = here();
      return Math.hypot(van.x - at.x, van.z - at.z) < SEEN ? null : heard;
    },
    /** For the big map, which takes nobody anywhere while the van is out. */
    get job() {
      if (!on || !heard || caughtAfter !== null) return null;
      return { goal: { x: heard.x, z: heard.z, name: 'The last van', street: '' }, carrying: true,
        hint: 'The pin is where the van last honked · no jumping while it is out', sub: 'Last honk', refusal: 'No jumps in a chase' };
    },
    /** Whether map jumps wait. */
    get running() { return on && !!traffic.van && caughtAfter === null; },
    /** Call as time passes, above ground and below. */
    tick(dt) { if (on && traffic.van && caughtAfter === null) t += dt; },
    /** Call with every picture in which the rider moves above ground. `aboard`: riding a bus or a tram. */
    step(aboard) {
      if (!on || !van) return;
      if (fresh) {
        van.start(me.x, me.z);
        fresh = false; traffic.van = van; honked();
        say('The last van is out', `Listen for the horn. It was ${formatDistance(Math.hypot(van.x - me.x, van.z - me.z))} to the ${compass(van.x - me.x, van.z - me.z)}`, 6000);
        draw();
      }
      if (van.honk) {
        honked();
        sound.vanHorn(van, me, van.honk);
        van.honk = '';
      }
      // Anything of the rider's counts, the car and the giant lizard too, but not from a seat in a bus.
      if (caughtAfter === null && !aboard && !powered(me.travel) && Math.abs((van.y ?? me.y) - me.y) < 3 && van.touches(me.x, me.z, travel[me.travel].radius + .15)) caught();
      if (trip.time - shown > .2 || trip.time < shown) { shown = trip.time; show(); }
    },
    hide
  };
}

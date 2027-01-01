import { Closures } from '../traffic/closures.js';
import { dressRunners, Runners } from '../people/runners.js';
import { spectators } from '../people/spectators.js';
import { Marathon, WIDE, long, perKm } from '../player/marathon.js';
import { cityFile } from '../street/cityFiles.js';
import { formatDistance } from './mapSearch.js';

/** The marathon mode: the stages in the menu, the race on screen, the other runners and what is said on the way. `stage` is where runners
    are drawn: { scene, hi, ground, tiles, cam, traffic, limit }. `game` holds the parts that are made later. */
export function makeMarathon({ $, me, trip, store, flight, way, travel, act, sound, say, stage }, game) {
  const chip = $('#race'), time = $('#raceTime'), head = $('#raceHead'), far = $('#raceFar'), bar = $('#raceBar');
  const box = $('#marathon'), title = $('#marathonHead'), sum = $('#marathonSum'), list = $('#stageList'), quit = $('#stageQuit');
  let on = false, begun = false, race = null, count = 0, shown = -1, clothes = null, others = null, closed = null, shield = null, fans = null, at = 0, seen = null;
  const km = metres => (metres / 1000).toFixed(1);

  const bit = (tag, text, parent) => {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
  };
  function stageButton(stage, i) {
    const b = document.createElement('button'), best = race.record.best[i];
    b.type = 'button';
    b.className = 'job';
    bit('b', `${i + 1}. ${stage.name}`, b);
    bit('span', `${km(stage.from)} to ${km(stage.to)} km${best ? ` · your best ${long(best)}` : i === race.next ? ' · next' : ''}`, b);
    b.addEventListener('click', () => begin(i));
    return b;
  }
  function draw() {
    box.hidden = !on;
    if (!on || !race) return;
    quit.hidden = !race.on;
    list.textContent = '';
    if (race.on) {
      title.textContent = `Stage ${race.run.at + 1}: ${race.stage.name}`;
      sum.textContent = `${formatDistance(race.left)} to the finish. Resume to run on.`;
      return;
    }
    const { finished, stages, total } = race;
    title.textContent = `${stages.length} stages, one marathon`;
    sum.textContent = total !== null ? `You have run the marathon in ${long(total)}. Can you beat a stage?`
      : finished ? `${finished} of ${stages.length} stages finished. The times of all of them make your marathon.`
        : 'Run them in any order. The times of all of them make your marathon.';
    list.append(...stages.map(stageButton));
  }
  function hide() { chip.hidden = true; }
  function show() {
    if (!race?.on) return hide();
    const { run } = race;
    chip.hidden = false;
    chip.classList.toggle('hurry', run.spent);
    chip.classList.toggle('late', run.off > WIDE);
    time.textContent = long(run.t);
    head.textContent = run.off > WIDE ? 'Back to the course' : `${formatDistance(race.left)} left`;
    far.textContent = run.wait > 0 ? 'Get ready' : run.spent ? 'Out of breath' : perKm(run.t, race.done) || 'Go!';
    bar.style.width = `${Math.round(run.energy * 100)}%`;
  }
  /** Nobody races any more: the rider walks as usual. */
  function rest() {
    race?.stop();
    way.race(false);
    stage.limit.keep(null);
    me.legs = null;
    hide();
  }

  /** Running clothes for the player, and a field of other runners. Without them the race is run alone. */
  async function dress() {
    try {
      clothes ??= await dressRunners();
      others ??= new Runners(stage, clothes.cast, race.line);
      if (on) me.kit = clothes.mine;
    } catch (err) {
      console.warn('No other runners today', err);
    }
  }
  /** Barriers and police cars across the streets that meet the course. */
  function close(plan) {
    closed ??= new Closures(stage, stage.traffic.kinds, plan);
    closed.set(on);
    shield = plan.shield;
  }
  async function begin(which) {
    if (me.flight || flight.running) {
      title.textContent = 'Land before the start';
      return;
    }
    if (way.guide.on) {
      way.guide.end();
      way.follow();
    }
    way.stopPilot();
    act.menu();
    seen ??= trip.view;
    trip.view = 2; // from above, to see the field
    const { x, z, yaw } = race.place(race.stages[which].from);
    await game.journeys.jump([x, z, `Stage ${which + 1}`], { yaw });
    await dress();
    if (!on) return;
    travel.choose('foot', 'Runner');
    race.start(which);
    way.race(true);
    stage.limit.keep(shield, ['Stay on the course', 'The streets beyond are closed for the race']);
    at = race.run.s;
    begun = true;
    others?.gather(at);
    count = 0;
    me.legs = race.legs;
    show();
  }
  async function start() {
    on = true;
    draw();
    if (race) {
      closed.set(true);
      return dress();
    }
    title.textContent = 'Marking out the course…';
    try {
      const plan = await cityFile('marathon.json');
      race = new Marathon(plan, store.get('marathon', null));
      close(plan);
    } catch {
      title.textContent = 'No marathon today';
      return;
    }
    draw();
    dress();
  }
  function stop() {
    if (begun && me.travel === 'foot') travel.choose('foot'); // no runner any more
    on = begun = false;
    me.kit = null;
    if (seen !== null && trip.view === 2) trip.view = seen; // as before the race
    seen = null;
    others?.clear();
    fans?.clear();
    closed?.set(false);
    rest();
    draw();
  }
  quit.addEventListener('click', () => { rest(); draw(); });

  function finished({ at, t, helped, record, total, whole }) {
    stage.limit.keep(null);
    way.race(false);
    me.legs = null;
    store.set('marathon', race.record);
    hide();
    sound.bell();
    const more = helped ? 'The autopilot helped, so the time is not kept' : whole ? `That was the whole marathon, in ${long(total)}!` : `${race.finished} of ${race.stages.length} stages done`;
    say(`Stage ${at + 1} in ${long(t)}${record ? ', your best' : ''}`, more, 8000);
  }
  function tell(news) {
    if (news.go) { sound.bell(); say('Go!', `${formatDistance(race.left)} to the finish. Shift or a full push sprints, and costs strength`, 5200); }
    else if (news.finish) finished(news.finish);
    else if (news.water) say('Water', 'Some of your strength is back');
    else if (news.tired) say('Out of breath', 'Keep an even pace for a while');
    else if (news.off) say('Off the course', 'Follow the line on the map back to where you left it', 4000);
    else if (news.back) say('Back on the course');
  }
  return {
    start, stop, draw, show,
    /** Whether a stage is being run: no jumps, no vehicles and no metro. */
    get running() { return !!race?.on; },
    /** The way to the finish for the autopilot, which then counts as help. */
    track() { race.help(); return race.track; },
    get goal() { return race?.goal ?? null; },
    get leg() { return race?.leg ?? null; },
    /** For the big map, which takes nobody anywhere during a race. */
    get job() {
      if (!race?.on) return null;
      return { goal: { ...race.goal, street: '' }, leg: race.leg, carrying: true, hint: 'The line is your course · no jumping in a race', sub: `Stage ${race.run.at + 1}`, refusal: 'No jumps in a race' };
    },
    /** Call as time passes and the rider moves above ground. */
    step(dt) {
      if (on) closed?.show(stage.cam.position, dt);
      if (on) others?.step(dt, at = race.run?.s ?? at, !(race.run?.wait > 0), me);
      if (on && begun) {
        fans ??= spectators(stage, race, closed);
        fans?.step(dt, at, me);
        if (fans) sound.cheer(fans.near, fans.hands, me);
      }
      if (!race?.on) return;
      const news = race.step(dt, me.x, me.z, me.v), { run } = race;
      me.legs = race.legs;
      const left = Math.ceil(run?.wait ?? 0);
      if (left > 0 && left !== count) {
        count = left;
        say(String(left), race.stage.name, 1200);
      }
      if (news) tell(news);
      if (trip.time - shown > .2 || trip.time < shown) { shown = trip.time; show(); }
    }
  };
}

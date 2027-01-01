import { Closures } from '../traffic/closures.js';
import { GRID } from '../people/field.js';
import { dressRunners, Runners } from '../people/runners.js';
import { spectators } from '../people/spectators.js';
import { Marathon, long } from '../player/marathon.js';
import { RaceStands } from '../street/raceStands.js';
import { cityFile } from '../street/cityFiles.js';
import { formatDistance } from './mapSearch.js';
import { RacePanel } from './racePanel.js';

/** What is said on the way, by what happened: [head, text, how long]. */
const NEWS = {
  water: ['Water', 'Some of your strength is back'],
  tired: ['Out of breath', 'Keep an even pace for a while'],
  off: ['Off the course', 'Follow the line on the map back to where you left it', 4000],
  back: ['Back on the course']
};
/** What is said under the time of a finished stage. */
function ending(race, { helped, total, whole }) {
  if (helped) return 'The autopilot helped, so the time is not kept';
  return whole ? `That was the whole marathon, in ${long(total)}!` : `${race.finished} of ${race.stages.length} stages done`;
}

/** The marathon mode: the race on the course, the other runners, those who cheer and the closed streets. */
class MarathonMode {
  constructor(parts, game) {
    this.parts = parts;
    this.game = game;
    this.panel = new RacePanel(parts.$);
    this.on = this.begun = false;
    this.race = this.clothes = this.others = this.closed = this.stands = this.shield = this.fans = this.seen = null;
    this.at = this.count = 0;
    this.shown = -1;
    this.panel.quit.addEventListener('click', () => { this.rest(); this.draw(); });
  }
  draw() { this.panel.menu(this.on, this.race, i => this.begin(i)); }
  show() { this.panel.show(this.race); }

  /** Nobody races any more: the rider walks as usual. */
  rest() {
    this.race?.stop();
    this.release();
  }
  release() {
    const { way, stage, me } = this.parts;
    way.race(false);
    stage.limit.keep(null);
    me.legs = null;
    this.panel.hide();
  }
  /** Running clothes for the player, and a field of other runners. Without them the race is run alone. */
  async dress() {
    try {
      this.clothes ??= await dressRunners();
      this.others ??= new Runners(this.parts.stage, this.clothes.cast, this.race.line);
      if (this.on) this.parts.me.kit = this.clothes.mine;
    } catch (err) {
      console.warn('No other runners today', err);
    }
  }
  /** Opens the streets again and clears the course, or puts everything up. */
  open(yes) {
    this.closed?.set(!yes);
    this.stands?.set(!yes);
  }
  /** Barriers and police cars across the streets that meet the course, and the arches, signs and tables along it. */
  close(plan) {
    const { stage } = this.parts;
    this.closed ??= new Closures(stage, stage.traffic.kinds, plan);
    this.stands ??= new RaceStands(stage, plan, this.race);
    this.open(!this.on);
    this.shield = plan.shield;
  }
  async begin(which) {
    const { me, flight, way, act, trip } = this.parts;
    if (me.flight || flight.running) return this.panel.say('Land before the start');
    if (way.guide.on) {
      way.guide.end();
      way.follow();
    }
    way.stopPilot();
    act.menu();
    this.seen ??= trip.view;
    trip.view = 2; // from above, to see the field
    const { x, z, yaw } = this.race.grid(which, GRID);
    await this.game.journeys.jump([x, z, `Stage ${which + 1}`], { yaw });
    await this.dress();
    if (this.on) this.ready(which);
  }
  /** On the line: the countdown runs. */
  ready(which) {
    const { me, way, travel, stage } = this.parts, { race } = this;
    travel.choose('foot', 'Runner');
    race.start(which);
    way.race(true);
    stage.limit.keep(this.shield, ['Stay on the course', 'The streets beyond are closed for the race']);
    this.at = race.run.s;
    this.begun = true;
    this.others?.gather(this.at, race.gates[which] - 1); // between the legs of the arch
    this.count = 0;
    me.legs = race.legs;
    this.show();
  }
  async start() {
    this.on = true;
    this.draw();
    if (this.race) {
      this.open(false);
      return this.dress();
    }
    this.panel.say('Marking out the course…');
    try {
      const plan = await cityFile('marathon.json');
      this.race = new Marathon(plan, this.parts.store.get('marathon', null));
      this.close(plan);
    } catch {
      return this.panel.say('No marathon today');
    }
    this.draw();
    this.dress();
  }
  stop() {
    const { me, travel } = this.parts;
    if (this.begun && me.travel === 'foot') travel.choose('foot'); // no runner any more
    this.on = this.begun = false;
    me.kit = null;
    this.look();
    this.others?.clear();
    this.fans?.clear();
    this.open(true);
    this.rest();
    this.draw();
  }
  /** The view as before the race. */
  look() {
    const { trip } = this.parts;
    if (this.seen !== null && trip.view === 2) trip.view = this.seen;
    this.seen = null;
  }

  finished(finish) {
    const { store, sound, say } = this.parts, { race } = this;
    this.release();
    store.set('marathon', race.record);
    sound.bell();
    say(`Stage ${finish.at + 1} in ${long(finish.t)}${finish.record ? ', your best' : ''}`, ending(race, finish), 8000);
  }
  tell(news) {
    const { sound, say } = this.parts;
    if (news.finish) return this.finished(news.finish);
    if (news.go) {
      sound.bell();
      return say('Go!', `${formatDistance(this.race.left)} to the finish. Shift or a full push sprints, and costs strength`, 5200);
    }
    const what = Object.keys(NEWS).find(k => news[k]);
    if (what) say(...NEWS[what]);
  }
  /** Whether a stage is being run: no jumps, no vehicles and no metro. */
  get running() { return !!this.race?.on; }
  /** The way to the finish for the autopilot, which then counts as help. */
  track() { this.race.help(); return this.race.track; }
  get goal() { return this.race?.goal ?? null; }
  get leg() { return this.race?.leg ?? null; }
  /** For the big map, which takes nobody anywhere during a race. */
  get job() {
    const { race } = this;
    if (!race?.on) return null;
    return { goal: { ...race.goal, street: '' }, leg: race.leg, carrying: true, hint: 'The line is your course · no jumping in a race', sub: `Stage ${race.run.at + 1}`, refusal: 'No jumps in a race' };
  }
  /** Call as time passes and the rider moves above ground. */
  step(dt) {
    if (!this.on) return;
    const { stage, me } = this.parts, { race } = this;
    this.closed?.show(stage.cam.position, dt);
    this.stands?.show(me, dt);
    this.at = race?.run?.s ?? this.at;
    this.others?.step(dt, this.at, !(race.run?.wait > 0), me);
    if (this.begun) this.cheer(dt);
    if (race?.on) this.run(dt);
  }
  cheer(dt) {
    const { stage, me, sound } = this.parts;
    this.fans ??= spectators(stage, this.race, this.closed);
    if (!this.fans) return;
    this.fans.step(dt, this.at, me, this.stands.helpers);
    sound.cheer(this.fans.near, this.fans.hands, me);
  }
  run(dt) {
    const { me, trip } = this.parts, { race } = this, news = race.step(dt, me.x, me.z, me.v);
    me.legs = race.legs;
    this.countdown(Math.ceil(race.run?.wait ?? 0));
    if (news) this.tell(news);
    if (trip.time - this.shown <= .2 && trip.time >= this.shown) return;
    this.shown = trip.time;
    this.show();
  }
  countdown(left) {
    if (left <= 0 || left === this.count) return;
    this.count = left;
    this.parts.say(String(left), this.race.stage.name, 1200);
  }
}
/** `stage` is where runners are drawn: { scene, hi, ground, tiles, cam, traffic, limit }. `game` holds the parts that are made later. */
export const makeMarathon = (parts, game) => new MarathonMode(parts, game);

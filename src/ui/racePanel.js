import { WIDE, long, perKm } from '../player/marathon.js';
import { formatDistance } from './mapSearch.js';

const km = metres => (metres / 1000).toFixed(1);
function bit(tag, text, parent) {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
}
/** What stands beside the length of a stage in the list. */
function note(best, next) {
  if (best) return ` · your best ${long(best)}`;
  return next ? ' · next' : '';
}
function summary({ finished, stages, total }) {
  if (total !== null) return `You have run the marathon in ${long(total)}. Can you beat a stage?`;
  const how = finished ? `${finished} of ${stages.length} stages finished.` : 'Run them in any order.';
  return `${how} The times of all of them make your marathon.`;
}
function pace(race) {
  const { run } = race;
  if (run.wait > 0) return 'Get ready';
  return run.spent ? 'Out of breath' : perKm(run.t, race.done) || 'Go!';
}

/** The marathon on screen: the stages in the menu, and the time and strength during a race. */
export class RacePanel {
  constructor($) {
    Object.assign(this, { chip: $('#race'), time: $('#raceTime'), head: $('#raceHead'), far: $('#raceFar'), bar: $('#raceBar') });
    Object.assign(this, { box: $('#marathon'), title: $('#marathonHead'), sum: $('#marathonSum'), list: $('#stageList'), quit: $('#stageQuit') });
  }
  say(text) { this.title.textContent = text; }
  /** The menu. `begin(i)` starts a stage. */
  menu(on, race, begin) {
    this.box.hidden = !on;
    if (!on || !race) return;
    this.quit.hidden = !race.on;
    this.list.textContent = '';
    if (race.on) {
      this.say(`Stage ${race.run.at + 1}: ${race.stage.name}`);
      this.sum.textContent = `${formatDistance(race.left)} to the finish. Resume to run on.`;
      return;
    }
    this.say(`${race.stages.length} stages, one marathon`);
    this.sum.textContent = summary(race);
    this.list.append(...race.stages.map((stage, i) => this.stage(race, stage, i, begin)));
  }
  stage(race, stage, i, begin) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'job';
    bit('b', `${i + 1}. ${stage.name}`, b);
    bit('span', `${km(stage.from)} to ${km(stage.to)} km${note(race.record.best[i], i === race.next)}`, b);
    b.addEventListener('click', () => begin(i));
    return b;
  }
  hide() { this.chip.hidden = true; }
  show(race) {
    if (!race?.on) return this.hide();
    const { run } = race, lost = run.off > WIDE;
    this.chip.hidden = false;
    this.chip.classList.toggle('hurry', run.spent);
    this.chip.classList.toggle('late', lost);
    this.time.textContent = long(run.t);
    this.head.textContent = lost ? 'Back to the course' : `${formatDistance(race.left)} left`;
    this.far.textContent = pace(race);
    this.bar.style.width = `${Math.round(run.energy * 100)}%`;
  }
}

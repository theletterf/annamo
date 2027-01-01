/* Illustrative routines in local game hours, later in the evening than in many places. These are tendencies, not a timetable. */
import frame from './frame.json' with { type: 'json' };
import { metres } from '../../src/shared/frame.js';
const at = metres(frame);
const around = (name, lon, lat, radius, walkers, tables) => [name, ...at(lon, lat).map(Math.round), radius, walkers, tables];

export const RHYTHMS = {
  footfall: {
    weekday: [[0,.26],[2,.12],[5,.08],[7,.45],[8.5,.9],[11,.66],[13.5,.86],[15.5,.56],[18,.9],[20,.98],[22,.62],[24,.26]],
    saturday: [[0,.5],[4,.13],[8,.24],[11,.75],[13.5,.9],[15.5,.68],[19,1],[23,.8],[24,.5]],
    sunday: [[0,.44],[4,.1],[8,.24],[11,.62],[13,.76],[16,.6],[19,.82],[23,.42],[24,.44]],
  },
  terraces: [[0,.46],[2,.12],[6,.04],[8,.46],[11,.44],[13.5,.9],[16,.46],[18.5,.72],[21,.98],[23,.78],[24,.46]],
  homes: [[0,.18],[3,.055],[6,.18],[7.5,.4],[11,.12],[17,.18],[20.5,.72],[23,.6],[24,.18]],
  school: [[0,0],[7.4,0],[8.2,1],[8.9,0],[13,0],[13.8,.8],[14.6,.25],[16.3,.9],[17.2,0],[24,0]],
  dogs: [[0,.3],[5,.3],[8,.95],[11,.55],[15,.4],[19.5,.98],[22,.75],[24,.3]],
  // Centre and approximate radius. Footfall and terrace multipliers.
  districts: [
    around('Centro storico', 12.4768, 41.8985, 1000, 1.18, 1.15),
    around('Trastevere', 12.4700, 41.8890, 600, 1.05, 1.26),
    around('Borgo and Prati', 12.4630, 41.9070, 900, 1.08, 1),
    around('Monti and Esquilino', 12.4980, 41.8950, 800, 1.1, 1.05),
    around('Testaccio', 12.4760, 41.8780, 500, .95, 1.18),
    around('San Lorenzo', 12.5150, 41.8980, 500, .95, 1.2),
    around('Pigneto', 12.5290, 41.8890, 600, .9, 1.22),
    around('Garbatella', 12.4890, 41.8620, 700, .82, .95),
    around('Tuscolano', 12.5420, 41.8700, 1400, .95, .9),
    around('Parioli', 12.4900, 41.9250, 1100, .68, .82),
    around('EUR', 12.4700, 41.8320, 1300, .7, .65),
    around('Appia Antica', 12.5200, 41.8540, 1300, .35, .4),
  ],
  sundayClosed: [2,3,7,8,10,11,12,13,15,17,18,19,22,24,27],
};

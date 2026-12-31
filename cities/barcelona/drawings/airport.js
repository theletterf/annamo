import { Sheet } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/once.js';
/* The terminals of the airport, on the outlines of the land registry and at the heights of the laser survey: walls of glass between slim
   posts and pale floors under flat white roofs. Drawn by eye. */
const glass = once(() => {
  const s = new Sheet(6, 8, 48); s.tall = true; s.r(0, 0, 6, 8, '#d9dcda');
  for (const y of [0, 4]) { s.r(0, y + .35, 6, 3.3, '#3f6274'); s.r(0, y + 2.6, 6, .5, '#567c8d'); for (let i = 0; i < 4; i++) s.r(i * 1.5, y + .35, .09, 3.3, '#aeb8bc'); }
  return s;
});
export function terminal(w, units) {
  w.clad(units, glass(), u => u.h).roofs(units, u => u.h, '#e4e3dd');
}

/* The small volumes on the aprons, the heads of the boarding bridges above all: plain pale boxes, with no windows or roof gardens of a home. */
export function bridgeHead(w, units) {
  for (const u of units) { const up = u.base - w.base; w.block(u.ring, up - 1, up + u.h, '#cfd2cf', null, '#b9bcb9'); }
}
export const HEADS = [309185, 332146, 544774, 666847, 767196, 792748, 978058, 987480, 993467, 1172444, 1175459, 1276511, 1676629, 1733736, 1770530, 1902980, 1961902,
  2054261, 2114784, 2348654, 2423392, 2534394, 2750830, 2813628, 3028283, 3061795, 3065827, 3171382, 3221813, 3223199, 3332561, 3958813, 4002089, 4071068, 4149750, 4295589,
  4304889, 4309196, 4323636, 4335939, 4355934, 4424468, 4516018, 4687218, 4894776, 5041619, 5354093, 5394960, 5508759, 5590237, 5637817, 5837532, 5957640, 6043545, 6057991,
  6177048, 6295184, 6443152, 6674129, 6737175, 7166473, 7201558, 7984044, 8478089, 8600300, 8788813];

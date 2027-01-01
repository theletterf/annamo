import { arrow, siteMark } from './mapMarks.js';
import { bounds } from '../shared/ring.js';
/* A place below ground on paper: its galleries, the stretches that are not certain, the way out. It takes the place of the city on both maps while one is down there. */
const ROCK = '#2b1d13', OPEN = '#dcbc8c', UNSURE = '#a9a59c', WALL = '#fff3dc', NEAR = 9; // NEAR: pixels to the metre on the little map
const BARS = [2, 5, 10, 20, 50]; // metres a scale bar may stand for

/** `at` leads from the city's metres to pixels; a wall is drawn `w` wide. */
function galleries(g, { origin: [ox, oz], floors, rings }, at, w) {
  const path = list => { g.beginPath(); for (const r of list) { for (let i = 0; i < r.length; i += 2) { const [x, y] = at(r[i] + ox, r[i + 1] + oz); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); } };
  g.lineJoin = 'round';
  // the walls first and twice as wide: the floors cover their inner half
  path(rings); g.lineWidth = w * 2; g.strokeStyle = WALL; g.stroke();
  for (const [kind, list] of floors) { path(list); g.fillStyle = kind === 1 ? UNSURE : OPEN; g.fill('evenodd'); g.lineWidth = .5; g.strokeStyle = g.fillStyle; g.stroke(); }
}
/** Calls `mark(x, z, stair)` for the way out and for every flight of stairs, in the city's metres; the way out has no stair. */
function doors({ origin: [ox, oz], way, stairs = [] }, mark) {
  if (way) mark(way[0] + ox, way[1] + oz);
  for (const s of stairs) mark(s.way[0] + ox, s.way[1] + oz, s);
}
/** A flight of stairs: a white square with an arrow up or down. */
function stairMark(g, x, y, r, { down }) {
  g.save(); g.translate(x, y); g.fillStyle = '#fff'; g.strokeStyle = ROCK; g.lineWidth = r * .25; g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, r * .3); g.fill(); g.stroke();
  if (!down) g.scale(1, -1);
  g.fillStyle = '#1f6fd6'; g.beginPath(); g.moveTo(-r * .65, 0); g.lineTo(r * .65, 0); g.lineTo(0, r * .7); g.closePath(); g.fill(); g.fillRect(-r * .2, -r * .7, r * .4, r * .75); g.restore();
}
/** The box a plan fills, in the city's metres, with some rock around it. */
export function frameOf({ origin: [ox, oz], rings }) {
  const [x0, z0, x1, z1] = bounds(rings.flat()), rock = 2 + .07 * Math.max(x1 - x0, z1 - z0); // the view crops a little of what it is given
  return [x0 + ox - rock, z0 + oz - rock, x1 + ox + rock, z1 + oz + rock];
}
/** The longest scale bar that fits in `room` pixels, in metres. */
export const barFor = (k, room) => BARS.findLast(m => m * k <= room) ?? BARS[0];

/** The little map: what is ahead is up. */
export function miniCave(cv, plan, me) {
  const g = cv.getContext('2d'), n = cv.width;
  g.save(); g.clearRect(0, 0, n, n); g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, 7); g.clip(); g.fillStyle = ROCK; g.fillRect(0, 0, n, n);
  g.translate(n / 2, n * .62); g.save(); g.rotate(-me.yaw);
  const at = (a, b) => [(a - me.x) * NEAR, (b - me.z) * NEAR];
  galleries(g, plan, at, 2);
  doors(plan, (x, z, stair) => {
    g.save(); g.translate(...at(x, z)); g.rotate(me.yaw); if (stair) stairMark(g, 0, 0, 8, stair); else siteMark(g, 0, 0, 10, true, true); g.restore();
  });
  g.restore();
  arrow(g); g.restore();
}
/** The big map, drawn through its `view`. */
export function paintCave(g, view, plan, me) {
  const { cv, ratio: r } = view, text = (t, x, y, s) => { g.font = `700 ${s * r}px Jost, system-ui, sans-serif`; g.fillText(t, x, y); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ROCK; g.fillRect(0, 0, cv.width, cv.height);
  galleries(g, plan, (x, z) => view.scr(x, z), 1.6 * r);
  doors(plan, (px, pz, stair) => {
    const [x, y] = view.scr(px, pz), words = stair ? stair.down ? 'Stairs down' : 'Stairs up' : 'Way out';
    if (stair) stairMark(g, x, y, 8 * r, stair); else siteMark(g, x, y, 9 * r, true, true);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4 * r; g.strokeStyle = ROCK; g.fillStyle = WALL;
    g.font = `700 ${13 * r}px Jost, system-ui, sans-serif`; g.strokeText(words, x, y - 20 * r); text(words, x, y - 20 * r, 13);
  });
  const [a, b] = view.scr(me.x, me.z); g.save(); g.translate(a, b); g.rotate(me.yaw); g.scale(r * 1.15, r * 1.15); arrow(g); g.restore();
  const m = barFor(view.k, 160 * r), left = 24 * r, foot = cv.height - 30 * r;
  g.fillStyle = ROCK; g.beginPath(); g.roundRect(left - 10 * r, foot - 24 * r, m * view.k + 20 * r, 36 * r, 8 * r); g.fill();
  g.fillStyle = WALL; g.fillRect(left, foot, m * view.k, 3 * r); g.textAlign = 'left'; text(`${m} m`, left, foot - 12 * r, 13);
}

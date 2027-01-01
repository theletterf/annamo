import { CELL, MARBLE, ROAD, SUPPOSED, SURVEYED } from '../history/plans.js';
/* The plans of another time on the little map and the big one. */
const INK = [[ROAD, '#4d5f78', .8], [MARBLE, '#7d7468', .8], [SUPPOSED, '#c98a12', .95], [SURVEYED, '#b0331b', 1]];
/** The outlines of a square, once for each way of drawing; they count in metres from its corner. */
function paths(s) {
  return s.paths ??= INK.map(([drawn, color, alpha]) => {
    const own = s.plans.filter(p => p.drawn === drawn); if (!own.length) return null;
    const path = new Path2D();
    for (const { shapes } of own) for (const rings of shapes) for (const r of rings) { for (let i = 0; i < r.length; i += 2) path[i ? 'lineTo' : 'moveTo'](r[i] - s.x, r[i + 1] - s.z); path.closePath(); }
    return { path, color, alpha };
  }).filter(Boolean);
}
/** Draws them into a picture whose unit is a metre, counted from (x, z). `sees` says whether a square is in sight. */
export function drawPast(g, { squares }, x, z, line, sees) {
  for (const s of squares.values()) {
    if (!sees(s.x, s.z, CELL)) continue;
    g.save(); g.translate(s.x - x, s.z - z); g.lineWidth = line;
    for (const { path, color, alpha } of paths(s)) { g.globalAlpha = alpha; g.fillStyle = g.strokeStyle = color; g.fill(path, 'evenodd'); g.stroke(path); }
    g.restore();
  }
}

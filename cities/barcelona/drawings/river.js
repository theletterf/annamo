import { Sheet, Work, hash, tint } from '../../../src/landmarks/kit.js';
import { once } from '../../../src/landmarks/once.js';
import { H, lower } from '../../../src/shared/land.js';
import { river } from '../../../src/shared/river.js';
import { beam, railing } from './seafront.js';
import { brick } from './sangenis.js';
import { way } from './sangenisPlan.js';
import { RAMP, near, ramps, walls } from './riverPlan.js';
/* The walls of the Besòs with their coping and railing, and the ramps down to the meadows. Heights are the survey's (tools/passes/river.py); the look is
   after photographs, the railing and the width of the ramps are estimates. */
const concrete = once(() => {
  const s = new Sheet(12, 5, 80), g = s.g; s.r(0, 0, 12, 5, '#a8a294');
  for (let i = 0; i < 5; i++) s.r(i * 2.4, 0, 2.4, 5, `rgba(${hash(i, 3) < .5 ? '60,54,44' : '226,220,204'},${.03 + hash(i, 4) * .06})`).r(i * 2.4, 0, .025, 5, 'rgba(40,36,30,.5)');
  for (let y = 1.2; y < 5; y += 1.2) s.r(0, y, 12, .015, 'rgba(40,36,30,.28)');
  // damp from below, and dark streaks from the top down
  const f = g.createLinearGradient(0, 0, 0, g.canvas.height); f.addColorStop(0, 'rgba(40,36,28,.30)'); f.addColorStop(.16, 'rgba(40,36,28,0)'); f.addColorStop(.75, 'rgba(52,58,38,0)'); f.addColorStop(1, 'rgba(52,58,38,.42)'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = f; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
  s.stains(46, .06); return s;
});
const STONE = '#b9b4a6', GROUND = '#9c988d';
const up = p => H(...p, false) + .15, low = p => H(...p, true);
/** A wall between two grounds, with its coping and railing; `gap(m, l)` says where a way goes through, `side` what it is built of, and how far its foot stands out. */
function wall(w, pieces, mine, solid, deck, gap, side = concrete, cap = STONE, foot = .38) {
  const { W, H: tall } = side();
  for (const { a, b, nx, nz, s, l } of pieces) {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!mine(...m)) continue;
    const ya = up(a), yb = up(b), la = low(a), lb = low(b), fall = Math.max(ya - la, yb - lb); if (fall < .5) continue;
    const open = gap(m, l), over = Math.max(...[a, m, b].map(p => deck(...p))), off = d => q => [q[0] + nx * d, q[1] + nz * d], [A, B] = [a, b].map(off(.05)), [C, D] = [a, b].map(off(foot));
    const top = Math.min(ya, yb), base = Math.min(la, lb), bridged = over > base + 1.5, block = (p, q, lo, hi) => { if (hi > lo) solid.push(Object.assign([...p, ...q], { lo, hi })); };
    w.tri(side(), [[C[0], la - .5, C[1]], [D[0], lb - .5, D[1]], [B[0], yb, B[1]], [A[0], ya, A[1]]], [[s / W, 0], [(s + l) / W, 0], [(s + l) / W, (yb - lb + .5) / tall], [s / W, (ya - la + .5) / tall]], [nx, .07, nz]);
    if (open) continue; // the ramp fills the gap
    block(a, b, base, bridged ? Math.min(top, over) - 1.2 : top + 1.1);
    if (bridged && over < top + 3) continue;
    w.solid.push(beam([a[0], ya + .06, a[1]], [b[0], yb + .06, b[1]], .55, .22, cap)); railing(w, [[...a, ya + .14], [...b, yb + .14]]);
  }
}
/** The walls round the canal and the marina of Badalona (tools/passes/harbor.py), and the brick one between two roads in el Carmel (tools/split_street.py). */
export function buildHarbor(group, basins, mine, solid, deck) {
  const w = new Work([], 0); for (const b of basins) b.look === 'brick' ? wall(w, walls(1, b.line), mine, solid, deck, way, brick, '#7d5040', .06) : wall(w, walls(2, b.line), mine, solid, deck, () => false); w.done(group);
}
/** What stands on one tile: `mine(x, z)` says whether a place belongs to it, `deck(x, z)` how high a bridge lies there, or -Infinity. */
export function buildRiver(group, mine, solid, deck) {
  const w = new Work([], 0); wall(w, walls(2), mine, solid, deck, (m, l) => ramps().some(r => near(r, ...m)[0] < RAMP / 2 + .25 || Math.hypot(r[0][0] - m[0], r[0][1] - m[1]) < l));
  { const [[p, q], [x, z]] = river.axis.slice(-2), l = Math.hypot(x - p, z - q), nx = (z - q) / l * 38, nz = (p - x) / l * 38; if (mine(x, z)) solid.push(Object.assign([x - nx, z - nz, x + nx, z + nz], { lo: -4, hi: 2 })); } // at its mouth it gets deep
  for (const r of ramps()) for (let i = 0; i + 1 < r.length; i++) {
    const [a, b] = [r[i], r[i + 1]]; if (!mine((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, h = RAMP / 2, n = Math.ceil(l / 8);
    w.solid.push(beam([a[0], a[2] - .12, a[1]], [b[0], b[2] - .12, b[1]], RAMP, .24, GROUND));
    for (const e of [-1, 1]) for (let k = 0; k < n; k++) {
      const p = t => [a[0] + (b[0] - a[0]) * t + nx * h * e, a[1] + (b[1] - a[1]) * t + nz * h * e, a[2] + (b[2] - a[2]) * t], c = p(k / n), d = p((k + 1) / n), lc = low([c[0], c[1]]), ld = low([d[0], d[1]]); if (Math.max(c[2] - lc, d[2] - ld) < .35) continue;
      w.tri(concrete(), [[c[0], lc - .4, c[1]], [d[0], ld - .4, d[1]], [d[0], d[2], d[1]], [c[0], c[2], c[1]]], [[0, 0], [l / n / 12, 0], [l / n / 12, (d[2] - ld) / 5], [0, (c[2] - lc) / 5]], [nx * e, 0, nz * e]);
      if (i === 0 && k * l / n < 3 || !lower(c[0] + nx * e, c[1] + nz * e) || !lower(d[0] + nx * e, d[1] + nz * e)) continue; // the head of the ramp stays open, and the wall is a railing of its own
      railing(w, [c, d]); solid.push(Object.assign([c[0], c[1], d[0], d[1]], { lo: Math.min(lc, ld), hi: Math.max(c[2], d[2]) + 1 }));
    }
  }
  w.done(group);
}

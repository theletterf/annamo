import { LOOK } from './mesher.js';
import { place } from './models.js';
import { BRICK, BRONZE, CONCRETE, DARK, GOLD, MARBLE, Site, TILES, TRAVERTINE, oval } from './site.js';

/* The great buildings, each kind drawn from its size: [metres across, metres from back to front, metres high]. How they looked above their plans is a guess, as in every model of the old city. */
const FOOT = -5; // how far walls go into the ground, which is level only on the whole
const marble = { color: MARBLE, look: LOOK.plain }, block = { color: MARBLE, look: LOOK.ashlar }, stone = { color: TRAVERTINE, look: LOOK.ashlar }, brick = { color: BRICK, look: LOOK.brick }, tiles = { color: TILES, look: LOOK.tiles };
const arches = { color: TRAVERTINE, look: LOOK.arches }, seats = { color: '#d9ceb6', look: LOOK.seats }, sand = { color: '#d8bd8c', look: LOOK.plain }, bronze = { color: BRONZE, look: LOOK.tiles }, dark = { color: DARK, look: LOOK.plain };
const PLASTER = { color: '#d9b48a', look: LOOK.plain };
const half = Math.PI / 2;

/** A temple on its podium: columns in front, and along the sides if it is broad. `v`, `u`: its middle. */
function temple(s, { size: [w, l, h] }, u = 0, v = 0) {
  const pod = Math.min(4.5, h * .15), high = h * .5, beam = h * .1, n = w > 40 ? 9 : w > 26 ? 7 : w > 14 ? 5 : 3, r = high / 19;
  const hw = w / 2, hl = l / 2, steps = Math.min(l * .16, pod * 1.3), a = hw - r * 1.6, front = v + hl - steps - r * 1.6, every = 2 * a / n, porch = every * (w > 20 ? 2.3 : 1.7);
  s.box([u - hw, u + hw], [v - hl, v + hl - steps], [FOOT, pod], block);
  for (let i = 0; i < 6; i++) s.box([u - hw * .82, u + hw * .82], [v + hl - steps, v + hl - steps * i / 6], [FOOT, pod * (i + .5) / 6], marble, { solid: false });
  s.stop(u - hw, u + hw, v + hl - steps, v + hl);
  const mine = { solid: false };
  s.row([u - a, front], [u + a, front], every, pod, high, r, mine);
  if (w > 20) for (const k of [-1, 1]) s.row([u + k * a, front - every], [u + k * a, v - hl + r * 2], every * 1.1, pod, high, r, mine);
  else for (const k of [-1, 1]) s.column(u + k * a, front - every, pod, high, r, mine);
  const c = w > 20 ? hw - every * 1.15 : a;
  s.box([u - c, u + c], [v - hl + .6, front - porch], [pod, pod + high], block, { solid: false, top: null });
  s.wall([u - c * .3, front - porch + .05], [u + c * .3, front - porch + .05], pod, pod + high * .75, { color: BRONZE, look: LOOK.plain });
  s.box([u - hw + .2, u + hw - .2], [v - hl + .2, v + hl - steps - .2], [pod + high, pod + high + beam], marble, { solid: false });
  s.gable([u - hw + .2, u + hw - .2], [v - hl + .2, v + hl - steps - .2], pod + high + beam, Math.min(h - pod - high - beam, w * .24), { roof: h > 30 ? bronze : tiles });
}

/** A covered walk along the inside of a court: a wall behind, columns before it and a roof that leans on both. */
function walk(s, a, b, [iu, iv], { deep, high }) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / long, dv = (b[1] - a[1]) / long;
  const p = [a[0] + iu * deep + du * deep, a[1] + iv * deep + dv * deep], q = [b[0] + iu * deep - du * deep, b[1] + iv * deep - dv * deep];
  s.row(p, q, 4.6, 0, high, high / 17);
  const outer = high * 1.42, lip = high * 1.16;
  s.face([[...p, lip], [...q, lip], [b[0], b[1], outer], [a[0], a[1], outer]], tiles, [[0, 0], [long, 0], [long, deep], [0, deep]]);
  s.face([[...p, high], [...q, high], [...q, lip], [...p, lip]], marble);
  s.face([[...q, high], [...p, high], [a[0], a[1], high], [b[0], b[1], high]], { color: '#8a5a3a', look: LOOK.plain });
}
/** One end of a court, `k` 1 for the front and -1 for the back: shut, or with a gate in its middle. */
function courtEnd(s, k, open, { iu, iv, v, h, skin, deep, high }) {
  const gate = 5, side = k > 0 ? [iv, v] : [-v, -iv];
  if (!open) {
    s.box([-iu, iu], side, [FOOT, h * .9], skin);
    walk(s, [-iu, k * iv], [iu, k * iv], [0, -k], { deep, high });
    return;
  }
  s.box([gate + 3, iu], side, [FOOT, h * .9], skin);
  s.box([-iu, -gate - 3], side, [FOOT, h * .9], skin);
  s.archway([-gate - 3, gate + 3], [side[0] - .8, side[1] + .8], h * 1.05, { r: 3.4, spring: h * .45, foot: FOOT }, marble);
  for (const j of [-1, 1]) walk(s, [j * iu, k * iv], [j * (gate + 1), k * iv], [0, -k], { deep, high });
}
/** A court with a wall round it, walks inside and a gate at the front, and one at the back unless something stands there. */
function court(s, { size: [w, l, h], kind, green }, back = true) {
  const u = w / 2, v = l / 2, t = .9, iu = u - t, iv = v - t, deep = Math.min(9, Math.max(4, Math.min(w, l) * .1)), high = h * .62, skin = kind === 'ludus' ? PLASTER : block;
  for (const side of [[-u, -iu], [iu, u]]) s.box(side, [-v, v], [FOOT, h * .9], skin);
  for (const k of [-1, 1]) walk(s, [k * iu, k * -iv], [k * iu, k * iv], [-k, 0], { deep, high });
  courtEnd(s, 1, true, { iu, iv, v, h, skin, deep, high });
  courtEnd(s, -1, back, { iu, iv, v, h, skin, deep, high });
  if (green) s.box([-3, 3], [-l * .3, l * .3], [-1, .6], marble, { top: { color: '#5f93a0', look: LOOK.plain } });
}
function precinct(s, m) {
  const { size: [w, l, h], temple: [tw, tl], twin, open } = m, high = Math.max(h * 1.25, tw * .68);
  if (open) { // a terrace with columns along its sides, and nothing to shut it
    for (const k of [-1, 1]) for (const d of [0, 5]) s.row([k * (w / 2 - 2 - d), -l / 2 + 2], [k * (w / 2 - 2 - d), l / 2 - 2], 5, 0, h * .42, h * .42 / 17);
    for (const k of [-1, 1]) s.box([k * (w / 2 - 4.5) - 3.6, k * (w / 2 - 4.5) + 3.6], [-l / 2 + 1, l / 2 - 1], [h * .42, h * .52], marble, { solid: false });
    s.box([-2.2, 2.2], [l / 2 - 9.6, l / 2 - 6.8], [FOOT, 1.5], marble); // the altar
  } else court(s, m, false);
  const back = open ? 0 : -l / 2 + tl / 2 + Math.min(6, l * .05);
  for (const u of twin ? [-w * .2, w * .2] : [0]) temple(s, { size: [tw, tl, high] }, u, back);
}

const WAY = 4.8; // metres high: the ways through under the seats, and the wall round the arena above them
/** The cross section of rows of seats, `deep` metres from the outer wall to the first row: arches outside, seats inside. */
function bowl(h, deep, { storeys = 3, low = WAY, skin = arches } = {}) {
  const attic = h * .78;
  return [[0, FOOT, skin, attic / storeys], [0, attic, stone], [0, h, marble], [-1.6, h, marble], [-1.6, h * .8, marble], [-deep * .24, h * .8, seats], [-deep * .62, h * .42, marble], [-deep * .64, h * .36, seats], [-deep, low, marble], [-deep, FOOT, marble]];
}
const side = ([u, v, a, b], out) => [u + a * out, v + b * out];
/** One piece of the seats, shut on all sides, or with a way through under it. */
function rows(s, run, profile, open) {
  const deep = profile.at(-1)[0];
  s.sweep(run, profile, { lift: open ? WAY : null, bay: (profile[0][3] ?? 6) * .52 });
  if (open) return;
  for (const out of [0, deep]) for (let i = 1; i < run.length; i++) s.stopLine(side(run[i - 1], out), side(run[i], out));
  for (const at of [run[0], run.at(-1)]) s.stopLine(side(at, 0), side(at, deep));
}
/** Cuts a path where a way through begins or ends: [[the piece, whether it is a way through], ...]. */
function runs(path, gaps) {
  const open = i => gaps.some(([from, to]) => { const d = (path[i - 1][4] + path[i][4]) / 2; return d > from && d < to; }), out = [];
  for (let i = 1; i < path.length; i++) {
    if (!out.length || out.at(-1)[1] !== open(i)) out.push([[path[i - 1]], open(i)]);
    out.at(-1)[0].push(path[i]);
  }
  return out;
}
/** Sets rows of seats along a path, with ways through at the places in `gaps`: [from, to] in metres along it. */
function seating(s, path, profile, gaps = []) {
  const low = profile.map(([out, y, ...more]) => [out, Math.min(y, WAY), ...more]);
  runs(path, gaps).forEach(([run, open], i) => {
    rows(s, run, profile, open);
    if (i) s.end(run[0], low, open);
  });
}
/** Cuts a path so that a way through of `wide` metres begins and ends where asked. */
function withGap(path, middle, wide) {
  const cut = [middle - wide / 2, middle + wide / 2], out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1], q = path[i];
    for (const c of cut) if (c > p[4] && c < q[4]) { const t = (c - p[4]) / (q[4] - p[4]); out.push(p.map((x, k) => x + (q[k] - x) * t)); }
    out.push(q);
  }
  return [out, cut];
}

const ARENA = [28, 44]; // half its width and length
function amphitheatre(s, { size: [w, l, h] }) {
  // the rows end at an oval of their own, or the ways in would close up towards the arena
  const ru = w / 2 - 1, rv = l / 2 - 1, deep = ru - ARENA[0];
  let path = oval(ru, rv, -Math.PI, Math.PI, 72).map(([u, v, , , d]) => [u, v, u * (1 - ARENA[0] / ru) / deep, v * (1 - ARENA[1] / rv) / deep, d]);
  const long = path.at(-1)[4], gaps = [];
  for (const at of [long * .25, long * .75]) { const [next, gap] = withGap(path, at, 11); path = next; gaps.push(gap); }
  seating(s, path, bowl(h, deep), gaps);
  s.face(oval(ARENA[0] + 1, ARENA[1] + 1, 0, 2 * Math.PI, 40).slice(1).reverse().map(([u, v]) => [u, v, .12]), sand);
}

/** Straight sides, and a half circle at the back. */
function horseshoe(w, l, mouth) {
  const r = w / 2, turn = -l / 2 + r, end = l / 2 - mouth, path = [[r, end, 1, 0, 0]], step = (end - turn) / 24;
  for (let i = 1; i <= 24; i++) path.push([r, end - step * i, 1, 0, step * i]);
  const at = path.at(-1)[4], bend = oval(r, r, 0, -Math.PI, 30);
  for (const [u, v, a, b, d] of bend.slice(1)) path.push([u, v + turn, a, b, at + d]);
  const more = path.at(-1)[4];
  for (let i = 1; i <= 24; i++) path.push([-r, turn + step * i, -1, 0, more + step * i]);
  return path;
}
function spine(s, w, l) {
  const a = -l / 2 + w * .72, b = l / 2 - w * 1.15;
  s.box([-3.5, 3.5], [a, b], [-1, 1.5], marble);
  for (const v of [a - 5, b + 5]) {
    s.solid.disc(...s.on(0, v), 4.6);
    s.drum(0, v, [4.6, 4.6], [-1, 1.6], marble, { n: 16 }); s.disk(0, v, 4.6, 1.6, marble, 16);
    for (const k of [0, 1, 2]) s.drum(Math.cos(k * 2.1) * 2.1, v + Math.sin(k * 2.1) * 2.1, [1.3, .25], [1.6, 7.5], { color: GOLD, look: LOOK.plain }, { n: 10 });
  }
  for (const [v, h] of [[(a + b) / 2, 25], [a + (b - a) * .24, 31]]) { // the obelisks of Augustus and of Thebes stand in two squares of today
    s.box([-2, 2], [v - 2, v + 2], [1.5, 5], marble, { solid: false });
    s.needle(0, v, 1.35, 5, h);
  }
  for (const k of [.1, .36, .64, .78, .92]) s.column(0, a + (b - a) * k, 1.5, 7, .5, { solid: false });
}
function circus(s, { size: [w, l, h], bare, shut }) {
  const mouth = bare ? 1 : 16, deep = bare ? 24 : 28, whole = horseshoe(w - 1, l, mouth), [path, gap] = withGap(whole, whole.at(-1)[4] / 2, 9);
  const profile = bowl(h, deep, { storeys: bare ? 2 : 3 });
  seating(s, path, profile, shut ? [] : [gap]);
  for (const at of [path[0], path.at(-1)]) s.end(at, profile, at === path[0]);
  if (bare) { s.archway([-w / 2 + deep, w / 2 - deep], [l / 2 - 3, l / 2], 10, { r: 4, spring: 4.5, foot: FOOT }, block); return; }
  const wide = w - 2 * deep, n = 12, each = wide / n; // the gates of the chariots; the middle one is the way in
  for (let i = 0; i < n; i++) {
    const u = -wide / 2 + each * i;
    s.archway([u, u + each], [l / 2 - 11, l / 2], 10, { r: each * .36, spring: 4, foot: FOOT }, block);
  }
  for (const k of [-1, 1]) s.box([k * (wide / 2 + 7) - 7, k * (wide / 2 + 7) + 7], [l / 2 - 17, l / 2 + 12], [FOOT, 17], stone);
  spine(s, w, l);
}

function theatre(s, m) {
  const { size: [w, l, h], temple: top } = m, r = w / 2 - 1, deep = r * .62, stage = l - r, v = l / 2 - stage;
  const path = oval(r, r, -Math.PI, 0, 36).map(([u, z, ...more]) => [u, z + v, ...more]), profile = bowl(h, deep);
  seating(s, path, profile);
  for (const at of [path[0], path.at(-1)]) s.end(at, profile, at !== path[0]);
  s.disk(0, v - .5, r - deep, .3, { color: '#c9b79c', look: LOOK.plain });
  const y = h * .86;
  s.box([-r * .97, r * .97], [v + stage * .45, v + stage - 1], [FOOT, y], arches, { bay: 5, storey: y / 3, top: null });
  s.across([-r * .97, r * .97], [v + stage * .45, v + stage - 1], y, 4);
  for (const k of [0, 1]) s.row([-r * .6, v + stage * .45 - 1.4], [r * .6, v + stage * .45 - 1.4], 4.5, 1.5 + k * y * .45, y * .4, y * .022, { solid: false });
  s.box([-r * .62, r * .62], [v + stage * .1, v + stage * .45], [FOOT, 1.5], marble);
  s.stopLine([-r, v], [-r * .97, v + stage * .45]); s.stopLine([r, v], [r * .97, v + stage * .45]);
  if (top) { // it crowns the seats: they lead up to it like stairs
    s.box([-top[0] / 2, top[0] / 2], [-l / 2 + 2, -l / 2 + 2 + top[1]], [FOOT, h * .8], stone, { solid: false });
    const up = Object.create(s); up.floor = s.floor + h * .8; up.solid = NOTHING;
    temple(up, { size: [top[0], top[1], 20] }, 0, -l / 2 + 2 + top[1] / 2);
  }
}
const NOTHING = { wall() {}, ring() {}, disc() {} };

function rotunda(s, { size: [w, l, h] }) {
  const r = w / 2, v = -l / 2 + r, wall = h * .68, porch = l / 2, k = 17;
  s.drum(0, v, [r, r], [FOOT, wall], brick, { n: 48 }); s.solid.disc(...s.on(0, v), r);
  s.drum(0, v, [r, r - 1.2], [wall, wall + .4], marble, { n: 48 });
  for (let i = 0; i < 4; i++) { const a = r - 1.2 - i * 1.5; s.drum(0, v, [a, a], [wall + i * 1.3, wall + (i + 1) * 1.3], bronze, { n: 48 }); s.drum(0, v, [a, a - 1.5], [wall + (i + 1) * 1.3, wall + (i + 1) * 1.3], bronze, { n: 48 }); }
  s.dome(0, v, r - 7.2, wall + 5.2, h - wall - 5.2, bronze, { eye: 4.4 });
  s.disk(0, v, 4.4, h - .2, dark);
  s.box([-k, k], [v + r - 7, porch - 16], [FOOT, wall], brick);
  s.box([-k - .6, k + .6], [porch - 17, porch], [FOOT, 1.2], marble);
  for (const [n, d] of [[7, 1.6], [7, 7], [3, 12]]) s.row([-k + 1, porch - d], [k - 1, porch - d], (2 * k - 2) / n, 1.2, 14.2, .78, { solid: false, color: '#b9aea6' });
  s.box([-k, k], [porch - 16.4, porch - .6], [15.4, 18], marble, { solid: false });
  s.gable([-k, k], [porch - 18, porch - .6], 18, 8.5, { roof: bronze });
  s.wall([-3, porch - 15.9], [3, porch - 15.9], 1.2, 12, { color: BRONZE, look: LOOK.plain });
}
function tholos(s, { size: [w, , h], solid }) {
  const r = w / 2, high = h * .62;
  s.drum(0, 0, [r, r], [FOOT, 1], marble, { solid: true }); s.disk(0, 0, r, 1, marble);
  if (solid) { s.drum(0, 0, [r - .5, r - .5], [1, h * .66], brick); s.dome(0, 0, r - .5, h * .66, h * .34); s.wall([-1.7, r - .4], [1.7, r - .4], 1, 6.5, { color: BRONZE, look: LOOK.plain }); return; }
  s.drum(0, 0, [r * .58, r * .58], [1, 1 + high], block);
  const n = r > 8.7 ? 18 : 16;
  for (let i = 0; i < n; i++) s.column(Math.cos(i / n * 2 * Math.PI) * r * .88, Math.sin(i / n * 2 * Math.PI) * r * .88, 1, high, high / 19, { solid: false });
  s.drum(0, 0, [r * .96, r * .96], [1 + high, 2 + high], marble);
  s.drum(0, 0, [r * 1.02, .3], [2 + high, h], tiles);
}

function column(s, { size: [w, , h] }) {
  const b = w / 2, base = h * .15;
  s.box([-b, b], [-b, b], [FOOT, base], block);
  s.drum(0, 0, [b * .56, b * .5], [base, h * .9], { color: MARBLE, look: LOOK.relief }, { n: 20 });
  s.box([-b * .7, b * .7], [-b * .7, b * .7], [h * .9, h * .93], marble, { solid: false });
  s.drum(0, 0, [b * .3, b * .22], [h * .93, h * .96], { color: GOLD, look: LOOK.plain }, { n: 10 });
  s.figure(0, 0, h * .95, h * .09, GOLD);
}
/** A gate with four faces. */
function crossing(s, w, h) {
  const a = w * .36, d = w * .14;
  for (const t of [s, s.sideways()]) t.archway([-w / 2, w / 2], [-w / 2, w / 2], h, { r: w * .22, spring: h * .4, foot: FOOT }, block, { solid: false });
  for (const i of [-a, a]) for (const j of [-a, a]) s.box([i - d, i + d], [j - d, j + d], [FOOT, .5], marble);
}
function arch(s, { size: [w, l, h] }) {
  const hl = l / 2, attic = h * .72, three = w > 20;
  if (w === l) { crossing(s, w, h); return; }
  const mid = three ? w * .2 : w / 2, at = three ? [-.46, -.18, .18, .46] : [-.44, -.25, .25, .44];
  s.archway([-mid, mid], [-hl, hl], attic, { r: three ? w * .13 : w * .2, spring: h * .38, foot: FOOT }, block);
  if (three) for (const u of [[-w / 2, -mid], [mid, w / 2]]) s.archway(u, [-hl, hl], attic, { r: w * .075, spring: h * .24, foot: FOOT }, block);
  for (const k of at) for (const e of [-1, 1]) s.column(w * k, e * (hl + .7), 0, attic * .86, attic / 24);
  s.box([-w / 2 - .5, w / 2 + .5], [-hl - 1.2, hl + 1.2], [attic * .86, attic * .93], marble, { solid: false });
  s.box([-w / 2, w / 2], [-hl, hl], [attic, h], marble, { solid: false });
  for (const e of [-1, 1]) s.wall([-w * .22 * e, e * (hl + .06)], [w * .22 * e, e * (hl + .06)], attic + 1, h - 1, { color: '#cfc2a4', look: LOOK.plain });
}

function basilica(s, { size: [w, l, h] }) {
  const u = w / 2, v = l / 2, low = h * .58, aisle = l * .24;
  s.box([-u, u], [-v, v], [FOOT, low], { color: MARBLE, look: LOOK.arches }, { bay: 5.5, storey: low / 2, top: tiles });
  s.box([-u + aisle, u - aisle], [-v + aisle, v - aisle], [low, h * .8], { color: MARBLE, look: LOOK.arches }, { bay: 5.5, storey: h * .22, foot: low, solid: false, top: null });
  s.across([-u + aisle, u - aisle], [-v + aisle, v - aisle], h * .8, h * .2, { roof: h > 28 ? bronze : tiles });
}
function vault(s, { size: [w, l, h] }) {
  const u = w / 2, v = l / 2, low = h * .62, third = w / 3;
  s.box([-u, u], [-v, v], [FOOT, low * .6], brick, { top: null });
  for (const k of [-1, 0, 1]) for (const e of [-1, 1]) s.vault([k * third - third * .46, k * third + third * .46], e > 0 ? [v * .3, v] : [-v, -v * .3], low * .6, low * .4);
  s.box([-u, u], [-v * .36, v * .36], [low * .5, h * .78], brick, { solid: false });
  const t = s.sideways();
  for (const k of [-1, 0, 1]) t.vault([-v * .36, v * .36], [k * third - third / 2, k * third + third / 2], h * .78, h * .22);
  for (const k of [-1, 0, 1]) s.wall([k * third - third * .4, v + .05], [k * third + third * .4, v + .05], 0, low * .58, { color: TRAVERTINE, look: LOOK.arches }, { bay: 8, storey: low * .3 });
}
function baths(s, { size: [w, l, h] }) {
  const u = w / 2, v = l / 2, low = h * .5;
  s.box([-u, u], [-v, v * .55], [FOOT, low], { color: '#dcc7a2', look: LOOK.arches }, { bay: 7, storey: low, top: { color: CONCRETE, look: LOOK.plain } });
  const hall = w * .3;
  s.box([-hall, hall], [-v * .35, v * .3], [low, h * .74], { color: '#dcc7a2', look: LOOK.arches }, { bay: 9, storey: h * .24, foot: low, solid: false });
  for (const k of [-1, 0, 1]) s.vault([k * hall * .667 - hall * .32, k * hall * .667 + hall * .32], [-v * .35, v * .3], h * .74, h * .26);
  for (const k of [-1, 1]) { s.dome(k * (u - w * .1), -v * .1, w * .07, low, h * .2); s.box([k * (u - w * .1) - w * .07, k * (u - w * .1) + w * .07], [v * .55, v * .8], [FOOT, low * .8], brick, { top: tiles }); }
  const r = Math.min(w * .15, v * .42); // the hot hall, towards the sun
  s.drum(0, v - r, [r, r], [FOOT, h * .62], { color: '#dcc7a2', look: LOOK.brick }, { n: 32, solid: true });
  s.dome(0, v - r, r, h * .62, h * .36, undefined, { eye: r * .15 });
}
function hall(s, { size: [w, l, h] }) {
  s.box([-w / 2, w / 2], [-l / 2, l / 2], [FOOT, h * .78], PLASTER, { top: null });
  s.gable([-w / 2, w / 2], [-l / 2, l / 2], h * .78, h * .22, { end: PLASTER });
  s.wall([-2.4, l / 2 + .06], [2.4, l / 2 + .06], 0, 7, { color: BRONZE, look: LOOK.plain });
  for (const k of [-1, 0, 1]) s.wall([k * w * .3 - 1.4, l / 2 + .06], [k * w * .3 + 1.4, l / 2 + .06], h * .46, h * .68, dark);
}
function arcade(s, { size: [w, l, h] }) { s.box([-w / 2, w / 2], [-l / 2, l / 2], [-14, h], stone, { top: { color: CONCRETE, look: LOOK.plain } }); s.wall([-w / 2, l / 2 + .07], [w / 2, l / 2 + .07], h * .4, h * .92, arches, { bay: 6, storey: h * .52, foot: h * .4 }); }

/** Wings of several floors round a court with columns. */
function palace(s, { size: [w, l, h] }) {
  const u = w / 2, v = l / 2, d = Math.min(w, l) * .24, low = h * .72, skin = { color: '#d8a98a', look: LOOK.arches }, how = { bay: 6, storey: low / 3, top: null }, roof = { roof: tiles, end: PLASTER };
  for (const k of [-1, 1]) {
    const side = k > 0 ? [u - d, u] : [-u, -u + d], end = k > 0 ? [v - d, v] : [-v, -v + d], tall = k > 0 ? low : low * .8;
    s.box(side, [-v, v], [-12, low], skin, how); s.gable(side, [-v, v], low, h * .13, roof);
    s.box([-u + d, u - d], end, [-12, tall], skin, how); s.across([-u + d, u - d], end, tall, h * (k > 0 ? .28 : .13), roof);
    s.row([k * (u - d - 4), -v + d + 4], [k * (u - d - 4), v - d - 4], 5, 0, low * .4, low * .4 / 17, { solid: false });
  }
  s.box([-u + d + 9, u - d - 9], [-v + d + 9, v - d - 9], [-1, .5], marble, { top: { color: '#5f93a0', look: LOOK.plain }, solid: false });
}
function ludus(s, m) {
  const { size: [w, l] } = m, r = Math.min(w, l) * .29;
  court(s, m, true);
  const profile = [[0, FOOT, stone], [0, 3.4, seats], [-4, 1.4, marble], [-4, FOOT, marble]];
  let path = oval(r * .8, r * 1.1, 0, 2 * Math.PI, 36);
  const long = path.at(-1)[4], gaps = [];
  for (const k of [.25, .75]) { const [next, gap] = withGap(path, long * k, 7); path = next; gaps.push(gap); }
  path = path.filter(p => !gaps.some(([a, b]) => p[4] > a + .01 && p[4] < b - .01));
  let run = [];
  for (const p of path) { run.push(p); if (gaps.some(g => Math.abs(p[4] - g[0]) < .01)) { seating(s, run, profile); run = []; } }
  seating(s, run, profile);
  s.disk(0, 0, r * .7, .12, sand);
}
function statue(s, { size: [w, l, h] }) { s.box([-w / 2, w / 2], [-l / 2, l / 2], [FOOT, h * .18], block); s.figure(0, 0, h * .18, h * .82, GOLD); }
function fountain(s, { size: [w, , h] }) {
  const r = w / 2;
  s.drum(0, 0, [r, r], [FOOT, 1.2], marble, { solid: true }); s.disk(0, 0, r - .6, 1.1, { color: '#5f93a0', look: LOOK.plain });
  s.drum(0, 0, [r * .42, r * .36], [0, h * .3], brick, { n: 16 }); s.drum(0, 0, [r * .36, .5], [h * .3, h], marble, { n: 16 });
}
function altar(s, { size: [w, l, h] }) { s.box([-w / 2, w / 2], [-l / 2, l / 2], [FOOT, h * .45], stone); s.box([-w * .3, w * .3], [-l * .3, l * .3], [h * .45, h], marble, { solid: false }); }

const KINDS = { temple, court, precinct, amphitheatre, circus, theatre, rotunda, tholos, column, arch, basilica, vault, baths, hall, arcade, palace, ludus, statue, fountain, altar };
export const kinds = Object.keys(KINDS);

/** Two shapes that belong to no building: an obelisk, and somebody cast in bronze. */
class Building extends Site {
  needle(u, v, r, y0, y1) { this.drum(u, v, [r * 1.35, r * .9], [y0, y1 - r * 2], { color: '#b8786a', look: LOOK.plain }, { n: 4 }); this.drum(u, v, [r * .9, .02], [y1 - r * 2, y1], { color: GOLD, look: LOOK.plain }, { n: 4 }); }
  figure(u, v, y, h, color) {
    const skin = { color, look: LOOK.plain }, at = (x, z, r, a, b, n = 10) => this.drum(u + x * h, v + z * h, r.map(k => k * h), [y + a * h, y + b * h], skin, { n });
    at(-.055, 0, [.05, .06], 0, .48); at(.055, .02, [.05, .06], 0, .48); at(0, 0, [.11, .14], .44, .8); at(0, 0, [.14, .05], .8, .86); at(0, 0, [.055, .06], .86, .96); at(0, 0, [.06, .02], .96, 1);
    at(.17, .02, [.035, .04], .45, .8, 8); at(-.2, .05, [.04, .03], .72, .98, 8);
  }
}
const UNSEEN = { mesh: { part() {}, face() {} }, columns: { push() {} } };
/** Puts up one of them. `tools`: {mesh, solid, columns, statues, models}. With a model of it, our own shape only says what one bumps into. */
export function raise(m, ground, tools) {
  const [x, z] = m.at, spot = { x, z, front: m.front, floor: ground.land(x, z) }, model = tools.models?.[m.model];
  KINDS[m.kind](new Building(spot, model ? { ...tools, ...UNSEEN } : tools), m);
  if (model) place(model, new Building(spot, tools), tools);
}

const PIER = 9; // metres from one pier of an aqueduct to the next
/** An aqueduct on arches over the streets. */
export function aqueduct({ line, high }, ground, tools) {
  const at = []; for (let i = 0; i < line.length; i += 2) at.push([line[i], line[i + 1]]);
  const top = Math.max(...at.map(([x, z]) => ground.land(x, z))) + high;
  for (let i = 1; i < at.length; i++) {
    const [[ax, az], [bx, bz]] = [at[i - 1], at[i]], long = Math.hypot(bx - ax, bz - az), n = Math.round(long / PIER), each = long / n, front = Math.atan2(bz - az, bx - ax) * 180 / Math.PI;
    for (let k = 0; k < n; k++) {
      const x = ax + (bx - ax) * (k + .5) / n, z = az + (bz - az) * (k + .5) / n, floor = ground.land(x, z), h = top - floor, s = new Building({ x, z, front, floor }, tools);
      s.archway([-each / 2, each / 2], [-1.3, 1.3], h - 2.6, { r: each * .32, spring: h - 6.6, foot: -3 }, brick, { solid: false, n: 6 });
      s.box([-each / 2, each / 2], [-1.5, 1.5], [h - 2.6, h], stone, { solid: false });
      s.solid.disc(...s.on(-each / 2, 0), 1.9);
    }
  }
}
/** The bridges: a road that rises to its middle, parapets, and arches down to the water. */
export function raiseBridge(b, ground, tools) {
  const [ax, az] = b.from, n = Math.max(3, Math.round(b.long / 17)), front = Math.atan2(b.uz, b.ux) * 180 / Math.PI, hw = b.wide / 2, each = b.long / n;
  for (let i = 0; i < n; i++) {
    const d = each * (i + .5), s = new Building({ x: ax + b.ux * d, z: az + b.uz * d, front, floor: 0 }, tools), bed = ground.water - 4;
    const hi = b.high((i + .5) / n), spring = ground.water + .6;
    s.archway([-each / 2, each / 2], [-hw - .5, hw + .5], Math.min(b.high(i / n), b.high((i + 1) / n), hi) - .2, { r: Math.min(each * .4, Math.max(1, hi - spring - 1.4)), spring, foot: bed }, stone, { solid: false });
  }
  const s = new Building({ x: ax, z: az, front, floor: 0 }, tools), m = Math.ceil(b.long / 3) + 2;
  for (let i = -1; i < m; i++) {
    const [d, e] = [b.long * i / (m - 1), b.long * (i + 1) / (m - 1)], [p, q] = [b.high(i / (m - 1)), b.high((i + 1) / (m - 1))];
    s.face([[d, hw, p], [e, hw, q], [e, -hw, q], [d, -hw, p]], { color: '#8d867a', look: LOOK.ashlar }, [[d, 0], [e, 0], [e, b.wide], [d, b.wide]]);
    if (i < 0 || i >= m - 1) continue;
    for (const k of [-1, 1]) for (const o of [hw, hw + .5]) s.face([[d, k * o, p - 1.5], [e, k * o, q - 1.5], [e, k * o, q + 1], [d, k * o, p + 1]], stone, [[d, 0], [e, 0], [e, 2.5], [d, 2.5]]);
    for (const k of [-1, 1]) s.face([[d, k * hw, p + 1], [e, k * hw, q + 1], [e, k * (hw + .5), q + 1], [d, k * (hw + .5), p + 1]], marble);
  }
}

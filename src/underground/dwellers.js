import { clamp } from '../shared/numbers.js';
/* Who lives below ground: rats along the walls, bats under the roof, spiders and their webs. Where they are and what they do, no drawing here
   (vermin.js). Rats and bats are a handful that keeps turning up in the dark round whoever walks there, so a large catacomb costs no more than a small one. */
const DARK = [9, 14]; // metres from the lamp at which one may turn up unseen
const TURNS = [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
export const RAT = { calm: .8, flight: 2.6, fear: 3.4, safe: 8, room: .07, rest: [1, 5] };
export const BAT = { calm: 0, flight: 4.2, fear: 3.2, safe: 11, room: .22, rest: [1e9, 1e9] }; // hangs there until somebody comes
/** Chance that falls the same way every time for the same word. */
export function chance(word) {
  let seed = [...word].reduce((s, c) => Math.imul(s, 31) + c.charCodeAt(0) | 0, 7);
  return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
}
const between = (roll, [a, b]) => a + roll() * (b - a);

/** One animal that runs or flies, as `way` says. */
export class Runner {
  x = 0; z = 0; yaw = 0; v = 0; phase = 0; scared = false; wait = 0; here = false;
  constructor(cave, way, roll) { Object.assign(this, { cave, way, roll, size: .8 + roll() * .45 }); }
  /** Turns up somewhere in the dark ahead of `you`. Finds no room now and then, and tries again with the next step. */
  #turnUp(you) {
    const a = you.yaw + (this.roll() - .5) * 3.4, d = between(this.roll, DARK), x = you.x + Math.sin(a) * d, z = you.z - Math.cos(a) * d;
    if (this.cave.clear(x, z) < this.way.room * 1.3 || !this.cave.open(x, z)) return;
    Object.assign(this, { x, z, yaw: this.roll() * 7, v: 0, scared: false, here: true, wait: between(this.roll, this.way.rest) });
  }
  #mood(dt, near, you) {
    const { way, roll } = this;
    if (near < way.fear && !this.scared) { this.scared = true; this.yaw = Math.atan2(this.x - you.x, you.z - this.z) + (roll() - .5) * .6; }
    if (this.scared && near > way.safe) { this.scared = false; this.wait = between(roll, way.rest); }
    if (this.scared) { this.v = way.flight; return; }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.v = this.v ? 0 : way.calm; this.wait = this.v ? 1 + roll() * 2 : between(roll, way.rest); // sits a while, trots a while
    if (this.v) this.yaw += (roll() - .5) * 2;
  }
  /** One short step, round what is in the way. */
  #go(s) {
    const ahead = s + this.way.room, side = this.roll() < .5 ? 1 : -1;
    const turn = TURNS.find(t => this.cave.clear(this.x + Math.sin(this.yaw + t * side) * ahead, this.z - Math.cos(this.yaw + t * side) * ahead) >= this.way.room);
    if (turn === undefined) { this.yaw += 1; return; }
    this.yaw += turn * side;
    const x = this.x + Math.sin(this.yaw) * s, z = this.z - Math.cos(this.yaw) * s;
    if (this.cave.clear(x, z) >= this.way.room * .8) { this.x = x; this.z = z; }
  }
  step(dt, you) {
    const near = Math.hypot(this.x - you.x, this.z - you.z);
    if (!this.here || near > DARK[1] + 4) { this.here = false; this.#turnUp(you); return; }
    this.#mood(dt, near, you);
    const n = Math.ceil(this.v * dt / (this.way.room * .7));
    for (let i = 0; i < n; i++) this.#go(this.v * dt / n);
    this.phase += this.v * dt * (this.way === BAT ? 9 : 42);
  }
}

/** The corners of the rooms, seen from inside: the spot, and the way along either wall. */
function corners(cave) {
  const all = [];
  cave.sides.forEach((a, i) => {
    const b = cave.sides[i + 1];
    if (!b || a.x1 !== b.x0 || a.z1 !== b.z0) return;
    const la = Math.hypot(a.x1 - a.x0, a.z1 - a.z0), lb = Math.hypot(b.x1 - b.x0, b.z1 - b.z0);
    if (Math.min(la, lb) < .5) return;
    const back = [(a.x0 - a.x1) / la, (a.z0 - a.z1) / la], on = [(b.x1 - b.x0) / lb, (b.z1 - b.z0) / lb], bend = back[0] * on[0] + back[1] * on[1];
    if (Math.abs(bend) < .75 && cave.open(b.x0 + (back[0] + on[0]) * .2, b.z0 + (back[1] + on[1]) * .2)) all.push({ x: b.x0, z: b.z0, back, on });
  });
  return all;
}
/** Spots on the walls, one every `gap` metres or so, and which way is into the room. */
function onWalls(cave, gap, roll) {
  const all = [];
  for (const s of cave.sides) {
    const l = Math.hypot(s.x1 - s.x0, s.z1 - s.z0), dx = (s.x1 - s.x0) / l, dz = (s.z1 - s.z0) / l;
    if (l < .9 || roll() > l / gap) continue;
    const t = .45 + roll() * (l - .9), x = s.x0 + dx * t, z = s.z0 + dz * t, k = cave.open(x - dz * .05, z + dx * .05) ? 1 : -1;
    all.push({ x, z, along: [dx, dz], into: [-dz * k, dx * k] });
  }
  return all;
}
/** What is always in the same spot: webs in corners and over old shelves, spiders on their threads, crumbs of rock along the walls. */
export function settle(cave, roll) {
  const spiders = onWalls(cave, 16, roll).map(({ x, z, into }) => ({ x: x + into[0] * .3, z: z + into[1] * .3, phase: roll() * 7, size: .7 + roll() * .6, down: 0 }))
    .filter(s => cave.clear(s.x, s.z) > .2);
  return {
    corners: corners(cave).filter(() => roll() < .45).map(c => ({ ...c, size: .35 + roll() * .4 })),
    walls: onWalls(cave, 9, roll).map(w => ({ ...w, y: .5 + roll() * 1.2, size: .28 + roll() * .3, turn: roll() * 7 })),
    spiders,
    crumbs: onWalls(cave, 1.2, roll).flatMap(({ x, z, into }) => Array.from({ length: 1 + roll() * 3 | 0 }, () => { const d = .05 + roll() * .2; return { x: x + into[0] * d + (roll() - .5) * .4, z: z + into[1] * d + (roll() - .5) * .4, size: .012 + roll() * .03, turn: roll() * 7 }; })).filter(c => cave.clear(c.x, c.z) > .03 && cave.open(c.x, c.z))
  };
}
/** How far a spider hangs below the roof: it lets itself down, and climbs up when somebody comes near. */
export function dangle(s, dt, t, you) {
  const shy = Math.hypot(s.x - you.x, s.z - you.z) < 1.6, want = shy ? .06 : .35 + .3 * Math.sin(t * .35 + s.phase);
  s.down += clamp(want - s.down, -dt * (shy ? .9 : .12), dt * .12);
  return s.down;
}

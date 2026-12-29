import { PLATFORMS } from '#city/facts';
import * as FACTS from '#city/facts';
import { surveyed } from './surveyed.js';
/* How the stations look. Those in PLATFORMS are read from photographs of the real ones. */
/* Every other station is made up, but for what a description in SURVEY says (surveyed.js): made from its name, until photographs are read. The line gives the color; wall, floor and vault vary. */
const roll = (t, n) => { let h = 2166136261 ^ n * 7919; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
const WALLS = [['#d9d6cb', [.42, .95, 1.48, 1.98]], ['#e2e1db', [.3, .6, .9, 1.2, 1.5, 1.8]], ['#c5ccc8', [1.05]], ['#d9cfbb', [.7, 1.4]], ['#cdd3d8', [.5, 1, 1.5]]];
const FLOORS = ['#cfccc2', '#b9b8b3', '#d3c9b6', '#c2c6c4', ['#d8cfb4', '#b07a6b', '#b0b3a0'], ['#d6d3c8', '#8f979b', '#b9bcb8']], VAULTS = [['#c9c7c0', '#c4c2bb', '#c9c7c0'], ['#b4b3ae', '#adaca7', '#b4b3ae'], ['#d3d0c6', '#d3d0c6'], ['#8a8983', '#a5a49c', '#85847d', '#6f6e68', '#8a8983']], BENCHES = ['#4b86b8', '#6b6f73', '#8a6a48', '#3f5c78'];
const ROOMS = [['mosaic', 'rubber', 'black', '#8a8c8d'], ['tiles', 'granite', 'slats', '#c9cbca'], ['slabs', 'granite', 'slats', '#b3b6b7'], ['cream', 'granite', 'black', '#a49c8b'], ['tiles', 'rubber', 'slats', '#9a9d9f']];
export function look(line, name) {
  const real = PLATFORMS[line.line + ' ' + name] ?? PLATFORMS[name]; if (real?.line === line.line) return real; const pick = (l, n) => l[Math.floor(roll(name, n) * l.length)], [wall, joints] = pick(WALLS, 1), crown = 4.7 + 1.1 * roll(name, 5), [side, ground, roof, column] = pick(ROOMS, 8);
  const known = FACTS.SURVEY?.[line.line + ' ' + name], spec = { generic: true, name, line: line.line, bay: 4.6 + 1.6 * roll(name, 2), lift: .3 + .5 * roll(name, 3), band: line.color, wall, joints, pillar: wall, vault: { spring: 2.95, crown, tones: pick(VAULTS, 4), pitch: .5 }, floor: pick(FLOORS, 6), cube: .3, bench: pick(BENCHES, 7), room: { wall: side, floor: ground, roof, trim: line.color, column } };
  return known ? surveyed(spec, known) : spec;
}

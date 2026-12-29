/* What the platforms of Barcelona's metro are made of, out of the station descriptions of Volta (https://github.com/jcllobet/volta,
   public/data/transit/stations): node tools/volta_stations.mjs VOLTA_DIR. Writes cities/barcelona/platforms.json. Only what
   src/subway/surveyed.js can draw is kept: walls, ceiling, floor, band, bench, glass doors and the measures of the platforms. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const from = join(process.argv[2] ?? '.', 'public/data/transit/stations'), here = new URL('..', import.meta.url).pathname;
const read = f => JSON.parse(readFileSync(f, 'utf8')), key = n => n.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Stations that go by another name there. */
const ALIAS = { [key('Bellvitge | Rambla Marina')]: 'bellvitge', [key('Avinguda Carrilet')]: 'avcarrilet', [key('Plaça Catalunya')]: 'catalunya', [key('Pl. Molina')]: 'placamolina', [key('Av. Tibidabo')]: 'avingudatibidabo', [key('Plaça Espanya')]: 'espanya' };
const all = new Map(readdirSync(from).map(f => read(join(from, f))).flatMap(s => [[key(s.name), s], [key(s.id), s]]));
const hex = c => /^#[0-9a-f]{6}$/i.test(c ?? '') ? c.toLowerCase() : null, r = v => Math.round(v * 100) / 100;
/** One surface: [kind, color, joint, width and height of a piece in cm]. */
const made = s => { if (!hex(s?.color)) return null; const [w, h] = Array.isArray(s.size) ? s.size : []; return [s.kind, hex(s.color), hex(s.joint), w ?? 0, h ?? w ?? 0]; };
const strip = w => { const m = made(w); return m && [r(w.from), r(w.to), ...m]; };
/** `line` of a part is L9 or L9N here and L9S there. */
const serves = (part, line) => [...String(part.line).split(/[^A-Z0-9]+/), ...(part.lines ?? [])].some(l => l === line || l === line.replace(/[NS]$/, ''));
const out = {}, missing = [];
for (const { line, ways } of read(join(here, 'public/world/subway.json'))) for (const [name] of ways[0].stops) {
  const s = all.get(key(name)) ?? all.get(ALIAS[key(name)]), part = s?.parts.find(p => serves(p, line)); if (!part) { missing.push(`${line} ${name}`); continue; }
  const walls = (part.wall ?? []).filter(w => w.from < 2.1 && w.to > w.from), hall = s.halls.find(h => (!h.line || h.line === line) && h.wall?.length), side = part.layout === 'side' && part.platform?.length === 2;
  const spec = {
    long: part.length, wide: side ? r((part.platform[0] + part.platform[1]) / 2) : undefined, flat: part.shape !== 'vault' || undefined, high: part.ceiling?.height,
    wall: walls.filter(w => !w.every).map(strip).filter(Boolean), other: walls.filter(w => w.every).map(strip).filter(Boolean),
    ceiling: made(part.ceiling), floor: made(part.floor), gloss: part.floor?.gloss, band: hex(part.band?.color), bench: hex(part.bench?.color),
    slab: /\b(long|continuous|endless|ledge|slabs?|blocks?|shelf|low)\b/.test(part.bench?.kind ?? '') || undefined, doors: part.doors === true || undefined,
    hall: made(hall?.wall[0]), ground: made(hall?.floor), lid: hex(hall?.ceiling?.color)
  };
  if (!spec.wall.length) { missing.push(`${line} ${name} (no walls)`); continue; }
  for (const k of Object.keys(spec)) if (spec[k] == null || Array.isArray(spec[k]) && !spec[k].length) delete spec[k];
  out[`${line} ${name}`] = spec;
}
writeFileSync(join(here, 'cities/barcelona/platforms.json'), '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
console.log(Object.keys(out).length, 'platforms; not described:', missing.join(', ') || 'none');

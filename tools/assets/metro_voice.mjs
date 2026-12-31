/* Records "Next station… <station>" in the city's language for every stop in its world/subway.json with ElevenLabs, into its metro/.
     ELEVENLABS_API_KEY=… [CITY=name] node tools/assets/metro_voice.mjs [--voice <id>] [--only "Diagonal,Jaume I"] [--again] [--seed 8] [--out folder] [--list]
   Keeps recordings that exist unless --again; another seed gives another take. Behind a proxy add NODE_USE_ENV_PROXY=1. Needs ffmpeg. The key is read from the
   environment only; never write it into a file. --list prints what would be said and how many characters that costs.
   With --stops it records the stops of buses and trams instead, from bus_names.json and tram.json, into stops/:
   "Next stop…" once and each name alone. Language, voice and model are `speech` in the city's site.js. In Barcelona --tier 1 takes trams and the H, V, D and X lines, --tier 2 also the other red lines.
   --jobs 3 records three at a time. */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { clip, spoken, spokenStop, LEAD } from '../../src/subway/voice.js';
import { chosen, load, worldOf } from '../city.mjs';
import { finish, record } from './speech.mjs';
import { stopNames } from '../transit/stop_names.mjs';
const { values: o } = parseArgs({ options: { voice: { type: 'string' }, only: { type: 'string' }, out: { type: 'string' }, model: { type: 'string' }, seed: { type: 'string', default: '7' }, again: { type: 'boolean' }, list: { type: 'boolean' }, stops: { type: 'boolean' }, tier: { type: 'string', default: '1' }, jobs: { type: 'string', default: '1' } } });
const city = chosen(), { facts, site } = await load(city), world = worldOf(city), root = new URL('..', world).pathname; o.model ??= site.speech.model; o.voice ??= site.speech.voice;
const names = o.stops ? [LEAD, ...stopNames(+o.tier, city)] : [...new Set(JSON.parse(readFileSync(new URL('subway.json', world))).flatMap(l => l.ways.flatMap(w => w.stops.map(s => s[0]))))];
const text = n => (o.stops ? spokenStop : spoken)(n, facts).replace('…', site.speech.pause); o.out ??= join(root, o.stops ? 'stops' : 'metro');
const only = o.only?.split(',').map(s => s.trim()), unknown = only?.filter(n => !names.includes(n)) ?? []; if (unknown.length) throw Error('No such station: ' + unknown.join(', '));
const todo = names.filter(n => (!only || only.includes(n)) && (o.again || !existsSync(join(o.out, clip(n) + '.mp3'))));
console.log(`${todo.length} of ${names.length} stations, ${todo.reduce((n, s) => n + text(s).length, 0)} characters`);
if (o.list) { for (const n of todo) console.log(clip(n).padEnd(34), text(n)); process.exit(); }
mkdirSync(o.out, { recursive: true });
// The stops are many times the stations: a name alone is short, and is stored smaller.
const least = o.stops ? .3 : .8, size = o.stops ? { rate: 22050, bits: '32k' } : undefined, queue = [...todo], failed = [];
async function worker() { for (let n; (n = queue.shift()) !== undefined;) { try { finish(await record(text(n), { ...o, language: site.speech.language }), join(o.out, clip(n) + '.mp3'), least, size); console.log(clip(n)); } catch (e) { if (/ELEVENLABS|401|403|quota/.test(e.message)) throw e; failed.push(n); console.error(clip(n), e.message); } } }
await Promise.all(Array.from({ length: +o.jobs }, worker));
if (failed.length) { console.error(failed.length, 'failed; run again'); process.exitCode = 1; }

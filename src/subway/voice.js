import { SHORT, SPOKEN, WORDS } from '#city/facts';
import { tap } from '../sound/mixer.js';
/* The voice in the train that names the next stop. One recording per station in the city's metro/, made by tools/assets/metro_voice.mjs.
   Original recordings: those of the real metro belong to TMB. */
/** What the voice says for a station: numbers and short forms in full. */
export const spoken = (name, city = { SPOKEN, WORDS }) => `${city.WORDS.next}… ${city.SPOKEN[name] ?? name.replace(/ \| | - /g, ', ')}.`;
/** The recording's file name, plain letters only. */
export const clip = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/* The same for the stops of buses and trams, in its stops/. There are many, so "Next stop…" is recorded once and each name
   alone: LEAD is the recording played before a name. */
export const LEAD = 'lead';
/** A number below ten thousand in words written as one, as Italian has them: 1036 is milletrentasei. After a ten, the numbers in `shortened`
    take its last letter away and those in `stressed` get an accent. */
export function inWords(n, w) {
  if (n < 20) return w.ones[n];
  const size = n < 100 ? 10 : n < 1000 ? 100 : 1000, many = Math.floor(n / size), rest = n % size, tail = rest ? inWords(rest, w) : '';
  if (size === 10) return (w.shortened.includes(rest) ? w.tens[many].slice(0, -1) : w.tens[many]) + (w.stressed[rest] ?? tail);
  if (size === 100) return (many > 1 ? w.ones[many] : '') + w.hundred + tail;
  return (many > 1 ? w.ones[many] + w.thousands : w.thousand) + tail;
}
const count = (name, { counting }) => counting ? name.replace(/(?<=^|\s)\d{1,4}(?=$|\s)/g, n => inWords(+n, counting)) : name;
/** `city` is a city's facts.js; without it, the one the game is built for. In SHORT, strings are whole words and patterns apply as they are. */
export const spokenStop = (name, city = { SPOKEN, SHORT, WORDS }) => name === LEAD ? `${city.WORDS.nextStop}…` : `${city.SPOKEN[name] ?? count(city.SHORT.reduce((n, [from, to]) => n.replace(from instanceof RegExp ? from : new RegExp(`(?<![\\p{L}])${from}(?![\\p{L}])`, 'gu'), to), name), city.WORDS).replace(/ \| | - |\//g, ', ').replace(/ +,/g, ',').replace(/\s+/g, ' ')}.`;
const LATE = 5; // seconds after which a recording that loads slowly is left out
/** A basic loudspeaker in the ceiling of a train: no lows or highs, a nasal ring, an amplifier turned up too far, and the bare car
    throwing it back. Loud enough for a rolling train. Returns where to put the sound in. */
export function speaker(ctx, out) {
  const band = (type, f, q, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; }, gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const amp = ctx.createWaveShaper(), n = 1024; amp.curve = Float32Array.from({ length: n + 1 }, (_, i) => { const x = i / n * 2 - 1; return Math.tanh(x * 1.6 + .18) - Math.tanh(.18); }); amp.oversample = '2x'; // lopsided, as a cheap one is
  const into = band('highpass', 420, .9), end = gain(LOUD), room = ctx.createDelay(.1), back = gain(.32); room.delayTime.value = .037;
  into.connect(band('highpass', 300, .7)).connect(band('peaking', 1700, 1.4, 7)).connect(gain(DRIVE)).connect(amp).connect(band('lowpass', 3300, .9)).connect(band('lowpass', 4200, .7)).connect(end).connect(out);
  end.connect(room).connect(back).connect(out); back.connect(room); return into;
}
const DRIVE = 3.2, LOUD = .62;
/** The voice, through that loudspeaker. say(name) to announce, load(name) to fetch it beforehand, hush() to stop. */
export function announcer(ctx, out, get = fetch, folder = 'metro', lead = null) {
  const kept = new Map(), own = ctx.createGain(); let call = 0, now = [], playing = false;
  const into = speaker(ctx, own);
  tap(ctx, folder === 'metro' ? 'metro-voice' : 'stop-voice', own, out, { level: () => playing ? 1 : 0 });
  const load = name => {
    if (!kept.has(name)) {
      const p = get(`./${folder}/${clip(name)}.mp3`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => { kept.delete(name); return null; });
      kept.set(name, p); if (kept.size > 5) kept.delete([...kept.keys()].find(k => k !== lead));
    }
    return kept.get(name);
  };
  const hush = () => { call++; playing = false; for (const s of now) try { s.stop(); } catch { /* it had ended */ } now = []; };
  return { load, hush, async say(name) {
    hush(); const mine = call, t = ctx.currentTime, parts = await Promise.all((lead ? [lead, name] : [name]).map(load)); if (parts.includes(null) || mine !== call || ctx.currentTime - t > LATE) return false;
    let at = ctx.currentTime;
    now = parts.map(data => { const s = ctx.createBufferSource(); s.buffer = data; s.connect(into); s.start(at); at += data.duration + .12; return s; });
    playing = true; now.at(-1).onended = () => { if (mine === call) playing = false; }; return true;
  } };
}

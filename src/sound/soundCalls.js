import { rnd } from './samples.js';
/* Sounds that begin and end by themselves. Each takes the samples that play it. */

/* ---- the sky and the hills ---- */
/** Rolling thunder after a lightning flash; above 1 it struck close by. */
export function thunder(s, v = .6) {
  if (s.silent()) return;
  const to = s.place(rnd(-.7, .7), s.out);
  if (v > 1) { s.shot('thunder-close', { v: Math.min(1, .5 * v), to, rate: rnd(.9, 1.05) }); s.shot('thunder', { v: .6, to, at: .4 }); }
  else s.shot('thunder', { v: .9 * v, to, rate: rnd(.85, 1.15) });
}
/** One blank shot of a gun over the roofs, and what the hills give back. */
export function gun(s, v) { if (!s.silent()) s.shot('cannon', { v: .9 * v, to: s.place(rnd(-.3, .3), s.out) }); }

/* ---- now and then in the street ---- */
/** Glasses at the café tables. */
export function clink(s, point, me, through = 1) {
  if (s.silent()) return;
  const { d, to } = point ? s.from(point, me) : { d: 0, to: s.place(rnd(-.6, .6)) };
  s.shot('clink', { v: .065 * through / (1 + d / 16), to, rate: rnd(.85, 1.2) });
}
/** One far off. */
export function siren(s) { if (!s.silent()) s.shot('siren-far', { v: .03, to: s.place(rnd(-.7, .7)) }); }
export function churchBells(s, v) { if (!s.silent()) s.shot('church-bells', { v: .22 * v, to: s.place(0) }); }

/* ---- the rider's own ---- */
export function bell(s) { s.shot('fx-bell', { v: .3 }); }
export function thud(s, v) { s.shot('thud', { v: .6 * v }); }
/** A foot of the giant lizard, `v` from 0 to 1. */
export function stomp(s, v) { s.shot('stomp', { v: .8 * v, rate: rnd(.75, .9) }); }
export function roar(s) { s.shot('roar', { v: .7, rate: .75 }); }
export function honk(s) { s.shot('horn', { v: .25, length: .35 }); }
export function click(s) { s.shot('click', { v: .25 }); }
const BEEP = 630; // the pitch of sfx/beep.mp3
/** The glider's instrument in rising air. */
export function vario(s, climb) { s.shot('beep', { v: .07, rate: (650 + Math.min(climb, 4) * 130) / BEEP }); }
/** Aranya's lines: how many fly out, or 0 when they are let go. */
export function line(s, n) {
  if (!n) return s.shot('web', { v: .15, rate: .7 });
  for (let i = 0; i < n; i++) s.shot('web', { v: .45, rate: rnd(.95, 1.2), at: i * .04 });
}

/* ---- from others, heard from where they are ---- */
const STROKES = { angry: [[0, .16], [.22, .75]], long: [[0, .95]], short: [[0, .14], [.24, .14]] };
/** A driver's horn. mood: short, long or angry. Every car keeps its own voice. */
export function horn(s, o, me, mood = 'short') {
  const { d, to } = s.from(o, me);
  const rate = o.voice ??= o.k === 'moto' ? rnd(1.35, 1.55) : o.k === 'van' ? rnd(.78, .86) : rnd(.9, 1.12), v = .26 / (1 + d / 9);
  for (const [at, length] of STROKES[mood] ?? STROKES.short) s.shot('horn', { v, rate, to, at, length });
}
/** The horn of the last van: loud and hoarse, and heard over several streets. */
export function vanHorn(s, o, me, mood = 'short') {
  const { d, to } = s.from(o, me), v = .25 / (1 + d / 90);
  for (const [at, l] of STROKES[mood] ?? STROKES.short) for (const rate of [.68, .81]) s.shot('horn', { v, rate, to, at: at * 1.4, length: l * 1.4 });
}
/** Pigeons taking off: a clatter of wings. */
export function flutter(s, o, me) {
  const { d, to } = s.from(o, me), v = Math.min(1, o.n / 9) * .8 / (1 + d / 7);
  for (let b = 0; b < Math.min(3, o.n); b++) s.shot('wings', { v, to, rate: rnd(.85, 1.15), at: rnd(0, .3) });
}
/** A cyclist's bell. */
export function ring(s, o, me) { const { d, to } = s.from(o, me); s.shot('fx-bell', { v: .2 / (1 + d / 7), rate: 1.12, to }); }

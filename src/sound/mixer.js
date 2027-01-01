/* A tap on every sound, for the debug panel: what is playing now, and a switch and a level for each. Nothing is stored.
   Every place that plays a recording connects it through tap(). */
const sounds = new Map();
const QUIET = .001; // a level under which a sound that runs on is not heard
const clock = () => globalThis.performance?.now() ?? Date.now();
function sound(key) {
  let e = sounds.get(key);
  if (!e) sounds.set(key, e = { key, on: true, volume: 1, live: new Set(), heard: -Infinity, detail: '' });
  return e;
}
const factor = e => e.on ? e.volume : 0;
const apply = e => { for (const v of e.live) v.apply(factor(e)); };

/** A sound that does not go through the mixer, such as the radio. `level()` says whether it plays, `apply(k)` turns it up or down. */
export function source(key, { level, apply: set, detail = () => '' }) {
  const e = sound(key), voice = { level, apply: set, detail };
  e.live.add(voice); set(factor(e));
  return () => { e.live.delete(voice); };
}
/** Connects `from` to `to` under the name `key`. `level()` is how loud it is before the panel's own setting.
    Returns what to call when the sound has ended. */
export function tap(ctx, key, from, to, { level = () => from.gain.value, detail = '' } = {}) {
  const node = ctx.createGain();
  from.connect(node); node.connect(to);
  const release = source(key, { level, apply: k => { node.gain.value = k; }, detail: () => detail });
  const e = sound(key); e.heard = clock(); e.detail = detail || e.detail;
  return () => { release(); node.disconnect?.(); };
}
/** Switches a sound on or off, or sets its level (1 is as the game has it). */
export function tune(key, what) { const e = sound(key); Object.assign(e, what); apply(e); }
export function tuneAll(what) { for (const key of sounds.keys()) tune(key, what); }
/** Every sound that plays now, did within `linger` ms, or has been changed here. */
export function heard(linger = 4000, now = clock()) {
  const list = [];
  for (const e of sounds.values()) {
    let playing = 0, detail = '';
    for (const v of e.live) if (v.level() > QUIET) { playing++; detail = v.detail() || detail; }
    if (playing) { e.heard = now; e.detail = detail; }
    if (playing || now - e.heard < linger || !e.on || e.volume !== 1) list.push({ key: e.key, on: e.on, volume: e.volume, playing, detail: e.detail });
  }
  return list;
}
/** Forgets everything, for tests. */
export function reset() { sounds.clear(); }

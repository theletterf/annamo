import * as FACTS from '#city/facts';

import { clamp } from '../shared/numbers.js';

export const PATIENCE = 12e3; // ms for a stream to start, or to come back, before it counts as lost
const SETTLED = 10e3; // ms of play after which a break is a hiccup and not a bad address
const HLS = 'application/vnd.apple.mpegurl';

/** How loud the radio plays: silent with the game's sound off, low while another window is in front. */
export const radioLevel = ({ volume, blurred = false }) => clamp(volume) * (blurred ? .25 : 1);

/**
 * The radio. It plays through its own <audio> element, not the game's mixer: a
 * browser silences a stream from another site there unless that site allows it.
 * Live radio has no pause, so a hidden tab hangs up and calls again on return.
 * changed(state, station) follows every step: off, tuning, on or failed.
 */
export function makeRadio({ stations = FACTS.RADIO ?? [], audio = () => new Audio(), loadHls = () => import('hls.js/light').then(m => m.default), changed = () => {}, patience = PATIENCE, station = stations[0]?.id, volume = .6 } = {}) {
  let el, hls, timer, call = 0, wanted = false, state = 'off', muted = false, hidden = false, blurred = false;
  let at = Math.max(0, stations.findIndex(s => s.id === station)), trim = 1;
  const tell = s => { state = s; changed(s, stations[at]); };
  const level = () => { if (el) el.volume = clamp(radioLevel({ volume, blurred }) * trim); };
  const hangUp = () => {
    call++; clearTimeout(timer); hls?.destroy(); hls = null;
    if (el) { el.onplaying = el.onwaiting = el.onerror = el.onended = null; el.pause(); el.removeAttribute('src'); el.load(); }
  };
  async function dial(n = 0) {
    hangUp();
    const url = stations[at].streams[n], mine = call;
    if (!url) { wanted = false; tell('failed'); return; }
    let since = 0;
    // A stream that breaks off after a while gets a fresh start; one that hardly played gives way to the next.
    const lost = () => { if (mine !== call) return; const fine = since && Date.now() - since > SETTLED; if (state === 'on') tell('tuning'); dial(fine ? 0 : n + 1); };
    const wait = () => { clearTimeout(timer); timer = setTimeout(lost, patience); };
    el ??= audio(); level();
    el.onplaying = () => { if (mine !== call) return; clearTimeout(timer); since ||= Date.now(); if (state !== 'on') tell('on'); };
    el.onwaiting = () => { if (mine === call && since) wait(); };
    el.onerror = el.onended = lost; wait();
    try {
      if (!url.includes('.m3u8') || el.canPlayType(HLS)) el.src = url;
      else {
        const Hls = await loadHls(); if (mine !== call) return;
        if (!Hls.isSupported()) return lost();
        hls = new Hls({ enableWorker: false, backBufferLength: 10 });
        hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) lost(); });
        hls.loadSource(url); hls.attachMedia(el);
      }
      await el.play();
    } catch { lost(); }
  }
  const audible = () => wanted && !muted && !hidden;
  const sync = () => { if (audible()) { tell('tuning'); dial(); } else { hangUp(); tell('off'); } };
  return {
    stations, get on() { return wanted; }, get muted() { return muted; }, get state() { return state; }, get station() { return stations[at]; }, get volume() { return volume; },
    /** Switch on, to the given station or the last one. */
    play(id = stations[at]?.id) { const i = stations.findIndex(s => s.id === id); if (i < 0) return; at = i; wanted = true; sync(); },
    off() { wanted = false; sync(); },
    /** The next station up or down the dial; switches the radio on. */
    turn(step) { if (stations.length) this.play(stations[(at + step + stations.length) % stations.length].id); },
    setVolume(v) { volume = clamp(v); level(); },
    /** The debug panel's own turn of the knob, on top of the volume chosen. */
    trim(k) { trim = k; level(); },
    mute(v) { if (muted === !!v) return; muted = !!v; if (wanted) sync(); },
    setFocus(isBlurred, isHidden) { blurred = !!isBlurred; level(); if (hidden === !!isHidden) return; hidden = !!isHidden; if (wanted) sync(); },
  };
}

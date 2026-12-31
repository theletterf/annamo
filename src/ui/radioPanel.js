/** The radio in the pause menu and its messages on the street. Returns what to call on every change. */
export function wireRadio(radio, { $, say, store, riding, stations = radio.stations }) {
  const list = $('#radio'), volume = $('#radioVolume'), now = $('#radioNow span'), site = $('#radioNow a'), door = $('#tune');
  if (!stations.length) { door.hidden = true; return () => {}; } // a city without stations has no radio to show
  for (const s of stations) { const o = document.createElement('option'); o.value = s.id; o.textContent = `${s.name} (${s.about})`; list.append(o); }
  volume.value = radio.volume;
  list.addEventListener('change', () => { if (list.value) radio.play(list.value); else radio.off(); });
  volume.addEventListener('input', () => { radio.setVolume(+volume.value); store.set('radioVolume', radio.volume); });
  document.addEventListener('visibilitychange', () => radio.setFocus(false, document.hidden));
  addEventListener('blur', () => radio.setFocus(true, document.hidden));
  addEventListener('focus', () => radio.setFocus(false, document.hidden));
  let told = '';
  const changed = (state, s) => {
    const silent = radio.on && radio.muted;
    list.value = radio.on ? s.id : '';
    door.classList?.toggle('playing', radio.on && !silent);
    now.classList?.toggle('busy', !silent && state === 'tuning');
    now.textContent = silent ? 'Turn Sound on to hear the radio.' : { off: '', tuning: `Tuning in to ${s.name}…`, on: `Playing ${s.name}, live.`, failed: `${s.name} can’t be reached right now. Try another station.` }[state];
    site.hidden = state === 'off' && !silent; site.href = s.site; site.textContent = `${s.name}’s website`;
    if (radio.on) store.set('station', s.id);
    // One message for each step, not one for every new attempt.
    const step = (silent ? 'silent' : state) + (state === 'off' && !silent ? '' : s.id);
    if (step === told) return;
    const first = !told; told = step;
    if (first && step === 'off' || document.hidden || !riding()) return;
    if (silent) say('The sound is off', 'Turn it on in the pause menu');
    else if (state === 'tuning') say(s.name, 'Tuning in…', 15000, true);
    else say({ off: 'Radio off', on: s.name, failed: `${s.name} can’t be reached` }[state], { off: '', on: s.about, failed: 'Press . for the next station' }[state]);
  };
  changed(radio.state, radio.station);
  return changed;
}

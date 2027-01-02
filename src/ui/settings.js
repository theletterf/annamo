import { PHONE } from '../shared/util.js';
import { wirePictureSettings } from './pictureSettings.js';

const THUMBS = [['Hold', 'Throttle'], ['Slide left, right', 'Steer'], ['Slide up', 'Run, sprint or boost'], ['Slide down', 'Brake'], ['2nd thumb flick', 'Hop'], ['2nd thumb tap', 'Horn']];

/** The settings in the menu. `opt` holds what was chosen, `resize()` is for a picture of another size, `lighter` says why a
    phone draws less than usual, and `ride()` gives
    what to go on with when the city has to be built again. */
export function wireSettings({ $, opt, store, native, post, smooth, sound, radio, weather, warmWeather, resize, lighter, ride }, game) {
  const sky = $('#weather'), quick = $('#hudWeather'), adapt = $('#adapt'), edges = $('#edges'), mute = $('#mute');
  quick.replaceChildren(...Array.from(sky.options, option => option.cloneNode(true)));
  function chooseWeather(kind) {
    if (weather.kind === kind) return;
    weather.set(kind);
    warmWeather?.(weather.kind);
    quick.value = sky.value = weather.kind;
    if (!game.bench) store.set('weather', weather.kind);
  }
  quick.value = sky.value = weather.kind;
  for (const field of [sky, quick]) field.addEventListener('change', () => chooseWeather(field.value));

  wirePictureSettings({ $, store, native, lighter, ride });
  adapt.checked = opt.adapt;
  adapt.addEventListener('change', () => {
    opt.adapt = adapt.checked;
    store.set('adapt', opt.adapt);
    smooth();
    resize();
  });
  // Only Mobile draws without smooth edges unless asked to.
  $('#edgesRow').hidden = !post?.smooth;
  edges.checked = opt.edges;
  smooth();
  edges.addEventListener('change', () => {
    opt.edges = edges.checked;
    store.set('edges', opt.edges);
    smooth();
  });
  mute.checked = !opt.mute;
  mute.addEventListener('change', () => {
    const quiet = !mute.checked;
    store.set('mute', quiet);
    sound.mute(quiet);
    radio.mute(quiet);
  });
  if (PHONE) $('dl').innerHTML = THUMBS.map(([hand, does]) => `<div><dt style="min-width:9em">${hand}</dt><dd>${does}</dd></div>`).join('');
  return { weather: chooseWeather };
}

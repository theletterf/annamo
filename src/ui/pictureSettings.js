import { RETRO } from '../render/retro.js';
import { graphicsURL, rendererChoice } from '../render/graphics.js';
import { DETAIL, MOBILE, SPARED } from '../shared/detail.js';
import { keepRide } from '../shared/store.js';
import { leaving } from './wait.js';

const WHY = {
  fault: 'The last ride stopped by itself, so this one draws fewer people and cars and less of what is far away.',
  power: 'Your phone seems to be saving power, so the game draws fewer people and cars and less of what is far away.',
  card: 'The graphics card of this phone seems to be a slow one, so the game draws fewer people and cars and less of what is far away.'
};

function engineHelp(retro, native) {
  if (retro) return 'The 1990s look uses WebGL 2.';
  if (native) return 'Running WebGPU.';
  return navigator.gpu ? 'Running WebGL 2.' : 'WebGPU is unavailable here. Running WebGL 2.';
}

/** The picture settings that need the city built again. `ride()` is what to go on with at the same spot. */
export function wirePictureSettings({ $, store, native, lighter, ride }) {
  const engine = $('#renderer'), quality = $('#quality'), looks = $('#looks'), apply = $('#re');
  const look = RETRO ? 'retro' : 'today';
  const preference = rendererChoice(new URLSearchParams(location.search), store.get('renderer'));
  engine.value = preference;
  engine.querySelector('[value=webgpu]').disabled = !navigator.gpu;
  $('#gpuHelp').textContent = engineHelp(RETRO, native);
  if (lighter && !MOBILE) $('#qualityHelp').textContent = `${lighter === 'power' ? 'Your computer seems to be saving power' : 'The graphics card of this computer seems to be a slow one'}, so the game starts with Lighter. Pick Full to see everything anyway.`;
  else if (lighter) {
    quality.prepend(new Option('Mobile, lighter', ''));
    $('#qualityHelp').textContent = `${WHY[lighter]} Pick Mobile to see more anyway.`;
  }
  if (SPARED) $('#qualityHelp').textContent = 'The browser took the 3D picture away last time, so this ride draws as Lighter. Pick Full to see more anyway.';
  const now = quality.value = !lighter ? DETAIL : MOBILE ? '' : 'low';
  looks.value = look;
  function changed() {
    engine.disabled = looks.value === 'retro';
    apply.hidden = quality.value === now && engine.value === preference && looks.value === look;
  }
  for (const field of [looks, engine, quality]) field.addEventListener('change', changed);
  changed();
  apply.addEventListener('click', () => {
    keepRide(ride());
    let url = new URL(location);
    for (const k of ['at', 't']) url.searchParams.delete(k);
    if (quality.value !== now) {
      store.set('q', quality.value || null);
      url.searchParams.delete('q');
    }
    if (looks.value !== look) {
      store.set('retro', looks.value === 'retro');
      url.searchParams.delete('retro');
    }
    if (engine.value !== preference) {
      store.set('renderer', engine.value);
      url.searchParams.delete('webgpu');
      if (engine.value !== 'auto' && store.get('renderer') !== engine.value) {
        url = graphicsURL(url, engine.value === 'webgpu');
      }
    }
    leaving($, () => {
      if (url.href === location.href) location.reload();
      else location.replace(url);
    });
  });
}

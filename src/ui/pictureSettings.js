import { RETRO } from '../render/retro.js';
import { graphicsURL } from '../render/graphics.js';
import { DETAIL } from '../shared/detail.js';
import { keepRide } from '../shared/store.js';
import { leaving } from './wait.js';

/** The settings of the picture that need the city built again: detail, WebGPU and the look of the 1990s.
    `ride()` gives what to go on with at the same spot. */
export function wirePictureSettings({ $, store, native, ride }) {
  const engine = $('#webgpu'), quality = $('#quality'), looks = $('#looks'), again = $('#re');
  const look = RETRO ? 'retro' : 'today', asked = new URLSearchParams(location.search).has('webgpu');
  engine.checked = native;
  quality.value = DETAIL;
  looks.value = look;
  if (RETRO || !navigator.gpu || (asked && !native)) {
    engine.disabled = true;
    $('#gpuHelp').textContent = RETRO ? 'The 1990s look runs on WebGL 2.' : 'WebGPU is unavailable here. Running WebGL 2.';
  }
  const changed = () => { again.hidden = quality.value === DETAIL && engine.checked === native && looks.value === look; };
  looks.onchange = () => { store.set('retro', looks.value === 'retro'); changed(); };
  engine.onchange = changed;
  quality.onchange = () => { store.set('q', quality.value); changed(); };
  again.addEventListener('click', () => {
    keepRide(ride());
    const url = new URL(location);
    for (const k of ['at', 't']) url.searchParams.delete(k);
    if (quality.value !== DETAIL) url.searchParams.delete('q');
    if (looks.value !== look) url.searchParams.delete('retro');
    const target = graphicsURL(url, engine.checked);
    leaving($, () => {
      if (target.href === location.href) location.reload();
      else location.replace(target);
    });
  });
}

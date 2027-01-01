import { RETRO } from '../render/retro.js';
import { graphicsURL } from '../render/graphics.js';
import { DETAIL, MOBILE, SPARED } from '../shared/detail.js';
import { keepRide } from '../shared/store.js';
import { leaving } from './wait.js';

const WHY = {
  fault: 'The last ride stopped by itself, so this one draws fewer people and cars and less of what is far away.',
  power: 'Your phone seems to be saving power, so the game draws fewer people and cars and less of what is far away.',
  card: 'The graphics card of this phone seems to be a slow one, so the game draws fewer people and cars and less of what is far away.'
};

/** The settings of the picture that need the city built again: detail, WebGPU and the look of the 1990s.
    `lighter`: why a phone draws less than usual (lighter.js). `ride()` gives what to go on with at the same spot. */
export function wirePictureSettings({ $, store, native, lighter, ride }) {
  const engine = $('#webgpu'), quality = $('#quality'), looks = $('#looks'), again = $('#re'), anew = $('#reGpu'); // one in the menu, one beside WebGPU
  const look = RETRO ? 'retro' : 'today', asked = new URLSearchParams(location.search).has('webgpu');
  engine.checked = native;
  if (lighter && !MOBILE) $('#qualityHelp').textContent = `${lighter === 'power' ? 'Your computer seems to be saving power' : 'The graphics card of this computer seems to be a slow one'}, so the game starts with Lighter. Pick Full to see everything anyway.`;
  else if (lighter) {
    quality.prepend(new Option('Mobile, lighter', ''));
    $('#qualityHelp').textContent = `${WHY[lighter]} Pick Mobile to see more anyway.`;
  }
  if (SPARED) $('#qualityHelp').textContent = 'The browser took the 3D picture away last time, so this ride draws as Lighter. Pick Full to see more anyway.';
  const now = quality.value = !lighter ? DETAIL : MOBILE ? '' : 'low';
  looks.value = look;
  if (RETRO || !navigator.gpu || (asked && !native)) {
    engine.disabled = true;
    $('#gpuHelp').textContent = RETRO ? 'The 1990s look runs on WebGL 2.' : 'WebGPU is unavailable here. Running WebGL 2.';
  }
  const changed = () => { again.hidden = anew.hidden = quality.value === now && engine.checked === native && looks.value === look; };
  looks.onchange = () => { store.set('retro', looks.value === 'retro'); changed(); };
  engine.onchange = changed;
  quality.onchange = () => { store.set('q', quality.value || null); changed(); };
  for (const button of [again, anew]) button.addEventListener('click', () => {
    keepRide(ride());
    const url = new URL(location);
    for (const k of ['at', 't']) url.searchParams.delete(k);
    if (quality.value !== now) url.searchParams.delete('q');
    if (looks.value !== look) url.searchParams.delete('retro');
    const target = graphicsURL(url, engine.checked);
    leaving($, () => {
      if (target.href === location.href) location.reload();
      else location.replace(target);
    });
  });
}

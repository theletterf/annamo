import { rehearse } from '../render/warm.js';
import { settled } from '../shared/later.js';
import { SMALL } from '../shared/util.js';
import { step } from './loading.js';

/** The last stages before one can start: light, shaders and reflections, then the first picture. */
export async function openCity({ $, scene, cam, me, renderer, native, sky, post, traffic, people, camera, picture, loop, world, weather, atlas }) {
  cam.layers.enable(SMALL);
  // The camera stands where the cover shows the city from before the reflections are taken. The first picture then needs no others.
  camera.step(0);
  sky.follow(me, cam.position);
  sky.U.lod.value = 4;
  sky.U.disc.value = 0;
  await step(.76, 'Lighting the sky');
  const vantage = picture.lens();
  if (native) await settled(); // WebGPU gets every picture before it first draws
  sky.probe.prime(...vantage);
  await step(.8, 'Shading the streets');
  const rehearsed = native ? null : rehearse(scene, [...traffic.cast(), ...people.cast()]);
  if (post) await post.warm();
  else await renderer.compileAsync(scene, cam);
  await step(.86, 'Catching reflections');
  for (const face of sky.probe.capture(...vantage)) await step(.86 + .015 * face);
  picture.caught();
  await step(.97, 'Opening the city');
  loop.first();
  rehearsed?.();
  if (post && !native) world.shaders = o => post.warm(o);
  await step(1);
  document.body.classList.add('ready');
  // The map stays behind the first real view from the air until that has faded in.
  const clear = () => {
    atlas();
    $('#atlas')?.remove();
  };
  if (weather.calm) clear();
  else setTimeout(clear, 950);
}

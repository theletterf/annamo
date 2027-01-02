import { gpuQuality } from './gpuQuality.js';
import { drawCarPeople } from './carPeople.js';
import { MOBILE } from '../shared/detail.js';
import { powered } from '../shared/aircraft.js';
import * as THREE from 'three';
import { H } from '../shared/land.js';

const JUMP = 8; // metres: after a leap the old shadow map lies somewhere else

/* The wide shadow map reaches 130 m but is only looked at past the close one, some 22 m off. There a shadow one picture old goes
   unseen, so it is drawn every other picture, and a street's worth of casters goes to the graphics card half as often. `sun` is
   that map's light. Not where there is no close map inside it. WebGPU schedules shadows per light, WebGL all at once. */
function shadowTurns(shadowMap, native, sun) {
  const wide = sun.userData.wide ? sun : null, close = native ? (sun.userData.inset ?? sun).shadow : shadowMap;
  const drawn = new THREE.Vector3();
  let old = 0;
  if (native) close.autoUpdate = false;
  if (wide) {
    wide.shadow.autoUpdate = false;
    wide.shadow.needsUpdate = true; // until it has been drawn once, whoever asks: a map never drawn into cannot be looked at
  }
  return () => {
    close.needsUpdate = true; // the close one in every picture: what moves would leave an older shadow behind and flicker
    if (!wide || ++old < 2 && drawn.distanceTo(wide.position) < JUMP) return;
    wide.shadow.needsUpdate = true;
    drawn.copy(wide.position);
    old = 0;
  };
}

function reflectionWork({ renderer, native, stagger, skyLoading, probe, U, hour, lens, shadows, trip }) {
  let caught = -1; // the hour the reflections were taken at
  async function relight(at, bar) {
    const targetHour = hour(), vantage = lens(at), rounds = stagger ? 1 : 2;
    try {
      for (let pass = 0; pass < rounds; pass++) {
        for (const face of probe.capture(...vantage)) {
          bar.set((6 * pass + face) / (6 * rounds + 1));
          await bar.painted();
        }
      }
      if (native) await renderer.backend.device.queue.onSubmittedWorkDone();
      caught = targetHour;
    } finally {
      U.lod.value = 0;
      U.disc.value = 1;
    }
  }
  function draw(at) {
    shadows();
    U.lod.value = 4;
    U.disc.value = 0;
    if (caught === hour() && (stagger || trip.mode !== 'wait')) {
      probe.step(...lens(at));
    } else if (skyLoading && caught >= 0 && caught !== hour()) {
      skyLoading.run('Preparing the new light', bar => relight(at, bar));
      return false;
    } else if (stagger) {
      caught = hour();
      probe.refresh();
      probe.step(...lens(at));
    } else {
      caught = hour();
      probe.now(...lens(at));
      probe.now(...lens(at));
    }
    return true;
  }
  return {
    draw,
    renew(){ caught = -1; },
    caught(){ caught = hour(); }
  };
}

/** Draws what the camera sees, with its shadows and what puddles, glass and paint reflect. `edges` is the rectangle with something to see in it; near the city's `limit` the haze draws back, to show what lies past it. */
export function makePicture({ renderer, native, scene, cam, sky, post, me, trip, flight, skyLoading, edges, limit, hour, dark }) {
  const ahead = new THREE.Vector3(), { shadowMap } = renderer, { U, probe } = sky;
  const stagger = gpuQuality(renderer);
  let open = 1, wait = 0; // how much of the street's haze is left
  let above = 0; // metres between a flyer and the ground, eased so that neither a roof's edge nor a return to it makes the haze jump

  /** Where the reflections are taken from. */
  function lens(me_ = me) {
    const me = me_, { x, y, z } = cam.position;
    if (y - H(x, z) > 40) return [me.x, H(me.x, me.z) + 70, me.z];
    return [me.x + Math.sin(me.yaw) * 1.5, me.y + 2.6, me.z - Math.cos(me.yaw) * 1.5];
  }
  function follow(me) {
    cam.getWorldDirection(ahead);
    const l = Math.hypot(ahead.x, ahead.z) || 1, low = cam.position.y - me.y < 25;
    const edge = Math.min(me.x - edges[0], me.z - edges[1], edges[2] - me.x, edges[3] - me.z);
    if (wait-- <= 0) { wait = 20; open += (.5 + .5 * Math.min(1, Math.max(0, limit.distance(me.x, me.z) - 80) / 600) - open) * .2; }
    sky.follow(me, cam.position, low ? [ahead.x / l, ahead.z / l] : [0, 0], above, edge, open);
  }
  const shadows = shadowTurns(shadowMap, native, sky.sun);
  const light = reflectionWork({ renderer, native, stagger, skyLoading, probe, U, hour, lens, shadows, trip });
  return {
    lens,
    get above() { return above; },
    /** Takes the reflections anew with the next picture. */
    renew: light.renew,
    /** The reflections were just taken from outside. */
    caught: light.caught,
    /** `at` is what the sky, the shadows and the reflections are centred on: the rider, or photo mode's camera. */
    draw(dt, height, at = me) {
      // Keep mobile fog and the skyline streaming radius in sync. A full
      // 4.5 km horizon costs hundreds of building meshes on a phone.
      const altitude = MOBILE && me.travel === 'vortex' ? Math.min(60, me.h) : me.h;
      above += ((flight.elevated || powered(me.travel) ? altitude : 0) - above) * (1 - Math.exp(-dt * 1.5));
      follow(at);
      sky.waves.step(cam, height);
      if (!light.draw(at)) return;
      U.lod.value = 0;
      U.disc.value = 1;
      renderer.crowd?.update();
      if (post) return post.draw(me, dt, dark());
      renderer.setRenderTarget(null);
      drawCarPeople(renderer, scene, cam);
      renderer.render(scene, cam);
    }
  };
}

import { THREE } from '../shared/util.js';
import { lit } from '../nature/nature.js';
import { soak } from '../street/ground.js';
import { lampLevel } from '../street/lamps.js';
import { aim, makeStorm } from './storm.js';
import { makeRain, wet } from './weather.js';
import { makeSnowfall } from './snowfall.js';
import { snow } from '../shared/snowCover.js';
import { strideAt } from '../player/gait.js';

/** What light and weather do to the city: lamps, wet streets, drops, lightning and their sound. `hour()` is the time of day. */
export function makeClimate({ scene, cam, hi, weather, sky, sound, rider, traffic, ground, temple, hour }) {
  const flakes = makeSnowfall(scene, hi);
  const drops = makeRain(scene, hi), storm = makeStorm(scene), ahead = new THREE.Vector3();
  let dark = 0, stride = 0, aloft = false, shelter = 0; // shelter: 1 in a tunnel, where it does not rain
  weather.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  weather.strike = () => {
    cam.getWorldDirection(ahead);
    const p = aim(cam.position, ahead);
    storm.strike(p);
    wet.uBolt.value.set(p.x - cam.position.x, 260, p.z - cam.position.z).normalize();
    return p.dist;
  };
  /** Lamps and signs come on by night, and under a storm's dark sky. Returns how far it is night. */
  function shine() {
    const night = sky.set(hour(), Math.max(weather.rain, .65 * weather.fall), weather.storm, weather.dust), glow = Math.max(night, .75 * weather.storm);
    dark = lampLevel.value = glow;
    lit.bulb.emissiveIntensity = glow * 4;
    rider.lights(glow);
    traffic.lights(Math.max(glow, .45 * weather.rain, .4 * weather.dust)); // drivers light up in the dust
    if (temple) {
      const { flood, star, cross } = temple.userData;
      flood(glow);
      star.material.emissiveIntensity = .05 + glow * 2.2;
      cross.material.emissiveIntensity = .04 + glow * 1.1;
    }
    return night;
  }
  /** The crunch of lying snow: a step at each footfall, a running one under wheels. */
  function tread(dt, me, live) {
    const much = live && weather.cover > .2 ? Math.min(1, weather.cover * 1.4) : 0;
    const afoot = me.travel === 'foot' || me.travel === 'lizard' || (me.travel === 'glider' && !me.flight);
    const wheels = me.travel === 'bike' || me.travel === 'scooter' || me.travel === 'car';
    const up = me.h > .08 && !me.roof, speed = Math.abs(me.v);
    sound.wheelsInSnow(wheels && !up ? much : 0, speed);
    if (afoot && !up) {
      // as far as the walking figure goes between one foot landing and the next
      const step = strideAt(speed) / 2;
      if (speed < .2) stride = step / 2;
      else if ((stride += speed * dt) >= step) { stride %= step; if (much) sound.footfall(much); }
      if (aloft && much) sound.footfall(much * 1.5);
    }
    aloft = up;
  }
  return {
    shine,
    /** Meshes a forecast can introduce. Rain and thunder share the same drops. */
    effects(kind) {
      if (kind === 'snow') return [flakes.mesh];
      if (kind === 'storm') return [drops.mesh, storm.mesh];
      if (kind === 'rain' || kind === 'calima') return [drops.mesh];
      return [];
    },
    /** How dark it is, from 0 to 1. */
    get dark() { return dark; },
    /** The reflections are taken without drops. */
    hide(on) { drops.mesh.visible = !on && weather.rain > .02; if (flakes) flakes.mesh.visible = !on && weather.fall > .02; },
    /** Time passes in the sky. `live`: one hears it; `speed`: how fast one rides through it. */
    step(dt, height, live, speed, me) {
      // While the clouds draw in, the light follows a little each frame. The street's own reflections catch up through the probe.
      if (weather.step(dt)) { shine(); sky.probe.seen = null; }
      soak(weather.ground);
      snow[0] = weather.cover;
      tread(dt, me, live);
      storm.step(weather.bolt, cam, height);
      const loud = live ? weather.rain * (1 + .6 * weather.storm) * (1 - .85 * shelter) : 0;
      sound.rain(loud, weather.ground, speed, weather.gust);
      const thunder = weather.consumeThunder();
      if (thunder && live) sound.thunder(thunder);
    },
    /** The drops in the air round the camera. `dry`: one looks out of a vehicle; `roofs`: those one rides under. */
    fall(dt, height, me, riding, dry, roofs) {
      const { x, z } = cam.position, under = riding && ground.under(x, z, me.gy ?? me.y) ? 1 : 0;
      shelter += (under - shelter) * (1 - Math.exp(-dt * 6));
      drops.dry = dry;
      drops.roofs = roofs;
      if (flakes) {
        flakes.dry = dry; flakes.roofs = roofs;
        flakes.step(dt, weather.fall * (1 - shelter), riding ? me : { yaw: 0, v: 0 }, cam, sky.U.haze.value, dark, height);
      }
      drops.step(dt, weather.rain * (1 - shelter), riding ? me : { yaw: 0, v: 0 }, cam, sky.U.haze.value, dark, height);
    }
  };
}

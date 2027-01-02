import { powered, streamingHeight } from '../shared/aircraft.js';
import { snow } from '../shared/snowCover.js';
import { moving } from '#city/scenery';
import { moment } from '../buildings/business.js';
import { wind } from '../nature/nature.js';
import { ROUTE } from '../render/bench.js';
import { gpuQuality } from '../render/gpuQuality.js';
import { gpuFrames, guardFrame } from '../render/graphics.js';
import { mobileBuildBudget } from '../street/stream.js';
import { preloader } from '../street/preload.js';
import { SLOW } from '../shared/detail.js';
import { MobileClock } from '../render/pace.js';
import { TOP } from '../render/fullness.js';
import { MOBILE } from '../shared/detail.js';
import { clamp } from '../shared/numbers.js';
import { makeHearing } from '../sound/hearing.js';
import { spill } from '../street/spill.js';
import { wheelGrade } from '../traffic/rolling.js';
import { advance } from '../transit/transitClock.js';
import { makeFrameCount } from './frameCount.js';

const SLOWER = 8; // pictures between two looks at what need not follow at once

/** What happens from one picture to the next. `still`: only when asked to; `fixed`: always at the same size; `held`: the browser gives 30 pictures a second at most; `recover()` is there
    with WebGPU, for when a picture fails. */
export function makeFrameLoop({ $, trip, me, cam, look, hi, native, recover, still, fixed, held, benched, opt, pace, full, doubts, finer, viewSize, world, tiles, ground, far, forest, port,
  sky, traffic, people, rider, player, parcelAt, sound, steer }, game) {
  const { below, climate, onboard, camera, controls, flight, hud, metro, pad, picture, riding } = game;
  const { heard, listen } = makeHearing(me, tiles, people), count = makeFrameCount($('#fps'), native ? ' FPS · WebGPU' : ' FPS');
  const steady = gpuQuality(world.renderer);
  const preload = preloader(tiles, { enabled: !benched && !still && !SLOW });
  const clock = MOBILE && !benched && !still ? new MobileClock(held) : null;
  const frame = native ? guardFrame(tick, recover) : tick;
  let last = performance.now(), before = null, slower = 9, turns = 0;
  const rides = () => trip.mode === 'ride';
  const schedule = () => { requestAnimationFrame(frame); };
  const next = native ? gpuFrames(world.renderer.backend.device.queue, schedule, recover) : schedule;

  /** A moment below ground: walk, listen, draw. */
  function under(dt) {
    if (rides() && metro.step(dt, steer(), opt.hour)) return;
    sound.rain(0, 0, 0, 0);
    sound.street(false, me, [], opt.hour, heard);
    sound.motor(0, 0, 0, false, 'foot');
    // no snow in the stations, and no crunch
    snow[0] = 0; sound.wheelsInSnow(0, 0);
    if (below.on && below.noise) sound.metro(below.noise);
    viewSize.settle();
    if (trip.mode === 'map' || trip.mode === 'art' || !below.on) return;
    below.eye(look);
    below.draw(climate.dark);
  }

  function ride(dt) {
    if (game.bench) game.bench.place(me, tiles);
    else if (!onboard.aboard) {
      const n = Math.ceil(dt / (Math.abs(me.v) > 13 ? .01 : .017));
      for (let i = 0; i < n && rides(); i++) riding.step(dt / n);
    }
    game.courier?.tick(dt);
    game.hunt?.tick(dt);
    if (!below.on) game.race?.step(dt);
  }
  /** Time passes: the rider, the traffic and the people move. */
  function live(dt, watch) {
    trip.time += dt;
    moment.value = wind.value = sky.U.t.value = trip.time;
    moving(trip.time, people.deserted);
    if (rides()) ride(dt);
    if (!watch?.still) {
      traffic.update(dt, me, cam);
      if (rides() && !game.bench && !flight.elevated && !powered(me.travel)) onboard.step(dt, steer(), trip.view !== 0);
      people.update(dt, me, cam);
      if (rides() && !game.bench) game.hunt?.step(onboard.aboard);
    }
    tiles.signals(traffic.phase);
  }

  /** Builds a little of the city, further ahead the faster one goes. */
  function build(raw, interval, at) {
    const speed = at === me ? Math.abs(me.v) : 0, ahead = (clamp(speed / 6) * 160 + Math.max(0, speed - 13) * 9) * Math.sign(me.v);
    const budget = clock && rides() ? mobileBuildBudget(interval, performance.now() - last, clock.rate)
      : raw > .025 ? 1.4 : hi ? 3.4 : 2.6;
    const height = at === me ? streamingHeight(me) : 0;
    const lead = [Math.sin(me.yaw) * ahead, -Math.cos(me.yaw) * ahead];
    const working = tiles.step(at.x, at.z, budget, lead, height);
    preload.step(at.x, at.z, undefined, steady ? lead : undefined);
    if (game.bench && rides()) {
      game.bench.sample(interval, working);
      hud.test(game.bench.left, ROUTE.speed);
    }
    // At 30 Hz the simulation advances by two 60 Hz ticks per frame.
    // Alternate on rendered frames so neither background job gets starved.
    if ((steady || MOBILE || at !== me ? ++turns : trip.time * 60) % 2 | 0) forest.step(at.x, at.z);
    else {
      // Direction can change at an intersection. Give the aerial photos
      // room in every direction based on ten seconds at the current speed.
      const photoLead = steady ? Math.min(320, speed * 10) : 0;
      far.step(at.x, at.z, picture.above, photoLead);
    }
  }

  function showRider(dt, sim) {
    if (trip.mode === 'photo') {
      // the rider as seen from outside, standing in the picture
      player.update(me, sim, onboard.aboard);
      game.photo.place(dt);
      climate.fall(sim, viewSize.height, me, false, false, onboard.roofs());
      return;
    }
    const car = me.travel === 'car';
    me.carGrade = car && !onboard.aboard && me.h < .02
      ? wheelGrade((x, z) => ground.height(x, z, me.gy), me.x, me.z, -me.yaw, 'fiat5', traffic.kinds.fiat5.w)
      : null;
    rider.brake(rides() && (me.braking || Math.abs(me.v) < .2));
    player.loaded = !!game.courier?.carrying;
    player.update(me, dt, onboard.aboard || trip.view === 0 && trip.mode !== 'cover' && !camera.outside);
    if (rides() && onboard.eye(cam, trip.view, look)) controls.ahead(dt, Math.abs(onboard.state.you.v) > .3);
    else camera.step(dt);
    const seated = onboard.aboard || car && trip.mode !== 'cover' && trip.mode !== 'fly';
    climate.fall(dt, viewSize.height, me, rides(), trip.view === 0 && seated, onboard.roofs());
  }

  /** What need not follow in every picture: how open the street sounds, and what is drawn in detail. */
  function lookRound(at) {
    if (++slower <= SLOWER) return;
    slower = 0;
    listen();
    for (const c of world.cyclists?.list ?? []) if (c.ring) {
      c.ring = false;
      if (rides()) sound.ring(c, me);
    }
    const { x, z } = cam.position.y > 90 ? at : cam.position;
    tiles.update(x, z, cam.position.y);
    
    port.step(x, z);
    world.airport.step(x, z);
    world.posts.step(x, z);
  }
  function hear(alive) {
    const { birds } = people;
    if (birds.rose && alive) sound.flutter(birds.rose, me);
    if (birds.rose) birds.rose = null;
    sound.street(rides() || trip.mode === 'fly' && trip.fly > .5, me, traffic.cars, opt.hour, heard, traffic.rail, traffic.quiet, people.P, people.zombies, trip.view === 0, Math.sin(me.yaw + cam.rotation.y), cam.position.y - (me.gy ?? me.y));
  }

  function above(now, dt, raw, interval) {
    // A photograph stands still, unless one lets the city go on. The rider waits either way.
    const shooting = trip.mode === 'photo', sim = shooting && !game.photo.moving ? 0 : dt;
    const alive = rides() || trip.mode === 'fly' || trip.mode === 'cover' || shooting && game.photo.moving;
    const paused = trip.mode === 'menu' || trip.mode === 'map' || shooting, at = shooting ? game.photo.focus : me;
    if (alive || paused && trip.mode !== 'map') climate.step(sim, viewSize.height, alive, rides() ? Math.abs(me.v) : 0, me);
    const watch = rides() ? game.bench?.watch : null;
    watch?.begin(game.bench.second);
    watch?.at('logic');
    if (alive) live(dt, watch);
    else if (onboard.aboard && paused) advance(-Math.min(1, (now - (before ?? now)) / 1000)); // a paused ride waits
    before = now;
    watch?.at('streets');
    if (trip.mode !== 'wait') build(raw, interval, at);
    watch?.at('logic');
    spill(tiles, me, traffic.cars, climate.dark);
    parcelAt.update(game.race?.goal ?? game.courier?.goal, ground.height, me, trip.time);
    showRider(dt, sim);
    lookRound(at);
    hear(alive);
    if (rides() && !game.bench) {
      hud.ride(dt);
      game.past?.step(dt, cam.position, ground.height(cam.position.x, cam.position.z));
      if (clock?.held && pace.scale < 1) {
        pace.sharpen();
        viewSize.later();
      }
      if (opt.adapt && !fixed && !clock?.held) {
        const eased = clock ? clock.rate === 30 : held; // a computer that saves power gives 30 at most
        if (finer && (eased ? finer.drop() : finer.step(raw, pace.scale === 1))) viewSize.later();
        // while the finer picture is on, it is what gives way first
        if (!finer?.level) {
          if (!steady && !eased && pace.step(raw)) viewSize.later();
          full?.step(raw, pace.scale === 1, pace.scale < 1 || pace.wait > 0 || eased);
        }
        doubts?.step(raw, pace.scale === 1 && full.level === TOP, pace.scale <= pace.min || eased);
      }
    }
    if (trip.mode !== 'map' && trip.mode !== 'wait') {
      viewSize.settle(); // right before drawing, since it clears the picture
      watch?.at('draw');
      picture.draw(dt, viewSize.height, at);
    }
    watch?.end();
  }

  /** Whether this picture is left out, to keep an even pace on a phone. */
  function skips(now) {
    if (rides()) return !clock.due(now);
    clock.reset();
    return false;
  }
  function tick(now, first = false) {
    if (game.skyLoading?.active) {
      last = now;
      if (!still) next();
      return;
    }
    if (clock && !first && skips(now)) return next();
    count(now, rides());
    const interval = now - last, raw = Math.min(.25, interval / 1000), dt = Math.min(.05, raw);
    last = now;
    pad.poll(now, dt);
    sound.map(trip.mode === 'map');
    if (below.on) under(dt);
    else above(now, dt, raw, interval);
    if (!first && !still) next();
  }
  return {
    frame,
    /** The first picture, drawn before anybody sees it. */
    first() {
      last = performance.now();
      tick(last, true);
    },
    start() { if (!still) next(); }
  };
}

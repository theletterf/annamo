import * as THREE from 'three';
import { makeAir } from './antiquity/air.js';
import { makeBiga } from './antiquity/biga.js';
import { makeCamera } from './antiquity/camera.js';
import { drive, newRide, settle } from './antiquity/driving.js';
import { People } from './antiquity/people.js';
import { drawPlan, makeNames } from './antiquity/plan.js';
import { makePages } from './antiquity/pages.js';
import { makeSound } from './antiquity/sound.js';
import { roomNear } from './antiquity/room.js';
import { thin } from './antiquity/trees.js';
import { readModels } from './antiquity/models.js';
import { build } from './antiquity/world.js';
import { makeControls } from './player/controls.js';
import { Pace } from './render/pace.js';
import { MOBILE } from './shared/detail.js';
import { fetchModel } from './shared/packed.js';
import { store } from './shared/store.js';

/* The page past.html: a small old city to drive a chariot in. It shares nothing with the city of today but a few tools, so that a phone holds only one of them at a time. */
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), FILES = './ancient/';
const nextPicture = () => new Promise(ok => { if (document.hidden) setTimeout(ok, 0); else requestAnimationFrame(() => setTimeout(ok, 0)); });
const bar = part => { $('#bar i').style.transform = `scaleX(${part})`; };

async function file(name, as) {
  const answer = await fetch(FILES + name);
  if (!answer.ok) throw Error('missing ' + name);
  return answer[as]();
}
/** The numbers in an address, or null. */
function place(name) {
  const at = Q.get(name)?.split(',').map(Number);
  return at?.length > 1 && at.every(Number.isFinite) ? at : null;
}
const within = ([a, b, c, d], [x, z], edge) => x > a + edge && x < c - edge && z > b + edge && z < d - edge;

function makeRenderer() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .82;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}
/** Keeps the picture as large as the window, with as many dots as the pace allows. */
function makeSize(renderer, cam, pace) {
  const most = MOBILE ? 1.6 : 2;
  const fit = () => {
    renderer.setPixelRatio(Math.min(most, devicePixelRatio || 1) * pace.scale);
    renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  };
  addEventListener('resize', fit); fit();
  return fit;
}

/** What the page does from one picture to the next. */
function makeLoop({ me, world, biga, people, eye, air, sound, controls, hud, trip, renderer, scene, cam, pace, fit }) {
  const idle = { go: 0, brake: 0, x: 0, stand: 0 };
  let last = performance.now();
  function ride(dt) {
    const ask = controls.steer(idle), n = Math.ceil(dt / .017);
    let knock = 0;
    for (let i = 0; i < n; i++) { drive(me, ask, dt / n, world); knock = Math.max(knock, me.knock); }
    if (knock > .8) { eye.bump(knock); sound.bump(knock); }
    controls.ahead(dt, Math.abs(me.v) > .4);
    hud.step(dt, me);
  }
  function draw(dt) {
    air.time.value += dt;
    biga.update(me, dt);
    biga.man.visible = !eye.own;
    people.update(me, dt);
    eye.step(me, controls.look, dt);
    air.follow(cam.position, me); thin(world.many, me); world.fronts.update(me);
    renderer.render(scene, cam);
  }
  return {
    draw,
    start() {
      last = performance.now();
      renderer.setAnimationLoop(now => {
        const raw = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, Math.max(0, raw));
        last = now;
        if (trip.mode !== 'ride') return;
        if (pace.step(raw)) fit(); // before the picture: a new size empties the canvas
        ride(dt); sound.ride(biga.phase, me.v); draw(dt);
      });
    }
  };
}

async function boot() {
  const [city, picture, models] = await Promise.all([file('city.json', 'json'), file('ground.webp', 'blob').then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })),
    fetchModel(FILES + 'models.mesh').then(readModels).catch(e => { console.warn('without the open models', e); return {}; })]);
  const from = place('from'), at = place('at') ?? (from && within(city.box, from, city.edge) ? from : city.start);
  $('#title').textContent = city.name; $('#about').textContent = city.about; bar(.1);
  await nextPicture();
  const renderer = makeRenderer(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .25, MOBILE ? 1700 : 2800), air = makeAir(scene, renderer);
  const world = await build(scene, { city, picture, models }, air, async part => { bar(.1 + part * .7); await nextPicture(); });
  const me = newRide(roomNear(at, world)), biga = makeBiga(), people = new People(scene, MOBILE ? 46 : 110, world), eye = makeCamera(cam, world), sound = makeSound(), pace = new Pace(), fit = makeSize(renderer, cam, pace);
  scene.add(biga.all); settle(me, world.ground, 0);
  const trip = { mode: 'menu' }, plan = drawPlan(city, world.houses);
  const jump = spot => { Object.assign(me, newRide(roomNear(spot, world))); settle(me, world.ground, 0); world.fronts.update(me, 9); eye.snap(); };
  const hud = makePages({ $, city, plan, names: makeNames(city), me, trip, sound, jump, store, today: from });
  const act = { menu: hud.menu, map: hud.map, view: () => eye.next(), back: () => jump([me.x, me.z, me.yaw]), hide: hud.hide, bell: () => { sound.whip(); me.v = Math.min(14, me.v + (me.v > 1 ? 2.5 : 0)); } };
  act.hop = act.bell;
  // the shared controls know buttons that this page does not have
  const controls = makeControls({ $: s => $(s) ?? document.createElement('i'), view: $('#view'), trip, me, act: new Proxy(act, { get: (all, name) => all[name] ?? (() => {}) }), aranya: {}, busy: () => false, changeTravel() {} });
  $('#look').addEventListener('click', () => eye.next());
  const loop = makeLoop({ me, world, biga, people, eye, air, sound, controls, hud, trip, renderer, scene, cam, pace, fit });
  bar(.9);
  await nextPicture();
  loop.draw(0); loop.draw(.016); bar(1);
  hud.ready(() => { trip.mode = 'ride'; sound.begin(); loop.start(); });
  window.__past = { me, world, scene, cam, renderer, trip, loop, eye, controls, jump, people, biga, air };
  if (Q.has('go')) $('#go').click();
}
boot().catch(e => { console.error(e); $('#about').textContent = 'The ancient city did not load. Go back to today and try again.'; $('#bar').hidden = true; });

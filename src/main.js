import { localDay, rhythms } from './shared/rhythms.js';
import { graphicsLog, graphicsSample } from './shared/graphicsLog.js';
import { showGraphicsLog } from './ui/graphicsLog.js';
import { crash } from './shared/crash.js';
import { makeFlight } from './player/flight.js';
import { makeDrone } from './player/drone.js';
import { makeControls } from './player/controls.js';
import { makeGamepadPlay } from './ui/gamepadPlay.js';
import { graphicsURL, rendererChoice, wantsWebGPU } from './render/graphics.js';
import { aerial } from './buildings/aerial.js';
import { behind } from './render/behind.js';
import { cityHour, homeActivity, restDay } from './buildings/business.js';
import { loadSignFonts } from './buildings/signStyle.js';
import { bringDisplays } from './buildings/city.js';
import { begin, ride as calm, settled } from './shared/later.js';
import { makeAranya } from './player/aranya.js';
import { makeLizard } from './player/lizard.js';
import { playerModels } from './player/player.js';
import { Autopilot } from './player/autopilot.js';
import { Weather, wet } from './sky/weather.js';
import { THREE, REACH, PHONE, clamp, loadImages, NIMG } from './shared/util.js';
import { listed } from './buildings/places.js';
import { CITY, CLOCK, START as CITY_START } from '#city/facts';
import { PLACE } from './shared/place.js';
import * as FACTS from '#city/facts';
import { H, TILE } from './shared/land.js';
import { Tiles } from './street/tiles.js';
import { buildFar, loadFar } from './buildings/far.js';
import { buildForest } from './nature/forest.js';
import { buildPort } from './street/port.js';
import { buildAirport } from './street/airport.js';
import { buildTraffic } from './traffic/life.js';
import { buildPeople } from './people/walkers.js';
import { loadModels } from './traffic/fleet.js';
import { loadPeople } from './people/crowd.js';
import { makeRider } from './player/scooter.js';
import { buildSky } from './sky/sky.js';
import { makePost } from './render/post.js';
import { RETRO, retroPicture } from './render/retro.js';
import { makeSound } from './sound/sound.js';
import { makeRadio } from './ui/radio.js';
import { wireRadio } from './ui/radioPanel.js';
import { wireDebugPanel } from './ui/debugPanel.js';
import { wireHudPanels } from './ui/hudPanels.js';
import { Pace } from './render/pace.js';
import { fillStreet } from './render/fullness.js';
import { Doubts, knownCard, lookAtCard, tell } from './render/card.js';
import { finePicture, forgetFiner } from './render/finer.js';
import { CHOSEN, DETAIL, FAULT, MOBILE, SLOW, SPARED, smoothed } from './shared/detail.js';
import { countGood, lighten, pictureLost, watchPace } from './shared/lighter.js';
import { makeBench, steady, ROUTE } from './render/bench.js';
import { failed, progress, step } from './ui/loading.js';
import { makeCover } from './ui/cover.js';
import { makeFrameLoop } from './ui/frameLoop.js';
import { openCity } from './ui/opening.js';
import { leaving, stuck } from './ui/wait.js';
import { makeRenderer } from './render/renderer.js';
import { raiseTemple } from './landmarks/temple.js';
import { say, bigMap } from './ui/ui.js';
import { loadWater } from './nature/water.js';
import { makeDoor } from './player/parcel.js';
import { keepRide, keptRide, store } from './shared/store.js';
import { cityFile, loadCity } from './street/cityFiles.js';
import { makeHistory } from './history/index.js';
import { Walls } from './street/walls.js';
import { makeNoonGun } from './sound/noonGun.js';
import { makeSkyLoading, weatherWarmup } from './ui/skyLoading.js';
import { makeDayClock } from './ui/dayClock.js';
import { makeCamera } from './player/camera.js';
import { makeRiding } from './player/riding.js';
import { makeClimate } from './sky/climate.js';
import { makePicture } from './render/picture.js';
import { makeHints } from './ui/hints.js';
import { makeHud } from './ui/hud.js';
import { makeActions } from './ui/actions.js';
import { makePauseMenu } from './ui/pauseMenu.js';
import { makePlayModes } from './ui/playModes.js';
import { wireSettings } from './ui/settings.js';
import { watchShaders } from './render/shaderTrouble.js';
import { cardName, NO_3D, watchPicture } from './render/lostPicture.js';
import { gpuReport } from './ui/gpuReport.js';
import { makeViewSize } from './render/viewSize.js';
import { makeWay } from './ui/way.js';
import { makeTravelChoice } from './ui/travelChoice.js';
import { makeJourneys } from './ui/journeys.js';
import { makeRoofLift } from './ui/roofLift.js';
import { makeMetroTrips } from './ui/metroTrips.js';
import { makeBoarding } from './ui/boarding.js';
import { makeSubway } from './subway/index.js';
import { makeUnderground } from './underground/index.js';
import { makeBelow } from './underground/below.js';
import { makePosts } from './underground/posts.js';
import { makeSiteInfo } from './ui/siteInfo.js';
import { makeMuseum } from './museum/index.js';
import { loadMuseum } from './museum/files.js';
import { makeArtViewer } from './ui/artViewer.js';
import { makePhotoMode } from './ui/photoMode.js';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search);
const BENCH = Q.has('bench');
if (BENCH) steady();
const log = graphicsLog(window, __VERSION__, showGraphicsLog);
let recover;

/** Where the ride begins: at the city's own start, where one last was, or where the address says. */
const START = PLACE?.start ?? CITY_START;
function startAt(ride, tiles) {
  const me = { x: START.x, y: 0, z: START.z, yaw: START.yaw, v: 0, steer: 0, lean: 0, pitch: 0, roll: 0, vy: 0, air: 0, h: 0, hands: 0, stand: 0, foot: 1, slip: 0, spin: 0, ...ride };
  if (Q.has('at')) [me.x, me.z, me.yaw = 0] = Q.get('at').split(',').map(Number);
  if (BENCH) Object.assign(me, { x: ROUTE.x, z: ROUTE.z, yaw: ROUTE.yaw });
  if (!tiles.open(me.x, me.z)) Object.assign(me, START);
  return me;
}
/** Loads the page at `url` anew and goes on with the same ride. */
function again(url, me = {}, hour) {
  const { x, z, yaw, gy } = me;
  keepRide({ me: x == null ? undefined : { x, z, yaw, gy }, hour });
  // Where the address says to start would win over the ride that is kept.
  if (window.__game && !BENCH) for (const k of ['at', 't']) url.searchParams.delete(k);
  leaving($, () => location.replace(url));
}
/** WebGPU gave up: the same ride again with WebGL. */
function withoutWebGPU(reason, me, hour) {
  console.warn('WebGPU failed. Returning to WebGL 2.', reason);
  crash.report('WebGPU', reason);
  again(graphicsURL(location.href, false), me, hour);
}
function firstWeather() {
  if (Q.has('storm')) return 'storm';
  if (Q.has('rain')) return 'rain';
  if (Q.has('calima')) return 'calima';
  return BENCH ? 'clear' : store.get('weather', store.get('rain', false));
}

/** What is known of the graphics card, where that matters. The tests ask for `still` and get what they always got. `?weak` shows
    how a slow card's picture looks. */
async function judgeCard(held) {
  if (Q.has('weak')) return { by: 'time', value: 0, slow: true, settled: true };
  if (Q.has('still')) return null;
  if (BENCH || Q.has('gpu')) return lookAtCard(!!MOBILE); // to be told, not to be kept
  return held || CHOSEN || FAULT || RETRO || rendererChoice(Q, store.get('renderer')) === 'webgpu' ? null : knownCard(!!MOBILE);
}
/** Whether the browser holds the page to 30 pictures a second, what is known of the card, and why this ride is drawn lighter, if it is. */
async function spareTheDevice() {
  // The tests ask for `still` on a computer and get what they always got.
  const paced = (!!MOBILE || !Q.has('still')) && await watchPace(), held = paced && !BENCH, card = await judgeCard(held);
  const why = FAULT ? 'fault' : BENCH || CHOSEN ? null : held ? 'power' : card?.slow ? 'card' : null;
  if (why && MOBILE) Object.assign(MOBILE, lighten(MOBILE));
  return { held, paced, card, why };
}

async function boot(saved = {}) {
  const { held, paced, card, why: lighter } = await spareTheDevice(); // before anything reads what a phone draws
  const opt = {
    q: lighter && !MOBILE ? 'low' : DETAIL,
    adapt: store.get('adapt', true),
    edges: store.get('edges', false),
    hour: +(Q.get('t') ?? (BENCH ? 16.8 : saved.hour ?? store.get('hour', 16.8))),
    mute: store.get('mute', false)
  };
  const hi = opt.q === 'high', still = Q.has('still');
  const useGPU = wantsWebGPU(rendererChoice(Q, store.get('renderer')), PHONE);
  const drawing = await makeRenderer($('#view'), hi, useGPU, (reason, source) => {
    log.fail(source, reason, true);
    withoutWebGPU(reason, window.__game?.restart ?? saved.me, opt.hour);
  }, log);
  const { renderer, native, view } = drawing;
  log.begin(native ? 'WebGPU' : 'WebGL 2', () => graphicsSample(renderer, window.__game, opt.q, opt.hour));
  if (!renderer) {
    const why = drawing.blocked ? NO_3D : 'This browser can’t draw 3D (WebGL 2 is off or missing).';
    log.fail('Initialization failed', why);
    return failed(why);
  }
  ({ recover } = drawing);
  crash.drawsWith(native ? 'WebGPU' : cardName(renderer.getContext()));
  watchPicture($('#view'), {
    lost() { log.fail('Context lost', 'WebGL context lost', true); pictureLost(); crash.report('graphics lost', 'the browser took the 3D picture away'); },
    back: () => again(new URL(location.href), window.__game?.restart ?? saved.me, opt.hour),
    gone: () => stuck($, NO_3D)
  });
  // All that the first view is made of comes at once, together with the map. later.js brings the rest while the city is being built.
  let n=0;
  const gathered=Promise.all([loadSignFonts(),loadModels(),loadPeople(),loadWater(),loadFar(),
    loadImages(()=>++n)]);
  gathered.catch(()=>{}); // told where it is waited for
  await step(.02, 'Unfolding the map');
  const { city, metro, rails, tours, busNames, underground, past } = await loadCity();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .2, 9000), pace = new Pace(), solid = new Walls();
  // The scene never moves. Left to update itself, it had three.js work out the place of everything in it anew for every picture.
  scene.matrixAutoUpdate = false;
  if (!native) {
    watchShaders(renderer, scene, hi ? 2 : 1);
    if (Q.has('gpu')) gpuReport(renderer, __VERSION__, tell(card));
  }
  const world = { scene, renderer, solid, metro, camera: cam }, tiles = new Tiles(world, city.tiles, hi);
  const ground = { height: (x, z, y) => tiles.height(x, z, y), under: (x, z, y) => tiles.under(x, z, y), known: (x, z) => tiles.known(x, z), raised: (x, z) => tiles.raised(x, z), surface: (x, z) => tiles.surface(x, z) };
  const me = startAt(saved.me, tiles);
  const radius=hi?330:Math.min(200,MOBILE?.near ?? 200);
  const release=aerial($('#atlas canvas'),tiles,me.x,me.z,radius,TILE);
  await step(.05,'Gathering stone, bark and asphalt');
  const count=setInterval(()=>progress(.05+n/NIMG*.25),100);
  try { await gathered; } finally { clearInterval(count); }
  bringDisplays();
  // WebGPU waits for these pictures before the first frame. Deferring
  // them until the ride starts would deadlock on a slow connection.
  begin(renderer, SLOW && !native);
  await step(.32, 'Raising the hills');
  const far = world.far = buildFar(scene, city, hi, me);
  await step(.33, 'Raising the hills'); // between the big pieces the page gets to draw and listen
  const traffic = world.traffic = buildTraffic(scene, ground, solid, hi, stops => {
    world.tramStops = stops;
    for (const { x, z, lines, name } of stops) if (tiles.open(x, z)) city.metro.push([x, z, name, [...lines].sort(), 'tram']);
  });
  await step(.34);
  const people = buildPeople(scene, ground, tiles, hi), sky = buildSky(scene, renderer, hi), rider = makeRider(scene, sky.probe);
  // Who picked a detail gets just that, and a phone that ran out of memory stays as light as it starts.
  const full = opt.adapt && !CHOSEN && !FAULT && !BENCH && !still && !RETRO ? fillStreet({ traffic, people, see(k) { REACH.k = k; }, store, budget: MOBILE, hi }) : null;
  // A computer that saves power says nothing about how fast its card is.
  const doubts = full && !(held && !MOBILE) && !Q.has('weak') ? new Doubts(card) : null;
  // A finer picture where there is time to spare. Not for who chose less, nor for a phone that is short of memory or saving power.
  const finer = !native && !RETRO && !BENCH && !still && !FAULT && !lighter && !held && (MOBILE || hi)
    ? finePicture({ store, phone: !!MOBILE, full, changed: () => smooth() }) : null;
  if (FAULT || SPARED) forgetFiner(store); // memory may have run out: do not go straight back
  const smooth = () => post?.smooth?.(opt.edges || !!MOBILE && opt.adapt && smoothed(finer?.level ?? 0));
  const post = finish(), sound = makeSound();
  function finish() {
    if (native) renderer.settle(scene, cam);
    return RETRO ? retroPicture(renderer, scene, cam) : makePost(renderer, scene, cam, hi, sky, wet);
  }
  sound.mute(opt.mute);
  const forest = world.forest = buildForest(scene, city, tiles, hi), port = world.port = buildPort(scene, city);
  const airport = world.airport = buildAirport(scene, solid);
  await step(.36, 'Building towers');
  const temple = raiseTemple(scene, solid);
  await step(.37);
  const aranya = makeAranya({ tiles, limit: far.limit, solid, traffic, sound, stands: () => temple ? [temple.group, ...far.stands] : far.stands, say });
  const lizard = makeLizard({ tiles, solid, traffic, sound, folk: () => people.P });
  const drone = makeDrone({ me, tiles, flightRoof: far.flightRoof, blocks: aranya.blocks, solid, limit: far.limit, sound, say });
  const player = playerModels(scene, traffic, rider, hi, sky.probe, aranya, lizard, drone, cam.position);
  await step(.39,'Tracing the skyline');
  for(let i=0;i<400;i++){
    far.step(me.x,me.z);
    if(i%8===7) await new Promise(r=>setTimeout(r,0));
    if(i>60 && !far.left) break;
  }
  await step(.44,'Building the neighbourhood');
  await forest.loaded; // the first tiles need the woodland mask before they are built
  await tiles.settle(me.x,me.z,radius,p=>progress(.44+p*.27));
  await step(.72,'Fitting windows and balconies');
  
  await step(.74,'Reticulating splines');
  me.y=me.gy=ground.height(me.x,me.z);
  const found = new Set(store.get('streets', [])), seen = new Set(store.get('lands', []));
  // Where the ride stands. The parts of the game share this.
  const trip = {
    mode: 'cover', // cover, fly, ride, menu, map, or wait while the city around is changed
    coverMenu: false,
    view: +(Q.get('cam') ?? store.get('cam', 0)), // 0 first person, 1 chase, 2 from above
    time: 0, // seconds played
    fly: 0, // how far the opening flight is, from 0 to 1
    bare: false, // nothing but the picture on screen
    street: '',
    safe: { x: me.x, z: me.z, yaw: me.yaw }, // where to go back to
    shake: 0
  };
  const cameraLook = { get x() { return look.x + pad.look.x + (pad.ride.rear ? Math.PI : 0); }, get y() { return clamp(look.y + pad.look.y, -.7, .5); } };
  const trail = store.get('trail', []);
  // The parts that need one another. Those that are made later are added once they are all there.
  const game = { courier: null, bench: null, hunt: null, race: null };
  const pilot = new Autopilot(solid, (...a) => traffic.light(...a), (...a) => traffic.lane(...a));
  const way = makeWay({ $, me, store, tours, pilot, map: () => big }), { guide } = way;
  const weather = new Weather();
  const flight = makeFlight({
    scene, tiles, blocks: aranya.blocks, solid, me, sound, weather, say, retry: reason => journeys.backToLaunch(reason),
    onLand() {
      travelBy.choose('foot');
      trip.safe = { x: me.x, z: me.z, yaw: me.yaw, gy: me.gy };
    }
  });
  city.launches = flight.sites;
  const travelBy = makeTravelChoice({ $, me, trip, tiles, flight, drone, aranya, lizard, way, say, post }, game);
  const journeys = makeJourneys({ $, me, trip, hi, still, tiles, traffic, people, flight, drone, way, pilot, travel: travelBy, post, sound, say }, game);
  const lift = makeRoofLift({ $, me, trip, flight, way, journeys, say }, game);
  travelBy.choose(BENCH ? 'scooter' : Q.get('travel') ?? 'bike'); // the speed check keeps the scooter it was measured with
  city.public = [...listed()];
  // Towns far off have a world of their own: the page loads anew for them, and again on the way back.
  const travelTo = id => {
    if (game.courier?.on || game.hunt?.job || game.race?.running) return say('Finish the job first');
    const url = new URL(location.href);
    if (id) url.searchParams.set('place', id); else url.searchParams.delete('place');
    again(url, {}, opt.hour);
  };
  const places = PLACE ? [{ label: `← Back to ${CITY}`, go: () => travelTo() }]
    : Object.entries(FACTS.TOWNS ?? {}).map(([id, t]) => ({ label: `Go to ${t.name} →`, go: () => travelTo(id) }));
  const big = bigMap(city, journeys.jump, { places, seen, trail, tours, guide, job: () => game.hunt?.job ?? game.race?.job ?? (game.courier?.on ? { goal: game.courier.goal, leg: game.courier.leg, carrying: game.courier.carrying, parcel: game.courier.job.parcel } : null),
    slopeAt: flight.slopeAt,
    onLaunch: journeys.toLaunch, onTour: journeys.tour, open: (x, z) => tiles.open(x, z), pin: way.pin, onTrail: t => store.set('trail', t), onClose: () => act.map(),
    onPin(p) {
      if (guide.on) {
        guide.end();
        pilot.off(me);
        store.set('tour', null);
        way.showPilot();
      }
      way.keep(p);
      if (p) say(p.name, 'Waypoint set');
      else say('Waypoint cleared');
    } });
  const act = makeActions({ me, trip, store, flight, drone, aranya, lizard, way, pilot, journeys, lift, weather, sound, say }, game);
  const whereabouts = () => below.on ? below.above() : me;
  const parcelAt = makeDoor(scene);
  const radio = makeRadio({ station: store.get('station', undefined), volume: store.get('radioVolume', .6), changed: (...a) => panel(...a) }), panel = wireRadio(radio, { $, say, store, riding: () => trip.mode === 'ride' }); radio.mute(opt.mute);
  const pause = makePauseMenu({ $, me, trip, city, flight, store, act, found, seen, hour: () => opt.hour }, game);
  const controls = makeControls({ $, view, trip, me, act, aranya, busy: () => !!game.bench, changeTravel: travelBy.change }), { key, look } = controls;
  document.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { act[b.dataset.do](); if (!pad.on) b.blur(); }));
  const steer = () => controls.steer(pad.ride);
  const onboard = makeBoarding({ $, me, trip, cam, hi, scene, tiles, traffic, people, names: busNames, metro, post, sound, say, way, travel: travelBy, journeys, steer }, game);
  const subway = makeSubway({ renderer, cam, lines: rails, metro, hi });
  const caves = makeUnderground({ renderer, cam, places: city.sites, load: id => cityFile(`underground-${id}.json`) });
  const museum = makeMuseum({ renderer, cam, places: city.museums, load: loadMuseum });
  const below = makeBelow(subway, caves, museum), info = makeSiteInfo({ $, sources: underground?.sources ?? {}, checked: underground?.checked });
  world.posts = makePosts({ scene, ground, places: [...city.sites, ...city.museums] });
  const art = makeArtViewer({ $, view, trip, museum, letGo: controls.letGo });
  const trips = makeMetroTrips({ $, me, trip, cam, below, info, art, tiles, sound, say, way, travel: travelBy, journeys }, game);
  const viewSize = makeViewSize({ renderer, view, cam, post, pace, finer, opt, dots: () => game.bench?.watch.dots });
  game.debug = wireDebugPanel({ $, post, sky, viewSize, radio, muted: () => store.get('mute', false), me, people, traffic, onboard, say });
  game.panels = wireHudPanels({ $, panels: [['#pickRide', '#ridePanel'], ['#light', '#skyPanel'], ['#tune', '#tuner']] });
  const climate = makeClimate({ scene, cam, hi, weather, sky, sound, rider, traffic, ground, temple: temple?.lights, hour: () => opt.hour });
  const askedDay = Q.get('day');
  const day = BENCH ? 'weekday' : ['weekday', 'saturday', 'sunday'].includes(askedDay) ? askedDay : localDay(CLOCK, new Date());
  const dayClock = makeDayClock({ $, store, moved: makeNoonGun(me, sound, say), turn(h) {
    cityHour.value = opt.hour = world.hour = h;
    world.rhythm = rhythms(FACTS.RHYTHMS, day, h);
    restDay.value = world.rhythm?.day === 'sunday' ? 1 : 0;
    homeActivity.value = world.rhythm?.home ?? -1;
    return climate.shine();
  } });
  weather.set(firstWeather(), true);
  dayClock.set(opt.hour);
  people.zombies = Q.has('zombies');
  traffic.setQuiet(people.zombies,me);
  const jobs = !!FACTS.COURIER && !PLACE; // the doors of the courier are in the city alone
  if (!jobs) { $('#courierMode').remove(); $('#vanMode').remove(); } // the van drives the courier's routes
  const history = makeHistory({ scene, load: id => cityFile(`history-${id}.json`) });
  if (!past) $('#pastMode').remove();
  big.past = () => history.plans;
  const modes = makePlayModes({ $, me, trip, store, traffic, people, flight, way, travel: travelBy, act, here: whereabouts, sound, say, journeys, sites: city.sites, museums: city.museums, history, past, stage: { scene, hi, ground, tiles, cam, traffic, limit: far.limit } }, game), { delivery } = modes;
  const marathon = !!FACTS.MARATHON && !PLACE;
  if (!marathon) $('#marathonMode').remove();
  Object.assign(game, { hunt: modes.hunt, race: modes.race, past: modes.past, journeys });
  if (!city.sites.length) $('#underMode').remove();
  if (!city.museums.length) $('#museumMode').remove();
  const savedMode = [...document.querySelectorAll('#modes input')].find(input => input.value === saved.mode)?.value;
  if (savedMode && !BENCH) modes.choose(savedMode);
  else if (jobs && Q.has('courier') && !BENCH && !people.zombies) modes.choose('courier');
  else if (marathon && Q.has('marathon') && !BENCH && !people.zombies) modes.choose('marathon');
  else if (jobs && Q.has('van') && !BENCH && !people.zombies) modes.choose('van');
  else if (past && Q.has('past') && !BENCH && !people.zombies) modes.choose('past', Q.get('past'));
  else modes.draw();
  let lastThud = -1;
  people.impact = () => {
    if(trip.time-lastThud>.09) { sound.thud(1); trip.shake=Math.max(trip.shake,.08); lastThud=trip.time; }
  };
  /** Where the rider is to be found again: not up in the air. */
  const standing = () => drone.home ?? (flight.elevated ? flight.exit : me);
  const skyLoading = still ? null : makeSkyLoading($, error => {
    if (recover) return recover(error, 'Preparing the sky');
    console.warn('Preparing the sky failed', error);
  });
  const warmWeather = skyLoading && weatherWarmup(skyLoading, climate.effects,
    mesh => post ? post.warm(mesh) : renderer.compileAsync(mesh, cam, scene));
  const settings = wireSettings({ $, opt, store, native, post, smooth, sound, radio, weather, warmWeather, lighter, resize: viewSize.later, ride() {
    const { x, z, yaw, gy } = standing();
    return { me: { x, z, yaw, gy }, hour: opt.hour, mode: modes.selected };
  } }, game);
  const pad = makeGamepadPlay({ $, store, trip, me, act, pages: pause.pages, big, onboard, photo: () => game.photo, art, here: whereabouts, busy: () => !!game.bench, say, sounds() {
    const audio = sound.level.c;
    if (audio?.state === 'suspended' && !opt.mute) audio.resume().catch(() => {});
  } });
  const riding = makeRiding({ trip, me, controls, pad, flight, drone, aranya, lizard, pilot, showPilot: way.showPilot, traffic, tiles, limit: far.limit, solid, ground, weather, sound, say, hour: () => opt.hour });
  const camera = makeCamera({ cam, trip, me, look: cameraLook, back: () => key.KeyQ, aranya, lizard, flight, pilot, solid, ground, far, controls, drone, arrived() {
    document.body.classList.add('riding');
    hints.ride();
  } });
  const hints = makeHints({ trip, me, pad, say, launches: () => city.launches.length > 0 });
  const hud = makeHud({ $, drone, trip, me, city, tiles, store, say, sound, aranya, flight, onboard, below, delivery, courier: () => game.courier, hunt: modes.hunt, race: modes.race, pilot, found, seen, trail, liftSite: lift.site,
    way, doors: trips, past: () => history.plans });
  const picture = makePicture({ renderer, native, scene, cam, sky, post, me, trip, flight, skyLoading, edges: far.edges, limit: far.limit, hour: () => opt.hour, dark: () => climate.dark });
  const photo = makePhotoMode({ $, view, trip, me, cam, hi, scene, renderer, post, tiles, traffic, people, player, pace, viewSize, opt, say }, game);
  Object.assign(game, { act, big, look, flight, radio, pause, settings, modes, dayClock, climate, skyLoading, pad, controls, camera, picture, hud, hints, riding, onboard, below, metro: trips, photo });
  sky.probe.hide = on => { player.hide(on || photo.riderHidden); climate.hide(on); };
  const loop = makeFrameLoop({ $, trip, me, cam, look: cameraLook, hi, native, recover, still, fixed: Q.has('fix'), held, benched: BENCH, opt, pace, full, doubts, finer, viewSize, world, tiles, ground, far, forest, port,
    sky, traffic, people, rider, player, parcelAt, sound, steer }, game);
  const cover = makeCover({ $, trip, view, camera, sound, native, quality: opt.q, benched: BENCH, skipFlight: Q.has('nofly') });
  await openCity({ $, scene, cam, me, renderer, native, sky, post, traffic, people, camera, picture, loop, world, weather, atlas: release });
  cover.open();
  // For the tests, the speed test and whoever looks around in the console.
  window.__game = {
    behind, settled, history, onboard, aranya, lizard, below: subway, caves, museum, art, weather, me, post, sky, sound, tiles, far, forest, port, city, solid, H, guide, pilot, radio, big, parcelAt, cam, scene, renderer, act, key, traffic, people,
    frame: loop.frame, fit: viewSize.later, picture: dt => picture.draw(dt, viewSize.height),
    ascend: trips.ascend, descend: trips.descend, ride: journeys.toRoad, choose: modes.choose, setHour: dayClock.set,
    get restart() { return standing(); },
    get courier() { return game.courier; },
    get race() { return game.race; },
    photo,
    get fullness() { return full?.level; },
    get mode() { return trip.mode; },
    set mode(m) {
      trip.mode = m;
      if (m === 'ride') document.body.classList.add('gone', 'riding');
    },
    set cam3(v) {
      trip.view = v;
      camera.eye.set(0, 0, 0);
    },
    snapCam() {
      camera.snap();
      cam.fov = trip.view ? 60 : 66;
    }
  };
  loop.start();
  countGood(() => trip.mode === 'ride');
  crash.ride(() => ({ quality: MOBILE ? lighter ? 'Mobile, lighter' : 'Mobile' : hi ? 'Full' : 'Lighter', mode: trip.mode, x: me.x, z: me.z }));
  calm(renderer);
  let arrived = 0; settled().then(() => { arrived = performance.now(); sky.probe.seen = null; }); // the town far off looks different in the reflections now
  if (BENCH) game.bench = makeBench(window.__game, { get arrived() { return arrived; }, version: __VERSION__, paced, card: tell(card), edges: !!post?.smooth && opt.edges, quality: MOBILE ? 'Mobile' : hi ? 'Full' : 'Lighter', ready: performance.now(), rain: weather.on, why: Q.has('why') && (Q.get('why') || 'all') });
  window.claude?.hot?.snapshot?.(() => ({ hour: opt.hour, me: { x: me.x, z: me.z, yaw: me.yaw } }));
}
const go = saved => boot(saved).catch(e => {
  crash.report('start failed', e);
  if (recover) return recover(e, 'Startup exception');
  log.fail('Startup exception', e);
  console.error(e);
  failed('Something failed while building the city: ' + e.message);
});
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(go);
else go(hot?.data ?? keptRide() ?? {});

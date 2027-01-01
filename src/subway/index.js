/* Below ground. While someone is down here the city above is neither moved nor drawn: a station is a scene of its own, in its own
   metres (x along the tracks). main.js asks each frame whether `on`, and hands over the keys, the eye and the picture. */
import { BehindGlass } from '../people/behindGlass.js';
import { BODY } from './trainShape.js';
import { WORDS } from '#city/facts';
import { THREE, clamp, lerp } from '../shared/util.js';
import { drive } from '../player/travel.js';
import { CROWD, Walkers } from '../people/crowd.js';
import { SIT, WAIT, PHONE, variants } from '../people/poses.js';
import { wet } from '../sky/weather.js';
import { look } from './stations.js';
import { entrances, links } from './net.js';
import { rail, outside } from './lines.js';
import { ESC, arrive, carried, changing, floor, from, leaving, plan, walk } from './plan.js';
import { build } from './station.js';
import { screen } from './screen.js';
import { EVERY, GOES, GONE, TRAIN, beside, between, closing, next, room, since, visit, wait } from './service.js';
import { train } from './train.js';
import { along } from '../shared/line.js';
const NEAR = 6.5;
export function makeSubway({ renderer, cam, lines, metro, hi, native }) {
  const plans = new Map(), net = lines.map(l => { const p = rail(l.ways[0].track); return { color: l.color, p, s: l.ways[0].stops.map(s => { let i = 1; while (i < p.length - 1 && p[i][2] < s[1]) i++; return p[i]; }) }; });
  const ways = entrances(lines, metro), late = new Map(); let stock = null; // stock: the two trains of the line one is on
  /** A station of a line, laid out when it is first needed. */
  const at = (line, name) => { const key = line.line + ' ' + name; if (!plans.has(key)) plans.set(key, plan(look(line, name), line, ways.filter(w => w.line === line && w.name === name), links(lines, line, name))); return plans.get(key); };
  let scene = null, here = null, show = null, walkers = null, behind = null, out = null, T = 0, ride = null, news = null; const kept = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3();
  const tracks = new Map(), you = { x: 0, y: 0, z: 0, yaw: 0, v: 0, stride: 0, travel: 'foot' };
  /** The station as a scene, built when somebody first goes down. */
  function open(p) {
    if (!scene) {
      scene = new THREE.Scene(); scene.background = new THREE.Color('#000'); scene.add(new THREE.HemisphereLight('#f3f6ff', '#8d8576', 2.1)); const key = new THREE.DirectionalLight('#f3f6ff', .9); key.position.set(.2, 1, .1); scene.add(key);
      if (CROWD.list.length) walkers = new Walkers(scene, hi); behind = new BehindGlass(scene); out = native ? null : screen(renderer);
    }
    if (show && here !== p) scene.remove(show.group); if (stock?.line !== p.line) { for (const t of stock?.trains ?? []) { t.group.removeFromParent(); t.dispose(); } stock = null; }
    here = p; show = kept.get(p) ?? build(p, net); kept.delete(p); kept.set(p, show); scene.add(show.group);
    stock ??= { line: p.line, trains: [0, 1].map(i => { const d = i ? -1 : 1, lamp = p.lamp, t = train(p.line, i, [lamp - p.gap / 2, -lamp - p.gap / 2]); t.group.rotation.y = d > 0 ? 0 : Math.PI; t.d = d; return t; }) };
    show.trains = stock.trains; for (const t of show.trains) { t.group.position.z = t.d * p.gap / 2; show.group.add(t.group); }
    for (const [q, s] of kept) { if (kept.size <= 3) break; if (q !== p) { s.dispose(); kept.delete(q); } }
    if (!late.has(p)) { const n = p.line.ways[0].stops.findIndex(s => s[0] === p.spec.name); late.set(p, [n * 47 % EVERY, n * 71 % EVERY]); } tell(); run();
  }
  /** What the screens in the trains say: the stop after this one. */
  const tell = () => show.trains.forEach((t, i) => { const to = next(here.line, i, here.spec.name); t.show(here.spec.name, to?.name, to ? links(lines, here.line, to.name).map(l => l.line) : []); });
  const age = i => ride?.way === i ? T - ride.t0 : since(T + late.get(here)[i], i);
  /** Both trains where the clock puts them, and whoever stands in one along with it. */
  function run() {
    if (ride && T - ride.t0 >= GONE) onwards();
    show.trains.forEach((t, i) => { const u = age(i), q = visit(u, ride?.way === i), was = t.group.position.x; t.now = q; t.group.visible = !!q; show.slide?.(i, q?.open ?? 0); if (q) t.set(t.d * q.x, q.open, x => clamp((here.half + 5 - Math.abs(x)) / 9, .1, 1)); if (ride?.way === i) you.x += t.group.position.x - was; });
    show.dig(ride && Math.abs(you.x) > here.half - 40 ? you.x : null);
  }
  /** In the tunnel: this station goes, the next one comes, and all that rides keeps its place in the train. */
  function onwards() {
    const { way } = ride, d = way ? -1 : 1, to = next(here.line, way, here.spec.name), was = here, x = show.trains[way].group.position.x, over = T - ride.t0 - GONE;
    const t0 = T - over + between(to.metres), stood = you.x, q = visit(T - t0, true); ride = { way, t0 }; open(at(here.line, to.name));
    late.get(here)[way] = ((-t0 - since(0, way)) % EVERY + EVERY) % EVERY; // it keeps that time once one has got off
    you.x = stood + d * q.x - x; you.z += d * (here.gap - was.gap) / 2; show.dig(you.x); news = { place: to.name };
  }
  const changes = name => { const l = links(lines, here.line, name); return l.length ? ' · change for ' + l.map(l => l.line.line).join(', ') : ''; };
  /** Who drives, seen through the windscreen of the leading end. */
  function cabs() {
    if (!behind?.begin(you)) return;
    for (const t of show.trains) if (t.now && t.cab) {
      const { eyes, low, high, half } = t.cab, d = t.d, z = t.group.position.z, X = x => t.group.position.x + d * x, front = TRAIN.long / 2 - TRAIN.car / 2;
      behind.seated(X(front + BODY), eyes, z, -d * Math.PI / 2, .37, .5, { x: X(front + BODY + .64), z, nx: d, nz: 0, half, low, high });
    }
    behind.end();
  }
  /** Which train one stands in, or steps into. */
  const riders = []; let moved = -1;
  const others = () => { if (moved !== T) { moved = T; riders.length = 0; riders.push(...show.people); for (const t of show.trains) if (t.now && Math.abs(you.z - t.group.position.z) < 1.7) for (const q of t.aboard) if (!q.sits) riders.push({ x: t.group.position.x + t.d * q.x, z: t.group.position.z + t.d * q.z }); } return riders; };
  const aboard = (x, z) => show.trains.findIndex(t => t.now && room(t.d * (x - t.group.position.x), t.d * (z - t.group.position.z), t.now.open > .75));
  function ticket() {
    const off = t => t.d * (you.z - t.group.position.z), low = you.y < .1;
    for (const t of show.trains) if (low && t.now && t.now.open < .75 && off(t) > 1.6 && off(t) < here.edge - here.gap / 2 + .3) you.z = t.group.position.z + t.d * (here.edge - here.gap / 2 + .31); // the doors close: stay back
    const i = low ? show.trains.findIndex(t => t.now && Math.abs(off(t)) < 1.6 && Math.abs(you.x - t.group.position.x) < TRAIN.long / 2) : -1, t = show.trains[i];
    if (!t) { ride = null; return; }
    if (!ride) { const to = next(here.line, i, here.spec.name); ride = { way: i, t0: T - age(i) }; news = to ? { soon: to.name, title: WORDS.towards + ' ' + here.line.ways[i].stops.at(-1)[0].split(' | ')[0], text: 'Next stop: ' + to.name.split(' | ')[0] } : { title: WORDS.last, text: 'This train ends here' }; }
    { const x = t.d * (you.x - t.group.position.x), z = off(t), [a, b] = beside(x, z); if (a !== x || b !== z) { you.x = t.group.position.x + t.d * a; you.z = t.group.position.z + t.d * b; } } // round the poles
    const z = off(t), u = age(i); if (t.now.open < .75 && z > 1.2) you.z = t.group.position.z + t.d * 1.1; // the doors close: come in
    if (!ride.told && u > GOES) { ride.told = true; const to = next(here.line, i, here.spec.name); if (to) news = { title: WORDS.next, stop: to.name, text: to.name.split(' | ')[0] + changes(to.name) }; }
    if (u > GOES - 2.6 && u < GONE && !next(here.line, i, here.spec.name)) { you.z = t.group.position.z + t.d * (here.edge - here.gap / 2 + .5); ride = null; }
  }
  return {
    you, plans, get riding() { return !!ride; }, get arrival() { const { spec, line } = here; return { place: spec.name, title: spec.name, text: line.line + ` · ${WORDS.towards} ` + line.ways.map(w => w.stops.at(-1)[0].split(' | ')[0]).join(' / ') }; }, get news() { const n = news; news = null; return n; }, get on() { return !!here; }, get station() { return here; }, get scene() { return scene; }, get show() { return show; },
    /** The entrance someone in the street stands in front of. */
    near(x, z) { let best = null, d = NEAR; for (const k of ways) { const l = Math.min(Math.hypot(k.front[0] - x, k.front[1] - z), Math.hypot(k.x - x, k.z - z)); if (l < d) { d = l; best = k; } } return best; },
    /** Down through an entrance. Where more lead to one end of a station than its hall has stairs, two share them. */
    enter(k) { const p = at(k.line, k.name); open(p); const side = Math.sign((k.x - p.x) * p.ux + (k.z - p.z) * p.uz), own = p.exits.find(q => q.x === k.x && q.z === k.z) ?? p.exits.find(q => q.e === side) ?? p.exits[0]; Object.assign(you, arrive(p, own), { v: 0, stride: 0 }); },
    /** Through a passage to another line. */
    change(l) { const was = here; open(at(l.line, l.name)); ride = null; const back = here.links.find(q => q.line === was.line); Object.assign(you, back ? from(here, back) : arrive(here), { v: 0 }); },
    /** Straight to a spot of a station, for pictures and tests. */
    put(name, x, z, yaw, y = 0, line = null) { open(at(lines.find(l => (!line || l.line === line) && l.ways[0].stops.some(s => s[0] === name)), name)); ride = null; Object.assign(you, { x, y, z, yaw, v: 0 }); },
    /** Lets a train be so many seconds into its visit, for pictures and tests. */
    call(way, u) { late.get(here)[way] = ((u - since(T, way)) % EVERY + EVERY) % EVERY; run(); },
    leave() { ride = null; if (scene && show) scene.remove(show.group); here = null; },
    /** One step. Returns the exit taken, if any. */
    step(dt, { go, brake, turn, boost }, hour) {
      T += dt; const n = Math.ceil(dt / .017); let gone = 0;
      for (let i = 0; i < n; i++) { drive(you, dt / n, go, brake, turn, boost); const s = you.v * dt / n; if (s) { const d = walk(here, you, Math.sin(you.yaw) * s, -Math.cos(you.yaw) * s, others(), (x, z) => aboard(x, z) >= 0); gone += d * Math.sign(s); if (d < Math.abs(s) * .3) you.v *= .8; } }
      const up = carried(here, you); if (up) walk(here, you, up * ESC.speed * dt, 0); show.roll(T);
      you.stride += gone / 1.5; you.eye = lerp(you.eye ?? you.y, you.y, 1 - Math.exp(-dt * 14)); if (Math.abs(you.eye - you.y) > 1) you.eye = you.y;
      const clock = [Math.floor(hour) % 24, Math.floor(hour % 1 * 60)].map(v => String(v).padStart(2, '0')).join(':'); run(); ticket(); show.boards.forEach((b, i) => b.show(clock, Math.floor(wait(age(i)))));
      for (const g of show.gates) { const near = Math.abs(you.x - g.x) < 1.7 && Math.abs(you.z - g.z) < .75 && you.y > here.top - .5, to = near ? 1 : 0; if (g.open === to) continue; g.open = Math.abs(g.open - to) < .02 ? to : lerp(g.open, to, 1 - Math.exp(-dt * 9)); g.turn(g.open); }
      const way = leaving(here, you); return way ? { ...way, hall: here.spec.halls?.[way.e] } : changing(here, you);
    },
    /** What one hears of the trains: how fast and near the nearest is, and whether its doors are about to close. */
    get noise() { let roll = 0, brake = 0, warn = false; show.trains.forEach((t, i) => { if (!t.now) return; const x = Math.max(0, Math.abs(t.group.position.x - you.x) - TRAIN.long / 2), k = 1 / (1 + (x / 18) ** 2); if (t.now.v * k / 13 > roll) { roll = t.now.v * k / 13; brake = t.now.brake * k; } if (closing(age(i))) warn = true; }); return { roll, brake, warn }; },
    back() { ride = null; Object.assign(you, arrive(here, here.exits[0]), { v: 0 }); },
    eye(look) {
      const bob = Math.sin(you.stride * 4 * Math.PI) * Math.min(.038, Math.abs(you.v) * .012), yaw = you.yaw + look.x, pitch = -.06 - look.y;
      cam.position.set(you.x, (you.eye ?? you.y) + 1.64 + bob, you.z); cam.up.set(0, 1, 0); cam.lookAt(A.set(cam.position.x + Math.sin(yaw) * Math.cos(pitch), cam.position.y + Math.sin(pitch), cam.position.z - Math.cos(yaw) * Math.cos(pitch)));
      cam.fov = lerp(cam.fov, 66, .2); cam.near = .08; cam.updateProjectionMatrix();
    },
    draw(dark = 0) {
      show.sky?.color.set('#d9e8f4').lerp(new THREE.Color('#141c33'), dark);
      if (walkers) {
        const rain = wet.uRain.value; wet.uRain.value = 0; walkers.begin(0, 0); // no umbrellas down here
        const stay = (q, d) => walkers.put(Math.floor(q.seed * variants), d, M.elements, T * .1 + q.seed, .75 + .25 * (q.seed * 7 % 1), q.sits ? SIT : q.reads ? PHONE : WAIT);
        for (const q of show.people) { const d = Math.hypot(q.x - you.x, q.z - you.z); if (d < .45) continue; M.compose(P.set(q.x, 0, q.z), Q.setFromAxisAngle(Y, q.yaw), ONE); stay(q, d); }
        for (const t of show.trains) if (t.now) for (const q of t.aboard) {
          const x = t.group.position.x + t.d * q.x, z = t.group.position.z + t.d * q.z, d = Math.hypot(x - you.x, z - you.z); if (d > 48 || d < .45) continue;
          M.compose(P.set(x, 0, z), Q.setFromAxisAngle(Y, q.yaw + (t.d > 0 ? 0 : Math.PI)), ONE); stay(q, d);
        }
        walkers.end(); wet.uRain.value = rain;
      }
      cabs();
      if (out) out(scene, cam); else { renderer.setRenderTarget(null); renderer.render(scene, cam); }
    },
    /** Where that is on the map above: [x, z, the way one faces]. */
    above() { if (ride && Math.abs(you.x) > here.end) { const w = here.line.ways[0], s = w.stops.find(s => s[0] === here.spec.name)[1], [x, z, ux, uz] = along(tracks.get(w) ?? tracks.set(w, rail(w.track)).get(w), s + you.x), d = ride.way ? -1 : 1; return { x, z, yaw: Math.atan2(d * ux, -d * uz) }; } const [x, z] = outside(here, clamp(you.x, -here.end, here.end), you.z), s = Math.sin(you.yaw), t = -Math.cos(you.yaw); return { x, z, yaw: Math.atan2(s * here.ux - t * here.uz, -(s * here.uz + t * here.ux)) }; }
  };
}
export { floor };

import { THREE, clamp, lerp } from '../shared/util.js';
import { drive } from '../player/travel.js';
import { screen } from '../subway/screen.js';
import { storeys, SUPPOSED } from './cave.js';
import { build } from './build.js';
import { inhabit } from './vermin.js';
/* The places below ground that are not the metro. Like a station, each is a scene of its own, and while someone is down there the city
   above is neither moved nor drawn. It answers to the same calls as the subway, see below.js. */
const REACH = 9, STEP = .08; // metres: from how far its sign is read, and how far one walks between two looks at the walls
const CLIMB = .7; // seconds on the stairs: half of it into the dark, half out of it

/** How much of the light is seen on the stairs: `t` seconds after the first step, not at all half-way. */
const dusk = climb => climb ? Math.min(1, Math.abs(climb.t * 2 / CLIMB - 1)) : 1;
/** A high hall gets a stronger lamp than a gallery, or its roof and far walls would be black. */
const lamplight = height => { const k = clamp((height - 4) / 4, 0, 1); return { far: 26 + 26 * k, reach: 20 + 20 * k, power: 15 + 30 * k, glow: .22 + .4 * k }; };

/** Walks someone for one step of the game, and returns how far. */
function walk(cave, you, dt, { go, brake, turn, boost }) {
  const n = Math.ceil(dt * 5 / STEP);
  let gone = 0;
  for (let i = 0; i < n; i++) {
    drive(you, dt / n, go, brake, turn, boost);
    const s = you.v * dt / n;
    if (!s) continue;
    const d = cave.walk(you, Math.sin(you.yaw) * s, -Math.cos(you.yaw) * s);
    gone += d * Math.sign(s);
    if (d < Math.abs(s) * .3) you.v *= .8;
  }
  return gone;
}
const A = new THREE.Vector3();

/** `places` is what underground.json lists; `load(id)` brings the plan of one of them. */
export const makeUnderground = opts => new Underground(opts);
class Underground {
  you = { x: 0, y: 0, z: 0, yaw: 0, v: 0, stride: 0, travel: 'foot' };
  scene = null; cave = null; // the stretch one is in
  noise = null; // no trains here
  #all = []; #climb = null; // the stretches of the place, and the stairs one is on
  #lamp = null; #glow = null; #show = null; #life = null; #out = null; #here = null; #news = null; #kind = 0; #told = -60; #T = 0;
  constructor({ renderer, cam, places, load, native }) {
    Object.assign(this, { renderer, cam, places, load, native });
    this.doors = places.map(p => ({ site: p, name: p.name, x: p.post[0], z: p.post[1], front: p.front, look: Math.PI - p.post[2] }));
  }
  get life() { return this.#life; }
  get on() { return !!this.#here; }
  get site() { return this.#here?.site ?? null; }
  /** What the maps draw while one is down there. */
  get plan() {
    if (!this.cave) return null;
    const { name, stairs, origin, floors, rings, way } = this.cave;
    return { name: [this.#here.name, name].filter(Boolean).join(' · '), stairs, origin, floors, rings, way };
  }
  get news() { const n = this.#news; this.#news = null; return n; }
  /** What is said on arriving. */
  get arrival() { const { name, site } = this.#here; return { place: name, title: name, text: site.plan.depth ? `About ${site.plan.depth} m below the street` : `${site.kind}, ${site.period}` }; }
  /** The sign someone in the street stands at. */
  near(x, z) {
    let best = null, d = REACH;
    for (const k of this.doors) { const l = Math.min(Math.hypot(k.x - x, k.z - z), Math.hypot(k.front[0] - x, k.front[1] - z)); if (l < d) { d = l; best = k; } }
    return best;
  }
  #stage() {
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color('#050302'); scene.fog = new THREE.Fog('#050302', 5, 26);
    this.#glow = new THREE.HemisphereLight('#ffe3bd', '#5a4330', .22); scene.add(this.#glow);
    this.#lamp = new THREE.PointLight('#ffdcb4', 15, 20, 1.5); scene.add(this.#lamp);
    this.#out = this.native ? null : screen(this.renderer);
  }
  /** Shows one stretch of the place and puts someone into it. */
  #bring(cave, spot) {
    this.#show?.dispose(); this.#life?.dispose();
    this.cave = cave; this.#show = build(cave); this.#life = inhabit(cave, this.#here.name + (cave.name ?? '')); this.scene.add(this.#show.group, this.#life.group); this.#kind = 0;
    const { far, reach } = lamplight(cave.height); this.scene.fog.far = far; this.#lamp.distance = reach;
    Object.assign(this.you, cave.arrive(spot), { v: 0, stride: 0 });
  }
  async enter(door) {
    const plan = await this.load(door.site.id); // throws before anything has changed
    if (!this.scene) this.#stage();
    this.#here = door; this.#all = storeys(plan); this.#climb = this.#news = null; this.#bring(this.#all[0]);
  }
  /** Nothing stays on the graphics card once one is back in the street. */
  leave() { this.#show?.dispose(); this.#life?.dispose(); this.#show = this.#life = this.#here = this.cave = this.#climb = null; this.#all = []; }
  /** To the way in again. */
  back() {
    const [first] = this.#all; this.#climb = null;
    if (this.cave === first) Object.assign(this.you, first.arrive(), { v: 0 });
    else this.#bring(first);
  }
  /** On the stairs it gets dark, and half-way one is on the other level. Returns whether someone is on them. */
  #stairs(dt) {
    const on = this.cave.climbing(this.you);
    if (!this.#climb && on) this.#climb = { ...on, t: 0 };
    const climb = this.#climb;
    if (!climb) return false;
    const before = climb.t < CLIMB / 2;
    climb.t += dt;
    if (before && climb.t >= CLIMB / 2) {
      this.#bring(this.#all[climb.to], climb.there);
      this.#news = { title: this.cave.name, text: climb.down ? 'One level down' : 'One level up' };
    }
    if (climb.t >= CLIMB) this.#climb = null;
    return true;
  }
  /** Says so on stepping into a stretch that is not certain, but not all the time. */
  #watch() {
    const now = this.cave.kind(this.you.x, this.you.z);
    if (now === this.#kind) return;
    this.#kind = now;
    if (now !== SUPPOSED || this.#T - this.#told <= 45) return;
    this.#told = this.#T;
    this.#news = { title: 'Not certain', text: this.site.plan.unsure ?? 'Archaeologists think the gallery went on here. It has not been surveyed.' };
  }
  /** One step. Returns the way out, once it is taken. */
  step(dt, asked) {
    this.#T += dt; this.#life.step(dt, this.you);
    if (this.#stairs(dt)) return null;
    this.you.stride += walk(this.cave, this.you, dt, asked) / 1.5;
    this.#watch();
    return this.cave.leaving(this.you) ? this.#here : null;
  }
  eye(look) {
    const { you, cam, cave } = this, T = this.#T, bob = Math.sin(you.stride * 4 * Math.PI) * Math.min(.03, Math.abs(you.v) * .012), yaw = you.yaw + look.x, pitch = -.06 - look.y, high = 1.6 + bob;
    cam.position.set(you.x, high, you.z); cam.up.set(0, 1, 0);
    cam.lookAt(A.set(you.x + Math.sin(yaw) * Math.cos(pitch), high + Math.sin(pitch), you.z - Math.cos(yaw) * Math.cos(pitch)));
    cam.fov = lerp(cam.fov, 68, .2); cam.near = .04; cam.updateProjectionMatrix();
    // the lamp is held out a little to the right, and never quite still
    const side = clamp(cave.clear(you.x, you.z) - .3, 0, .22), seen = dusk(this.#climb);
    this.#lamp.position.set(you.x + Math.cos(you.yaw) * side, 1.45 + bob, you.z + Math.sin(you.yaw) * side);
    const { power, glow } = lamplight(cave.height);
    this.#lamp.intensity = (1 + Math.sin(T * 9) * .023 + Math.sin(T * 23) * .017) * power * seen; this.#glow.intensity = glow * seen;
  }
  draw() { if (this.#out) this.#out(this.scene, this.cam); else { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.cam); } }
  /** Where that is on the map above. */
  above() { const { you, cave: { origin } } = this; return { x: you.x + origin[0], z: you.z + origin[1], yaw: you.yaw }; }
}

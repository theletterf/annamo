import { THREE, lerp } from '../shared/util.js';
import { screen } from '../subway/screen.js';
import { walk } from '../underground/walk.js';
import { build } from './build.js';
import { Floor, faced } from './plan.js';
import { Pictures } from './pictures.js';
/* A museum one can visit. Like a station it is a scene of its own, and while someone is inside the city is neither moved nor drawn. It answers to the same
   calls as the places below ground, see ../underground/below.js. What a museum has is data: docs/museums.md. */
const REACH = 9; // metres from which its door is offered
const A = new THREE.Vector3();

/** `places` is what museums/index.json lists; `load(id)` brings the rooms of one. */
export const makeMuseum = opts => new Museum(opts);
class Museum {
  you = { x: 0, y: 0, z: 0, yaw: 0, v: 0, stride: 0, travel: 'foot' };
  scene = null; floor = null; noise = null;
  aim = null; // the painting one looks at, as plan.js hangs it
  #here = null; #show = null; #pictures = null; #out = null; #room = null; #news = null; #glow = null; #ray = new THREE.Raycaster();
  constructor({ renderer, cam, places, load, native }) {
    Object.assign(this, { renderer, cam, places, load, native });
    this.doors = places.map(p => ({ site: p, name: p.name, x: p.post[0], z: p.post[1], front: p.front, look: p.look }));
  }
  get on() { return !!this.#here; }
  get site() { return this.#here?.site ?? null; }
  get plan() { return this.floor?.plan(this.#here.name) ?? null; }
  get news() { const n = this.#news; this.#news = null; return n; }
  get arrival() { const { name } = this.#here; return { place: name, title: name, text: `${this.floor.hung.length} paintings. Walk up to one to look closer` }; }
  /** How many pictures are loaded, by size. */
  get loaded() { return this.#pictures?.count ?? null; }
  near(x, z) { return this.doors.find(k => Math.min(Math.hypot(k.x - x, k.z - z), Math.hypot(k.front[0] - x, k.front[1] - z)) < REACH) ?? null; }
  #stage() {
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1410');
    scene.add(new THREE.HemisphereLight('#fff3dd', '#b39a7a', 2.7));
    const sun = new THREE.DirectionalLight('#fff0d4', .8); sun.position.set(3, 9, 5); scene.add(sun);
    // the frame of the painting one looks at lights up
    this.#glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffe7a8' })); this.#glow.visible = false; scene.add(this.#glow);
    this.#out = this.native ? null : screen(this.renderer);
  }
  async enter(door) {
    const museum = await this.load(door.site.id); // throws before anything has changed
    if (!this.scene) this.#stage();
    this.#here = door; this.floor = new Floor(museum, [door.site.x, door.site.z]);
    this.#show = build(this.floor); this.scene.add(this.#show.group);
    this.#pictures = new Pictures(door.site.id, this.floor.hung, this.#show.pictures);
    this.back();
  }
  /** Nothing stays on the graphics card once one is back in the street. */
  leave() {
    this.#show?.dispose(); this.#pictures?.dispose(); this.#look(null);
    this.#show = this.#pictures = this.#here = this.#room = this.#news = this.floor = null;
  }
  /** To the door again. */
  back() {
    Object.assign(this.you, this.floor.cave.arrive(), { v: 0, stride: 0 });
    this.#room = this.floor.room(this.you.x, this.you.z); this.#pictures.step(this.you);
  }
  #look(h) {
    this.aim = h;
    if (!this.#glow) return;
    this.#glow.visible = !!h;
    if (h) { this.#glow.position.set(h.x + h.nx * .011, h.y, h.z + h.nz * .011); this.#glow.rotation.y = h.yaw; this.#glow.scale.set(h.w + .35, h.h + .35, 1); }
  }
  /** One step. Returns the way out, once it is taken. */
  step(dt, asked) {
    const { you, floor } = this;
    you.stride += walk(floor.cave, you, dt, asked) / 1.5;
    this.#pictures.step(you);
    const room = floor.room(you.x, you.z);
    if (room && room !== this.#room) { this.#room = room; this.#news = { title: room.name, text: room.text }; }
    return floor.cave.leaving(you) ? this.#here : null;
  }
  eye(look) {
    const { you, cam } = this, bob = Math.sin(you.stride * 4 * Math.PI) * Math.min(.02, Math.abs(you.v) * .01), yaw = you.yaw + look.x, pitch = .02 - look.y, high = 1.62 + bob;
    cam.position.set(you.x, high, you.z); cam.up.set(0, 1, 0);
    cam.lookAt(A.set(you.x + Math.sin(yaw) * Math.cos(pitch), high + Math.sin(pitch), you.z - Math.cos(yaw) * Math.cos(pitch)));
    cam.fov = lerp(cam.fov, 66, .2); cam.near = .05; cam.updateProjectionMatrix();
    const aim = faced(this.floor.hung, you, yaw); if (aim !== this.aim) this.#look(aim);
  }
  /** The painting under a spot of the picture, from -1 to 1 across and up, or null. */
  at(x, y) {
    if (!this.on) return null;
    this.scene.updateMatrixWorld(); this.cam.updateMatrixWorld(); this.#ray.setFromCamera({ x, y }, this.cam);
    const [hit] = this.#ray.intersectObjects(this.#show.group.children, false).filter(h => h.object.material.blending !== THREE.AdditiveBlending), i = this.#show.pictures.indexOf(hit?.object);
    return i < 0 ? null : this.floor.hung[i];
  }
  draw() { if (this.#out) this.#out(this.scene, this.cam); else { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.cam); } }
  /** Where that is on the map of the city. */
  above() { const { you, floor: { cave: { origin } } } = this; return { x: you.x + origin[0], z: you.z + origin[1], yaw: you.yaw }; }
}

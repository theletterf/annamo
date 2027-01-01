import { THREE, clamp, lerp } from '../shared/util.js';
import { drive } from '../player/travel.js';
import { screen } from '../subway/screen.js';
import { Cave, SUPPOSED } from './cave.js';
import { build } from './build.js';
/* The places below ground that are not the metro. Like a station, each is a scene of its own, and while someone is down there the city
   above is neither moved nor drawn. It answers to the same calls as the subway, see below.js. */
const REACH = 9, STEP = .08; // metres: from how far its sign is read, and how far one walks between two looks at the walls

/** `places` is what underground.json lists; `load(id)` brings the plan of one of them. */
export function makeUnderground({ renderer, cam, places, load, native }) {
  const doors = places.map(p => ({ site: p, name: p.name, x: p.post[0], z: p.post[1], front: p.front, look: Math.PI - p.post[2] }));
  const you = { x: 0, y: 0, z: 0, yaw: 0, v: 0, stride: 0, travel: 'foot' }, A = new THREE.Vector3();
  let scene = null, lamp = null, show = null, out = null, here = null, cave = null, news = null, kind = 0, told = -60, T = 0;

  function stage() {
    scene = new THREE.Scene(); scene.background = new THREE.Color('#050302'); scene.fog = new THREE.Fog('#050302', 5, 26);
    scene.add(new THREE.HemisphereLight('#ffe3bd', '#5a4330', .22));
    lamp = new THREE.PointLight('#ffdcb4', 15, 20, 1.5); scene.add(lamp);
    out = native ? null : screen(renderer);
  }
  return {
    you, places,
    get on() { return !!here; }, get site() { return here?.site ?? null; }, get cave() { return cave; }, get scene() { return scene; },
    /** What the maps draw while one is down there. */
    get plan() { return here && cave ? { name: here.name, origin: cave.origin, floors: cave.floors, rings: cave.rings, way: cave.way } : null; },
    get news() { const n = news; news = null; return n; },
    /** What is said on arriving. */
    get arrival() { return { place: here.name, title: here.name, text: here.site.plan.depth ? `About ${here.site.plan.depth} m below the street` : `${here.site.kind}, ${here.site.period}` }; },
    /** The sign someone in the street stands at. */
    near(x, z) {
      let best = null, d = REACH;
      for (const k of doors) { const l = Math.min(Math.hypot(k.x - x, k.z - z), Math.hypot(k.front[0] - x, k.front[1] - z)); if (l < d) { d = l; best = k; } }
      return best;
    },
    async enter(door) {
      const plan = await load(door.site.id); // throws before anything has changed
      if (!scene) stage();
      here = door; cave = new Cave(plan); show = build(cave); scene.add(show.group); kind = 0; news = null;
      Object.assign(you, cave.arrive(), { v: 0, stride: 0 });
    },
    /** Nothing stays on the graphics card once one is back in the street. */
    leave() { show?.dispose(); show = here = cave = null; },
    back() { Object.assign(you, cave.arrive(), { v: 0 }); },
    /** One step. Returns the way out, once it is taken. */
    step(dt, { go, brake, turn, boost }) {
      T += dt;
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
      you.stride += gone / 1.5;
      const now = cave.kind(you.x, you.z);
      if (now !== kind) {
        kind = now;
        if (now === SUPPOSED && T - told > 45) { told = T; news = { title: 'Not certain', text: here.site.plan.unsure ?? 'Archaeologists think the gallery went on here. It has not been surveyed.' }; }
      }
      return cave.leaving(you) ? here : null;
    },
    /** No trains here. */
    noise: null,
    eye(look) {
      const bob = Math.sin(you.stride * 4 * Math.PI) * Math.min(.03, Math.abs(you.v) * .012), yaw = you.yaw + look.x, pitch = -.06 - look.y, high = 1.6 + bob;
      cam.position.set(you.x, high, you.z); cam.up.set(0, 1, 0);
      cam.lookAt(A.set(you.x + Math.sin(yaw) * Math.cos(pitch), high + Math.sin(pitch), you.z - Math.cos(yaw) * Math.cos(pitch)));
      cam.fov = lerp(cam.fov, 68, .2); cam.near = .04; cam.updateProjectionMatrix();
      // the lamp is held out a little to the right, and never quite still
      const side = clamp(cave.clear(you.x, you.z) - .12, 0, .22);
      lamp.position.set(you.x + Math.cos(you.yaw) * side, 1.45 + bob, you.z + Math.sin(you.yaw) * side);
      lamp.intensity = 15 + Math.sin(T * 9) * .35 + Math.sin(T * 23) * .25;
    },
    draw() { if (out) out(scene, cam); else { renderer.setRenderTarget(null); renderer.render(scene, cam); } },
    /** Where that is on the map above. */
    above() { return { x: you.x + cave.origin[0], z: you.z + cave.origin[1], yaw: you.yaw }; }
  };
}

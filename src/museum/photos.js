import { THREE } from '../shared/util.js';
import { unpack } from '../landmarks/models.js';
import { fetchModel } from '../shared/packed.js';
import { roomPhoto, sculptureOf } from './files.js';
/* The photographs of the real walls and ceilings, and the scans of the sculptures. Only those of the rooms near by are kept: all at once would be too much for a phone. */
const NEAR = 4, KEEP = 9; // metres from a room at which its photographs are fetched, and let go
const LIT = 1.2; // the film tones of screen.js darken a picture that is shown as it is
const SEEN = 16; // metres from which a sculpture is fetched. It stays until one leaves
const AGAIN = 4000; // milliseconds until something that did not come is asked for anew

/** How far someone is from a room, 0 inside it. */
const away = ({ box: [x0, z0, x1, z1] }, { x, z }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));

/** One wall covering or ceiling: painted plain until its photograph is there. */
class Surface {
  #plain; #photo = null; #asked = 0;
  constructor(url, room, mesh, loader) { Object.assign(this, { url, room, mesh, loader }); this.#plain = mesh.material; }
  get shown() { return !!this.#photo; }
  step(you) {
    const d = away(this.room, you);
    if (d < NEAR && !this.#asked) this.#fetch(); else if (d > KEEP && this.#asked) this.drop();
  }
  #fetch() {
    const turn = this.#asked = Symbol();
    this.loader.load(this.url, t => {
      if (this.#asked !== turn) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = THREE.MirroredRepeatWrapping;
      this.#photo = new THREE.MeshBasicMaterial({ map: t }); this.#photo.color.setScalar(LIT); this.mesh.material = this.#photo;
    }, undefined, () => setTimeout(() => { if (this.#asked === turn) this.#asked = 0; }, AGAIN));
  }
  drop() { this.#asked = 0; this.mesh.material = this.#plain; this.#photo?.map.dispose(); this.#photo?.dispose(); this.#photo = null; }
}

/** All of a museum. `show` is what build.js made of its floor. */
export class Photos {
  #gone = false; #stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
  constructor(museum, floor, show) {
    Object.assign(this, { museum, show }); const loader = new THREE.TextureLoader(), on = (mesh, id, room) => mesh && id ? [new Surface(roomPhoto(museum, id), room, mesh, loader)] : [];
    this.surfaces = floor.rooms.flatMap((r, i) => [...on(show.walls[i], r.panel, r), ...on(show.vaults[i], r.ceiling, r)]);
    this.waiting = [...floor.sculptures]; this.standing = 0;
  }
  async #carry(s) {
    try {
      const shape = unpack(await fetchModel(sculptureOf(this.museum, s.id))); if (this.#gone) return shape.dispose();
      const m = new THREE.Mesh(shape, this.#stone), [x, z] = s.at; m.position.set(x, s.plinth[2], z); m.rotation.y = s.turn; this.show.group.add(m); this.standing++;
    } catch (err) { console.warn('No sculpture yet', err); setTimeout(() => { if (!this.#gone) this.waiting.push(s); }, AGAIN); }
  }
  step(you) {
    for (const s of this.surfaces) s.step(you);
    const near = this.waiting.filter(s => Math.hypot(s.at[0] - you.x, s.at[1] - you.z) < SEEN);
    if (near.length) { this.waiting = this.waiting.filter(s => !near.includes(s)); for (const s of near) this.#carry(s); }
  }
  /** How many are shown. */
  get count() { return { photos: this.surfaces.filter(s => s.shown).length, sculptures: this.standing }; }
  dispose() { this.#gone = true; for (const s of this.surfaces) s.drop(); this.#stone.dispose(); }
}

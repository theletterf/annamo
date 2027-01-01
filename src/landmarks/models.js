import { THREE, patch } from './kit.js';
import { grain } from '../buildings/textures.js';
import { weathered } from './weathering.js';
import { bytes, fetchModel } from '../shared/packed.js';
import { H } from '../shared/land.js';
/* Monuments that are not drawn here but come from open models, made light by tools/assets/models/monuments.mjs. Each has two shapes, fetched as
   files and not part of the script: a rough one as soon as it could be seen, and the fine one when somebody comes near, shown only that near. */

/** What tools/assets/models/monuments.mjs packed: places in steps, normals folded onto a square, colors by number. */
export function unpack({ step, colors, p, n, c, i, wide }) {
  const P = bytes(p, Int16Array), M = bytes(n, Int8Array), C = bytes(c), all = C.length, at = new Float32Array(all * 3), out = new Float32Array(all * 3), hue = new Float32Array(all * 3), g = new THREE.BufferGeometry();
  const shades = colors.map(v => new THREE.Color(v)), up = new THREE.Vector3();
  for (let k = 0; k < all; k++) {
    for (let d = 0; d < 3; d++) at[k * 3 + d] = P[k * 3 + d] * step;
    let a = M[k * 2] / 127, b = M[k * 2 + 1] / 127; const y = 1 - Math.abs(a) - Math.abs(b); if (y < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
    up.set(a, y, b).normalize().toArray(out, k * 3); shades[C[k]].toArray(hue, k * 3);
  }
  for (const [k, v] of [['position', at], ['normal', out], ['color', hue]]) g.setAttribute(k, new THREE.BufferAttribute(v, 3));
  g.setIndex(new THREE.BufferAttribute(bytes(i, wide ? Uint32Array : Uint16Array), 1)); return g;
}
/** What every model shares: colors, a fine grain, and light that does not fail. Between corners that look opposite ways the normal passes through nothing, and one such dot would blacken the whole picture through the glow. */
const sound = f => f.replaceAll('normalize(gQ)', 'normalize(gQ+vec3(1e-5,2e-5,3e-5))').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
    if(!(dot(normal,normal)>.25)) normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));`);
const colored = (key, more, relief, scale) => {
  const m = patch(grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, side: THREE.DoubleSide }), 3, relief, scale), false), was = m.onBeforeCompile, old = m.customProgramCacheKey();
  m.onBeforeCompile = (q, r) => { was.call(m, q, r); q.fragmentShader = more(sound(q.fragmentShader)); }; m.customProgramCacheKey = () => old + key; return weathered(m, { amount: key === 'scan' ? .35 : .85 });
};
/** The models have colors but no stones. Flat and gently bent walls get courses of ashlar, columns and statues do not; too far off to be told apart, the joints fade. */
let stone = null; const ashlar = () => {
  return stone ??= colored('ashlar', f => f.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 n=normalize(gQ+vec3(1e-5,2e-5,3e-5)), step=fwidth(gP); float bend=length(fwidth(n))/max(length(step),1e-5), wall=(1.-smoothstep(.12,.3,bend))*(1.-smoothstep(.3,.6,abs(n.y)));
      vec2 size=vec2(1.5,.62), at=vec2(abs(n.x)>abs(n.z)?gP.z:gP.x,gP.y)/size, wide=fwidth(at); at.x+=.5*mod(floor(at.y),2.);
      vec2 cell=floor(at), edge=min(fract(at),1.-fract(at)), line=1.-smoothstep(vec2(.02,.045),vec2(.02,.045)+wide*1.2,edge);
      float seen=wall*(1.-smoothstep(.12,.5,max(wide.x,wide.y))), tone=fract(sin(dot(cell,vec2(12.98,78.23)))*4375.5)-.5;
      diffuseColor.rgb*=1.+seen*(tone*.16-.26*max(line.x,line.y)); }`), .5, .45);
};
/** A scan shows its own stone. */
let own = null; const scanned = () => own ??= colored('scan', f => f, .2, .2);
const mesh = p => { const o = new THREE.Mesh(unpack(p), p.plain ? scanned() : ashlar()); o.castShadow = o.receiveShadow = true; return o; };

/** The one at x, y, z: `name` is that of its files in monuments/, `reach` how near one has to be to see the fine shape. A small one is gone from `gone` metres on. */
export class Monument extends THREE.LOD {
  constructor(name, reach, x, y, z, gone = 0) {
    super(); this.files = [`./monuments/far/${name}.mesh`, `./monuments/${name}.mesh`]; this.reach = reach; this.gone = gone; this.wait = 0; this.position.set(x, y, z);
    if (gone) this.addLevel(new THREE.Object3D(), gone, .05);
  }
  update(camera) {
    if (this.files.length && !this.busy && performance.now() > this.wait) {
      const away = this.position.distanceTo(camera.getWorldPosition(new THREE.Vector3())), rough = this.files.length === 2;
      if (away < (rough ? this.gone * 1.5 || Infinity : this.reach * 1.5)) this.fetch(rough);
    }
    super.update(camera);
  }
  async fetch(rough) {
    this.busy = true;
    try {
      const shape = mesh(await fetchModel(this.files[0]));
      if (!rough) { const far = this.levels[0]; far.distance = this.reach; far.hysteresis = .05; }
      this.addLevel(shape, 0); shape.updateMatrixWorld(true); this.files.shift();
    } catch (err) { console.warn('No shape of a monument yet', err); this.wait = performance.now() + 15e3; }
    this.busy = false;
  }
}

/** A city places its models by their data alone: {name: {x, z, reach, y?, gone?}}, `name` that of the files; without `y` each stands on the ground at its
    own middle. `loose` ones are left to stand however far away one is (src/buildings/far.js). */
export function placeModels(scene, models, { loose = false } = {}) {
  for (const [name, { x, z, y = H(x, z), reach, gone }] of Object.entries(models)) {
    const o = new Monument(name, reach, x, y, z, gone);
    if (loose) o.userData.loose = true; scene.add(o); o.updateMatrixWorld(true);
  }
}

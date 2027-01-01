/* What the game adds to the model of the player's bicycle: finishes with a grain, a chain that runs, spokes that blur, lamps and a rack. */
import { noSnow } from '../shared/snowCover.js';
import { THREE, rod, box, tint, merge, canvas } from '../shared/util.js';
import { hash } from '../shared/hash.js';
import { reliefOf } from '../buildings/textures.js';
import { ROUTE, chainLine } from './chainLine.js';

const black = '#202327';
/** Metres that one tile of the grain covers. */
const GRAIN = .055;

/** Fine bumps, as on molded plastic and rubber. */
function grainPicture(size = 128) {
  const c = canvas(size), g = c.getContext('2d'), d = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = i / size | 0, at = (u, v, k) => hash((u + size) % size >> k, (v + size) % size >> k, k + 5);
    const t = 255 * (.45 * at(x, y, 0) + .35 * at(x, y, 1) + .2 * at(x, y, 2));
    d.data.set([t, t, t, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
  return c;
}
/** Where hands, grit and rain have been: the green channel is how rough, from fine scratches and smudges. */
function wearPicture(size = 256) {
  const c = canvas(size), g = c.getContext('2d');
  g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const x = hash(i, 1) * size, y = hash(i, 2) * size, r = (.04 + .13 * hash(i, 3)) * size, v = hash(i, 4) < .5 ? 90 : 230;
    for (const X of [x - size, x, x + size]) for (const Y of [y - size, y, y + size]) {
      const spot = g.createRadialGradient(X, Y, 0, X, Y, r);
      spot.addColorStop(0, `rgba(${v},${v},${v},.3)`); spot.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = spot; g.fillRect(X - r, Y - r, 2 * r, 2 * r);
    }
  }
  g.lineWidth = .8;
  for (let i = 0; i < 130; i++) {
    const x = hash(i, 5) * size, y = hash(i, 6) * size, a = (hash(i, 7) - .5) * .9, l = (.03 + .12 * hash(i, 8)) * size;
    g.strokeStyle = `rgba(255,255,255,${.15 + .35 * hash(i, 9)})`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c;
}
function tiled(c, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let made;
/** Lacquered paint, bare metal and rubber catch the light differently. */
export const finishes = () => made ??= (() => {
  const grain = tiled(reliefOf(grainPicture(), .35)), wear = tiled(wearPicture()), wearClose = wear.clone();
  wearClose.repeat.set(.45, .45);
  return noSnow([
    new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .62, roughnessMap: wearClose, metalness: .42, clearcoat: .85, clearcoatRoughness: .09 }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, roughnessMap: wear, metalness: .9 }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, normalMap: grain, normalScale: new THREE.Vector2(.7, .7) }),
  ]);
})();

/** The grain lies flat on each face, seen from the side it faces most. */
export function wrapGrain(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = i; k < i + 3; k++) { x += n.getX(k); y += n.getY(k); z += n.getZ(k); }
    [x, y, z] = [x, y, z].map(Math.abs);
    for (let k = i; k < i + 3; k++) {
      const [u, v] = x >= y && x >= z ? [p.getZ(k), p.getY(k)] : y >= z ? [p.getX(k), p.getZ(k)] : [p.getX(k), p.getY(k)];
      uv[2 * k] = u / GRAIN; uv[2 * k + 1] = v / GRAIN;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Takes the triangles that `pick` wants out of a geometry with a group for each finish: [those, the rest]. */
export function split(g, pick) {
  const sides = [0, 1].map(() => ({ geo: new THREE.BufferGeometry(), groups: [], list: [] })), P = g.attributes.position, C = g.attributes.color, color = new THREE.Color(), middle = new THREE.Vector3(), corner = new THREE.Vector3();
  for (const { start, count, materialIndex } of g.groups) {
    const from = sides.map(s => s.list.length);
    for (let i = start; i < start + count; i += 3) {
      middle.set(0, 0, 0);
      for (let k = 0; k < 3; k++) middle.add(corner.fromBufferAttribute(P, i + k));
      sides[pick(middle.divideScalar(3), color.fromBufferAttribute(C, i).getHex(), materialIndex) ? 0 : 1].list.push(i, i + 1, i + 2);
    }
    sides.forEach((s, k) => { if (s.list.length > from[k]) s.geo.addGroup(from[k], s.list.length - from[k], materialIndex); });
  }
  return sides.map(({ geo, list }) => {
    for (const [name, a] of Object.entries(g.attributes)) {
      const to = new Float32Array(list.length * a.itemSize);
      list.forEach((i, k) => { for (let j = 0; j < a.itemSize; j++) to[k * a.itemSize + j] = a.array[i * a.itemSize + j]; });
      geo.setAttribute(name, new THREE.BufferAttribute(to, a.itemSize));
    }
    return geo;
  });
}

/** Teeth of the chainring times the length of a link: how far the chain runs for each turn of the pedals. */
const PER_TURN = 2 * Math.PI * ROUTE[0].r, PAIR = .0254;
/** Two links at a time: narrow plates, wide plates and the rollers between them. Turns with the pedals. */
export function makeChain() {
  const line = chainLine(), count = Math.round(line.length / PAIR), step = line.length / count, half = step / 2;
  const plate = (at, x) => box(.0009, .0072, half * 1.28, x, 0, at, '#9a9da1');
  const link = merge([plate(-half / 2, -.0022), plate(-half / 2, .0022), plate(half / 2, -.0035), plate(half / 2, .0035),
    ...[-half, 0].map(z => tint(new THREE.CylinderGeometry(.0038, .0038, .0072, 7).rotateZ(Math.PI / 2).translate(0, 0, z), '#6f7276'))]);
  const mesh = new THREE.InstancedMesh(link, noSnow(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .85 })), count);
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  const M = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
  let last = NaN;
  /** `turns` of the pedals so far. */
  function run(turns) {
    const s0 = -turns * PER_TURN % step;
    if (Math.abs(s0 - last) < 1e-5) return;
    last = s0;
    for (let i = 0; i < count; i++) {
      const { a, b, x, angle } = line.at(i * step - s0 - step);
      mesh.setMatrixAt(i, M.compose(at.set(x, b, -a), turn.setFromAxisAngle(X, angle), one));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  run(0);
  return { mesh, run };
}

/** Spokes one can count at walking pace, and only a shimmer of at speed. */
export function makeSpokes(geometry) {
  const wires = finishes().map(m => Object.assign(m.clone(), { transparent: true }));
  const haze = noSnow(new THREE.MeshStandardMaterial({ color: '#a9adb1', roughness: .5, metalness: .6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const disc = new THREE.RingGeometry(.03, .27, 48, 1).rotateY(Math.PI / 2);
  return {
    add(wheel) {
      const spokes = new THREE.Mesh(geometry, wires), blur = new THREE.Mesh(disc, haze);
      spokes.castShadow = true;
      wheel.add(spokes, blur);
    },
    spin(speed) {
      const k = THREE.MathUtils.smoothstep(Math.abs(speed), 2.5, 7.5);
      for (const m of wires) { m.opacity = 1 - .93 * k; m.depthWrite = k < .2; }
      haze.opacity = .17 * k;
    }
  };
}

const sides = [-1, 1];
/** A black carrier over the rear wheel with a lamp on its end. */
export const rack = () => merge([
  ...sides.flatMap(s => [
    rod([s * .072, .345, .532], [s * .066, .715, .47], .0045, black), rod([s * .072, .345, .532], [s * .066, .715, .7], .0045, black),
    rod([s * .066, .718, .36], [s * .066, .718, .8], .0055, black), rod([s * .066, .718, .36], [s * .018, .70, .285], .0045, black)
  ]),
  rod([-.066, .718, .8], [.066, .718, .8], .0055, black), rod([-.022, .718, .36], [-.022, .718, .8], .0035, black), rod([.022, .718, .36], [.022, .718, .8], .0035, black),
  ...[.36, .52, .68].map(z => rod([-.066, .715, z], [.066, .715, z], .0045, black)),
  box(.09, .038, .022, 0, .69, .812, '#17181a')
]);
/** Lamps and reflectors as their glass alone: [front, rear]. The front one belongs on the bar. */
export const lampGlass = () => [new THREE.CylinderGeometry(.021, .021, .006, 20).rotateX(Math.PI / 2).translate(0, .955, -.032), new THREE.BoxGeometry(.076, .026, .006).translate(0, .69, .826)];
/** What holds the front lamp. */
export const lampBody = () => merge([tint(new THREE.CylinderGeometry(.024, .017, .06, 20).rotateX(-Math.PI / 2).translate(0, .955, 0), '#17181a'), rod([0, .955, .01], [0, 1.0, .09], .006, black)]);

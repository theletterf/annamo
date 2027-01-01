import * as THREE from 'three';
import { MeshoptSimplifier as Simplifier } from 'meshoptimizer';
import { sharing } from '../render/warm.js';
/* What stands parked, as a phone draws it. On an iPhone the cars along the kerb cost a sixth of the frame rate, half of it for their
   shadows: hundreds of thousands of corners in every picture, for cars a hundred dots wide. So there is one shape more between the
   plain car and the silhouette, each shape starts nearer, and the silhouette throws the shadow. */
export const loadSimplifier = () => Simplifier.ready;
/** From how far off (metres) each shape is drawn up to: the three of the model, the one below and the silhouette. */
export const STANDING = [7, 20, 36, 75, 230];
/** Up to here (metres) a parked car throws a shadow: the phone's shadows end there. */
export const SHADED = 85;
const SHARE = .28, ERROR = .06; // of the triangles kept; how far the outline may move, as a share of the size

/** The same corners with fewer triangles between them. Paint stays paint and glass glass. */
export function thinned(geo, share = SHARE) {
  Simplifier.useExperimentalFeatures = true;
  const { position, normal, color, mt } = geo.attributes, n = position.count, place = new Float32Array(n * 3), look = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    place.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    look.set([normal.getX(i), normal.getY(i), normal.getZ(i), color.getX(i), color.getY(i), color.getZ(i), mt.getX(i), mt.getY(i)], i * 8);
  }
  const index = geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  const [few] = Simplifier.simplifyWithAttributes(index, place, 3, look, 8, [.12, .12, .12, .3, .3, .3, .5, .5], null, Math.round(index.length * share / 3) * 3, ERROR, ['Permissive', 'Prune']);
  const out = sharing(geo);
  return out.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(few) : few, 1));
}
/** A little smaller than the car itself, or the silhouette would throw a shadow on the very car it stands in for. */
function shrunk(geo) {
  const place = geo.attributes.position, g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(place.count * 3), 3)).setIndex(geo.index);
  for (let i = 0; i < place.count; i++) g.attributes.position.setXYZ(i, place.getX(i) * .88, place.getY(i) * .92, place.getZ(i) * .95);
  return g;
}
/** Gives each kind the shapes it has while parked. */
export function standing(kinds) {
  for (const k of Object.values(kinds)) {
    const [near, mid, plain, far] = k.geos;
    if (plain && far) k.standing = { mat: k.mat, geos: [near, mid, plain, thinned(plain), far], shade: { mat: k.mat, geos: [shrunk(far)] } };
  }
}

/** Shadows have a flat eye: what it sees does not narrow. */
const fromSun = ({ planes: [right, left] }) => right.normal.dot(left.normal) < -.999;
/** Throws shadows without being seen. */
export function shadowOnly(mesh) {
  mesh.castShadow = true; mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  mesh.intersectsFrustum = fromSun;
  return mesh;
}

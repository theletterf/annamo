import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOBILE } from '../shared/detail.js';
import { blob, loft } from '../shared/creature.js';

/* Umbrella pines and cypresses, and all the columns: one shape for each, many times over. */
const CELL = 200, SHADE = 110, FAR = MOBILE ? 800 : 1500; // metres
const flat = g => { g.deleteAttribute('uv'); return g; };

/** Copies of a shape, by parts of the city. `rows`: [x, z, matrix, color?]. */
function copies(geometry, material, rows, far) {
  const cells = new Map(), group = new THREE.Group();
  for (const r of rows) { const k = Math.floor(r[0] / CELL) + '_' + Math.floor(r[1] / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); }
  for (const list of cells.values()) {
    const m = new THREE.InstancedMesh(geometry, material, list.length), c = new THREE.Color();
    list.forEach(([, , matrix, color], i) => { m.setMatrixAt(i, matrix); if (color) m.setColorAt(i, c.set(color)); });
    m.receiveShadow = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); group.add(m);
  }
  group.far = far;
  return group;
}
const placed = (x, y, z, turn, sx, sy, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(sx, sy, sz));

/** Leaves out what is too far to be seen, and the shadows of what stands outside them. */
export function thin(groups, { x, z }) {
  for (const g of groups) for (const m of g.children) { const s = m.boundingSphere, d = Math.hypot(s.center.x - x, s.center.z - z) - s.radius; m.visible = d < g.far; m.castShadow = d < SHADE; }
}
/** `rows`: x, z and height in decimetres, one after another. */
export function plant(rows, ground, solid) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), pine = [], cypress = [], BARK = '#7d6350';
  const umbrella = mergeGeometries([loft([[0, 0, 0, .035, .035, BARK], [.02, .5, .01, .022, .022, BARK], [0, .8, 0, .016, .016, BARK]], 6),
    ...[[0, .86, 0, .3], [.17, .82, .06, .2], [-.15, .83, .1, .21], [.02, .81, -.18, .22], [-.12, .82, -.1, .18]].map(([x, y, z, r], i) => blob([x, y, z], [r, r * .42, r], ['#55692f', '#5f7436', '#4a5e2b'][i % 3], 7))]);
  const flame = mergeGeometries([loft([[0, 0, 0, .02, .02, BARK], [0, .1, 0, .02, .02, BARK]], 5), loft([[0, .06, 0, .03, .03, '#31472a'], [0, .18, 0, .095, .095, '#3a5130'], [0, .45, 0, .1, .1, '#3e5632'], [0, .75, 0, .065, .065, '#3a5130'], [0, 1, 0, .005, .005, '#3a5130']], 8)]);
  for (let i = 0; i < rows.length; i += 3) {
    const x = rows[i] / 10, z = rows[i + 1] / 10, h = rows[i + 2] / 10, list = i % 9 < 6 ? pine : cypress;
    list.push([x, z, placed(x, ground.land(x, z) - .2, z, i, h * 1.1, h * 1.1)]);
    solid.disc(x, z, .45);
  }
  return [copies(umbrella, mat, pine, FAR), copies(flame, mat, cypress, FAR)];
}
/** `rows`: [x, y, z, radius, height, color]. */
export function standColumns(rows) {
  const shaft = mergeGeometries([
    new THREE.CylinderGeometry(.84, 1, .84, 9, 1, true).translate(0, .47, 0), new THREE.CylinderGeometry(1.25, 1.3, .05, 9, 1, true).translate(0, .025, 0),
    new THREE.CylinderGeometry(1.3, .88, .09, 9, 1, true).translate(0, .915, 0), new THREE.BoxGeometry(2.7, .045, 2.7).translate(0, .978, 0)
  ].map(flat));
  return copies(shaft, new THREE.MeshLambertMaterial(), rows.map(([x, y, z, r, h, color]) => [x, z, placed(x, y, z, 0, r, h), color]), FAR * .6);
}
/** `rows`: [x, y, z, height, turn]. Somebody in a long robe, which is all one sees of a statue from a biga. */
export function standStatues(rows) {
  const STONE = '#ffffff', man = mergeGeometries([loft([[0, 0, 0, .17, .14, STONE], [0, .05, 0, .13, .1, STONE], [.01, .45, .01, .12, .09, STONE], [0, .68, 0, .14, .085, STONE], [0, .82, 0, .12, .07, STONE], [0, .86, 0, .04, .04, STONE]], 8),
    blob([0, .93, .01], [.055, .07, .06], STONE, 6), loft([[.13, .78, 0, .04, .04, STONE], [.17, .58, .06, .035, .035, STONE], [.12, .5, .16, .025, .025, STONE]], 5), loft([[-.13, .78, 0, .04, .04, STONE], [-.18, .55, 0, .035, .035, STONE], [-.16, .38, .03, .025, .025, STONE]], 5)]);
  return copies(man, new THREE.MeshLambertMaterial(), rows.map(([x, y, z, h, turn], i) => [x, z, placed(x, y, z, turn, h, h), i % 4 ? '#ded4c1' : '#8a7448']), FAR * .4);
}

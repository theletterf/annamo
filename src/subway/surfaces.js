import { THREE } from '../shared/util.js';
import { band, banded, brushed, concrete, cubes, enamel, kerb, relief, ridges, wound, edge as edging, grooves, panels, ribs, speckled, stones, tread } from './signs.js';
import { paved, field as pieces, wall as cladding } from './cladding.js';
import { FIELDS, comb, faces } from './fittings.js';
/* What a station is made of: a material for each of its surfaces. They carry their own light, see light.js. */
export const basic = (map, more = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...(map ? { map } : {}), ...more });
/** A polished floor lets the mirrored station below shine through, more so towards the distance. */
function polished(map, share = .13, gloss = .7) {
  const m = basic(map, { transparent: true, opacity: 1 - share });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;').replace('#include <project_vertex>', '#include <project_vertex>\nvEye=mvPosition.xyz;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;').replace('#include <opaque_fragment>', `{ vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye))); float c=abs(dot(n,normalize(vEye))); diffuseColor.a=1.-min(.55,.05+${gloss.toFixed(2)}*pow(1.-c,5.)); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'polished ' + gloss; return m;
}
const once = new Map(), keep = (k, make) => { if (!once.has(k)) { const t = make(); t.userData.shared = true; once.set(k, t); } return once.get(k); }; // floors and stones that several stations share
/** Wall, floor or ceiling of the halls, laid in metres. */
const field = k => keep('field ' + k, () => { const { of, make } = FIELDS[k], t = make(); t.repeat.set(1 / of[0], 1 / of[1]); return t; });
/** `signs` is the station's sheet, `high` how high its panels reach, `style` one of STYLES or undefined, `raised` the floor of raised tiles if it has one. */
export function surfaces(spec, { signs, high, style, raised, line }) {
  const { room } = spec, skins = style?.skins(spec, keep), M = {
    ...(style ? { wall: null, vault: null } : spec.clad ? clad(spec, high) : walls(spec, high)), plain: basic(null), signs: basic(signs), glow: new THREE.MeshBasicMaterial({ color: '#f4f8ff' }),
    ...floors(spec, style, raised), tread: basic(keep('t', tread)),
    ...(raised ? { relief: basic(ofTiles(relief, raised)) } : {}), ...(spec.ducts ? { duct: basic(keep('duct', wound)) } : {}), ...(room.pier ? { steel: basic(keep('steel', brushed)) } : {}),
    stones: basic(keep('s', stones)), hall: basic(room.ground ? laid(room.ground) : field(room.floor)), tile: basic(room.clad ? laid(room.clad) : field(room.wall)), roof: basic(field(room.roof)), faces: basic(faces().map), comb: basic(keep('comb', comb)),
    pane: new THREE.MeshBasicMaterial({ color: '#a9c2c6', transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide }), dark: basic(null), cap: basic(null), low: basic(null),
    bands: style ? null : [0, 1].map(i => basic(band(line, i, spec)))
  };
  if (style) { for (const [k, t] of Object.entries(skins)) M[k] = UNDERFOOT.includes(k) ? polished(t, .13, spec.gloss) : basic(t); M.bands = [basic(style.names(spec))]; }
  M.glow.color.multiplyScalar(2.6); faces().map.userData.shared = true; return M;
}
const UNDERFOOT = ['floor', 'edge', 'feel', 'guide2'];
const ofTiles = (make, raised) => keep(make.name + JSON.stringify(raised), () => make(raised));
/** The surfaces of a station somebody has described, see cladding.js. */
const clad = ({ clad: { wall, other }, vault, at }, high) => ({ wall: basic(cladding(wall, at.bay, high)), ...(other ? { other: basic(cladding([...wall, ...other], at.bay, high)) } : {}), vault: basic(paved(vault.clad, vault.pitch)) });
/** Walls and floors of a hall, laid in metres. */
const laid = s => { const t = paved(s, 1.2), [w, h] = pieces(s, 1.2); t.repeat.set(1 / w, 1 / h); return t; };
const walls = ({ seams, wall, joints, vault }, high) => ({
  wall: basic(seams ? enamel(wall, seams) : panels(wall, joints, high)), vault: basic(vault.concrete ? concrete(vault.concrete) : ribs(vault.tones)) });
function floors({ floor }, style, raised) {
  const guide = basic(keep('g', grooves));
  if (raised) return { floor: style ? null : polished(ofTiles(banded, raised), .13, .3), grooves: polished(ofTiles(ridges, raised), .13, .3), guide, edge: polished(ofTiles(kerb, raised)) };
  if (floor.laid) return { floor: polished(paved(floor.laid, 1.2), .13, floor.gloss), grooves: polished(keep('g', grooves)), guide, edge: polished(keep('e', edging)) };
  const own = () => floor.map ? keep('c' + floor, () => cubes(floor)) : keep(floor, () => speckled(floor));
  return { floor: style ? null : polished(own()), grooves: polished(keep('g', grooves)), guide, edge: polished(keep('e', edging)) };
}

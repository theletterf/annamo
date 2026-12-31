import { WORLD } from '../shared/place.js';
import { THREE, IMG } from '../shared/util.js';
import { later, oneColor } from '../shared/later.js';
import { tex } from '../buildings/textures.js';
/* The ground of the port: the quays and yards wear the city's aerial photograph at 1.25 m a dot (cities/barcelona/tools/port_photo.py) instead of
   the pavement's tiles, with the grain of concrete and the joints of its slabs, which show up close. */
let data = null, has = new Set(), dry = new Set();
const worn = new Map();
export function setPortGround(d) { data = d; has = new Set(d.tiles.map(t => t.join('_'))); dry = new Set((d.dry || []).map(t => t.join('_'))); }

/** `sea`: the harbour lies in this ground, and what looks like water in the photograph is left out; the airfield has none. */
function material(a, b, sea) {
  const x0 = a * data.side, z0 = b * data.side;
  const photo = later(`${WORLD}port-${a}_${b}.webp`, oneColor(160, 154, 142), 2);
  photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex(IMG.concrete), roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = q => {
    q.uniforms.uPort = { value: photo }; q.uniforms.uAt = { value: new THREE.Vector3(x0, z0, data.side) };
    q.vertexShader = 'varying vec2 vPort; varying float vHigh;\n' + q.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvPort=position.xz+modelMatrix[3].xz; vHigh=position.y+modelMatrix[3].y; vMapUv=vPort/7.;');
    q.fragmentShader = 'uniform sampler2D uPort; uniform vec3 uAt; varying vec2 vPort; varying float vHigh;\n' + q.fragmentShader.replace('#include <map_fragment>', `
      { vec2 u=(vPort-uAt.xy)/uAt.z; vec3 c=texture2D(uPort,vec2(u.x,1.-u.y)).rgb*.82;
        float near=1.-smoothstep(.02,.12,length(fwidth(vMapUv))); // the grain gives way far off, where it would shimmer
        float g=texture2D(map,vMapUv).g/max(.05,textureLod(map,vMapUv,9.).g);
        vec2 s=abs(fract(vPort/6.)-.5); float joint=smoothstep(.492,.5,max(s.x,s.y));
        float wet=smoothstep(1.04,1.3,c.b/max(c.r,.004))*smoothstep(5.,3.,vHigh)*smoothstep(.3,.16,c.g); // the harbour in the photograph takes the color of the water round it
        if(wet>.5){ ${sea ? 'discard;' : ''} } // the sea lies under it: coarse ground that stands above the water would be a pale pane on it
        diffuseColor.rgb=c*mix(1.,(.45+.55*g)*(1.-.22*joint),near); }`);
  };
  m.customProgramCacheKey = () => 'port ground ' + sea;
  /** Whether the piece of the photograph is here; until then it is one flat color. */
  const stand = photo.image; m.userData.here = () => photo.image !== stand;
  return m;
}
export const portTile = (i, j) => has.has(i + '_' + j);
/** What the pavement of tile (i, j) is made of, where that tile lies in the port; else null. */
export function portGround(i, j, tile) {
  if (!portTile(i, j)) return null;
  const a = Math.floor(i * tile / data.side), b = Math.floor(j * tile / data.side), sea = !dry.has(i + '_' + j), k = a + '_' + b + '_' + sea;
  if (!worn.has(k)) worn.set(k, material(a, b, sea));
  return worn.get(k);
}

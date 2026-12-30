import { hash } from '../shared/hash.js';
import { THREE, shapeFrom } from '../shared/propGeometry.js';
import { TILE } from '../shared/land.js';

/** Small patched trenches laid along mapped roadway segments. The footprint
    stays in the same tile and outside kerbs and decks. */
export function roadRepairs(edges, seed, limit, free) {
  const repairs = [];
  for (const [, , , width, , points, , , top] of edges) {
    if (top || width < 3 || repairs.length >= limit) continue;
    for (let k = 2; k < points.length && repairs.length < limit; k += 2) {
      const [x,z] = [points[k-2],points[k-1]], dx = points[k]-x, dz = points[k+1]-z;
      const length = Math.hypot(dx,dz), key = hash(seed,Math.round(x*10),Math.round(z*10))*1e6|0;
      if (length < 8 || hash(key,21) > Math.min(.38,length/75)) continue;
      const at = .18+.64*hash(key,22), side = (hash(key,23)-.5)*Math.min(4,width*.44);
      const ux = dx/length, uz = dz/length, X = x+at*dx+uz*side, Z = z+at*dz-ux*side;
      const long = .7+2.25*hash(key,24), wide = .29+.46*hash(key,25);
      const around = [[-1,-1],[.66,-1.02],[1.04,-.73],[1,1],[.03,.96],[-1.07,.63]];
      const ring = around.map(([u,v]) => [X+u*long*ux+v*wide*uz,Z+u*long*uz-v*wide*ux]);
      if (free(X,Z) && ring.every(([a,b]) => a>1&&b>1&&a<TILE-1&&b<TILE-1&&free(a,b))) repairs.push({x:X,z:Z,ring,key});
    }
  }
  return repairs;
}

let asphalt;
export function wearRepairs(tile, limit) {
  const repairs = roadRepairs(tile.W.edges, tile.seed, limit, (x,z) => !tile.paved(x,z) && !tile.bridged(x,z));
  if (!repairs.length) return;
  const points=[], colors=[], index=[];
  const point = (x,z,color) => { points.push(x,tile.street(x,z)+.009,z); colors.push(color,color*.98,color*.95); };
  for (const {x,z,ring,key} of repairs) {
    const base=points.length/3, core=.075+.055*hash(key,41);
    point(x,z,core);
    for (const [X,Z] of ring) point(x+(X-x)*.91,z+(Z-z)*.91,core);
    for (const [X,Z] of ring) point(X,Z,core*.47);
    for (let i=0; i<ring.length; i++) {
      const a=base+1+i, b=base+1+(i+1)%ring.length, l=ring.length;
      index.push(base,a,b,a,a+l,b,b,a+l,b+l);
    }
  }
  asphalt ??= new THREE.MeshStandardMaterial({vertexColors:true, roughness:.92, transparent:true,
    opacity:.51, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2});
  const o = new THREE.Mesh(shapeFrom(points,{colors,index}),asphalt); o.receiveShadow = true; o.renderOrder = -1;
  tile.own(o);
}

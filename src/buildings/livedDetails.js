import { hash, pick } from '../shared/hash.js';
import { THREE, box, merge, rod, shapeFrom, tint } from '../shared/propGeometry.js';

/** One set of objects per balcony, set inside the railing and clear of the door. */
export function balconyObjects(key, wide, depth, floor, colors) {
  if (wide < 1.8 || depth < .57 || floor > 5 || hash(key, floor, 104) >= .26) return null;
  const side = hash(key, floor, 105) < .5 ? -1 : 1;
  return { along: side * Math.min(.95, wide / 2 - .55), out: depth * .49,
    color: pick(colors, hash(key, floor, 106)), scale: .74 + hash(key, floor, 107) * .22 };
}

/** A signboard or crates at the far side of the door, with a clear strip of
    pavement around it. All distances are in the shop's wall coordinates. */
export function shopObjects(kind, seed, width, door, free) {
  if (!kind || door == null || width < 3.25 || hash(seed, 52) > .69) return null;
  const half = kind === 'menu' ? .29 : .44;
  const along = (door < 0 ? 1 : -1) * width * .31, out = kind === 'menu' ? .82 : .48;
  if (Math.abs(along - door * width) < half + width * .125 + .18) return null;
  for (const x of [along-half, along, along+half]) for (const z of [out-.26, out+.26, out+1.65])
    if (!free(x,z)) return null;
  return { kind, along, out, half };
}

export function streetKit(K, std) {
  const close = { far: 70, cell: 95, shadow: false };
  const stool = [box(.44,.07,.37,0,.40,0,'#e5e0d1')];
  for (const x of [-.16,.16]) for (const z of [-.13,.13])
    stool.push(rod([x,.024,z],[x*.86,.40,z*.82],.022,'#fff',.022,5));
  stool.push(box(.28,.21,.23,.35,.108,.053,'#92754e'),box(.25,.023,.20,.35,.222,.053,'#cab38a'));
  K.balconyObjects = [merge(stool), std(), close];

  const chalkboard = [box(.54,.65,.045,0,.54,0,'#695541'),box(.46,.535,.013,0,.55,.027,'#303a37')];
  for (const x of [-.226,.226]) {
    chalkboard.push(rod([x,0,.21],[x,.84,0],.024,'#a1825e',.024,4),
      rod([x,0,-.21],[x,.84,0],.024,'#a1825e',.024,4));
  }
  for (const [i, width] of [.26,.31,.22,.29].entries())
    chalkboard.push(box(width,.009,.006,0,.68-i*.084,.038,'#dcd5bf'));
  K.menu = [merge(chalkboard), std(), close];

  const crates = [box(.81,.08,.42,0,.043,0,'#a48357'),box(.68,.075,.36,-.03,.29,0,'#a48357')];
  for (const [width, y, x] of [[.81,.15,0],[.68,.37,-.03]]) for (const s of [-1,1]) {
    crates.push(box(width,.066,.037,x,y,s*.18,'#b59265'),box(width,.05,.035,x,y+.10,s*.18,'#c7a472'));
    crates.push(box(.038,.19,.38,x+s*(width*.5-.02),y+.033,0,'#98764d'));
  }
  K.crates = [merge(crates), std(), close];
}

function garment(corners, color, x) {
  const points = corners.flatMap(([u, v]) => [x + u, 1.29 - v, .77 + .043 * Math.sin(u * 16 + v * 3)]);
  const contour = corners.map(([u, v]) => new THREE.Vector2(u, v));
  const index = THREE.ShapeUtils.triangulateShape(contour, []).flat();
  return tint(shapeFrom(points, { index }), color);
}
export function washing() {
  const towel = [[-.21,0],[.21,0],[.20,.47],[-.20,.54]];
  const shirt = [[-.12,0],[.12,0],[.27,.09],[.21,.23],[.13,.18],[.15,.42],[-.16,.45],[-.13,.19],[-.23,.22],[-.27,.1]];
  const trousers = [[-.18,0],[.16,0],[.19,.60],[.055,.61],[-.015,.28],[-.065,.6],[-.21,.59]];
  return merge([
    rod([-.87,1.31,.77],[.87,1.31,.77],.012,'#726757',.012,5),
    garment(towel,'#ede5d3',-.61), garment(shirt,'#d8e0de',0), garment(trousers,'#879599',.61),
    ...[-.74,-.49,-.1,.1,.51,.72].map(x => box(.024,.064,.03,x,1.302,.78,'#b09a7d')),
  ]);
}

/** Broad bands are baked in the mesh so their colour is visible in both renderers. */
export function stripedAwning() {
  const parts = [];
  for (let i=0; i<15; i++) {
    const x=(i-7)/15, color=i%3===2?'#b7b2a1':'#fff8e9';
    parts.push(tint(new THREE.PlaneGeometry(1/15,1.20).rotateX(-1.04).translate(x,-.286,.543),color));
    parts.push(box(1/15,.145,.023,x,-.665,1.061,color));
  }
  parts.push(box(1,.044,.058,0,-.60,1.054,'#8e8b81'));
  for (const x of [-.44,.44]) parts.push(rod([x,-.15,.08],[x,-.6,1.04],.018,'#a7a196',.018,5));
  return merge(parts);
}

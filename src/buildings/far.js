import { aerialDistance } from './farPhoto.js';
import { WORLD } from '../shared/place.js';
import { THREE, REACH, canvas, merge, tint, box, rod, hash, clamp, ball } from '../shared/util.js';
import { bringPhoto, oneColor, plain } from '../shared/later.js';
import { MOBILE } from '../shared/detail.js';
import { H, TILE, land } from '../shared/land.js';
import { unroll } from '../shared/steps.js';
import { blocks } from '../render/shroud.js';
import { hideStill } from '../render/behind.js';
import { outlook } from '../sky/skyMath.js';
import { industrial, CLADDING } from './factories.js';
import { gone, reef, skyline } from '#city/scenery';
import { clip, toPoints } from '../shared/ring.js';
import { farGround } from '../nature/forestRules.js';
import { makeLimit } from './limit.js';
import { portGround, portTile } from '../street/portGround.js';
import { blocksOf, soilBlock } from './farSoil.js';
/* The town beyond the streets that stand: every house as a plain block under its own roof from the city's aerial photograph, the same
   photograph on the ground, the hills behind and the sea before. */
const PH = `uniform sampler2D uO,uF; uniform vec4 uR,uA,uB; vec3 seen(vec2 p){ if(p.x<uA.x||p.y<uA.y||p.x>uA.z||p.y>uA.w){ vec2 f=clamp((p-uB.xy)/(uB.zw-uB.xy),0.,1.); return texture2D(uF,vec2(f.x,1.-f.y)).rgb; } vec2 u=clamp((p-uR.xy)/(uR.zw-uR.xy),0.,1.); return texture2D(uO,vec2(u.x,1.-u.y)).rgb; }\n`;
/* The photograph comes in pieces no side of which is longer than a phone can hold (tools/world/pieces.py), and each mesh of the far town wears the one it
   lies on. A world without `ortho` in its city.json still has the photograph whole. */
export const photoPieces = city => city.ortho ?? { x0: city.rect[0], z0: city.rect[1], cell: 1e9, nx: 1, nz: 1, rects: [city.rect] };
export const pieceAt = (o, x, z) => clamp(Math.floor((z - o.z0) / o.cell), 0, o.nz - 1) * o.nx + clamp(Math.floor((x - o.x0) / o.cell), 0, o.nx - 1);
/** Metres from the middle of a block of ground within which it lies: past what the camera sees, and half a block. */
const SOIL = 10200;
/** A thumbnail of every piece on one sheet, in the same order (`thumbs` in tools/world/pieces.py): the far town wears these until the pieces are here. */
let thumbs = null;
export const loadFar = () => new Promise(ok => { const i = new Image(); i.onload = () => { thumbs = i; ok(); }; i.onerror = () => ok(); i.src = WORLD + 'ortho-small.webp'; });
function thumb(o, n) {
  if (!thumbs) return oneColor(106, 104, 92);
  const w = thumbs.width / o.nx, h = thumbs.height / o.nz, c = canvas(w, h);
  c.getContext('2d').drawImage(thumbs, n % o.nx * w, Math.floor(n / o.nx) * h, w, h, 0, 0, w, h); return c;
}
export let soilAt = null, brine = null; // the photograph on the ground, also for what lies past the edge of the tiles that stand
/** The sea, a square of 1 km at a time, left open where the Rondas run lower than it does. `reach`: from and to which square, in x and z. */
export function seaSurface(dry, S = 1000, reach = [-20, -20, 20, 20]) {
  const p = [], N = [], I = [], add = (P, T) => { const k = p.length / 3; for (const [x, z] of P) { p.push(x, 0, z); N.push(0, 1, 0); } for (const [a, b, c] of T) { const [A, B, C] = [P[a], P[b], P[c]], up = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) > 0; I.push(k + a, k + (up ? b : c), k + (up ? c : b)); } };
  for (let i = reach[0]; i < reach[2]; i++) for (let j = reach[1]; j < reach[3]; j++) {
    const x = i * S, z = j * S, holes = dry.map(r => inSquare(r, x, z, x + S, z + S)).filter(r => r.length > 2), sq = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]];
    if (!holes.length) { add(sq, [[0, 1, 2], [0, 2, 3]]); continue; }
    const V = r => r.map(q => new THREE.Vector2(...q)); add([...sq, ...holes.flat()], THREE.ShapeUtils.triangulateShape(V(sq), holes.map(V)));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); return g;
}
/** As far as the far country, in squares of 1 km, and 20 at the least. */
const seaReach = ({ x0, z0, n, m, s }) => [Math.min(-20, Math.floor(x0 / 1000)), Math.min(-20, Math.floor(z0 / 1000)), Math.max(20, Math.ceil((x0 + n * s) / 1000)), Math.max(20, Math.ceil((z0 + m * s) / 1000))];
/** What of a ring [x, z, x, z…] lies in a square, a hair inside its sides, so that it can be a hole in it. */
function inSquare(r, x0, z0, x1, z1) {
  let P = toPoints(r);
  for (const [k, v, s] of [[0, x0 + .01, 1], [0, x1 - .01, -1], [1, z0 + .01, 1], [1, z1 - .01, -1]]) P = clip(P, p => (p[k] - v) * s);
  return P;
}
export function buildFar(scene, city, hi, me) {
  const pics = photoPieces(city), A = new THREE.Vector4(...city.rect);
  const photos = pics.rects.map((r, n) => { const O = plain(thumb(pics, n)); O.colorSpace = THREE.SRGBColorSpace; O.anisotropy = 4; O.name = `Aerial thumbnail ${n}`; return { O: { value: O, materials: [] }, R: new THREE.Vector4(...r) }; });
  /* The nearest pieces come first, and the one under the rider before all else. What lies out of reach waits until one comes closer: so far off the small ones
     do, and a city 30 km long would fill a phone. Where no street is built there is only the small one. */
  const waiting = new Set(pics.rects.keys()); for (const n of pics.bare ?? []) waiting.delete(n);
  function photograph(x, z, lead = 0) {
    for (const n of waiting) {
      const off = aerialDistance(pics.rects[n], x, z, lead);
      if (off === Infinity) continue;
      waiting.delete(n); bringPhoto(photos[n].O, city.ortho ? `${WORLD}ortho-${n % pics.nx}_${Math.floor(n / pics.nx)}.webp` : WORLD + 'ortho.webp', off ? 3 + off / 1e6 : 0, !!city.ortho);
    }
  }
  photograph(me.x, me.z);
  /* Past the city's photograph lies a coarse one of the whole far country, where there is one; until it is here, and without it, a flat green. */
  const B = city.beyond, green = new THREE.DataTexture(new Uint8Array([78, 87, 60, 255]), 1, 1);
  // The terrain shader samples this texture even when the map has no photograph beyond it.
  green.minFilter = green.magFilter = THREE.LinearFilter;
  green.colorSpace = THREE.SRGBColorSpace;
  green.needsUpdate = true;
  const country = { uF: { value: green }, uB: { value: new THREE.Vector4(B.x0, B.z0, B.x0 + (B.n - 1) * B.s, B.z0 + (B.m - 1) * B.s) } }, edges = [...city.rect];
  const dress = (vertexColors, body) => photos.map(({ O, R }) => { const mat = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors }); O.materials.push(mat); mat.onBeforeCompile = q => { q.uniforms.uO = O; q.uniforms.uR = { value: R }; q.uniforms.uA = { value: A }; Object.assign(q.uniforms, country); q.vertexShader = 'varying vec3 vQ; varying vec3 vT;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz; vT=normal;'); q.fragmentShader = 'varying vec3 vQ; varying vec3 vT;\n' + PH + q.fragmentShader.replace('#include <map_fragment>', body); }; mat.customProgramCacheKey = () => body; return mat; });
  const soils = dress(false, `{ vec3 a=seen(vQ.xz); float wet=smoothstep(1.04,1.3,a.b/max(a.r,.004))*smoothstep(5.,3.,vQ.y)*smoothstep(.3,.16,a.g); diffuseColor.rgb=mix(a*.8,vec3(.023,.114,.202),wet); snowLess=wet; } // the harbor and the sea in the photograph take the color of the water around them\n`);
  const masses = dress(true, `if(vT.y>.5) diffuseColor.rgb=seen(vQ.xz)*.95; else { float s=dot(vQ.xz,vec2(vT.z,-vT.x)); float far=smoothstep(1500.,500.,distance(vQ,cameraPosition)); if(vColor.a>.5) diffuseColor.rgb=vec3(1.-.2*step(fract(s/1.4),.3)*far); else { float id=floor(s/11.); float r=fract(sin(id*12.9+floor(dot(vQ.xz,vT.xz)*.5)*7.3)*437.5); vec3 a=mix(vec3(.72,.58,.42),vec3(.82,.74,.62),r); a=r>.8?vec3(.55,.36,.27):a; diffuseColor.rgb=a*.86; vec2 f=fract(vec2(s/2.9,vQ.y/3.2)); float w=step(.3,f.x)*step(f.x,.7)*step(.2,f.y)*step(f.y,.85); diffuseColor.rgb*=1.-mix(.2,.62*w,far); } }`);
  soilAt = (x, z) => soils[pieceAt(pics, x, z)];
  const G = new Map(), geo = (P, N, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); g.setIndex(I); return g; }, still = o => { o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); return o; };
  /* The ground of each tile, several to a mesh. Like the houses it stands only as far as the camera sees: Rome is 50 km across. */
  const plots = blocksOf(city.tiles, (i, j) => pieceAt(pics, (i + .5) * TILE, (j + .5) * TILE), portTile).map(squares => {
    const plot = { soil: null, here: squares.map(([i, j], k) => ({ i, j, ground: null, bare: off => plot.soil?.hide(k, off), houses: null, off: false })),
      x: squares.reduce((s, q) => s + q[0] + .5, 0) / squares.length * TILE, z: squares.reduce((s, q) => s + q[1] + .5, 0) / squares.length * TILE };
    for (const q of plot.here) G.set(q.i + ',' + q.j, q);
    return plot;
  });
  function lay(plot) {
    const { i, j } = plot.here[0], soil = plot.soil = soilBlock(plot.here.map(q => [q.i, q.j]), soilAt((i + .5) * TILE, (j + .5) * TILE));
    scene.add(still(soil.mesh)); if (REACH.hide) hideStill(soil.mesh);
    plot.here.forEach((q, k) => { q.ground = soil.mesh; if (q.off) soil.hide(k, true); });
  }
  /** Lays the nearest ground that is missing and takes up what lies far behind. True if it had something to lay. */
  function soilStep(x, z) {
    let next = null, near = SOIL;
    for (const p of plots) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (!p.soil) { if (d < near) { next = p; near = d; } continue; }
      if (d < SOIL + 1600) continue;
      scene.remove(p.soil.mesh); p.soil.mesh.geometry.dispose(); p.soil = null; for (const q of p.here) q.ground = null;
    }
    if (next) lay(next);
    return !!next;
  }
  for (const p of plots) if (Math.hypot(p.x - me.x, p.z - me.z) < SOIL) lay(p);
  // the hills and the plain beyond the map
  { const { n, m, s, x0, z0, d } = city.beyond, P = [], N = [], I = soils.map(() => []), h = unroll(d, n, m, Int16Array); for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) P.push(x0 + a * s, h[b * n + a], z0 + b * s); const has = new Set(city.tiles.map(t => t.join())), at = (a, b) => h[clamp(b, 0, m - 1) * n + clamp(a, 0, n - 1)]; for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) { const u = (at(a + 1, b) - at(a - 1, b)) / 2 / s, v = (at(a, b + 1) - at(a, b - 1)) / 2 / s, l = 127 / Math.hypot(u, 1, v); N.push(-u * l, l, -v * l, 0); if (a < n - 1 && b < m - 1 && !has.has(Math.floor((x0 + (a + .5) * s) / TILE) + ',' + Math.floor((z0 + (b + .5) * s) / TILE))) { const k = b * n + a; I[pieceAt(pics, x0 + (a + .5) * s, z0 + (b + .5) * s)].push(k, k + n + 1, k + 1, k, k + n, k + n + 1); } } const all = geo(P, N, []).attributes; I.forEach((list, p) => { for (const g of blocks({ attributes: all, index: { array: list } }, n)) scene.add(still(new THREE.Mesh(g, soils[p]))); }); }
  brine = new THREE.MeshStandardMaterial({ color: '#2a5f7c', roughness: .24, metalness: .1 });
  const sea = new THREE.Mesh(seaSurface(land.dry, 1000, seaReach(B)), brine); sea.position.y = .3; sea.renderOrder = 1; /* it lies under the whole town: after all that covers it */ scene.add(still(sea));
  const stands = marks(scene);
  const limit = makeLimit(scene, farGround(city, H), d => {
    if (!d.photo) return;
    new THREE.TextureLoader().load(WORLD + 'beyond.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; country.uF.value = t; edges.splice(0, 4, ...country.uB.value); });
  }, !!MOBILE);
  /* The port's ground takes the finer photograph once one comes within sight of it, and keeps it. */
  let dull = [...G.values()].filter(q => portTile(q.i, q.j)), look = 0;
  function sharpen(x, z) {
    if (!dull.length || look-- > 0) return;
    look = 8;
    dull = dull.filter(q => {
      if (Math.hypot((q.i + .5) * TILE - x, (q.j + .5) * TILE - z) > 3200) return true;
      const m = portGround(q.i, q.j, TILE);
      if (!m.userData.here() || !q.ground) return true;
      q.ground.material = m; return false;
    });
  }
  const files = new Map(), [street, high] = hi ? [3300, 6000] : [1900, 4500]; let todo = [], clockT = 0, bald = false;
  function houses(q, list) { const P = [], N = [], I = [], C = new Map(), ox = q.i * TILE, oz = q.j * TILE; for (const [h, run] of list) { const r = []; let x = 0, z = 0, cx = 0, cz = 0; for (let i = 0; i < run.length; i += 2) { x += run[i]; z += run[i + 1]; r.push([x * .5, z * .5]); cx += x * .5; cz += z * .5; } const n = r.length; if (gone(cx / n + ox, cz / n + oz, h * .5) || h < 13 && reef(cx / n + ox, cz / n + oz)) continue; const b = H(cx / n + ox, cz / n + oz), y = b + h * .5, clad = h < 50 && industrial(cx / n + ox, cz / n + oz) ? CLADDING[Math.abs(Math.round(cx * 3 + cz * 7)) % CLADDING.length] : null; const t = THREE.ShapeUtils.triangulateShape(r.map(p => new THREE.Vector2(...p)), []), k = P.length / 3; for (const p of r) { P.push(p[0], y, p[1]); N.push(0, 127, 0, 0); } for (const [a, c, e] of t) I.push(k + a, k + e, k + c); for (let i = 0; i < n; i++) { const a = r[i], c = r[(i + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = 127 / (Math.hypot(dx, dz) || 1), v = P.length / 3; P.push(a[0], b - 4, a[1], c[0], b - 4, c[1], c[0], y, c[1], a[0], y, a[1]); for (let s = 0; s < 4; s++) N.push(dz * l, 0, -dx * l, 0); if (clad) for (let s = 0; s < 4; s++) C.set(v + s, clad); I.push(v, v + 2, v + 1, v, v + 3, v + 2); } }
    const col = new Uint8Array(P.length / 3 * 4); for (let i = 0; i < P.length / 3; i++) { const c = C.get(i); col.set(c ? [c[0] * 255, c[1] * 255, c[2] * 255, 255] : [255, 255, 255, 0], i * 4); } const g = geo(P, N, I); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); const m = new THREE.Mesh(g, masses[pieceAt(pics, ox + TILE / 2, oz + TILE / 2)]); m.position.set(ox, 0, oz); m.visible = !q.off; scene.add(still(m)); if (REACH.hide) hideStill(m); q.houses = m; }
  return { stands, limit, edges /* how far there is something to see */, hide(i, j, off) { const q = G.get(i + ',' + j); if (!q) return; q.off = off; q.bare(off); if (q.houses) q.houses.visible = !off; },
    /** One block of houses at most a frame. `up`: metres above the ground, for whoever flies. */
    step(x, z, up = 0, photoLead = 0) {
      if (waiting.size) photograph(x, z, photoLead);
      sharpen(x, z);
      limit.step(x, z, up);
      if (bald || !todo.length && clockT <= 0) bald = soilStep(x, z);
      if (!todo.length && clockT-- <= 0) { clockT = 30; const reach = outlook(street, high, up); for (const q of G.values()) { const d = Math.hypot((q.i + .5) * TILE - x, (q.j + .5) * TILE - z); if (d < reach && !q.houses) todo.push([d, q]); else if (d > reach + 700 && q.houses) { scene.remove(q.houses); q.houses.geometry.dispose(); q.houses = null; } } todo.sort((a, b) => a[0] - b[0]); }
      while (todo.length) { const [, q] = todo[0], k = (q.i >> 2) + '_' + (q.j >> 2); let f = files.get(k); if (!f) { files.set(k, f = {}); fetch(`${WORLD}far-${k}.json`).then(r => r.ok ? r.json() : {}).then(d => f.d = d).catch(() => files.delete(k)); } if (!f.d) { const o = todo.findIndex(([, p]) => files.get((p.i >> 2) + '_' + (p.j >> 2))?.d); if (o < 0) { const [, p] = todo.find(([, p]) => !files.has((p.i >> 2) + '_' + (p.j >> 2))) ?? todo[0]; const e = (p.i >> 2) + '_' + (p.j >> 2); if (!files.has(e)) { const v = {}; files.set(e, v); fetch(`${WORLD}far-${e}.json`).then(r => r.ok ? r.json() : {}).then(d => v.d = d).catch(() => files.delete(e)); } return true; } todo.unshift(todo.splice(o, 1)[0]); continue; } todo.shift(); if (!q.houses) { const l = f.d[q.i + '_' + q.j]; if (l?.length) { houses(q, l); return true; } } } return false; }, get left() { return todo.length; }, G,
    // Only the tall roofs can reach a flyer above the fallback floor.
    // Decode on first overflight, independent of the detailed street job.
    flightRoof(x,z) {
      const i=Math.floor(x/TILE), j=Math.floor(z/TILE), q=G.get(i+','+j);
      if (!q) return -Infinity;
      if (!q.towers) {
        const list=files.get((i>>2)+'_'+(j>>2))?.d?.[i+'_'+j];
        if (!list) return -Infinity;
        q.towers=[];
        for (const [h,run] of list) {
          if (h < 64) continue;
          let a=0,b=0,cx=0,cz=0,left=Infinity,right=-Infinity,front=Infinity,back=-Infinity;
          for(let k=0;k<run.length;k+=2) {
            a+=run[k]; b+=run[k+1];
            const X=i*TILE+a*.5, Z=j*TILE+b*.5;
            cx+=X; cz+=Z;
            left=Math.min(left,X); right=Math.max(right,X);
            front=Math.min(front,Z); back=Math.max(back,Z);
          }
          q.towers.push({left,right,front,back,y:H(cx*2/run.length,cz*2/run.length)+h*.5});
        }
      }
      let roof=-Infinity;
      for(const b of q.towers) if(x>=b.left-4 && x<=b.right+4 && z>=b.front-4 && z<=b.back+4) roof=Math.max(roof,b.y);
      return roof;
    },
    /** The houses within `r` metres of a line, for whoever flies along it. */
    roofs(points, r) {
      const out = [];
      for (const q of G.values()) {
        const x0 = q.i * TILE, z0 = q.j * TILE;
        if (!points.some(([x, z]) => x > x0 - r && x < x0 + TILE + r && z > z0 - r && z < z0 + TILE + r)) continue;
        for (const [h, run] of files.get((q.i >> 2) + '_' + (q.j >> 2))?.d?.[q.i + '_' + q.j] ?? []) {
          const ring = []; let x = 0, z = 0, cx = 0, cz = 0;
          for (let i = 0; i < run.length; i += 2) { x += run[i]; z += run[i + 1]; ring.push([x * .5 + x0, z * .5 + z0]); cx += x * .5; cz += z * .5; }
          out.push({ y: H(cx / ring.length + x0, cz / ring.length + z0) + h * .5, ring });
        }
      }
      return out;
    } };
}
/** What can be made out from all over town. */
function marks(scene) {
  const first = scene.children.length; skyline(scene);
  // for Aranya, who climbs them
  const stands = scene.children.slice(first).filter(g => !g.userData.loose); for (const g of stands) { const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()); g.userData.at = [c.x, c.z]; }
  return stands;
}

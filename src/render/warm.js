import * as THREE from 'three';
/* A street reaches the graphics card a few pieces at a time while it is still hidden. Left to itself, everything would
   go up in the one frame that first shows it: 20 MB and more, felt as a hitch. */
const PIECE = 1.5e6, SLOTS = ['map','normalMap','emissiveMap','alphaMap','roughnessMap'];
/** Textures a material only uses inside its own shader code. */
const inside = new WeakMap();
export const brings = (mat, ...textures) => { inside.set(mat,textures); return mat; };
export const brought = mat => inside.get(mat) ?? [];
const size = a => a?.array?.byteLength ?? 0;
/** Bytes a mesh brings along, its instances included. */
export const weight = o => {
  let n = size(o.geometry.index)+size(o.instanceMatrix)+size(o.instanceColor);
  for (const k in o.geometry.attributes) n += size(o.geometry.attributes[k]);
  return n;
};
export function texturesOf(root) {
  const all = new Set();
  root.traverse(o => { for (const m of [].concat(o.material ?? [])) {
    for (const k of SLOTS) if (m[k]?.image) all.add(m[k]);
    for (const t of brought(m)) all.add(t);
  } });
  return all;
}
let stage = null;
/** Something for such a shape to be drawn by. All share it. */
const DOT = new THREE.BufferAttribute(new Float32Array(3), 3);
/** A shape that carries nothing but the places and colors of `o`, so that they go up with it. three.js would free them only
    for a mesh it has drawn itself, and the street's own may go without ever having been in view; then they would stay on the
    card for good. So the shape goes when the mesh does, and takes them along. */
function instances(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', DOT);
  g.setAttribute('places', o.instanceMatrix);
  if (o.instanceColor) g.setAttribute('colors', o.instanceColor);
  const done = () => { o.removeEventListener('dispose', done); g.dispose(); };
  o.addEventListener('dispose', done);
  return g;
}
function draw(renderer, meshes) {
  if (!stage) {
    const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    stage = { plain, target: new THREE.WebGLRenderTarget(1,1), scene: new THREE.Scene(), cam: new THREE.Camera() };
    stage.scene.matrixAutoUpdate = false;
  }
  const { plain, target, scene, cam } = stage;
  const stand = geometry => {
    const p = new THREE.Mesh(geometry, plain);
    p.frustumCulled = false; p.matrixAutoUpdate = false; p.matrix.makeScale(0,0,0);
    scene.add(p);
  };
  for (const o of meshes) {
    stand(o.geometry); // the same attributes, so what goes up here is what the street will use
    if (o.isInstancedMesh) stand(instances(o));
  }
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(before);
  scene.clear();
}
/** The same shape in the same buffers, open to more attributes. */
export function sharing(g) { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); return o.setIndex(g.index); }
/** Cars and people come and go, and the first of a kind used to have its shaders made in the frame it drove up: up to a second on a
    phone. So one of each is drawn before the ride starts, shadow and all, too small to be seen. Returns what sends them away again. */
export function rehearse(scene, cast) {
  const g = new THREE.Group();
  for (const o of cast) { o.setMatrixAt(0, new THREE.Matrix4().makeScale(0,0,0)); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; g.add(o); }
  scene.add(g);
  return () => { scene.remove(g); for (const o of cast) o.dispose(); };
}
const made = new WeakMap();
/** The meshes under `root` that may need a shader no mesh before them did. */
export function unmade(root) {
  const l = [];
  root.traverse(o => { if (!o.isMesh || Array.isArray(o.material)) return;
    const sort = [!!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, o.receiveShadow, Object.keys(o.geometry.attributes)].join();
    let s = made.get(o.material); if (!s) made.set(o.material, s = new Set());
    if (!s.has(sort)) { s.add(sort); l.push(o); } });
  return l;
}
/** Yields 1 after every piece, which ends that frame's share of the work. */
export function* warm(renderer, root, sent, shaders, mobile = false) {
  let pixels = 0;
  for (const t of texturesOf(root)) if (!sent.has(t)) {
    sent.add(t);
    const { width: w = 1, height: h = 1 } = t.image; // before it goes up: the page's copy may be let go then
    renderer.initTexture(t);
    pixels += w*h;
    if (mobile ? pixels >= 131072 : w*h > 2e5) { pixels = 0; yield 1; }
    else if (mobile) yield;
  }
  if(renderer.isWebGPURenderer){
    // Three derives the tangent frame from geometry UVs. The WebGL shader
    // supplies these in the vertex stage, so the survey itself has none.
    root.traverse(o=>{
      const g=o.geometry, paving=o.material?.userData?.paving;
      if(!paving || !g || g.hasAttribute('uv')) return;
      const p=g.getAttribute('position'), [c,s]=paving;
      const uv=new THREE.BufferAttribute(new Float32Array(p.count*2),2);
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        uv.setXY(i,c*x+s*z,c*z-s*x);
      }
      g.setAttribute('uv',uv);
    });
    return;
  }
  let batch = [], n = 0; const seen = new Set();
  const all = []; root.traverse(o => { if (o.isMesh && o.geometry.attributes.position && !o.isSkinnedMesh) all.push(o); });
  for (const o of all) {
    if (!o.isInstancedMesh && seen.has(o.geometry)) continue;
    seen.add(o.geometry);
    const bytes = weight(o);
    // Keep an oversized mesh on its own frame. Small meshes can travel together.
    if (mobile && batch.length && (n + bytes > 768 * 1024 || batch.length >= 32)) {
      draw(renderer,batch); batch = []; n = 0; yield 1;
    }
    batch.push(o); n += bytes;
    if (n > PIECE || batch.length > 60) { draw(renderer,batch); batch = []; n = 0; yield 1; }
  }
  if (batch.length) { draw(renderer,batch); yield 1; }
  // Shaders are made beside the ride, where the browser can. A street does not wait longer than this for them.
  if (shaders) { let left = 0; for (const o of unmade(root)) { left++; shaders(o).then(() => { left--; }); yield 1; } for (const end = performance.now()+3000; left && performance.now()<end;) yield 1; }
}

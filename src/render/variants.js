/* One material often draws single things, many copies, and copies with colors of their own. three.js keeps what it knows of a material
   for only one of these at a time, and worked all of it out again at every change from one to another: some ninety times a picture in a
   street. So what it knew is put aside for each kind and handed back. three.js checks every part of it before use, as it always does,
   and what no longer fits is worked out anew. (The idea of sparing three.js work between draws is High Pass's, highpass.alexmichael.net.) */
const kind = o => (o.isInstancedMesh ? o.instanceColor ? 2 : 1 : 0) + (o.isSkinnedMesh ? 3 : 0) + (o.isBatchedMesh ? 6 : 0);

export function keepVariants(renderer) {
  const { properties } = renderer, draw = renderer.renderBufferDirect, known = new WeakMap();
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    const now = properties.get(material), k = kind(object);
    let m = known.get(now);
    if (!m) known.set(now, m = { kind: k, kept: [] });
    else if (m.kind !== k) {
      if (now.__version === material.version) m.kept[m.kind] = { ...now };
      const was = m.kept[k];
      if (was && was.__version === material.version) Object.assign(now, was);
      m.kind = k;
    }
    return draw.call(this, camera, scene, geometry, material, object, group);
  };
}

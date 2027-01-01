/* Tells every corner of a modern car's lamps where in the lamp it lies, so that carFinish.js can draw what is behind the glass. The older
   models that tools/assets/models/polish.mjs has been over bring this along. */

/** Lamps that a model wears as something else: [what its corners are made of (mt), 4 white or 5 red, least |x|, y and z, most |x|, y and z]. */
const PANE = [0, 10, 0, 0], BLANK = [0, 0, 0, 0];
const HIDDEN = {
  coupe: [[PANE, 4, [.38, .62, -2.4], [.92, .84, -1.7]], [PANE, 5, [.25, .83, 1.75], [.9, 1, 2.3]]],
  estate: [[PANE, 4, [.35, .55, -2.1], [.7, .77, -1.7]]],
  alto: [[PANE, 5, [.5, .55, 1.7], [.82, .95, 2]]],
  tesla: [[BLANK, 4, [.38, .8, -1.7], [.6, 1.03, -1.65]], [BLANK, 5, [.3, .45, 1.68], [.8, .68, 1.75]]],
};
const MODERN = new Set(['coupe', 'estate', 'alto', 'tesla', 'sedan', 'city', 'saloon', 'wagon', 'mpv', 'q3', 'van', 'highVan', 'cityBus', 'bendy']);
const AMBER = 38; // roughness of the indicator our own models have at the outer end of their headlights
const among = (v, lo, hi) => v.every((x, i) => x >= lo[i] && x <= hi[i]);

/** The lamp a corner belongs to, or 0. p is its place with |x|, m what it is made of. */
function lampOf(name, p, m, color) {
  if (m[3] === 1 || m[3] === 2) return m[3] + 3;
  if (p[2] < 0 && m[1] === AMBER && !m[0] && !m[2] && !m[3] && color[0] > 3 * color[2]) return 4;
  for (const [made, lamp, lo, hi] of HIDDEN[name] ?? []) if (made.every((v, i) => v === m[i]) && among(p, lo, hi)) return lamp;
  return 0;
}
const overlap = (a, b) => a.lamp === b.lamp && a.front === b.front && [0, 1].every(d => a.lo[d] <= b.hi[d] + .004 && b.lo[d] <= a.hi[d] + .004);
function unite(a, b) {
  for (let d = 0; d < 3; d++) { a.lo[d] = Math.min(a.lo[d], b.lo[d]); a.hi[d] = Math.max(a.hi[d], b.hi[d]); }
  a.corners.push(...b.corners);
}
/** Pieces that touch or overlap are one lamp. */
function gather(pieces) {
  const lamps = [];
  for (let one of pieces) {
    for (let i = lamps.length - 1; i >= 0; i--) if (overlap(one, lamps[i])) { unite(one, lamps[i]); lamps.splice(i, 1); i = lamps.length; }
    lamps.push(one);
  }
  return lamps;
}
/** Writes [across, up, width by height / 8] in place of the color, the width 0 for a round lamp, as polish.mjs does. */
function write(g, b, spot) {
  const { color, mt } = g.attributes, w = b.hi[0] - b.lo[0], h = b.hi[1] - b.lo[1] || 1, ring = w < .3 && w / h > .75 && w / h < 1.3 && b.hi[2] - b.lo[2] < .08;
  const across = p => ring ? p[0] : p[0] + .8 * (b.hi[2] - Math.abs(p[2])); // a lamp that runs round the corner goes on along the side
  let lo = 9, hi = -9; for (const k of b.corners) { const v = across(spot(k)); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const wide = ring ? 0 : Math.max(.13, Math.min(1, (hi - lo) / h / 8));
  for (const k of b.corners) {
    const p = spot(k); color.setXYZ(k, (across(p) - lo) / (hi - lo || 1), (p[1] - b.lo[1]) / h, wide);
    mt.array.set([0, b.lamp === 4 ? 24 : 34, 0, b.lamp], k * 4);
  }
}
/** Finds the lamps of one shape of a model and marks them. */
export function placeLamps(g, name) {
  if (!MODERN.has(name) || !g.index) return g;
  const { position, color, mt } = g.attributes, spot = i => [Math.abs(position.getX(i)), position.getY(i), position.getZ(i)], lamps = new Uint8Array(position.count);
  let any = false;
  for (let i = 0; i < position.count; i++) any = !!(lamps[i] = lampOf(name, spot(i), mt.array.subarray(i * 4, i * 4 + 4), [color.getX(i), color.getY(i), color.getZ(i)])) || any;
  if (!any) return g;
  const seen = new Set(), pieces = [], ix = g.index.array;
  for (let t = 0; t < ix.length; t += 3) {
    const lamp = lamps[ix[t]]; if (!lamp) continue;
    const one = { lamp, front: position.getZ(ix[t]) < 0, lo: [9, 9, 9], hi: [-9, -9, -9], corners: [] };
    for (let j = 0; j < 3; j++) {
      const k = ix[t + j], p = spot(k); p[2] = Math.abs(p[2]);
      p.forEach((v, d) => { one.lo[d] = Math.min(one.lo[d], v); one.hi[d] = Math.max(one.hi[d], v); });
      if (!seen.has(k)) { seen.add(k); one.corners.push(k); }
    }
    pieces.push(one);
  }
  for (const b of gather(pieces)) if (b.corners.length) write(g, b, spot);
  return g;
}

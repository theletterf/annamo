import { canvas } from '../shared/util.js';
import { bytes } from '../shared/packed.js';
/* Running clothes: vest, shorts, shoes and a race number, painted on the pictures of two bodies of the crowd. What a spot of the picture
   shows is known from where on the body it lies, so nothing has to be drawn by hand. */

/** What each wears: vest, shorts, shoes, the number, and how dark skin and hair are (red, green, blue). */
export const KITS = [
  { vest: [232, 62, 92], shorts: [28, 32, 46], shoes: [250, 214, 40], number: 2718, tone: [1, 1, 1] },
  { vest: [40, 120, 214], shorts: [24, 26, 32], shoes: [240, 96, 40], number: 1047, tone: [.62, .52, .46] },
  { vest: [250, 206, 46], shorts: [38, 52, 104], shoes: [70, 200, 220], number: 8112, tone: [.9, .84, .78] },
  { vest: [70, 176, 104], shorts: [30, 30, 34], shoes: [236, 236, 238], number: 5390, tone: [.44, .35, .3] },
  { vest: [238, 238, 240], shorts: [186, 40, 48], shoes: [40, 44, 58], number: 3666, tone: [.8, .7, .62] }
];
/** The player's own: nobody else wears violet, to find oneself from above. */
export const MINE = { vest: [142, 68, 214], shorts: [30, 28, 42], shoes: [255, 138, 32], number: 2026, tone: [1, 1, 1] };
const TORSO = new Set([0, 1, 2, 3, 6, 14]), LEGS = new Set([10, 11, 18, 19]), FEET = new Set([12, 13, 20, 21]), HEAD = new Set([4, 5]);
const SOCK = [240, 240, 240], SOLE = [236, 236, 232];
const BIB = { wide: .2, high: .15, w: 160, h: 120 };

/** The race number as pixels. */
function bib({ number, vest }) {
  const c = canvas(BIB.w, BIB.h), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, BIB.w, BIB.h);
  x.fillStyle = `rgb(${number === 3666 ? [186, 40, 48] : vest})`; x.fillRect(0, 0, BIB.w, 24);
  x.fillStyle = '#14161c'; x.font = '800 66px Jost, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(number, BIB.w / 2, 74, BIB.w - 14);
  return x.getImageData(0, 0, BIB.w, BIB.h).data;
}
/** What the woman's body wears at a spot: she comes in a swimsuit, so all of it is painted. */
function hers(x, y, z, bone, hip) {
  if (FEET.has(bone)) return y > .1 ? 'sock' : y < .022 ? 'sole' : 'shoes';
  if (LEGS.has(bone) && y < .17) return 'sock';
  if (y < hip - .2 || HEAD.has(bone)) return 'skin';
  if (y < hip + .1) return TORSO.has(bone) || LEGS.has(bone) ? 'shorts' : 'skin';
  return top(Math.abs(x), y, z, TORSO.has(bone)) ? 'vest' : 'skin';
}
/** Whether her vest covers a spot above the shorts, `side` metres from the middle. */
function top(side, y, z, torso) {
  if (!torso && side > .125) return false;
  if (y < 1.27) return true;
  if (side > .135) return false;
  return y < (z < .05 ? 1.32 : 1.35) || (side > .05 && side < .118);
}
/** The man comes in a blue vest, white shorts and running shoes: they only change colour. */
function his(x, y, z, bone, hip, [r, g, b]) {
  if (HEAD.has(bone)) return 'skin';
  if (FEET.has(bone)) return y < .022 ? 'sole' : 'shoes';
  if (b > r * 1.25 && b > 28 && y > hip - .1) return 'vest';
  if (y < hip + .14 && y > hip - .45 && r - b < 26) return 'shorts';
  return LEGS.has(bone) && y < .2 && r - b < 26 ? 'sock' : 'skin';
}
/** Runs over every pixel that the body uses, and says where on it that is. */
function* spots(body, W, H) {
  const l = body.lods[0], p = bytes(l.p, Int16Array), uv = bytes(l.u, Uint16Array), ix = bytes(l.i, Uint16Array), b = bytes(l.b, Uint8Array), a = bytes(l.a, Uint8Array);
  const bone = i => { let best = 0; for (let k = 1; k < 4; k++) if (a[i * 4 + k] > a[i * 4 + best]) best = k; return b[i * 4 + best]; };
  const far = (u, v, n) => Math.hypot(...Array.from({ length: n }, (_, d) => u(d) - v(d)));
  for (let t = 0; t < ix.length; t += 3) {
    const [i, j, k] = [ix[t], ix[t + 1], ix[t + 2]];
    // A sliver that joins two patches runs across half the picture, over other parts.
    if ([[i, j], [j, k], [k, i]].some(([m, n]) => far(d => uv[m * 2 + d] / 65535, d => uv[n * 2 + d] / 65535, 2) > .06 + 2 * far(d => p[m * 3 + d] / 12000, d => p[n * 3 + d] / 12000, 3))) continue;
    const X = [i, j, k].map(v => uv[v * 2] / 65535 * W), Y = [i, j, k].map(v => uv[v * 2 + 1] / 65535 * H);
    const area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
    if (Math.abs(area) < 1e-6) continue;
    const from = v => Math.max(0, Math.floor(Math.min(...v))), to = (v, m) => Math.min(m - 1, Math.ceil(Math.max(...v)));
    for (let y = from(Y); y <= to(Y, H); y++) for (let x = from(X); x <= to(X, W); x++) {
      const u = ((X[1] - x - .5) * (Y[2] - y - .5) - (X[2] - x - .5) * (Y[1] - y - .5)) / area, v = ((X[2] - x - .5) * (Y[0] - y - .5) - (X[0] - x - .5) * (Y[2] - y - .5)) / area, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      const at = n => (p[i * 3 + n] * u + p[j * 3 + n] * v + p[k * 3 + n] * w) / 12000;
      yield { at: (y * W + x) * 4, x: at(0), y: at(1), z: at(2), bone: bone(u > v ? u > w ? i : k : v > w ? j : k) };
    }
  }
}
/** Pixels just outside a patch take the colour of its edge, or the seams would show from afar: pairs of [to, from]. */
function hem(parts, W, H, wide) {
  const done = new Uint8Array(W * H), pairs = [];
  let edge = [];
  for (const { at } of parts) { if (!done[at / 4]) edge.push([at / 4, at / 4]); done[at / 4] = 1; }
  for (let n = 0; n < wide; n++) {
    const next = [];
    for (const [i, from] of edge) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i % W + dx, y = Math.floor(i / W) + dy, j = y * W + x;
      if (x < 0 || y < 0 || x >= W || y >= H || done[j]) continue;
      done[j] = 1; next.push([j, from]); pairs.push([j * 4, from * 4]);
    }
    edge = next;
  }
  return pairs;
}
/** The folds and shadows of the old picture, which stay. On skin, and on her own pink, they are faint. */
const DARK = { vest: 210, shorts: 560 };
function light([r, g, b], part, woman) {
  if (woman) return part === 'vest' || part === 'shorts' ? .94 : 1;
  return Math.min(1.12, .72 + (r + g + b) / 3 / (DARK[part] ?? 420));
}
/** The colour of the race number at a spot of the vest, or null beside it. */
function printed(number, { x, y, z }, chest) {
  const u = .5 + x / BIB.wide * (z < .02 ? -1 : 1), v = .5 - (y - chest) / BIB.high;
  if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return null;
  const n = ((v * BIB.h | 0) * BIB.w + (u * BIB.w | 0)) * 4;
  return number.subarray(n, n + 3);
}
/** Dresses one body: a function that paints it in a kit, W by H pixels. `tile` is its picture. */
export function tailor(body, tile, W, H) {
  const c = canvas(W, H), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(tile, 0, 0, W, H);
  const plain = ctx.getImageData(0, 0, W, H), hip = body.joints[0][1], woman = body.name.includes('Female'), wears = woman ? hers : his;
  const parts = [...spots(body, W, H)].map(s => ({ ...s, part: wears(s.x, s.y, s.z, s.bone, hip, plain.data.subarray(s.at, s.at + 3)) }));
  const seams = hem(parts, W, H, Math.round(W / 96)), chest = woman ? 1.13 : 1.2;
  return kit => {
    const out = new ImageData(new Uint8ClampedArray(plain.data), W, H), o = out.data, number = bib(kit);
    const colors = { vest: kit.vest, shorts: kit.shorts, shoes: kit.shoes, sock: SOCK, sole: SOLE };
    for (const spot of parts) {
      const { at, part } = spot, old = plain.data.subarray(at, at + 3), color = colors[part];
      if (!color) { for (let k = 0; k < 3; k++) o[at + k] = old[k] * kit.tone[k]; continue; }
      const ink = (part === 'vest' && printed(number, spot, chest)) || color, bright = light(old, part, woman);
      for (let k = 0; k < 3; k++) o[at + k] = ink[k] * bright;
    }
    for (const [to, from] of seams) for (let k = 0; k < 3; k++) o[to + k] = o[from + k];
    ctx.putImageData(out, 0, 0);
    return c;
  };
}
/** Shoes for bare feet: a finger's breadth all round. */
export function shoes(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, b = geometry.attributes.skinIndex, a = geometry.attributes.skinWeight;
  for (let i = 0; i < p.count; i++) {
    let share = 0;
    for (let k = 0; k < 4; k++) if (FEET.has(b.getComponent(i, k))) share += a.getComponent(i, k);
    if (share < .3) continue;
    const y = p.getY(i), out = .011 * Math.min(1, share);
    p.setXYZ(i, p.getX(i) + n.getX(i) * out, Math.max(0, y + n.getY(i) * out * .6), p.getZ(i) + n.getZ(i) * out);
  }
}

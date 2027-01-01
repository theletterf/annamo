import { noise } from '../shared/hash.js';
import { land } from '../shared/land.js';
import { unroll } from '../shared/steps.js';
/* Where woodland may grow: the arithmetic of src/nature/forest.js, without any drawing. */
export const TILE = 400, CELL = 8, N = TILE / CELL, FAR_STEP = 80, FAR_SINK = .35;
export const OPEN = 0, WOOD = 1, SCRUB = 2;
const GREEN = new Set(['park', 'garden', 'grass', 'flowerbed', 'forest', 'meadow', 'scrub', 'cemetery', 'grave_yard']);
/** A tile of forest.json: two bits a cell, row by row. */
export function decode(text) {
  const b = atob(text), out = new Uint8Array(N * N);
  for (let i = 0; i < out.length; i++) out[i] = b.charCodeAt(i >> 2) >> (i & 3) * 2 & 3;
  return out;
}
/** The trees of a tile: [x, z (from its corner), kind (0 holm oak, 1 pine, 2 scrub), size, two more numbers from 0 to 1]. Always the same. */
export function spots(cells, ti, tj) {
  const out = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = cells[j * N + i]; if (!c) continue;
    const a = ti * N + i, b = tj * N + j;
    if (c === SCRUB && noise(a, b, 3) > .4) continue;
    const x = (i + .5) * CELL + (noise(a, b, 1) - .5) * 3, z = (j + .5) * CELL + (noise(a, b, 2) - .5) * 3;
    // pines and oaks stand in stands of their own, some 60 m across, with strays
    const pine = noise(Math.floor((a + 2 * noise(a, b, 4)) / 8), Math.floor((b + 2 * noise(a, b, 5)) / 8), 6) < .5 !== noise(a, b, 7) < .12;
    out.push([x, z, c === SCRUB ? 2 : +pine, .8 + .45 * noise(a, b, 8), noise(a, b, 9), noise(a, b, 10)]);
  }
  return out;
}
/** A raster of 2 m over one tile, or of `d` metres. */
export function raster(d = 2, m = new Uint8Array((TILE / d) ** 2)) {
  const S = TILE / d;
  const set = (i, j) => { if (i >= 0 && j >= 0 && i < S && j < S) m[j * S + i] = 1; };
  return {
    m,
    at: (x, z) => x >= 0 && z >= 0 && x < TILE && z < TILE && m[Math.floor(z / d) * S + Math.floor(x / d)] === 1,
    /** All within r of the line from a to b. */
    line(ax, az, bx, bz, r) {
      const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
      for (let j = Math.max(0, Math.floor((Math.min(az, bz) - r) / d)); j <= Math.min(S - 1, Math.floor((Math.max(az, bz) + r) / d)); j++)
        for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - r) / d)); i <= Math.min(S - 1, Math.floor((Math.max(ax, bx) + r) / d)); i++) {
          const x = (i + .5) * d - ax, z = (j + .5) * d - az, t = l ? Math.min(1, Math.max(0, (x * dx + z * dz) / l)) : 0;
          if ((x - t * dx) ** 2 + (z - t * dz) ** 2 < r * r) set(i, j);
        }
    },
    /** A polygon of flat rings, its holes left out. */
    area(rings) {
      // only the rows it reaches: a tile has a thousand houses, and most are a few rows high
      let lo = Infinity, hi = -Infinity;
      for (const r of rings) for (let k = 1; k < r.length; k += 2) { lo = Math.min(lo, r[k]); hi = Math.max(hi, r[k]); }
      for (let j = Math.max(0, Math.floor(lo / d)), end = Math.min(S - 1, Math.ceil(hi / d)); j <= end; j++) {
        const z = (j + .5) * d, xs = [];
        for (const r of rings) for (let k = 0, p = r.length - 2; k < r.length; p = k, k += 2)
          if ((r[k + 1] > z) !== (r[p + 1] > z)) xs.push(r[k] + (z - r[k + 1]) / (r[p + 1] - r[k + 1]) * (r[p] - r[k]));
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil(xs[k] / d - .5)); i <= Math.min(S - 1, Math.floor(xs[k + 1] / d - .5)); i++) set(i, j);
      }
    }
  };
}
/** Roadway, houses, water and green of a tile as rasters, all from its corner. The slow part of ground(), which a worker can do. */
export function landUse({ edges = [], units = [], pond = [], green = [], slabs, floor: city }) {
  const no = raster(), close = raster(), veg = raster(), inside = city && raster();
  for (const p of city ?? []) inside.area(p);
  for (const e of edges) { const w = e[3], p = e[5]; for (let i = 2; i < p.length; i += 2) { no.line(p[i - 2], p[i - 1], p[i], p[i + 1], w / 2 + 2.5); close.line(p[i - 2], p[i - 1], p[i], p[i + 1], w / 2 + 8); } }
  for (const u of units) { const r = u.rings; no.area(r); close.area(r); for (const q of r) for (let i = 0, p = q.length - 2; i < q.length; p = i, i += 2) { no.line(q[p], q[p + 1], q[i], q[i + 1], 3); close.line(q[p], q[p + 1], q[i], q[i + 1], 6); } }
  for (const [p] of pond) no.area(p);
  for (const [c, p] of green) if (GREEN.has(c)) veg.area(p); else no.area(p); // courts, sand, playgrounds
  for (const p of slabs ?? []) no.area(p);
  return { no: no.m, close: close.m, veg: veg.m, inside: inside?.m };
}
/** What a built tile says about its ground, all from its corner. `paved(x, z)` is the raised ground: all that is not roadway.
    Gives back where a trunk may stand and where bare paving wants a forest floor under it. `use` is landUse(W), if it is at hand. */
export function ground(W, paved, free = () => true, use = landUse(W)) {
  const { trees = [] } = W, no = raster(2, use.no), close = raster(2, use.close), veg = raster(2, use.veg), inside = use.inside && raster(2, use.inside);
  // Keep new trunks clear of surveyed trees while letting grass grow underneath.
  const trunks = raster();
  for (const [x, z] of trees) trunks.line(x, z, x, z, 4); // the city's own trees stand as they were surveyed
  // Raised ground is pavement beside a street and in front of a house; far from both it is the inside of a block, here a wooded one.
  // Past the city line the tile shows open land under its photograph: no roadway, whatever the mask says.
  const beyond = (x, z) => !!inside && !inside.at(x, z) && !paved(x, z);
  const tree = (x, z) => (beyond(x, z) || paved(x, z) && (veg.at(x, z) || !close.at(x, z))) && !no.at(x, z) && !trunks.at(x, z) && free(x, z);
  const floor = (x, z) => paved(x, z) && !no.at(x, z) && !close.at(x, z) && !veg.at(x, z);
  return { tree, floor, beyond };
}

/** The tree survey leaves open ground around paths and in clearings.
 * Fill gaps in dense woodland and larger openings surrounded by woods.
 * Include the adjoining tiles so the cover continues across tile seams. */
function groundCover(cells, tileAt) {
  const radius = 20, stride = N + 2 * radius + 1;
  const sum = new Uint16Array(stride * stride);
  for (let z = -radius; z < N + radius; z++) {
    let count = 0;
    for (let x = -radius; x < N + radius; x++) {
      const tile = tileAt(Math.floor(x / N), Math.floor(z / N));
      if (tile?.[((z + N) % N) * N + (x + N) % N]) count++;
      const k = (z + radius + 1) * stride + x + radius + 1;
      sum[k] = sum[k - stride] + count;
    }
  }
  const cover = cells?.slice() ?? new Uint8Array(N * N);
  const count = (i, j, side) => {
    const a = j * stride + i, b = a + side * stride;
    return sum[b + side] - sum[b] - sum[a + side] + sum[a];
  };
  const nearby = radius - 5, woodedQuarter = radius * radius / 3;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (cover[j * N + i]) continue;
    if (count(i + nearby, j + nearby, 11) > 60) {
      cover[j * N + i] = WOOD;
      continue;
    }
    const quarters = Number(count(i, j, radius) > woodedQuarter) +
      Number(count(i + radius + 1, j, radius) > woodedQuarter) +
      Number(count(i, j + radius + 1, radius) > woodedQuarter) +
      Number(count(i + radius + 1, j + radius + 1, radius) > woodedQuarter);
    if (quarters >= 3) cover[j * N + i] = WOOD;
  }
  return cover;
}

/** Clip the grass to the street and land-use masks, keeping the tree grid intact. */
export function forestStrips(cells, floor, neighbour = () => null) {
  const tiles = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++)
    tiles.push(i || j ? neighbour(i, j) : cells);
  if (!tiles.some(Boolean)) return [];
  const cover = groundCover(cells, (i, j) => tiles[4 + i + 3 * j]);
  const rings = [], strips = new Map(), step = CELL / 2;
  for (let z = 0; z < TILE; z += step) {
    const row = Math.floor(z / CELL) * N;
    let from = -1;
    for (let x = 0; x <= TILE; x += step) {
      // Sample the outside pavement pixels so diagonal paths stay clear.
      const right = x + step - .1, bottom = z + step - .1;
      const on = x < TILE && cover[row + Math.floor(x / CELL)] &&
        floor(x, z) && floor(right, z) && floor(x, bottom) && floor(right, bottom) &&
        floor(x + step / 2, z + step / 2);
      if (on && from < 0) from = x;
      if (!on && from >= 0) {
        // Merge identical runs on successive rows before draping the grass.
        const key = from * (TILE + 1) + x, last = strips.get(key);
        if (last && last[3] === z) last[3] = last[5] = z + step;
        else {
          // Drape.convex preserves winding. In XZ the front must face up.
          const ring = [from, z, from, z + step, x, z + step, x, z];
          rings.push(ring);
          strips.set(key, ring);
        }
        from = -1;
      }
    }
  }
  return rings;
}

const slope = (p, e, s, t, a, b) => a >= b ? p + a * (e - p) + b * (t - e) : p + b * (s - p) + a * (t - s);
/** The height of the country past the city's squares. */
export function countryside(B) {
  const h = B && unroll(B.d, B.n, B.m, Int16Array);
  return (x, z) => {
    const u = Math.min(B.n - 1.001, Math.max(0, (x - B.x0) / B.s)), v = Math.min(B.m - 1.001, Math.max(0, (z - B.z0) / B.s)), i = u | 0, j = v | 0, k = j * B.n + i;
    return slope(h[k], h[k + 1], h[k + B.n], h[k + B.n + 1], u - i, v - j);
  };
}
/** The height of the ground that src/buildings/far.js draws, which is coarser than H(): under a tile of the city a grid of 80 m, past them city.beyond. */
export function farGround(city, H) {
  const has = new Set(city.tiles.map(t => t.join())), past = land.past ?? countryside(city.beyond);
  return (x, z) => {
    if (has.has(Math.floor(x / TILE) + ',' + Math.floor(z / TILE))) {
      const i = Math.floor(x / FAR_STEP), j = Math.floor(z / FAR_STEP), X = i * FAR_STEP, Z = j * FAR_STEP, s = FAR_STEP;
      return slope(H(X, Z), H(X + s, Z), H(X, Z + s), H(X + s, Z + s), x / s - i, z / s - j) - FAR_SINK;
    }
    return past(x, z);
  };
}

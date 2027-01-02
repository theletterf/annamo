/* Mends the bodies of cars that convert.mjs has thinned out: node polish.mjs FROMDIR TODIR [names]
   Thinning leaves torn seams between panels, dents in the shading and arches made of a few corners. Here the seams are drawn together,
   the edges rounded and the shading evened out. Wheels stay as they are. */
import fs from 'fs';
import { FIXES } from './fixes.mjs';

const read = (s, T) => new T(Uint8Array.from(Buffer.from(s, 'base64')).buffer);
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), unit = a => { const l = len(a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Corners as lists one can work with: `at` is the place a corner shares with others. */
export function open(q, fine = 4000) {
  const p = read(q.p, Int16Array), v = read(q.v, fine > 4000 ? Int16Array : Int8Array), c = read(q.c, Uint8Array), m = read(q.m, Uint8Array), i = read(q.i, q.n < 65536 ? Uint16Array : Uint32Array);
  const spots = [], known = new Map(), corners = [];
  for (let k = 0; k < q.n; k++) {
    const s = [0, 1, 2].map(d => p[k * 3 + d]), id = s.map(x => Math.round(x / fine * 1000)).join();
    if (!known.has(id)) { known.set(id, spots.length); spots.push(s.map(x => x / fine)); }
    corners.push({ at: known.get(id), n: unit([0, 1, 2].map(d => v[k * 4 + d])), c: [...c.slice(k * 4, k * 4 + 3)], m: [...m.slice(k * 4, k * 4 + 4)] });
  }
  const tris = []; for (let t = 0; t < i.length; t += 3) { const q = [i[t], i[t + 1], i[t + 2]], w = q.map(k => corners[k].at); if (w[0] !== w[1] && w[1] !== w[2] && w[2] !== w[0]) tris.push(q); }
  return { spots, corners, tris };
}
export function close({ spots, corners, tris }, fine = 4000) {
  const p = [], v = [], c = [], m = [], ix = [], known = new Map();
  for (const t of tris) for (const k of t) {
    const q = corners[k], one = [...spots[q.at].map(x => Math.round(x * fine)), ...unit(q.n).map(x => Math.round(x * 127)), ...q.c, ...q.m], id = one.join();
    if (!known.has(id)) { known.set(id, known.size); p.push(...one.slice(0, 3)); v.push(...one.slice(3, 6), 0); c.push(...one.slice(6, 9), 0); m.push(...one.slice(9)); }
    ix.push(known.get(id));
  }
  return { n: known.size, t: ix.length / 3, p: b64(new Int16Array(p)), v: b64(new Int8Array(v)), c: b64(new Uint8Array(c)), m: b64(new Uint8Array(m)), i: b64(new Uint16Array(ix)) };
}
export const kind = m => m[3] ? 'lamp' : m[0] > 128 ? 'paint' : Math.abs(m[1] - 10) < 1 && !m[2] ? 'glass' : 'trim';

/** Middle of each wheel [z, y, radius], told by the lowest dark pieces. */
function wheels(g) {
  const low = [[], []]; for (const s of g.spots) if (s[1] < .02 && Math.abs(s[0]) > .5) low[s[2] < 0 ? 0 : 1].push(s[2]);
  return low.map(l => { const z = (Math.min(...l) + Math.max(...l)) / 2; let r = 0; for (const t of g.tris) { const k = g.corners[t[0]]; if (kind(k.m) !== 'trim' || k.c[0] > 60) continue; const s = g.spots[k.at]; if (Math.abs(s[2] - z) < .02 && s[1] > .5 && s[1] < .75) r = Math.max(r, s[1]); } return [z, (r || .64) / 2, (r || .64) / 2]; });
}
const rolls = (g, W) => { const on = s => Math.abs(s[0]) > .45 && W.some(([z, y, r]) => Math.hypot(s[2] - z, s[1] - y) < r + .012); return g.tris.map(t => t.every(k => on(g.spots[g.corners[k].at])) && kind(g.corners[t[0]].m) !== 'paint'); };

function pieces(g, skip) {
  const up = g.spots.map((_, i) => i), find = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  g.tris.forEach((t, i) => { if (skip[i]) return; const w = t.map(k => g.corners[k].at); up[find(w[0])] = find(w[1]); up[find(w[1])] = find(w[2]); });
  return find;
}
/** Edges that only one triangle has: [from, to, triangle, its corner]. */
function rims(g, skip) {
  const seen = new Map(); g.tris.forEach((t, i) => { if (skip[i]) return; for (let k = 0; k < 3; k++) { const a = g.corners[t[k]].at, b = g.corners[t[(k + 1) % 3]].at, id = a < b ? a + '_' + b : b + '_' + a; seen.set(id, seen.has(id) ? null : [a, b, i, k]); } });
  return [...seen.values()].filter(Boolean);
}
const nearest = (p, a, b) => { const d = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1))); return [mix(a, b, t), t]; };
class Grid { constructor(s) { this.s = s; this.m = new Map(); } key(p) { return p.map(v => Math.floor(v / this.s)); }
  put(lo, hi, x) { const a = this.key(lo), b = this.key(hi); for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) { const q = i + ',' + j + ',' + k; this.m.has(q) ? this.m.get(q).push(x) : this.m.set(q, [x]); } }
  near(p) { return this.m.get(this.key(p).join()) ?? []; } }
function edges(g, list, reach) { const m = new Grid(.05); for (const e of list) { const a = g.spots[e[0]], b = g.spots[e[1]]; m.put(a.map((v, i) => Math.min(v, b[i]) - reach), a.map((v, i) => Math.max(v, b[i]) + reach), e); } return m; }

/** Cuts triangle edges at given spots: cuts is a map from triangle to [corner, spot, share]. */
function split(g, cuts, skip) {
  const out = [], sk = []; g.tris.forEach((t, i) => {
    const mine = cuts.get(i); if (!mine) { out.push(t); sk.push(skip[i]); return; }
    // round the outline, new corners between the old ones, then cut ears off with the best shape
    const ring = []; for (let k = 0; k < 3; k++) { ring.push(t[k]); const a = g.corners[t[k]], b = g.corners[t[(k + 1) % 3]]; for (const [, at, s] of mine.filter(c => c[0] === k).sort((x, y) => x[2] - y[2])) { g.corners.push({ at, n: unit(mix(a.n, b.n, s)), c: mix(a.c, b.c, s).map(Math.round), m: [...a.m] }); ring.push(g.corners.length - 1); } }
    const P = k => g.spots[g.corners[k].at], N = cross(sub(P(t[1]), P(t[0])), sub(P(t[2]), P(t[0])));
    while (ring.length > 3) { let best = -9, w = 0; for (let k = 0; k < ring.length; k++) { const a = P(ring[(k + ring.length - 1) % ring.length]), b = P(ring[k]), c = P(ring[(k + 1) % ring.length]), n = cross(sub(b, a), sub(c, a)), s = Math.sign(dot(n, N)) * len(n) / (dot(sub(a, b), sub(a, b)) + dot(sub(c, b), sub(c, b)) + dot(sub(a, c), sub(a, c))); if (s > best) { best = s; w = k; } } out.push([ring[(w + ring.length - 1) % ring.length], ring[w], ring[(w + 1) % ring.length]]); sk.push(skip[i]); ring.splice(w, 1); }
    out.push(ring); sk.push(skip[i]);
  });
  g.tris = out; return sk;
}
/** Long rims get the corners of the rim across the gap, then both sides meet in the middle. */
function seams(g, skip, reach) {
  let find = pieces(g, skip), R = rims(g, skip), M = edges(g, R, reach); const cuts = new Map(), ends = new Set(R.flatMap(e => [e[0], e[1]]));
  for (const p of ends) { const P = g.spots[p], done = new Set(); for (const e of M.near(P)) { if (find(e[0]) === find(p) || done.has(e)) continue; done.add(e); const a = g.spots[e[0]], b = g.spots[e[1]], [q, s] = nearest(P, a, b), l = len(sub(a, b)); if (len(sub(P, q)) > reach || s * l < .012 || (1 - s) * l < .012) continue; const c = cuts.get(e[2]) ?? cuts.set(e[2], []).get(e[2]); if (c.some(o => o[0] === e[3] && Math.abs(o[2] - s) * l < .012)) continue; g.spots.push(q); c.push([e[3], g.spots.length - 1, s]); } }
  skip = split(g, cuts, skip);
  for (let round = 0; round < 6; round++) {
    find = pieces(g, skip); R = rims(g, skip); M = edges(g, R, reach); const go = new Map();
    for (const p of new Set(R.flatMap(e => [e[0], e[1]]))) { const P = g.spots[p]; let best = reach, to = null; for (const e of M.near(P)) { if (find(e[0]) === find(p)) continue; const [q] = nearest(P, g.spots[e[0]], g.spots[e[1]]), d = len(sub(P, q)); if (d < best) { best = d; to = q; } } if (to) go.set(p, mix(P, to, .5)); }
    for (const [p, q] of go) g.spots[p] = q;
  }
  return skip;
}
/** Rims that turn gently are rounder than their few corners: new corners on the curve through the old ones. */
function rounder(g, skip, W, shortest) {
  const arch = p => Math.abs(p[0]) > .55 && W.some(([z, y, r]) => { const d = Math.hypot(p[2] - z, p[1] - y); return d > r && d < r * 1.35 && p[1] > .12; });
  const R = rims(g, skip), next = new Map(); for (const e of R) for (const [a, b] of [[e[0], e[1]], [e[1], e[0]]]) next.has(a) ? next.get(a).push(b) : next.set(a, [b]);
  const cuts = new Map(), P = i => g.spots[i], beyond = (a, b) => { const l = next.get(a); if (l.length !== 2) return null; const o = l[0] === b ? l[1] : l[0], u = unit(sub(P(a), P(o))), v = unit(sub(P(b), P(a))); return dot(u, v) > (arch(P(a)) ? .5 : .8) ? v.map((x, i) => x + u[i]) : null; };
  for (const [a, b, t, k] of R) { const l = len(sub(P(a), P(b))); if (l < shortest) continue; const s = beyond(a, b), e = beyond(b, a); if (!s && !e) continue; const mid = mix(P(a), P(b), .5), d = unit(sub(P(b), P(a)));
    const A = s ? unit(s) : d, B = e ? unit(e).map(v => -v) : d; const bulge = A.map((v, i) => l / 8 * (v - B[i])), far = len(bulge); g.spots.push(mid.map((v, i) => v + bulge[i] * Math.min(1, .02 / (far || 1)))); cuts.set(t, [...cuts.get(t) ?? [], [k, g.spots.length - 1, .5]]); }
  return split(g, cuts, skip);
}
/** The inner side of a panel, now and then poking through after thinning: gone where the outer side is right behind it. */
function innerWalls(g, skip) {
  const M = new Grid(.12), P = g.tris.map(t => t.map(k => g.spots[g.corners[k].at])), N = g.tris.map(t => unit([0, 1, 2].map(d => t.reduce((s, k) => s + g.corners[k].n[d], 0)))), paint = g.tris.map((t, i) => !skip[i] && kind(g.corners[t[0]].m) === 'paint');
  P.forEach((q, i) => { if (paint[i]) M.put([0, 1, 2].map(d => Math.min(...q.map(p => p[d]))), [0, 1, 2].map(d => Math.max(...q.map(p => p[d]))), i); });
  return g.tris.map((_, i) => { if (!paint[i]) return true; const c = [0, 1, 2].map(d => (P[i][0][d] + P[i][1][d] + P[i][2][d]) / 3), n = N[i], out = Math.abs(n[0]) > .6 ? n[0] * Math.sign(c[0]) : Math.abs(n[1]) > .6 ? n[1] : n[2] * Math.sign(c[2]); if (out > -.6 || c[1] < .3 || Math.abs(c[0]) > .95) return true;
    for (const j of M.near(c)) { if (dot(N[j], n) > -.7) continue; const [A, B, C] = P[j], e = sub(B, A), f = sub(C, A), h = cross(n, f), a = dot(e, h); if (Math.abs(a) < 1e-9) continue; const s = sub(c, A), u = dot(s, h) / a, q = cross(s, e), v = dot(n, q) / a, t = dot(f, q) / a; if (u >= 0 && v >= 0 && u + v <= 1 && Math.abs(t) < .06) return false; } return true; });
}
/** Corners at dents left by thinning (a door handle pulls half a door inward) take the direction of the faces they belong to. */
function straighten(g, skip, hubs) {
  const sum = new Map(); g.tris.forEach((t, i) => { if (skip[i]) return; const [a, b, c] = t.map(k => g.spots[g.corners[k].at]), n = cross(sub(b, a), sub(c, a)); for (const k of t) { const s = sum.get(k) ?? sum.set(k, [0, 0, 0]).get(k); n.forEach((v, d) => s[d] += v); } });
  for (const [k, s] of sum) { const c = g.corners[k]; const cap = hubs && c.c[0] > 90 && kind(c.m) === 'trim' && Math.abs(c.n[0]) > .3; const roof = kind(c.m) === 'trim' && g.spots[c.at][1] > 1.25 && c.n[1] > .3; if (!cap && !roof && kind(c.m) !== 'paint' && kind(c.m) !== 'glass') continue; let n = unit(s); if (dot(n, c.n) < 0) n = n.map(v => -v); if (dot(n, c.n) < .985) c.n = unit(mix(c.n, n, .75)); }
}
/** A patch laid on the body: a polygon seen from `turn` (0 is ahead, + to the car's left side seen from it), cut into small squares and pressed on. */
function patch(g, skip, { poly, turn = 0, lift = .004, step = .05, m, c = [255, 255, 255], deep = 0, sides = [1, -1], even = false }) {
  const sure = kind(m) === 'paint' && !even ? g.corners.filter(k => kind(k.m) === 'paint') : [];
  const lean = (p, n) => { const s = n.map(v => v * .5); let w = 0; for (const k of sure) { const e = sub(g.spots[k.at], p), d = dot(e, e); if (d > .05 || dot(k.n, n) < .8) continue; const u = 1 / (d + .0004); w += u; k.n.forEach((v, i) => s[i] += v * u); } return w ? unit(s) : n; };
  for (const side of sides) {
    const D = [side * Math.sin(turn), 0, -Math.cos(turn)], U = [-D[2] * side, 0, D[0] * side], to = (a, y, d) => [U[0] * a + D[0] * d, y, U[2] * a + D[2] * d];
    const solid = g.tris.filter((t, i) => !skip[i]).map(t => t.map(k => g.spots[g.corners[k].at])), flat = solid.map(t => t.map(p => [p[0] * U[0] + p[2] * U[2], p[1], p[0] * D[0] + p[2] * D[2]]));
    const hit = (a, y) => { let best = -9; for (const [A, B, C] of flat) { const ar = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(ar) < 1e-9) continue; const u = ((a - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / ar, v = ((B[0] - A[0]) * (y - A[1]) - (a - A[0]) * (B[1] - A[1])) / ar; if (u < -.001 || v < -.001 || u + v > 1.001) continue; best = Math.max(best, A[2] + u * (B[2] - A[2]) + v * (C[2] - A[2])); } return best; };
    // Over a hole the edge around it counts.
    const depth = (a, y) => { for (let r = 0; r < .13; r += .02) { const l = (r ? [[r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]).map(([p, q]) => hit(a + p, y + q)).filter(v => v > 0); if (l.length) return Math.max(...l); } return 0; };
    const lo = [0, 1].map(d => Math.min(...poly.map(p => p[d]))), hi = [0, 1].map(d => Math.max(...poly.map(p => p[d]))), nx = Math.ceil((hi[0] - lo[0]) / step), ny = Math.ceil((hi[1] - lo[1]) / step), made = new Map();
    const at = ([a, y]) => { const id = a.toFixed(4) + ',' + y.toFixed(4); if (!made.has(id)) { const h = .012, d = typeof deep === 'function' ? deep(a, y) : depth(a, y) + lift; g.spots.push(to(a, y, d)); const d0 = (x, z) => typeof deep === 'function' ? deep(x, z) : depth(x, z), da = d0(a + h, y) - d0(a - h, y), dy = d0(a, y + h) - d0(a, y - h), ok = Math.abs(da) < .05 && Math.abs(dy) < .05, n = unit([D[0] - U[0] * (ok ? da / 2 / h : 0), ok ? -dy / 2 / h : 0, D[2] - U[2] * (ok ? da / 2 / h : 0)]); made.set(id, g.corners.length); g.corners.push({ at: g.spots.length - 1, n: lean(g.spots.at(-1), n), c: [...c], m: [...m], uv: m[3] && [(a - lo[0]) / (hi[0] - lo[0]), (y - lo[1]) / (hi[1] - lo[1])] }); } return made.get(id); };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const X = k => lo[0] + (hi[0] - lo[0]) * k / nx, Y = k => lo[1] + (hi[1] - lo[1]) * k / ny; let cell = [[X(i), Y(j)], [X(i + 1), Y(j)], [X(i + 1), Y(j + 1)], [X(i), Y(j + 1)]];
      // keep of the outline (convex, against the clock) what lies in this square
      let q = poly; for (let e = 0; e < 4; e++) { const A = cell[e], B = cell[(e + 1) % 4], inn = p => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]) >= -1e-9, o = []; q.forEach((p, k) => { const n = q[(k + 1) % q.length], a = inn(p), b = inn(n); if (a) o.push(p); if (a !== b) { const f = x => (B[0] - A[0]) * (x[1] - A[1]) - (B[1] - A[1]) * (x[0] - A[0]), s = f(p) / (f(p) - f(n)); o.push(mix(p, n, s)); } }); q = o; if (q.length < 3) break; }
      if (q.length < 3) continue; const ids = q.map(at).filter((v, k, l) => v !== l[(k + 1) % l.length]); for (let k = 1; k + 1 < ids.length; k++) { g.tris.push([ids[0], ids[k], ids[k + 1]]); skip.push(true); }
    }
  }
}
/** Lamps get their place within the lamp instead of a color, so that fleet.js can draw what is behind the glass: [across, up, width by height / 8]. */
function lamps(g) {
  const all = new Set(); g.tris.forEach(t => { if (kind(g.corners[t[0]].m) === 'lamp') all.add(t); });
  const find = pieces({ ...g, tris: [...all] }, []), boxes = new Map();
  for (const t of all) for (const k of t) { const c = g.corners[k], p = g.spots[c.at], id = c.m[3] + '/' + (p[2] < 0) + '/' + (p[0] < 0) + '/' + find(c.at), a = Math.abs(p[0]), b = boxes.get(id) ?? boxes.set(id, { l: c.m[3], f: p[2] < 0, lo: [9, 9, 9], hi: [-9, -9, -9], k: new Set() }).get(id), q = [a, p[1], Math.abs(p[2])]; q.forEach((v, d) => { b.lo[d] = Math.min(b.lo[d], v); b.hi[d] = Math.max(b.hi[d], v); }); b.k.add(k); }
  let list = [...boxes.values()];
  for (let again = true; again;) { again = false; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j]; if (a.l !== b.l || a.f !== b.f || [0, 1].some(d => a.lo[d] > b.hi[d] + .004 || b.lo[d] > a.hi[d] + .004)) continue; for (let d = 0; d < 3; d++) { a.lo[d] = Math.min(a.lo[d], b.lo[d]); a.hi[d] = Math.max(a.hi[d], b.hi[d]); } b.k.forEach(k => a.k.add(k)); list.splice(j--, 1); again = true; } }
  for (const b of list) { const along = p => Math.abs(p[0]) + .8 * (b.hi[2] - Math.abs(p[2])); let lo = 9, hi = -9; for (const k of b.k) { const v = along(g.spots[g.corners[k].at]); lo = Math.min(lo, v); hi = Math.max(hi, v); } const w = b.hi[0] - b.lo[0], h = b.hi[1] - b.lo[1], ring = w < .3 && w / h > .75 && w / h < 1.3; if (ring) { lo = b.lo[0]; hi = b.hi[0]; }
    for (const k of b.k) { const c = g.corners[k], p = g.spots[c.at]; c.uv = [((ring ? Math.abs(p[0]) : along(p)) - lo) / (hi - lo || 1), (p[1] - b.lo[1]) / (h || 1), ring ? 0 : Math.max(.13, Math.min(1, (hi - lo) / (h || 1) / 8))]; c.m = [0, c.m[3] === 1 ? 24 : 34, 0, c.m[3] + 3]; } }
  for (const c of g.corners) if (c.uv) c.c = [...c.uv, 0].slice(0, 3).map(v => Math.round(Math.max(0, Math.min(1, v)) * 255));
}
/** Even shading: corners of one kind lean toward neighbors that already point nearly the same way. */
function shade(g, skip, rounds) {
  const near = new Map(), here = new Map(), kinds = g.corners.map(c => kind(c.m)), used = new Set(); g.tris.forEach((t, i) => { if (!skip[i]) t.forEach(k => used.add(k)); });
  for (const k of used) { const id = g.corners[k].at; here.has(id) ? here.get(id).push(k) : here.set(id, [k]); }
  g.tris.forEach((t, i) => { if (skip[i]) return; for (let k = 0; k < 3; k++) { const a = t[k], l = near.get(a) ?? near.set(a, new Set()).get(a); l.add(t[(k + 1) % 3]); l.add(t[(k + 2) % 3]); } });
  for (let r = 0; r < rounds; r++) { const to = new Map();
    for (const a of used) { if (kinds[a] !== 'paint' && kinds[a] !== 'glass') continue; const A = g.corners[a], s = A.n.map(v => v * 1.5); const add = (b, w) => { if (kinds[b] !== kinds[a]) return; const n = g.corners[b].n, d = dot(A.n, n); if (d < .8) return; const u = w * (d - .8) * 5; s[0] += n[0] * u; s[1] += n[1] * u; s[2] += n[2] * u; };
      for (const b of near.get(a)) add(b, 1); for (const b of here.get(A.at)) if (b !== a) { add(b, 3); for (const c of near.get(b)) add(c, .7); } to.set(a, unit(s)); }
    for (const [a, n] of to) g.corners[a].n = n; }
}
export function polish(g, name, level) {
  if (FIXES[name]?.coat) for (const t of g.tris) if (FIXES[name].coat(...[0, 1, 2].map(d => (g.spots[g.corners[t[0]].at][d] + g.spots[g.corners[t[1]].at][d] + g.spots[g.corners[t[2]].at][d]) / 3), g.corners[t[0]], kind(g.corners[t[0]].m))) for (const k of t) Object.assign(g.corners[k], { c: [255, 255, 255], m: [255, 77, 26, 0] });
  const W = wheels(g), fix = FIXES[name] ?? {}; let skip = rolls(g, W);
  const kept = g.tris.map(t => !fix.drop?.(...[0, 1, 2].map(d => (g.spots[g.corners[t[0]].at][d] + g.spots[g.corners[t[1]].at][d] + g.spots[g.corners[t[2]].at][d]) / 3), kind(g.corners[t[0]].m), g.corners[t[0]]));
  g.tris = g.tris.filter((_, i) => kept[i]); skip = skip.filter((_, i) => kept[i]);
  const outer = innerWalls(g, skip); g.tris = g.tris.filter((_, i) => outer[i]); skip = skip.filter((_, i) => outer[i]);
  if (level === 0) { skip = seams(g, skip, fix.reach ?? .022); skip = rounder(g, skip, W, .07); skip = rounder(g, skip, W, .1); }
  straighten(g, skip.map(v => v && !fix.hubs), fix.hubs); shade(g, skip, level ? 2 : 4);
  const mid = t => [0, 1, 2].map(d => (g.spots[g.corners[t[0]].at][d] + g.spots[g.corners[t[1]].at][d] + g.spots[g.corners[t[2]].at][d]) / 3);
  if (fix.plain) for (const t of g.tris) if (fix.plain(...mid(t), g.corners[t[0]], kind(g.corners[t[0]].m))) for (const k of t) Object.assign(g.corners[k], { c: [28, 28, 30], m: [0, 110, 0, 0] });
  if (fix.lamp) { const own = new Map(); g.tris = g.tris.map(t => { const l = fix.lamp(...mid(t), g.corners[t[0]], kind(g.corners[t[0]].m)); return l ? t.map(k => { const id = k + '/' + l; if (!own.has(id)) { own.set(id, g.corners.length); g.corners.push({ ...g.corners[k], m: [0, 30, 0, l] }); } return own.get(id); }) : t; }); }
  for (const p of fix.patches ?? []) patch(g, skip, { ...p, step: (p.step ?? .05) * (level ? 2 : 1) });
  lamps(g);
  return g;
}
/** Use the source body at a lower triangle count and retain the target level's wheels. */
export async function thin(mid, far) {
  const { MeshoptSimplifier: S } = await import(process.env.MESHOPT ?? 'meshoptimizer'); await S.ready; S.useExperimentalFeatures = true;
  const W = wheels(far), turning = rolls(far, W), goal = far.tris.length - turning.filter(Boolean).length, still = rolls(mid, wheels(mid)), body = mid.tris.filter((_, i) => !still[i]);
  const known = new Map(), at = [], more = [], from = [], ix = []; for (const t of body) for (const k of t) { const c = mid.corners[k], id = c.at + '/' + c.n.map(v => Math.round(v * 6)).join() + c.c.map(v => Math.round(v / 24)).join() + c.m.join(); if (!known.has(id)) { known.set(id, from.length); from.push(k); at.push(...mid.spots[c.at]); more.push(...c.n, ...c.c.map(v => v / 255), c.m[0] / 255, c.m[3] / 6); } ix.push(known.get(id)); }
  const [r] = S.simplifyWithAttributes(new Uint32Array(ix), new Float32Array(at), 3, new Float32Array(more), 8, [.12, .12, .12, .3, .3, .3, .5, .5], null, goal * 3, .05, ['Permissive', 'Prune']);
  const g = { spots: [...mid.spots], corners: [...mid.corners], tris: [] }; for (let i = 0; i < r.length; i += 3) g.tris.push([from[r[i]], from[r[i + 1]], from[r[i + 2]]]);
  const s0 = g.spots.length, c0 = g.corners.length; g.spots.push(...far.spots); g.corners.push(...far.corners.map(c => ({ ...c, at: c.at + s0 }))); far.tris.forEach((t, i) => { if (turning[i]) g.tris.push(t.map(k => k + c0)); });
  return g;
}
if (import.meta.main) {
  const [, , from, to, names = Object.keys(FIXES).join()] = process.argv;
  for (const name of names.split(',')) {
    const d = JSON.parse(fs.readFileSync(`${from}/${name}.json`)), was = d.lods.map(l => l[0].t), [near, mid] = [0, 1].map(l => polish(open(d.lods[l][0], d.fine), name, l)), far = await thin(mid, open(d.lods[2][0], d.fine));
    [near, mid, far].forEach((g, l) => { d.lods[l][0] = close(g, d.fine); }); fs.writeFileSync(`${to}/${name}.json`, JSON.stringify(d)); console.log(name, was.join(), '->', d.lods.map(l => l[0].t + '/' + l[0].n).join(), (fs.statSync(`${to}/${name}.json`).size / 1000 | 0) + ' KB');
  }
}

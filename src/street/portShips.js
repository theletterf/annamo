import { THREE, merge, tint, box, rod, hash } from '../shared/util.js';
/* The port's ships. A ship lies along +z, its middle on the water at the origin. */
const bar = (w, h, d, x, y, z, c = '#ffffff') => box(w, h, d, x, y, z, c);
function hullOf(L, B, y0, y1, color, k, bluff = .32) {
  const half = B / 2;
  const s = new THREE.Shape([[-half * k, -L / 2], [half * k, -L / 2], [half, -L * .38], [half, L * bluff], [half * .66, L * .43], [0, L / 2], [-half * .66, L * .43], [-half, L * bluff], [-half, -L * .38]].map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, y1, 0); g.deleteAttribute('uv'); return tint(g, color);
}
/** A rail round the deck: posts and a line on them, along both sides. */
function rails(parts, L, B, y) {
  for (const x of [-B / 2 + .4, B / 2 - .4]) {
    parts.push(bar(.12, .12, L * .68, x, y + 1.1, -L * .03, '#e8e8e4'));
    for (let z = -L * .37; z <= L * .31; z += 6) parts.push(bar(.1, 1.1, .1, x, y + .55, z, '#e8e8e4'));
  }
}
/** A cruise ship: a tall white block of cabins with their balconies in rows, a raked bridge and a funnel in the line's color. */
function cruise(L, B) {
  const line = ['#1f3a68', '#b8322a', '#e0a21e'][Math.floor(hash(L, B) * 3)], deck = 11;
  const parts = [hullOf(L, B, -.6, 1.4, '#7d2a24', .7, .28), hullOf(L, B, 1.4, deck, hash(B, L) < .7 ? '#eef0f0' : '#1d2a45', .82, .28)];
  for (let y = 4; y < deck - 1; y += 2.6) parts.push(bar(B + .1, .55, L * .62, 0, y, -L * .04, '#3a4b5c'));
  for (let k = 0; k < 7; k++) {
    const len = L * (.7 - k * .028), w = B * (k < 6 ? .96 : .84), y = deck + k * 3, z = -L * .06 - k * L * .006;
    parts.push(bar(w, 1.9, len, 0, y + .95, z, '#2e3c4c'), bar(w + .5, 1.1, len + 1.5, 0, y + 2.45, z, '#f4f4f1'));
    for (let v = z - len / 2; v <= z + len / 2; v += 4.5) for (const x of [-w / 2 - .05, w / 2 + .05]) parts.push(bar(.15, 1.9, .3, x, y + .95, v, '#f4f4f1'));
  }
  const top = deck + 21;
  parts.push(bar(B * 1.08, 2.6, 7, 0, top - 4, L * .24, '#f4f4f1'), bar(B * 1.09, 1, 7.1, 0, top - 3.6, L * .24, '#26333f'), bar(B * .5, 4, L * .16, 0, top + 2, L * .1, '#f4f4f1'),
    bar(B * .34, 11, 16, 0, top + 4.5, -L * .24, line), bar(B * .36, 1.6, 17, 0, top + 10.5, -L * .24, '#22262b'), bar(9, .15, 22, 0, top + .2, -L * .05, '#3b93b0'),
    rod([0, top + 4, L * .2], [0, top + 14, L * .2], .3, '#dddddd', .15, 4), tint(new THREE.SphereGeometry(2.3, 8, 6).translate(B * .12, top + 5.6, L * .12), '#f4f4f1'));
  for (let z = -L * .2; z < L * .2; z += 17) for (const x of [-B / 2 - .7, B / 2 + .7]) parts.push(bar(2.2, 1.9, 9, x, deck + 1.6, z, '#e2722a'));
  return merge(parts);
}
/** A tug or a pilot boat: low, broad, its wheelhouse forward. */
function tug(L, B) {
  const c = ['#8e2f25', '#1f3a68', '#23272c'][Math.floor(hash(L, B, 4) * 3)];
  return merge([hullOf(L, B, -.5, 2.1, c, .9, .18), hullOf(L * 1.03, B * 1.08, 1.8, 2.3, '#17181a', .9, .18), bar(B * .62, 2.6, L * .3, 0, 3.4, L * .08, '#eceae4'), bar(B * .48, 2.2, L * .18, 0, 5.8, L * .1, '#eceae4'),
    bar(B * .5, .9, L * .19, 0, 6.1, L * .1, '#26333f'), bar(1.1, 3.6, 1.4, -B * .16, 6.2, -L * .08, '#d8992a'), bar(1.1, 3.6, 1.4, B * .16, 6.2, -L * .08, '#d8992a'), rod([0, 6.8, L * .1], [0, 12, L * .1], .15, '#dddddd', .08, 4)]);
}
export function ship(L, B, kind) {
  if (kind === 3) return cruise(L, B);
  if (kind === 4) return tug(L, B);
  const looks = kind === 5 ? hash(L, B) < .5 ? 1 : 0 : kind; // at anchor: a tanker, or a box ship riding empty
  const deck = [9, 5.5, 13][looks], paint = [['#2c3f66', '#23272c', '#7a2a24'], ['#8b2e26', '#2b2e33'], ['#e9eae6', '#1f3a68']][looks], c = paint[Math.floor(hash(L, B, kind) * paint.length)];
  const parts = [hullOf(L, B, -.6, 1.6, '#8a3128', .7), hullOf(L, B, 1.6, deck, c, .82)];
  parts.push(tint(new THREE.PlaneGeometry(B * .84, L * .78).rotateX(-Math.PI / 2).translate(0, deck + .06, -L * .03), looks === 1 ? '#8d4438' : '#6d6e6c'));
  rails(parts, L, B, deck);
  const aft = -L * (looks ? .37 : .3);
  if (looks === 2) {
    parts.push(bar(B * .9, 9, L * .62, 0, deck + 4.5, -L * .04, '#f1f1ee'), bar(B * .72, 4, L * .42, 0, deck + 11, 0, '#f1f1ee'), bar(B * .2, 8, L * .05, 0, deck + 16, -L * .1, c), bar(B * .76, 1.4, 6, 0, deck + 13.4, L * .2, '#f1f1ee'));
    for (const y of [2.2, 5, 7.8, 10.6, 12.2]) parts.push(bar(y < 9 ? B * .91 : B * .73, .9, y < 9 ? L * .6 : L * .4, 0, deck + y, y < 9 ? -L * .04 : 0, '#27313c'));
    for (let z = -L * .2; z < L * .16; z += 12) for (const x of [-B * .44, B * .44]) parts.push(bar(2, 1.7, 8, x, deck + 10, z, '#e2722a'));
  } else {
    for (let k = 0; k < 4; k++) parts.push(bar(B * .82 - k, 3, L * .055, 0, deck + 1.5 + k * 3.2, aft, '#eceae4'), bar(B * .83 - k, .9, L * .056, 0, deck + 2 + k * 3.2, aft, '#2b343c'));
    parts.push(bar(B * 1.02, .8, 2.4, 0, deck + 13.2, aft + 2, '#eceae4'), bar(B * .18, 8, L * .025, 0, deck + 16, aft - L * .045, paint[0]), bar(2.4, 1.6, 7, B / 2 - 2, deck + 4, aft - L * .02, '#e2722a'));
    if (looks === 1) {
      for (const x of [-3, -1, 1, 3]) parts.push(rod([x, deck + 1.4, aft + L * .06], [x, deck + 1.4, L * .38], .4, '#c9c4b6', .4, 5));
      for (let z = -L * .24; z < L * .36; z += L * .075) parts.push(bar(B * .8, .5, .8, 0, deck + 2, z, '#c9c4b6'), bar(2.4, 1.2, 2.4, -B * .26, deck + .6, z + 4, '#a8a398'), bar(2.4, 1.2, 2.4, B * .26, deck + .6, z + 4, '#a8a398'));
      parts.push(bar(B * .8, 1.5, 3, 0, deck + 1, 0, '#c9c4b6'), rod([0, deck, L * .1], [0, deck + 12, L * .1], .3, '#c9c4b6', .2, 4), rod([0, deck + 11, L * .1], [B * .3, deck + 9, L * .1], .2, '#c9c4b6', .2, 4));
    } else if (kind === 5) for (const z of [-.12, .1, .3]) parts.push(rod([0, deck, L * z], [0, deck + 14, L * z], .7, '#d9b02c', .5, 5), rod([0, deck + 12, L * z], [0, deck + 6, L * (z + .1)], .3, '#d9b02c', .2, 4));
  }
  parts.push(rod([0, deck, L * .44], [0, deck + 11, L * .44], .25, '#dddddd', .15, 4));
  return merge(parts);
}
/** The wake: two pale lines that open behind the stern and fade. */
function wake(L, B) {
  const p = [], c = [], I = [];
  for (const side of [-1, 1]) {
    const k = p.length / 3;
    for (let i = 0; i <= 6; i++) { const t = i / 6, z = -L * .45 - t * L * 4, x = side * (B * .35 + t * L * .7); for (const [w, a] of [[0, .55], [1 + t * 6, 0]]) { p.push(x + side * w, .12, z); c.push(.86, .91, .93, a * (1 - t)); } }
    for (let i = 0; i < 6; i++) { const q = k + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(I); return g;
}
/** Boats under way, to and fro between the two ends of a fairway: `way` is its points [x, z], `boats` rows of
    [length, beam, kind of ship, metres a second, where on the way it begins from 0 to 1, metres to the side of it]. */
export function sail(group, mat, { way, boats }) {
  const legs = way.slice(1).map((b, i) => Math.hypot(b[0] - way[i][0], b[1] - way[i][1])), all = legs.reduce((a, b) => a + b, 0);
  const foam = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); // it is flat: two passes would draw it no differently, and had three.js rebuild its settings twice a picture
  for (const [L, B, kind, speed, from, aside] of boats) {
    const hull = new THREE.Mesh(ship(L, B, kind), mat), trail = new THREE.Mesh(wake(L, B), foam), boat = new THREE.Group();
    boat.add(hull, trail); group.add(boat); hull.name = trail.name = 'port';
    for (const m of [hull, trail]) m.frustumCulled = false;
    const move = () => {
      let s = (performance.now() / 1000 * speed + from * 2 * all) % (2 * all); const back = s > all; if (back) s = 2 * all - s;
      let i = 0; while (i < legs.length - 1 && s > legs[i]) s -= legs[i++];
      const [ax, az] = way[i], [bx, bz] = way[i + 1], t = Math.min(1, s / legs[i]), dx = (bx - ax) / legs[i], dz = (bz - az) / legs[i], o = back ? -aside : aside;
      boat.position.set(ax + (bx - ax) * t + dz * o, .3, az + (bz - az) * t - dx * o); boat.rotation.y = Math.atan2(dx, dz) + (back ? Math.PI : 0); boat.updateMatrixWorld(true);
    };
    hull.onBeforeRender = move; move();
  }
}

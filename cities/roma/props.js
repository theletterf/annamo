/* Street furniture of Rome, by the names src/nature/nature.js asks for. By eye, not measured. */
import { THREE, box, merge, rod, shapeFrom, tint } from '../../src/shared/propGeometry.js';
import { turned, visors } from '../../src/street/streetFurniture.js';

/** The nasone: a cast-iron post with a cap, and a bent spout, the “nose”, that never stops running. Block its end and the water jumps from a hole on top. */
function nasone() {
  const iron = '#4a5350', dark = '#2f3634', nose = new THREE.CatmullRomCurve3([[0, .84, .13], [0, .85, .22], [0, .83, .29], [0, .76, .33], [0, .69, .335]].map(p => new THREE.Vector3(...p)));
  return merge([
    turned([[.2, 0], [.2, .1], [.175, .13], [.165, .17], [.152, .2], [.146, .92], [.165, .945], [.165, .985], [.15, 1], [.14, 1.05], [.1, 1.1], [.045, 1.13], [.04, 1.16], [0, 1.18]], iron, 18),
    ...[.26, .8].map(y => rod([0, y, 0], [0, y + .022, 0], .157, dark, .157, 18)),
    tint(new THREE.TubeGeometry(nose, 9, .021, 7), dark), rod([0, .84, .13], [0, .845, .16], .042, dark, .034, 10),
    box(.15, .13, .012, 0, .6, .148, dark), // the plate with the city's letters
    // the grating in its stone, where the water goes
    box(.46, .035, .42, 0, .0175, .4, '#9b958a'), box(.3, .012, .27, 0, .038, .4, '#1d2120'), ...Array.from({ length: 5 }, (_, i) => box(.026, .012, .27, (i - 2) * .058, .044, .4, iron)),
  ]);
}
const IRON = '#3b4441', STONE = '#d9cfba', pair = f => [-1, 1].flatMap(f);
/** A cast-iron post on a fluted foot. The arm curls up and over like a crook, and the lamp hangs from it as a bell. */
const crook = new THREE.CatmullRomCurve3([[0, 6.6, 0], [0, 7.4, .08], [0, 8.02, .5], [0, 8.1, 1.05], [0, 7.9, 1.5], [0, 7.68, 1.62]].map(p => new THREE.Vector3(...p)));
const curl = new THREE.CatmullRomCurve3([[0, 6.5, .05], [0, 6.9, .5], [0, 7.45, .72], [0, 7.62, .48], [0, 7.42, .34], [0, 7.28, .48]].map(p => new THREE.Vector3(...p)));
const lamp = () => merge([
  turned([[.2, 0], [.2, .12], [.16, .2], [.15, .85], [.18, .9], [.18, .98], [.11, 1.1], [.085, 1.3], [.075, 3.4], [.1, 3.45], [.1, 3.55], [.068, 3.62], [.055, 6.5], [.085, 6.56], [.085, 6.66], [.045, 6.74], [0, 6.75]], IRON, 10),
  tint(new THREE.TubeGeometry(crook, 14, .034, 6), IRON), tint(new THREE.TubeGeometry(curl, 14, .018, 5), IRON),
  turned([[.05, 7.72], [.09, 7.6], [.13, 7.52], [.3, 7.36], [.33, 7.28], [0, 7.3]].reverse(), IRON, 12).translate(0, 0, 1.62),
]);
/** The same outline for lamps farther off, where the flutes, the curl's roundness and the rings of the post are less than a dot. */
const lampFar = () => merge([
  turned([[.2, 0], [.15, .9], [.085, 1.3], [.06, 6.7]], IRON, 5),
  tint(new THREE.TubeGeometry(crook, 6, .034, 3), IRON), tint(new THREE.TubeGeometry(curl, 5, .018, 3), IRON),
  turned([[.09, 7.6], [.33, 7.28], [0, 7.3]].reverse(), IRON, 7).translate(0, 0, 1.62),
]);
const lampGlow = () => rod([0, 7.2, 1.62], [0, 7.29, 1.62], .16, '#fff', .27, 12);

/** A plain block of travertine on two feet, as in squares and along the river. */
const bench = () => merge([box(1.7, .13, .52, 0, .405, 0, STONE), box(1.62, .03, .46, 0, .325, 0, '#c4b99f'), ...pair(s => [box(.24, .32, .42, s * .55, .16, 0, '#cbc0a8')])]);

/** A slim dark frame with a roof of glass. The poster and the panes stay where src/street/shelterAds.js and src/nature/nature.js put them. */
const shelter = () => merge([
  box(4.1, .05, .07, 0, 2.53, .72, IRON), box(4.1, .05, .07, 0, 2.53, -.75, IRON), ...[-2.02, -1, 0, 1, 2.02].map(x => box(.05, .045, 1.5, x, 2.53, 0, IRON)), box(4, .014, 1.42, 0, 2.565, 0, '#a9bcbd'),
  ...pair(s => [box(.08, 2.53, .08, s * 1.83, 1.265, .62, IRON), rod([s * 1.83, 2.2, .62], [s * 1.83, 2.5, -.3], .025, IRON), box(.05, 2.4, .05, s * .62, 1.3, .62, IRON), box(.06, .46, .3, s * .9, .23, .3, IRON)]),
  ...[.15, 2.38].map(y => box(3.7, .04, .05, 0, y, .62, IRON)), box(2.3, .05, .36, 0, .475, .3, '#8b6b4a'),
  box(.11, 2.08, 1.24, -1.83, 1.26, 0, IRON), box(.117, 1.96, 1.18, -1.83, 1.26, 0, '#182326'),
  box(3.3, .2, .05, .3, 2.4, -.76, '#7b1f2b'), box(.5, .09, .012, -1, 2.4, -.79, '#e9e5d9'), box(.3, .09, .012, 1.6, 2.4, -.79, '#e0b040'), // the operator's dark red and yellow
]);

/** Three lights for those on foot too: red, yellow, green. */
const signal = () => merge([...visors([3.22, 2.95, 2.68]), rod([0, 0, 0], [0, 3.35, 0], .055, '#8b9190'), rod([0, 0, 0], [0, .5, 0], .08, '#8b9190', .075), box(.29, .86, .2, 0, 2.95, .1, '#1d2320')]);
const walk = () => merge([...visors([2.68, 2.43, 2.18]), rod([0, 0, 0], [0, 2.85, 0], .05, '#8b9190'), box(.26, .8, .2, 0, 2.43, .1, '#1d2320')]);
const men = [['#ff3a28', 2.68], ['#35ff86', 2.18]];

/* The containers of AMA, after photographs on the city's own site (comune.roma.it): the colors of the norm UNI 11686 since 2024, grey for what is left over, brown for
   kitchen waste, yellow for plastic and metal, blue for paper. They stand 1.5 m apart on the map, so the two-metre ones are drawn narrower than they are. */
const WASTE = ['#a3a9a8', '#7d5843', '#e3c522', '#1f5fae', '#4f7d3c'], HULL = '#3a3f42', ZINC = '#a7adae', PLATE = '#e6e6e0', HOLE = '#141617';
/** A side seen from the end, `half` a list of [z, y] from the foot up the front; the back is the same. Drawn out to the width `w` round `x`. */
const loaf = (half, w, color, x = 0) => {
  const side = new THREE.Shape([...half, ...half.toReversed().map(([z, y]) => [-z, y])].map(([z, y]) => new THREE.Vector2(-z, y)));
  return tint(new THREE.ExtrudeGeometry(side, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2).translate(x, 0, 0), color);
};
/** The red and white arrows on the corners, for drivers at night: a plate `h` high whose stripes rise towards the middle `s` points away from. */
function arrows(x, y, z, h, s) {
  const w = .15, n = 4, step = h / n, rise = .09, stripes = Array.from({ length: n }, (_, i) => {
    const low = y - h / 2 + i * step, tall = step / 2, cut = v => Math.min(v, y + h / 2), out = x + s * w / 2, mid = x - s * w / 2;
    const q = [[out, low], [mid, cut(low + rise)], [mid, cut(low + rise + tall)], [out, cut(low + tall)]].flatMap(([a, b]) => [a, b, z + .012]);
    return tint(shapeFrom(q, { index: s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3] }), '#c3262b');
  });
  return [box(w, h, .016, x, y, z, '#f0efe9'), ...stripes];
}
/** What stands on the front: the panel in the color of the waste, its white card with a picture, and the lines of writing. */
const notice = (w, h, y, z, color) => [box(w, h, .012, 0, y, z, color), box(w * .68, h * .5, .012, -w * .06, y - h * .1, z + .006, PLATE), box(w * .2, h * .36, .012, -w * .2, y - h * .1, z + .01, '#4a4f52'),
  ...[0, 1, 2].map(i => box(w * .24, .016, .012, w * .12, y - h * .1 + (i - 1) * .05, z + .01, '#8d9294')), box(w * .5, .03, .012, -w * .06, y + h * .33, z + .006, PLATE)];
/** The bell for glass, with a hole on either side, the eye it is lifted by and the arrows. */
const bell = color => merge([turned([[.66, 0], [.68, .05], [.68, .14], [.63, .17], [.6, .7], [.56, 1.15], [.46, 1.45], [.27, 1.64], [0, 1.7]], color, 20),
  ...pair(s => [rod([0, 1.22, s * .44], [0, 1.24, s * .57], .125, HOLE, .125, 12)]), tint(new THREE.TorusGeometry(.08, .018, 5, 10).translate(0, 1.75, 0), ZINC),
  ...pair(s => arrows(0, .5, .625, .36, s).map(g => g.rotateY(s * .62))), box(.36, .3, .02, 0, .62, .615, PLATE), box(.3, .07, .02, 0, .71, .62, color)]);
/** The one in most streets, emptied from its side: a dark tub that widens upwards, two steel arms to lift it by, and a lid in the color of the waste. */
function bin(_, kind) {
  const color = WASTE[kind]; if (kind === 4) return bell(color);
  const front = [...pair(s => arrows(s * .58, .66, .5, .5, s)), ...notice(.52, .56, .68, .5, kind ? color : '#7c8385')].map(g => g.translate(0, -.1, -.49).rotateX(.065).translate(0, .1, .49));
  const lid = loaf([[.57, 1.13], [.57, 1.2], [.4, 1.42], [.2, 1.48]], 1.34, color), slope = g => g.rotateX(-.66).translate(0, 1.315, .492);
  const mouths = {
    0: pair(s => [slope(rod([s * .32, 0, 0], [s * .32, 0, .012], .1, HOLE, .1, 14))]), 1: [slope(box(.62, .18, .02, 0, 0, 0, '#694836')), slope(box(.3, .025, .04, 0, -.05, .02, HOLE))],
    2: pair(s => [slope(rod([s * .32, 0, 0], [s * .32, 0, .012], .1, HOLE, .1, 14))]), 3: [box(1.14, .3, .34, 0, 1.43, .27, color), box(1.02, .2, .02, 0, 1.43, .437, '#7a5a3a'), ...[-2, -1, 0, 1, 2].map(i => box(.012, .2, .022, i * .17, 1.43, .44, HOLE))],
  }[kind];
  return merge([loaf([[.48, .1], [.545, 1.1]], 1.3, HULL), box(1.38, .07, 1.16, 0, 1.1, 0, '#2b2f31'), ...[.3, .98].map(y => box(1.33, .035, .99 + y * .13, 0, y, 0, '#33383a')), lid, ...mouths, ...front,
    ...pair(s => [box(.035, .95, .16, s * .675, .85, 0, ZINC), rod([s * .67, 1.02, 0], [s * .74, 1.02, 0], .035, ZINC), ...pair(d => [box(.16, .1, .2, s * .5, .05, d * .34, '#1d2021')])])]);
}
/** The “campana bilaterale” of some quarters (TOP_BINS in facts.js), emptied from above: two high cheeks, between them a lid that rolls back on either side, a foot of steel and a knob on top. */
function topBin(_, kind) {
  const color = WASTE[kind]; if (kind === 4) return bell(color);
  const grey = '#566067', w = kind === 1 ? 1.16 : 1.4, out = [[.62, .16], [.6, 1], [.56, 1.28], [.45, 1.53], [.29, 1.69], [.12, 1.74]], cheek = .13;
  const face = [...pair(s => arrows(s * (w / 2 - .09), .5, .622, .42, s)), ...notice(w - .4, .56, .6, .622, kind ? color : '#7c8385'), box(w - .28, .06, .03, 0, 1.0, .595, ZINC), rod([-.16, 1.1, .6], [.16, 1.1, .6], .016, HOLE, .016, 5)];
  return merge([loaf([[.6, .16], [.58, 1.02]], w - .1, grey), loaf([[.57, 1.02], [.53, 1.26], [.42, 1.5], [.27, 1.65], [.12, 1.69]], w - 2 * cheek, color), ...pair(s => [loaf(out, cheek, grey, s * (w - cheek) / 2)]),
    box(w + .04, .14, 1.36, 0, .09, 0, ZINC), box(w - .06, .04, 1.2, 0, .02, 0, '#1d2021'), rod([0, 1.66, 0], [0, 1.8, 0], .035, ZINC), rod([0, 1.8, 0], [0, 1.84, 0], .075, ZINC, .06, 10),
    ...face, ...face.map(g => g.clone().rotateY(Math.PI))]);
}

/** Containers from further off, a little smaller than those above so that they can stand inside them: `side` and `top` by how they are emptied, and the `bell`.
    The lids are white: each copy is dyed in its color of WASTE. */
const binFar = shape => shape === 'bell' ? turned([[.62, .02], [.57, .7], [.43, 1.44], [0, 1.66]], '#fff', 8)
  : shape === 'side' ? merge([loaf([[.45, .02], [.52, 1.1]], 1.26, '#4a5053'), loaf([[.54, 1.14], [.54, 1.19], [.37, 1.4], [.18, 1.46]], 1.3, '#fff')])
  : merge([loaf([[.57, .02], [.56, 1]], 1.08, '#8d979e'), loaf([[.54, 1.03], [.4, 1.48], [.12, 1.66]], 1.08, '#fff')]);

/** The basket after the old cast-iron one: ribs, a rim and a low lid, with a pale shield for the city's letters. */
const basket = () => merge([turned([[.17, 0], [.2, .03], [.2, .08], [.215, .12], [.24, .74], [.27, .77], [.27, .82], [.2, .84], [.2, .7], [0, .7]], IRON, 16),
  ...Array.from({ length: 14 }, (_, i) => rod([0, .13, .219], [0, .73, .243], .013, '#2f3634', .013, 4).rotateY((i + .5) * Math.PI / 7)), box(.13, .16, .012, 0, .5, .25, '#b9b4a4'), box(.09, .025, .006, 0, .5, .258, '#4a5350'),
  ...pair(s => [rod([s * .22, .8, 0], [s * .22, 1, 0], .012, IRON)]), turned([[.27, .98], [.26, 1.02], [.12, 1.08], [0, 1.09]], IRON, 16)]);

/** Bollards in the order of src/street/streetPosts.js: the dark iron post with a ball on top, plain steel that sinks into the ground, and the colonnotto, a stub of
    travertine worn round at the top. The ones mapped as rock are the granite ones round St Peter's Square. The other kinds are never asked for here. */
const bollards = () => {
  const post = turned([[.075, -.1], [.075, .05], [.055, .09], [.045, .13], [.042, .74], [.058, .76], [.058, .79], [.032, .81], [.058, .85], [.062, .89], [.04, .935], [0, .95]], IRON, 12);
  const steel = merge([turned([[.1, -.1], [.1, .56], [.092, .6], [0, .605]], '#9aa0a1', 14), rod([0, .47, 0], [0, .53, 0], .102, '#d8d5c8', .102, 14)]);
  const stub = color => turned([[.2, -.1], [.2, .1], [.17, .16], [.145, .68], [.125, .76], [.07, .81], [0, .82]], color, 9);
  return [post, steel, post, post, stub('#a9a49c'), stub(STONE), post];
};

/** By the names that src/nature/nature.js asks for. */
export const PROPS = { bollards, fountain: nasone, lamp, lampFar, lampGlow, bench, shelter, signal, walk, men, bin, topBin, binFar, waste: WASTE, basket };

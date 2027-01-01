import { PROPS } from '#city/scenery';
import * as FACTS from '#city/facts';
import { THREE, rod, merge, box, tint } from '../shared/util.js';
/* The street containers: [x, z, turn, kind of waste] in `things.bins`, kinds as in WASTE. A city may have its own shape for them, and a second one for some
   quarters (`bin`, `topBin` in PROPS, TOP_BINS in facts.js). Where it also has `binFar`, every detail is drawn only close by, and a plain body inside it
   stands for the container from further off and throws its shadow. */
const WASTE = ['#5b6063', '#8a5a33', '#e2bb22', '#2463ad', '#2f8a4e'], GLASS = 4;

/** A rounded grey body on feet, the lid in the color of what goes in, and a mouth on the pavement side. */
function plain(color, kind) {
  const sh = new THREE.Shape(); sh.moveTo(-.5, .12); sh.lineTo(.5, .12); sh.lineTo(.55, 1.1); sh.quadraticCurveTo(.55, 1.5, .1, 1.56); sh.lineTo(-.25, 1.56); sh.quadraticCurveTo(-.55, 1.5, -.55, 1.1); sh.closePath();
  const body = tint(new THREE.ExtrudeGeometry(sh, { depth: 1.26, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -.63).rotateY(-Math.PI / 2), '#8f9597');
  const p = body.attributes.position, k = body.attributes.color, lid = new THREE.Color(color);
  for (let i = 0; i < p.count; i += 3) if ((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 > 1.13) for (let q = 0; q < 3; q++) lid.toArray(k.array, (i + q) * 3);
  return merge([body, box(.72, .3, .05, 0, 1.2, .55, kind < 2 ? color : '#17191a'), box(.42, .34, .02, 0, .72, .56, color), box(1.2, .06, .05, 0, .2, .53, '#3b3f41'),
    ...[-.5, .5].flatMap(x => [-.38, .38].map(z => rod([x - .05, .066, z], [x + .05, .066, z], .066, '#212326')))]);
}

let ware;
const wares = mat => {
  const kit = (make, o) => WASTE.map((c, kind) => [make(c, kind), mat, o]), bin = PROPS.bin ?? plain;
  if (!PROPS.binFar) return { side: kit(bin, { far: 210 }), top: kit(PROPS.topBin ?? bin, { far: 210 }) };
  const close = { far: 35, cell: 60, shadow: false };
  return { side: kit(bin, close), top: kit(PROPS.topBin ?? bin, close), far: Object.fromEntries(['side', 'top', 'bell'].map(n => [n, [PROPS.binFar(n), mat, { far: 210 }]])) };
};

/** Sets the containers of a tile. `y` gives the height of the ground, `mat` is the paint of all street furniture. */
export function setBins(t, y, mat) {
  ware ??= wares(mat);
  const top = (x, z) => !!FACTS.TOP_BINS?.some(([a, b, far]) => Math.hypot(x + t.ox - a, z + t.oz - b) < far);
  const rows = t.W.things.bins.map(([x, z, a, kind]) => ({ kind, make: top(x, z) ? 'top' : 'side', at: [x, y(x, z), z, a, 1] }));
  for (const make of ['side', 'top']) ware[make].forEach((w, kind) => t.many(w, rows.filter(r => r.make === make && r.kind === kind).map(r => r.at)));
  for (const [shape, w] of Object.entries(ware.far ?? {})) t.many(w, rows.filter(r => (r.kind === GLASS ? 'bell' : r.make) === shape).map(r => [...r.at, PROPS.waste[r.kind]]));
}

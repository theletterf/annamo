/* A metro train of open cars. Its shape is that of the series 8000 of Barcelona's line 1, modeled after photographs of the real one
   (trenscat.com, looked at and not copied; PHOTOS.md). Measures of the 6000 (wefer.com): 86.2 m, 3.1 m wide, doors of 1.24 m. Colors,
   windows, front and seats are the city's (METRO.trains: the coat of each line). It runs towards +x, the platform at +z.
   One car is worked out in its own metres and shown for each of them; both trains share all of it. */
import { THREE } from '../shared/util.js';
import { Kit, bendAt } from './light.js';
import { coatOf } from './net.js';
import { TRAIN } from './service.js';
import { leaf } from './trainDoor.js';
import { cabFront, gangway, onRoof } from './trainEnds.js';
import { aboveDoors, cabWall, floorAndCeiling, passage, pillars, seats } from './trainInside.js';
import { atlas, cabWindow, coat, flooring, folds, front, shine, wear } from './trainPaint.js';
import { riders } from './trainRiders.js';
import { makeScreens } from './trainScreens.js';
import { BODY, CAB, END, PORTAL, openings } from './trainShape.js';
import { besideCab, numbers, roofAndSkirt, under, walls } from './trainSide.js';

const { DoubleSide } = THREE, TUBES = [1.06, -1.06].map(c => ({ along: 'x', a: -30, b: 30, y: 2.27, c, power: .8 })); // the light inside
const basic = (more = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...more });
const gloss = (reflectivity, more = {}) => basic({ envMap: shine(), combine: THREE.AddOperation, reflectivity, ...more });
const noseOf = i => i === 0 ? -1 : i === TRAIN.cars - 1 ? 1 : 0;

/** What several kits hold, one shape for each paint. */
function shapes(...kits) {
  const all = new Kit();
  for (const kit of kits) for (const [paint, B] of kit.by) {
    const A = all.bin(paint), at = A.p.length / 3;
    for (const c of ['p', 'n', 't', 'c']) for (const v of B[c]) A[c].push(v);
    for (const i of B.i) A.i.push(i + at);
  }
  return all.meshes().map(m => [m.material, m.geometry]);
}
/** One car. nose: -1 the cab is at its -x end, 1 at the other, 0 it has none. */
function build(lamps, base, nose) {
  const outside = () => new Kit().under(lamps, base), inside = () => new Kit().under(TUBES, .3), named = x => nose && x === nose * 6.45;
  const O = outside(), I = inside(), G = new Kit();
  const car = {
    O, I, G, nose, openings: openings(coat, nose),
    a: nose < 0 ? -BODY : -END, b: nose > 0 ? BODY : END,
    ia: nose < 0 ? -CAB : -PORTAL, ib: nose > 0 ? CAB : PORTAL
  };
  for (const d of [1, -1]) for (const part of [walls, roofAndSkirt, numbers, besideCab, aboveDoors, pillars, seats]) part(car, d);
  onRoof(car);
  floorAndCeiling(car);
  for (const e of [1, -1]) {
    if (e === nose) {
      cabFront(O, e);
      cabWall(I, e);
    } else {
      gangway(O, e);
      passage(I, e);
    }
  }
  under(O);
  // The leaves towards the platform slide, those on the other side stay shut.
  const leaves = [1, -1].map(s => {
    const D = outside(), E = inside();
    for (const x of TRAIN.doors) leaf(D, E, D, x, s, 1, named(x));
    return shapes(D, E);
  });
  for (const s of [1, -1]) for (const x of TRAIN.doors) leaf(O, I, G, x, s, -1, named(x));
  return { body: shapes(O, I, G), leaves };
}

let built = null, common = null;
/** Another line's trains: the shapes and the paint of the last ones go. */
function repaint(next) {
  for (const { body, leaves } of built ?? []) for (const [, shape] of [...body, ...leaves.flat()]) shape.dispose();
  for (const paint of Object.values(common ?? {})) {
    paint.map?.dispose();
    paint.dispose();
  }
  built = common = null;
  wear(next);
  const { window, pane, stripe } = coat;
  bendAt([window.y0, window.y1, pane.y0, pane.y1, ...(stripe ? [stripe.y0, stripe.y1] : [])]);
}
const paints = () => ({
  glow: basic(),
  glass: new THREE.MeshBasicMaterial({ color: '#2a363b', transparent: true, opacity: .34, depthWrite: false, side: DoubleSide, envMap: shine(), combine: THREE.AddOperation, reflectivity: .3 }),
  room: basic({ side: DoubleSide, color: coat.room ?? '#ffffff' }),
  leafIn: basic({ side: DoubleSide }),
  trim: basic({ side: DoubleSide }),
  seat: gloss(.05, { side: DoubleSide }),
  steel: gloss(.3),
  marks: basic({ map: atlas().map, side: DoubleSide }),
  floor: basic({ map: flooring(coat.floor) }),
  ribs: basic({ map: folds() })
});
/** All that both trains and every car share. Worked out once for a coat, for the lamps of the first station somebody comes to. */
function stock(next, lamps, base) {
  if (coat !== next) repaint(next);
  built ??= [-1, 0, 1].map(nose => build(lamps, base, nose));
  common ??= paints();
  return { built, common };
}
/** Paint of a car's own, for the light of the station ends somewhere along the train. */
const ownPaints = ribs => ({
  skin: gloss(.1, { side: DoubleSide }),
  door: gloss(.14),
  roof: gloss(.05),
  dark: basic({ side: DoubleSide }),
  bellows: basic({ side: DoubleSide, map: ribs.map }),
  front: gloss(.16, { map: front() })
});
function lay(shapes, paint, to) {
  for (const [name, shape] of shapes) {
    const m = new THREE.Mesh(shape, paint[name]);
    if (name === 'glass') m.renderOrder = 2;
    to.add(m);
  }
}

/** lamps: how far the rows of tubes hang from the middle of this train, near and far side. */
export function train(line, way, lamps, { base = .16, power = 2.1, high = 2.72 } = {}) {
  const tubes = lamps.map(c => ({ along: 'x', a: -999, b: 999, y: high, c, power })), { built, common } = stock(coatOf(line.line), tubes, base);
  const group = new THREE.Group(), leaves = [], skins = [], aboard = [], screens = makeScreens(line, way);
  const screen = basic({ map: screens.map }), white = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.3, 3.6) }), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, .12, .06) });
  const own = [screen, white, red];
  for (let i = 0; i < TRAIN.cars; i++) {
    const nose = noseOf(i), at = -TRAIN.long / 2 + (i + .5) * TRAIN.car, car = new THREE.Group(), mine = ownPaints(common.ribs), shape = built[nose + 1];
    const paint = { ...common, ...mine, screen, lamps: nose > 0 ? white : red };
    for (const mat of Object.values(mine)) skins.push({ mat, x: at, r: mat.envMap ? mat.reflectivity : 0 });
    own.push(...Object.values(mine));
    car.position.x = at;
    lay(shape.body, paint, car);
    shape.leaves.forEach((half, k) => {
      const g = new THREE.Group();
      lay(half, paint, g);
      car.add(g);
      leaves.push({ g, s: k ? -1 : 1 });
    });
    group.add(car);
    aboard.push(...riders(i, way, nose, at));
  }
  return {
    group, aboard, cab: cabWindow(), // of this line's coat, which stock() has just put on

    show: screens.show,
    dispose() { // the shapes stay for the next line's trains
      for (const m of own) m.dispose();
      screens.map.dispose();
    },
    /** at: x of its middle; open: how far the doors are; lit(x): how much of the station's light falls on a car there. The leaves step out before they slide past the side. */
    set(at, open, lit) {
      const out = .055 * Math.min(1, open / .12), apart = Math.max(0, (open - .08) / .92) * (TRAIN.door / 2 - .03), c = Math.cos(group.rotation.y);
      group.position.x = at;
      for (const { g, s } of leaves) {
        g.position.z = out;
        g.position.x = s * apart;
      }
      for (const { mat, x, r } of skins) {
        const k = lit(c * x + at);
        mat.color.setScalar(k);
        if (r) mat.reflectivity = r * k;
      }
    }
  };
}

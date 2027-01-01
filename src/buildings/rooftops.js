import { MOBILE } from '../shared/detail.js';
import { THREE, SPARE, box, merge, rod, tint, hash } from '../shared/util.js';
import { night } from '../render/night.js';
import { RETRO } from '../render/retro.js';
import { terraceFar } from '../street/terrace.js';
import { cloth } from './patina.js';
import { LAY } from './facadeSheets.js';
import { WHITE } from './wall.js';
import { planRoof } from './roofPlan.js';
import { shed } from './roofShed.js';
/* The azoteas: penthouses with their glass doors, stair houses, tables and parasols, pergolas, pots and palms, washing, panels and
   chimneys. roofPlan.js says what goes where; here it is drawn, and stock() of city.js takes the shapes from rooftopKit(). */
export const ROOF_THINGS = ['r_deck', 'r_door', 'r_canopy', 'r_table', 'r_parasol', 'r_lounger', 'r_pergola', 'r_vine', 'r_bulbs', 'r_line', 'r_panel', 'r_chimney', 'r_cooler', 'r_dish',
  'r_palm', 'r_lemon', 'r_trough', 'r_blooms', 'r_pot'];
const PLASTER = ['#e9e1d0', '#e3d3bb', '#efe9df', '#d9c2a4', '#d5cfc2'].map(c => new THREE.Color(c));

/** Furnishes the flat roof of a house at `house.h`; rows go to `site.things`, what one must not walk through to `site.t`. */
export function rooftop(site, house) {
  const { u, b, ui, h, rings, shell } = house, { things, ox, oz } = site, t = site.t;
  const setback = u.setback && Array.from({ length: 8 }, (_, i) => u.setback[i + 1] * .1);
  const plan = planRoof({ rings, walls: u.walls, setback, seed: k => hash(b, ui, k) });
  for (const s of plan.sheds) {
    const color = PLASTER[Math.floor(hash(b, ui, 91) * PLASTER.length)];
    shed(shell, s.ring, h, h + s.high, color, LAY.plain, WHITE);
    t.lofts.push([s.ring, u.base + h - 1, u.base + h + s.high]);
    if (s.kind === 'loft' && hash(b, ui, 92) < .7) { // a mast or the air machine on top
      const x = (s.ring[0] + s.ring[4]) / 2, z = (s.ring[1] + s.ring[5]) / 2;
      if (hash(b, ui, 93) < .5) things.aer.push([x, h + s.high + 2.3, z, hash(b, ui, 94) * 6, 1]); else things.r_cooler.push([x, h + s.high, z, 0, 1]);
    }
  }
  if (RETRO) return; // the old look keeps the penthouses and stair houses, without what stands about
  for (const { kind, x, y, z, yaw, scale, color } of plan.items) {
    if (kind === 'tank') things.tanks.push([x, h + .7, z, 0, 1]);
    else if (kind === 'aerial') things.aer.push([x, h + 2.4, z, yaw, 1]);
    else things['r_' + kind].push([x, h + y, z, yaw, scale, color]);
  }
  for (const p of plan.folk) t.roofFolk.push({ x: p.x + ox, y: u.base + h + p.y, z: p.z + oz, yaw: p.yaw, pose: p.pose, seed: p.seed });
}
/** Lamps behind glass and on wires come on at night. `test`: which colors of the shape are lit. */
function glows(mat, key, test, light, share = 1) {
  mat.onBeforeCompile = q => {
    q.uniforms.uNight = night;
    q.vertexShader = 'varying float vLamp;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vLamp=step(fract(sin(dot(instanceMatrix[3].xz,vec2(12.9898,78.233)))*43758.5453),${share.toFixed(2)});
      #else
        vLamp=1.;
      #endif`);
    q.fragmentShader = 'uniform float uNight; varying float vLamp;\n' + q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(${test}) totalEmissiveRadiance+=vec3(${light})*uNight*vLamp;`);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
/** A leaf or a bloom: a lump of eight faces. A roof holds hundreds, and one flies over thousands of roofs' worth at once. */
const tuft = (x, y, z, r, color, sy = .8) => tint(new (r < .3 ? THREE.OctahedronGeometry : THREE.IcosahedronGeometry)(r, 0).scale(1, sy, 1).translate(x, y, z), color);
const pole = (from, to, r, color) => rod(from, to, r, color, r, 5);

export function rooftopKit(K, std) {
  const m = std(), metal = std({ roughness: .5, metalness: .3 }), far = SPARE ? 100 : 130;
  // All of it is small: from the air it ends where it shrinks to a few dots, and only parasols and frames throw a shadow. Seen
  // from the street, the parapets hide nearly all of it, so there it ends sooner still. Wide squares keep the number of draws down. On a phone
  // what is lower than a parapet is left out from there altogether.
  const low = m => MOBILE ? -Infinity : m;
  const big = { far, cell: 220, under: 60 }, mid = { far: far * .75, cell: 220, shadow: false, under: low(45) }, small = { far: far * .5, cell: 220, shadow: false, under: low(30) };
  K.r_deck = [box(1, .04, 1, 0, .02, 0, '#fff'), m, mid];
  K.r_door = [merge([box(1.3, 2.25, .05, 0, 1.12, 0, '#f1eee6'), ...[-.31, .31].map(x => box(.54, 2.02, .02, x, 1.08, .03, '#2b3f52')),
    ...[-1, 1].map(s => box(.34, 2.2, .05, s * .84, 1.12, .02, '#5d6f5a'))]), glows(std({ roughness: .3, metalness: .2 }), 'roof-door', 'vColor.b>vColor.r*1.5', '.9,.55,.24', .55), { far: far + 40, cell: 220, shadow: false, under: 90 }];
  K.r_canopy = [merge([tint(new THREE.PlaneGeometry(1, 1.05).rotateX(-1.2).translate(0, 0, .5), '#fff'), box(1, .13, .02, 0, -.25, 1, '#eee')]), std({ side: THREE.DoubleSide }), mid];
  K.r_table = [terraceFar('#f4f2ec', '#fff'), m, mid];
  K.r_parasol = [merge([pole([0, 0, 0], [0, 2.25, 0], .025, '#8a8a86'), tint(new THREE.ConeGeometry(1.35, .48, 8, 1, true).translate(0, 2.22, 0), '#fff'), tint(new THREE.CylinderGeometry(1.35, 1.35, .09, 8, 1, true).translate(0, 1.94, 0), '#eee')]), std({ side: THREE.DoubleSide }), big];
  K.r_lounger = [merge([box(.66, .1, 1.3, 0, .3, .2, '#fff'), box(.64, .55, .09, 0, .6, -.72, '#f2f2f2'),
    ...[-.28, .28].flatMap(x => [-.95, .72].map(z => box(.06, .27, .06, x, .13, z, '#6e665a')))]), m, mid];
  const posts = [-1.5, 1.5].flatMap(x => [-1.2, 1.2].map(z => box(.09, 2.4, .09, x, 1.2, z, '#8a6a4a')));
  K.r_pergola = [merge([...posts, ...[-1.2, 1.2].map(z => box(3.3, .12, .08, 0, 2.42, z, '#8a6a4a')), ...Array.from({ length: 7 }, (_, i) => box(.07, .07, 2.65, -1.5 + i * .5, 2.52, 0, '#9c7a56'))]), m, big];
  K.r_vine = [merge(Array.from({ length: 48 }, (_, i) => { const a = hash(i, 1), c = hash(i, 2); return tuft((i < 6 ? -1.5 : a * 3.2 - 1.6), 2.55 + hash(i, 3) * .16 - (i < 6 ? i * .3 : 0), i < 6 ? -1.2 : c * 2.4 - 1.2, .12 + hash(i, 4) * .14, i % 3 ? '#52703a' : '#6f8a3e', .45); })), m, big];
  K.r_bulbs = [merge([pole([-1.5, 2.3, 1.2], [1.5, 2.3, 1.2], .008, '#222'), ...Array.from({ length: 11 }, (_, i) => tuft(-1.4 + i * .28, 2.22, 1.24, .065, '#fff2b0', 1.2))]),
    glows(std(), 'roof-bulbs', 'vColor.r>.6', '4.,2.4,.8'), small];
  const pegged = [[-.75, .55, .6], [-.1, .42, .5], [.55, .75, .48]].map(([x, h, w], i) => box(w, h, .02, x, 1.72 - h / 2, .5, ['#fff', '#e4a58d', '#9fb8d4'][i]));
  K.r_line = [merge([...[-1.15, 1.15].flatMap(x => [pole([x, 0, .5], [x, 1.85, .5], .025, '#77797a'), box(.05, .05, .5, x, 1.82, .5, '#77797a')]), ...[.3, .5, .7].map(z => box(2.3, .012, .012, 0, 1.73, z, '#d8d8d8')), ...pegged]), cloth(std({ side: THREE.DoubleSide })), mid];
  K.r_panel = [merge([box(1.55, .05, 1, 0, 0, 0, '#b9bec2'), box(1.47, .02, .93, 0, .03, 0, '#1f2c48'), box(.02, .025, .93, 0, .035, 0, '#8b95a8')]).rotateX(.55).translate(0, .42, 0),
    std({ roughness: .25, metalness: .4 }), big];
  K.r_chimney = [merge([box(.62, 1.1, .34, 0, .55, 0, '#b4674a'), box(.74, .08, .46, 0, 1.14, 0, '#c9c4b8'), ...[-.16, .16].map(x => tint(new THREE.CylinderGeometry(.08, .09, .3, 6).translate(x, 1.33, 0), '#a55b3f'))]), m, big];
  K.r_cooler = [merge([box(.85, .62, .36, 0, .37, 0, '#d8d7d0'), tint(new THREE.CircleGeometry(.22, 10).translate(-.14, .38, .185), '#56595a'), ...[-.3, .3].map(x => box(.07, .07, .42, x, .03, 0, '#555'))]), metal, mid];
  K.r_dish = [merge([pole([0, 0, 0], [0, .9, 0], .025, '#777'), tint(new THREE.SphereGeometry(.42, 10, 3, 0, 6.3, 0, .9).rotateX(-2.1).translate(0, 1.12, .2), '#e6e4de'), pole([0, .86, 0], [0, 1.02, .42], .012, '#777')]), std({ side: THREE.DoubleSide }), small];
  const pot = (r, high, color = '#b0603e') => tint(new THREE.CylinderGeometry(r, r * .72, high, 8).translate(0, high / 2, 0), color);
  const frond = i => { const a = i * .9, out = .75 + (i % 3) * .12; return [pole([0, 1.55, 0], [Math.cos(a) * out * .55, 1.95 - (i % 2) * .18, Math.sin(a) * out * .55], .02, '#5d7a35'), box(out, .012, .16, out * .55, 0, 0, i % 2 ? '#56753a' : '#6a8a40').rotateZ(-.28 - (i % 2) * .2).rotateY(-a).translate(0, 1.93, 0)]; };
  K.r_palm = [merge([pot(.32, .42), pole([0, .4, 0], [.04, 1.6, 0], .07, '#8b7052'), ...Array.from({ length: 7 }, (_, i) => frond(i)).flat()]), m, mid];
  K.r_lemon = [merge([pot(.34, .46, '#c77a50'), pole([0, .44, 0], [0, 1, 0], .045, '#77603f'), ...Array.from({ length: 9 }, (_, i) => tuft(Math.cos(i * 2.4) * .28, 1.12 + (i % 4) * .14, Math.sin(i * 2.4) * .28, .24, i % 2 ? '#4f6b2f' : '#62803a', .85)),
    ...[0, 1, 2, 3].map(i => tuft(Math.cos(i * 1.7) * .46, 1.1 + i * .11, Math.sin(i * 1.7) * .46, .055, i % 2 ? '#e8a12c' : '#e9c33a', 1))]), m, mid];
  const trough = box(1.15, .34, .34, 0, .17, 0, '#8f6b4c');
  K.r_trough = [merge([trough, ...Array.from({ length: 6 }, (_, i) => tuft(-.45 + i * .18, .42 + (i % 3) * .05, (i % 2) * .06 - .03, .15 + (i % 3) * .03, ['#5b7737', '#70894a', '#45602f'][i % 3], 1))]), m, small];
  K.r_blooms = [merge([box(1, .3, .3, 0, .15, 0, '#cfc7b8'), ...Array.from({ length: 5 }, (_, i) => tuft(-.38 + i * .19, .36, 0, .13, '#557033')),
    ...Array.from({ length: 11 }, (_, i) => tuft(-.45 + i * .09, .46 + (i % 3) * .045, (hash(i, 7) - .5) * .28, .06, ['#c8385a', '#e26a9c', '#d8452f'][i % 3], 1))]), m, small];
  K.r_pot = [merge([pot(.22, .34), ...Array.from({ length: 5 }, (_, i) => tuft(Math.cos(i * 1.9) * .13, .47 + i * .06, Math.sin(i * 1.9) * .13, .15, i % 2 ? '#5f7f3b' : '#3f5a2c', 1.1))]), m, small];
}

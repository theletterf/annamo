import * as FACTS from '#city/facts';
import { box, merge, tint } from '../shared/propGeometry.js';
import { THREE, aside, canvas } from '../shared/util.js';
import { trait } from '../shared/hash.js';
import { TABLE, around, beside, dropped, from, helpers, offWalls, racePlaces, turned } from './racePlaces.js';
/* Draws what stands along the course of a marathon: see racePlaces.js. Few of them are near at a time, so the same few are moved about. */
const FAR = 320, SET = 260, TAG = 'stands', CUPS = 46, HIGH = 5.4, THICK = .55;
const BLUE = '#1b4fc4', WHITE = '#f6f7f4', CUP = '#f4f6f5';
const WATER = FACTS.MARATHON?.water ?? 'WATER';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler(0, 0, 0, 'YXZ');
const paint = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: THREE.DoubleSide });
/** Fixed chance: the same table always looks the same. */
const seeded = seed => { let i = 0; return () => trait(seed, ++i); };

/** Words on a picture of their own, painted again when they change. */
class Board {
  #said = '';
  constructor(w, h, draw) {
    this.c = canvas(w, h); this.draw = draw;
    this.map = new THREE.CanvasTexture(this.c); this.map.colorSpace = THREE.SRGBColorSpace; this.map.anisotropy = 8;
    this.mat = new THREE.MeshStandardMaterial({ map: this.map, roughness: .6 });
  }
  say(...words) {
    const said = words.join('|');
    if (said === this.#said) return;
    this.#said = said;
    this.draw(this.c.getContext('2d'), this.c.width, this.c.height, ...words);
    this.map.needsUpdate = true;
  }
}
function write(x, text, size, left, top, most, align = 'center', color = WHITE) {
  x.fillStyle = color; x.font = `800 ${size}px Jost, Arial, sans-serif`; x.textAlign = align; x.textBaseline = 'middle';
  x.fillText(text, left, top, most);
}
function banner(x, w, h, word, km) {
  x.fillStyle = BLUE; x.fillRect(0, 0, w, h);
  write(x, word, h * .8, w * .36, h * .54, w * .6);
  write(x, km, h * .46, w * .95, h * .54, w * .24, 'right');
}
function totem(x, w, h, word, number) {
  x.fillStyle = number ? BLUE : '#0b8fc9'; x.fillRect(0, 0, w, h);
  x.fillStyle = WHITE; x.fillRect(0, h * .93, w, h * .07);
  if (number) { write(x, word, h * .15, w / 2, h * .16, w * .8); write(x, number, h * .34, w / 2, h * .42, w * .86); return; }
  x.beginPath(); x.moveTo(w / 2, h * .07); // a drop
  x.bezierCurveTo(w * .62, h * .2, w * .78, h * .24, w * .78, h * .31); x.arc(w / 2, h * .31, w * .28, 0, Math.PI); x.bezierCurveTo(w * .22, h * .24, w * .38, h * .2, w / 2, h * .07); x.fill();
  x.save(); x.translate(w / 2, h * .66); x.rotate(-Math.PI / 2); write(x, word, w * .62, 0, 0, h * .42); x.restore();
}
function cloth(x, w, h, word) {
  x.fillStyle = WHITE; x.fillRect(0, 0, w, h);
  x.fillStyle = '#0b8fc9'; x.fillRect(0, h * .2, w, h * .6);
  for (const k of [1, 3, 5]) write(x, word, h * .5, w * k / 6, h * .52, w * .28);
}

/** An arch blown up with air, round in section, with white rings. Its foot is the middle of the road. */
function arch(left, right, sides) {
  const r = 1.3, top = HIGH - THICK, path = new THREE.CurvePath(), P = (x, y) => new THREE.Vector3(x, y, 0);
  path.add(new THREE.LineCurve3(P(-left, 0), P(-left, top - r)));
  path.add(new THREE.QuadraticBezierCurve3(P(-left, top - r), P(-left, top), P(r - left, top)));
  path.add(new THREE.LineCurve3(P(r - left, top), P(right - r, top)));
  path.add(new THREE.QuadraticBezierCurve3(P(right - r, top), P(right, top), P(right, top - r)));
  path.add(new THREE.LineCurve3(P(right, top - r), P(right, 0)));
  const steps = 44, tube = tint(new THREE.TubeGeometry(path, steps, THICK, sides), BLUE), { color } = tube.attributes, white = new THREE.Color(WHITE), each = color.count / steps;
  for (let i = 0; i < color.count; i++) { const k = Math.floor(i / each); if ([0, 1, 6, 7, 36, 37, 42, 43].includes(k)) color.setXYZ(i, white.r, white.g, white.b); }
  const feet = [-left, right].map(x => box(1.5, .22, 1.5, x, .11, 0, '#22262c'));
  return merge([tube, ...feet].map(g => { g.deleteAttribute('uv'); return g; }));
}
/** The mats across the road that take the time, lying on the ground: `height(right, on)`. */
function mats(left, right, height) {
  const p = [], put = (a, b, z) => { const y = [[a, z], [b, z], [b, z + .55], [a, z + .55]].map(([x, k]) => [x, height(x, k) + .035, k]); for (const i of [0, 2, 1, 0, 3, 2]) p.push(...y[i]); };
  const from = .7 - left, n = Math.ceil(left + right - 1.4), step = (left + right - 1.4) / n;
  for (const z of [-.75, .2]) for (let i = 0; i < n; i++) put(from + i * step, from + (i + 1) * step, z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return tint(g, '#1d2a4a');
}
const cup = () => tint(new THREE.CylinderGeometry(.036, .026, .1, 7, 1, true), CUP);
/** Three tables in a row with cups and bottles on them, along z. Runners come by on the side of -x. */
function table() {
  const { long, deep, high } = TABLE, parts = [], random = seeded(5);
  for (const k of [-1, 0, 1]) parts.push(box(deep, high - .04, long / 3 - .05, 0, high / 2 - .02, k * long / 3, WHITE), box(deep + .05, .04, long / 3 - .02, 0, high - .02, k * long / 3, '#dfe6ea'));
  for (let i = 0; i < 26; i++) for (let j = 0; j < 3; j++) if (random() < .8) parts.push(cup().translate(-.29 + j * .11, high + .05, -2.85 + i * .228 + random() * .03));
  for (let i = 0; i < 15; i++) parts.push(tint(new THREE.CylinderGeometry(.045, .045, .3, 7).translate(.25, high + .15, -2.8 + i * .4 + random() * .1), '#9fd0ea'));
  for (const z of [-2.2, .9, 2.6]) parts.push(box(.4, .34, .6, .72, .17, z, '#a9855a'));
  return merge(parts);
}
export class RaceStands {
  sites = []; #shown = ''; #wait = 0;
  /** `plan`: the city's marathon.json. `race`: the rules of the marathon, for which stage is run. */
  constructor({ scene, hi, ground, tiles }, plan, race) {
    Object.assign(this, { scene, ground, tiles, race, on: false, solid: tiles.world.solid, sides: hi ? 14 : 8 });
    this.g = new THREE.Group(); this.g.name = 'race stands'; scene.add(this.g); this.mat = paint();
    const { arches, signs, tables } = racePlaces(plan);
    this.sites = [...arches.map((p, i) => ({ kind: 'arch', i, p })), ...signs.map((p, i) => ({ kind: 'sign', i, p })), ...tables.map((p, i) => ({ kind: 'table', i, p }))].filter(s => s.p.off !== 0);
    this.slots = { arch: [this.#arch(), this.#arch()], sign: [this.#totem(), this.#totem()], table: [this.#table()] };
  }
  #mesh(geometry, mat, parent, shadow = true) {
    const m = aside(new THREE.Mesh(geometry, mat)); m.castShadow = shadow; m.receiveShadow = true; parent.add(m);
    return m;
  }
  #slot(more) { const g = new THREE.Group(); g.visible = false; this.g.add(g); return Object.assign(more(g), { g }); }
  #arch() {
    return this.#slot(g => {
      const frame = new THREE.Group(), board = new Board(1280, 120, banner), body = this.#mesh(new THREE.BufferGeometry(), this.mat, frame), floor = this.#mesh(new THREE.BufferGeometry(), this.mat, g, false);
      const faces = [1, -1].map(s => { const m = this.#mesh(new THREE.PlaneGeometry(1, 1), board.mat, frame, false); m.rotation.y = s > 0 ? 0 : Math.PI; m.position.z = s * (THICK + .04); return m; });
      g.add(frame);
      return { frame, board, body, floor, faces };
    });
  }
  #totem() {
    return this.#slot(g => {
      const board = new Board(192, 704, totem);
      this.#mesh(merge([box(.78, 2.84, .1, 0, 1.52, 0, WHITE), box(1, .1, .7, 0, .05, 0, '#3a3f45')]), this.mat, g);
      for (const s of [1, -1]) { const m = this.#mesh(new THREE.PlaneGeometry(.72, 2.64), board.mat, g, false); m.rotation.y = s > 0 ? 0 : Math.PI; m.position.set(0, 1.56, s * .056); }
      return { board };
    });
  }
  #table() {
    return this.#slot(g => {
      const cups = new THREE.InstancedMesh(cup(), this.mat, CUPS), board = new Board(1536, 192, cloth), flag = this.#totem();
      board.say(WATER);
      const body = this.#mesh(table(), this.mat, g), front = this.#mesh(new THREE.PlaneGeometry(TABLE.long, .7), board.mat, g, false);
      cups.frustumCulled = false; this.g.add(aside(cups)); flag.board.say(WATER, '');
      return { body, front, cups, flag };
    });
  }
  /** Puts them up, or takes them away. */
  set(on) {
    if (this.on === on) return;
    this.on = on; this.#wait = 0; this.#shown = '';
    if (on) return;
    this.solid.drop(TAG);
    for (const s of this.sites) s.at = undefined;
    for (const s of Object.values(this.slots).flat()) this.#hide(s);
  }
  #hide(slot) { slot.g.visible = false; if (slot.cups) slot.cups.visible = slot.flag.g.visible = false; }
  /** Those who hand out water at the table that stands near, for the crowd to draw. */
  get helpers() { return this.slots.table[0].site?.at && this.on ? this.slots.table[0].site.crew : []; }

  /** Call as the view moves. Once the houses round a thing are there it gets its place, and people walk round it. */
  show(at, dt) {
    this.#wait -= dt;
    if (!this.on || this.#wait > 0) return;
    this.#wait = .4;
    const near = this.settle(at);
    const pick = Object.fromEntries(Object.entries(this.slots).map(([kind, slots]) => [kind, near.filter(q => q.s.kind === kind && q.s.at).slice(0, slots.length).map(q => q.s).sort((a, b) => a.i - b.i)]));
    const shown = JSON.stringify([Object.values(pick).map(l => l.map(s => s.i)), this.race.run?.at]);
    if (shown === this.#shown) return;
    this.#shown = shown;
    for (const [kind, slots] of Object.entries(this.slots)) slots.forEach((slot, i) => { const s = slot.site = pick[kind][i]; if (s) this.#put(slot, s); else this.#hide(slot); });
  }
  /** Gives those near a place theirs, and lists them, the nearest first. */
  settle(at) {
    const near = this.sites.map(s => ({ s, d: Math.hypot(s.p.x - at.x, s.p.z - at.z) })).filter(q => q.d < FAR).sort((a, b) => a.d - b.d);
    for (const { s, d } of near) if (s.at === undefined && d < SET && this.tiles.tile(s.p.x, s.p.z)?.ready) this.#settle(s);
    return near;
  }
  #settle(s) {
    const { kind } = s, p = { ...s.p, y: this.ground.height(s.p.x, s.p.z) };
    s.at = kind === 'arch' ? offWalls(p, this.solid) : kind === 'sign' ? beside(p, this.solid, .5) : beside(p, this.solid, 1.3, TABLE.long / 2);
    if (!s.at) return;
    const walls = kind === 'arch' ? [...around(s.at, -s.at.left, 1.3, 1.3), ...around(s.at, s.at.right, 1.3, 1.3)] : kind === 'sign' ? around(s.at, 0, .9, .4) : this.#crew(s);
    for (const w of walls) this.solid.push(w, TAG);
  }
  /** Those behind a table, who take up room with it. */
  #crew(s) {
    s.crew = helpers(s.at).map((q, i) => ({ ...q, yaw: q.home, y: this.ground.height(q.x, q.z), seed: .13 + i * .31, pick: i, h: 1, tone: 1, helps: true }));
    return [...around(s.at, 0, TABLE.deep, TABLE.long), ...around(s.at, s.at.side * .8, .8, TABLE.long - 1)];
  }
  /** Its place on the ground, and how the ground slopes along the course. */
  #stand(g, p, half = 0) {
    const [a, b] = [from(p, 0, -half), from(p, 0, half)];
    g.position.set(p.x, this.ground.height(p.x, p.z), p.z);
    g.rotation.set(half ? Math.atan2(this.ground.height(...b, p.y) - this.ground.height(...a, p.y), 2 * half) : 0, turned(p), 0, 'YXZ');
    g.visible = true; g.updateMatrixWorld(true);
  }
  #put(slot, { kind, i, at }) {
    this.#stand(slot.g, at, kind === 'table' ? TABLE.long / 2 : 0);
    if (kind === 'sign') slot.board.say('KM', String(i + 1));
    else if (kind === 'arch') this.#putArch(slot, i, at);
    else this.#putTable(slot, at);
  }
  /** It leans as the road does from one foot to the other. */
  #putArch({ g, frame, board, body, floor, faces }, i, at) {
    const { stages, run } = this.race, end = i && (!run || run.at !== i), { left, right } = at, span = left + right;
    board.say(end ? 'FINISH' : 'START', `km ${(i ? stages[i - 1].to / 1000 : 0).toFixed(1)}`);
    for (const m of [body, floor]) m.geometry.dispose();
    const height = (x, z) => this.ground.height(...from(at, x, -z), at.y) - g.position.y, a = height(-left, 0), b = height(right, 0);
    body.geometry = arch(left, right, this.sides); floor.geometry = mats(left, right, height);
    frame.rotation.z = Math.atan2(b - a, span); frame.position.y = a + (b - a) * left / span;
    for (const m of faces) { m.scale.set(span - 2.2, (span - 2.2) * 120 / 1280, 1); m.position.x = (right - left) / 2; m.position.y = HIGH - THICK; }
  }
  #putTable({ body, front, cups, flag }, at) {
    const { side } = at, random = seeded(Math.round(at.x));
    body.rotation.y = side > 0 ? 0 : Math.PI; // the cups at the side of the runners
    front.position.set(-side * (TABLE.deep / 2 + .012), .42, 0); front.rotation.y = -side * Math.PI / 2;
    const [fx, fz] = from(at, side * .1, -TABLE.long / 2 - .9);
    this.#stand(flag.g, { ...at, x: fx, z: fz });
    cups.position.set(at.x, 0, at.z);
    dropped(at, CUPS, random).forEach(([right, on], i) => {
      const [x, z] = from(at, right, on), flat = random() < .8;
      cups.setMatrixAt(i, M.compose(V.set(x - at.x, this.ground.height(x, z) + (flat ? .03 : .05), z - at.z), Q.setFromEuler(E.set(flat ? Math.PI / 2 : 0, random() * 6.3, 0)), S));
    });
    cups.instanceMatrix.needsUpdate = cups.visible = true;
  }
}

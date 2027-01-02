import { WORLD } from '../shared/place.js';
import { basinsOn, inBed, river } from '../shared/river.js';
import {MOBILE} from '../shared/detail.js';
import {crossings} from '../shared/streets.js';
import {pieces} from '../traffic/cycling.js';
import { borders } from './lamps.js';
import { BOOST_DETAIL, planTiles } from './stream.js';
import { abs, readUnit } from './readUnit.js';
import { warm } from '../render/warm.js';
import { makeBin } from '../shared/bin.js';
import { Shelf } from '../shared/shelf.js';
import { behind, hideAll } from '../render/behind.js';
import { metroEntrances } from '../transit/metro.js';
import { THREE, REACH, scatter, canvas, hash } from '../shared/util.js';
import { H, TILE, land } from '../shared/land.js';
import { rise } from '../transit/stands.js';
import { Decks } from './decks.js';
import { layRoads } from './rondas.js';
import { pave, F, SIDE } from './ground.js';
import { raise } from '../buildings/city.js';
import { SCHOOL } from '../buildings/places.js';
import { plant, furnish, lit, thin } from '../nature/nature.js';
import { growForest, hasWoods } from '../nature/forest.js';
import { climber, dressParks, hedge } from '../nature/greenery.js';
import { hangRoadSigns } from './signs.js';
import { setStops } from '../transit/busPosts.js';
import { hangPlaques } from '../buildings/plaques.js';
import { setKiosks } from './kiosks.js';
import { setPosts } from './streetPosts.js';
import { raiseRuins } from './ruins.js';
import { strew } from './rubbish.js';
import { softAt, softGround } from './softGround.js';
import { setPlay } from './playgrounds.js';
import { layPitches, pitchesOf } from './pitches.js';
import { onPitch } from './pitchPlan.js';
import { erect } from '../landmarks/index.js';
import { playFountains } from '../nature/water.js';
import { season } from '../sky/season.js';
import { SPOTS, buildSeafront, buildHarbor, buildRiver, falls, onWall, park, plan, seaside, steps, street, taken } from '#city/scenery';
import { dressPlaces } from '../landmarks/common.js';
import { drawTile } from '../ui/ui.js';
/* The city comes in squares of 400 m. Those round the rider are built a little at a time, a few milliseconds a frame, and taken down again
   once they are well behind. A file holds four of them. */
const KINDS = ['signal', 'metro', 'bus', 'flag', 'dock', 'bins', 'rack', 'bench', 'fount', 'basket', 'table', 'kiosk'];
/** From the file's short whole numbers to metres from the tile's corner. */
function* read(R) {
  const L = k => R[k] ?? [], W = { roofs: R.roofs, units: [], things: {}, park: {} }; let n = 0;
  for (const row of L('units')) { if (++n % 48 === 0) yield; W.units.push(readUnit(row, R.setbacks?.[W.units.length], R.hoods)); }
  yield; const P = p => p.map(r => abs(r)); W.raised = L('raised').map(P); W.floor = R.floor?.map(P) ?? null; W.cut = R.cut ? [R.cut[0].map(P), R.cut[1] ? R.cut[1].map(P) : null] : null; W.road = R.road ?? null; W.green = L('green').map(([c, p]) => [c, P(p)]); W.pond = L('pond').map(([p, y]) => [P(p), y * .1]); W.blocks = L('blocks').map(r => abs(r)); yield;
  // Give step() a chance to check its deadline between dense street layers.
  W.marks = L('marks').map(l => [l[0], abs(l.slice(1))]); for (const k of ['stop', 'bars', 'cycle']) W[k] = L(k).map(r => abs(r));
  yield; W.edges = L('edges').map(([a, z, ow, w, n, p, lan, bus, ys, top]) => [a, z, ow, w * .1, n, abs(p), lan.map(v => v * .1), bus, ys?.map(v => v * .01), top]); W.dotted = new Set(L('dotted')); W.paint = L('paint'); W.names = L('names').map(([a, l]) => [a, l.map(r => abs(r))]);
  yield; W.trees = L('trees').map(([x, z, k]) => [x * .1, z * .1, k]); W.lamps = L('lamps').map(([x, z, a, k]) => [x * .1, z * .1, a, k]); W.posts = L('posts'); W.ruins = L('ruins').map(([h, ...r]) => [h * .1, r.map(q => abs(q))]); W.seps = L('seps'); W.play = R.play; W.dogs = L('dogs').map(r => abs(r)); W.flocks = L('flocks');
  yield; W.walks = L('walks').map(([w, ...r]) => [w * .1, abs(r)]); W.signs = L('signs'); W.plates = L('plates'); W.masts = (R.road?.lamps ?? []).map(([x, z, , a]) => [x * .01, z * .01, a, 0]);
  yield; for (const k of KINDS) W.things[k] = (R.things?.[k] ?? []).map(r => [r[0] * .1, r[1] * .1, ...r.slice(2)]); for (const k in R.park ?? {}) W.park[k] = R.park[k].map(r => [r[0] * .1, r[1] * .1, r[2]]); return W;
}
class Tile {
  ready = false; ups = []; mine = []; spots = []; tables = []; panes = []; mask = null; signals = () => {};
  constructor(i, j, solids) { Object.assign(this, { i, j, ox: i * TILE, oz: j * TILE, seed: hash(i, j) * 1e6 | 0 }); this.group = new THREE.Group(); this.group.position.set(this.ox, 0, this.oz); this.group.updateMatrixWorld(true); this.group.matrixAutoUpdate = false; this.shelf = new Shelf(); this.group.add(this.shelf); this.shelf.updateMatrixWorld(true); this.solid = { push: s => solids.push(s, this) }; }
  own(o, hold = true) { o.matrixAutoUpdate = false; if (hold) { o.visible = false; this.mine.push(o); } this.group.add(o); o.updateMatrixWorld(true); return o; }
  /** Big bushes, and leaves for a wall, where a drawing of the city wants them: rows as for `many`. */
  hedge(rows) { hedge(this, rows); }
  climber(rows) { climber(this, rows); }
  many([g, mat, o], rows) { if (rows.length) this.ups.push(scatter(this.shelf, g, mat, rows, o)); }
  bit(i, j) { return i < 0 || j < 0 || i >= SIDE || j >= SIDE ? this.mask[Math.min(SIDE - 1, Math.max(0, j)) * SIDE + Math.min(SIDE - 1, Math.max(0, i))] : this.mask[j * SIDE + i]; }
  paved(x, z) { return this.bit(Math.floor(x * F), Math.floor(z * F)) > 0; }
  /** The ground, and on the pavement a kerb higher; the edge of the kerb is a short ramp. */
  height(x, z, y) { const g = this.street(x, z); return this.deck ? this.deck.height(x, z, g, y) : g; }
  /** Does a road of its own lie over the ground here? */
  bridged(x, z) { return !!this.deck && this.deck.height(x, z, this.street(x, z)) > this.street(x, z) + .05; }
  street(x, z) { const g = H(x + this.ox, z + this.oz); if (!this.mask) return g; x = x * F - .5; z = z * F - .5; const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j; return g + .14 * ((this.bit(i, j) * (1 - a) + this.bit(i + 1, j) * a) * (1 - b) + (this.bit(i, j + 1) * (1 - a) + this.bit(i + 1, j + 1) * a) * b); }
  *build(raw, world, prep) {
    const { traffic, hi, far, scene } = world; this.W = yield* read(raw);
    const sea = seaside(this.ox, this.oz, TILE), masts = sea ? this.W.lamps.map(([x, z]) => [x + this.ox, z + this.oz]).filter(q => onWall(...q)) : []; if (sea) this.W.lamps = this.W.lamps.filter(([x, z]) => !onWall(x + this.ox, z + this.oz));
    this.W.slabs = plan.slabs[this.i + '_' + this.j];
    { const W = this.W, free = r => !taken(r[0] + this.ox, r[1] + this.oz); W.trees = thin(this.i, this.j, W.trees, r => free(r) && !inBed(r[0] + this.ox, r[1] + this.oz)); W.walks.push(...river.walks[this.i + '_' + this.j] ?? []); W.lamps = W.lamps.filter(free); for (const o of [W.things, W.park]) for (const k in o) o[k] = o[k].filter(free);
      if (sea) for (const [x, z, ...r] of plan.tables) if (Math.floor(x / TILE) === this.i && Math.floor(z / TILE) === this.j) W.things.table.push([x - this.ox, z - this.oz, ...r]); }
    const pitch = pitchesOf(this.i, this.j), offPitch = (x, z, margin = 1) => !pitch.near.some(p => onPitch(p, x, z, margin));
    for (const k of ['trees', 'lamps']) this.W[k] = this.W[k].filter(r => offPitch(r[0] + this.ox, r[1] + this.oz, 0));
    if (this.W.road) this.deck = new Decks(this.W.road); yield; while(prep?.pending) yield 1;
    this.ahead = prep; // what the worker works out besides the pavements, once it is here
    yield* pave(this, hi, prep?.data);
    prep=null; if (this.ahead) this.ahead.data=null;
    if (this.deck) yield* layRoads(this, this.W.road, this.deck, lit.bulb);
    yield; yield* raise(this); if (this.W.ruins.length) yield* raiseRuins(this); yield* plant(this, hi); yield* growForest(this, hi, (x, z) => !taken(x + this.ox, z + this.oz) && !inBed(x + this.ox, z + this.oz)); this.ahead = null; yield* dressParks(this, (x, z) => !taken(x + this.ox, z + this.oz) && offPitch(x + this.ox, z + this.oz)); yield* park(this); yield* furnish(this); yield* playFountains(this, this.W.things.fount, falls); yield* hangRoadSigns(this, hi); yield* hangPlaques(this); yield* setStops(this, hi); yield* setPosts(this); yield* setPlay(this, (x, z) => !taken(x, z)); yield* layPitches(this, pitch.own); setKiosks(this); yield* strew(this); metroEntrances(this,world.metro); traffic.add(this); yield;
    for (const s of SPOTS) if (Math.floor(s.x / TILE) === this.i && Math.floor(s.z / TILE) === this.j) { const g = new THREE.Group(); s.mapped ? s.build(g, this.W.units.filter(u => u.rings[0].some((v, k) => !(k % 2) && Math.hypot(v + this.ox - s.x, u.rings[0][k + 1] + this.oz - s.z) < 62))) : s.build(g); g.position.set(s.mapped ? 0 : -this.ox, H(s.x, s.z), s.mapped ? 0 : -this.oz); this.group.add(g); this.spots.push(g); g.updateMatrixWorld(true); yield 1; }
    const stand = base => { const g = new THREE.Group(); g.position.set(-this.ox, base, -this.oz); this.group.add(g); return g; }; this.hand = []; yield* erect(this.claims, base => { const g = stand(base); this.hand.push(g); return g; });
    { const g = stand(0); this.schools = this.places.signs.filter((s,i,all) => s[4] === SCHOOL && !all.slice(0,i).some(a => a[4] === SCHOOL && Math.hypot(s[0]-a[0],s[1]-a[1]) < 8)); dressPlaces(g, this.places.signs, this.claims, H); g.updateMatrixWorld(true); this.claims = this.places = null; yield; }
    yield* street(this, stand, season);
    if (sea) { const g = stand(0); buildSeafront(g, (x, z) => Math.floor(x / TILE) === this.i && Math.floor(z / TILE) === this.j, masts, this.solid); g.updateMatrixWorld(true); yield 1; }
    const basins = basinsOn(this.i, this.j), wet = river.water[this.i + '_' + this.j];
    if (wet || basins.length) { const g = stand(0), over = (x, z) => { let y = -Infinity; this.deck?.each(x - this.ox, z - this.oz, h => { if (h > y) y = h; }); return y; }, mine = (x, z) => Math.floor(x / TILE) === this.i && Math.floor(z / TILE) === this.j; if (wet) buildRiver(g, mine, this.solid, over); buildHarbor(g, basins, mine, this.solid, over); g.updateMatrixWorld(true); yield 1; }
    this.crossings=crossings(this.W.bars,this.W.things.signal); this.rides=pieces(this.W.cycle,this.ox,this.oz,this.W.stop.map(([a,b,c,d])=>[(a+c)/2,(b+d)/2]));
    yield;
    this.map = drawTile(this.W, this.ox, this.oz, this.deck);
    yield;
    this.soft = softGround(this.W.green);
    for (const u of this.W.units) u.walls = null; this.W.green = this.W.marks = this.W.bars = null; this.W.blocks = this.W.blocks.map(b => b.map((v, k) => v + (k % 2 ? this.oz : this.ox))); yield;
    // The photographs were asked for when the walls went up. Give them a moment, unless the rider is nearly here.
    this.update(world.camera.position.x,world.camera.position.z,world.camera.position.y);
    if (world.renderer) yield* warm(world.renderer,this.group,world.sent??=new WeakSet(),world.shaders,!!MOBILE && !world.hurry);
    if (REACH.hide) yield* hideAll(this.group);
    // Keep the distant mesh intact until the complete local replacement is ready.
    for(const o of this.mine) o.visible=true;
    this.aloft(world.aloft);
    this.update(world.camera.position.x,world.camera.position.z,world.camera.position.y);
    scene.add(this.group);
    this.group.visible=true;
    if (REACH.hide) behind.stand(this, this.walls); this.walls = null;
    this.ready = true; far.hide(this.i, this.j, true); world.changed++;
  }
  /** The backs of the parapets are only drawn for who can see them. */
  aloft(on) { if (this.parapets) this.parapets.visible = !!on; }
  update(x, z, y) { x -= this.ox; z -= this.oz; for (const f of this.ups) f(x, z, y); this.shelf.settle(); }
  end(world) {
    behind.drop(this);
    this.dropSigns?.(); this.dropStops?.(); this.dropPlaques?.(); world.traffic.drop(this); world.solid.drop(this); world.scene.remove(this.group); world.far.hide(this.i, this.j, false);
    world.bin.add(this.leftovers());
    this.spots.length = 0; this.ready = false; world.changed++;
  }
  /** What the square leaves behind on the graphics card, one thing at a time. Freeing a batch of copies takes three.js a few
      milliseconds, and a whole square's in one frame stopped the game for half a second. The plain shapes go first: the fewer
      there are, the faster three.js finds what belongs to a batch. */
  leftovers() {
    const shared = new Set(), spotGeos = new Set(), first = [], then = [];
    for (const g of this.spots) g.traverse(o => { if (o.geometry) spotGeos.add(o.geometry); });
    this.group.traverse(o => { if (o.isInstancedMesh) { if (!spotGeos.has(o.geometry)) shared.add(o.geometry); then.push(() => o.dispose()); }
      else if (o.userData.landmark) first.push(() => { o.geometry.dispose(); if (!o.userData.keep) o.material.map?.dispose(); if (o.userData.once) o.material.dispose(); }); });
    for (const o of this.mine) if (!o.isInstancedMesh && !shared.has(o.geometry)) first.push(() => o.geometry.dispose());
    for (const g of spotGeos) first.push(() => g.dispose());
    return [...first, ...then];
  }
}
function startWorker() {
  const worker=new Worker(new URL('./pavement.worker.js',import.meta.url),{type:'module'});
  worker.postMessage({terrain:{h:land.h,nx:land.nx,nz:land.nz,x0:land.x0,z0:land.z0,under:land.under,zone:land.zone,rings:land.rings,wall:land.wall}});
  return worker;
}
/** What the worker needs of a tile. */
const request = (raw,i,j) => ({ox:i*TILE,oz:j*TILE,raised:raw.raised,
  units:raw.units,setbacks:raw.setbacks,hoods:raw.hoods,
  land:hasWoods(i,j) ? {edges:raw.edges,pond:raw.pond,green:raw.green,floor:raw.floor,slabs:plan.slabs[i+'_'+j]} : null,
  edges:(raw.edges??[]).filter(e=>!e[8]),lamps:(raw.lamps??[]).concat((raw.road?.lamps??[]).map(([x,z,,a])=>[x*.1,z*.1,a,0])),border:borders(i,j)});
/** Adds one lot of what the worker worked out besides the pavement. */
function gather(state,{roofs,land}) {
  const extra=state.extra??={roofs:new Map()};
  for(const [house,plan] of roofs??[]) extra.roofs.set(house,plan);
  if(land) extra.land=land;
}
function showFlightDetail(tiles,x,z,height) {
  // Keep collision data available for a quick descent. Swap only after
  // the skyline mesh exists, and let an in-progress build finish normally.
  for (const t of tiles.at.values()) if (t.ready) {
    const detail = height >= 90 && tiles.world.hi && tiles.far(t.i,t.j,x,z) < BOOST_DETAIL;
    const simple = height >= 90 && !detail && !!tiles.world.far.G.get(tiles.key(t.ox,t.oz))?.houses;
    if (t.group.visible === simple) {
      t.group.visible = !simple;
      tiles.world.far.hide(t.i,t.j,!simple);
    }
  }
}

export class Tiles {
  at = new Map(); files = new Map(); changed = 0; job = null; workerFails = 0;
  constructor(world, list, hi) { this.world = Object.assign(world, { changed: 0, hi, bin: makeBin() }); this.has = new Set(list.map(t => t.join())); this.near = MOBILE?.near ?? (hi ? 480 : 300); this.keep = this.near + (MOBILE ? 175 : 245); }
  key(x, z) { return Math.floor(x / TILE) + ',' + Math.floor(z / TILE); }
  tile(x, z) { const t = this.at.get(this.key(x, z)); return t?.mask ? t : null; }
  height(x, z, y) { const t = this.tile(x, z), h = t ? t.height(x - t.ox, z - t.oz, y) : H(x, z), k = rise(x, z); return Math.max(k ? Math.max(h, H(x, z) + k) : h, steps(x, z, y)); }
  ceiling(x, z, y) { const t = this.tile(x, z); return t?.deck ? t.deck.ceiling(x - t.ox, z - t.oz, y) : Infinity; }
  under(x, z, y) { const t = this.tile(x, z); return !!t?.deck?.under(x - t.ox, z - t.oz, y); }
  /** How high the lowest thing over a street or a tunnel hangs; Infinity under the sky. */
  overhead(x, z, y) { const t = this.tile(x, z); return t?.deck?.overhead(x - t.ox, z - t.oz, y ?? this.height(x, z)) ?? Infinity; }
  known(x, z) { return !!this.tile(x, z)?.mask; }
  /** What one rides on: a name of softGround.js, or the pavement or the road. */
  surface(x, z) { const t = this.tile(x, z); return t ? softAt(t.soft, x - t.ox, z - t.oz) ?? (t.paved(x - t.ox, z - t.oz) ? 'paving' : 'road') : 'road'; }
  raised(x, z) { const t = this.tile(x, z); return !!t && t.paved(x - t.ox, z - t.oz); }
  open(x, z) { return this.has.has(this.key(x, z)); }
  far(i, j, x, z) { return Math.hypot(Math.max(i * TILE - x, 0, x - (i + 1) * TILE), Math.max(j * TILE - z, 0, z - (j + 1) * TILE)); }
  file(i, j) { const k = (i >> 1) + '_' + (j >> 1); if (!this.files.has(k)) this.files.set(k, { t: 0, p: fetch(`${WORLD}${k}.json`).then(r => { if (!r.ok) throw Error('missing ' + k); return r.json(); }).then(d => this.files.get(k).d = d).catch(e => { console.warn(e.message); setTimeout(() => this.files.delete(k), 4000); }) }); return this.files.get(k); }
  /** Which tiles should stand, nearest first. */
  wanted(x, z, r = this.near) { const o = [], a = Math.floor((x - r) / TILE), b = Math.floor((x + r) / TILE), c = Math.floor((z - r) / TILE), d = Math.floor((z + r) / TILE); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const q = this.far(i, j, x, z); if (q < r && this.has.has(i + ',' + j)) o.push([q, i, j]); } return o.sort((p, q) => p[0] - q[0]); }
  prepare(raw,i,j) {
    if (!raw?.raised?.length || this.worker===null) return;
    try {
      this.worker??=startWorker();
      // Only one tile builds at a time. Decode the rest of it during triangulation.
      const state={pending:true}, worker=this.worker, id=this.asked=(this.asked??0)+1;
      const fail=(permanent=true)=>{
        if(!state.pending) return;
        clearTimeout(timer);
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        worker.terminate();
        this.worker=permanent || ++this.workerFails>=2 ? null : undefined;
        state.pending=false;
      };
      const timer=setTimeout(()=>fail(false),4000);
      worker.onerror=worker.onmessageerror=()=>fail(true);
      // Two answers: the pavement, which the tile waits for, then what it can also work out for itself if it gets there first.
      worker.onmessage=({data})=>{
        if(data.id!==id) return;
        if(data.extra) return gather(state,data.extra);
        clearTimeout(timer);
        this.workerFails=0;
        state.data=data;
        state.pending=false;
      };
      worker.postMessage({id,high:this.world.hi,...request(raw,i,j)});
      return state;
    } catch {
      this.worker?.terminate();
      this.worker=null;
    }
  }
  /** One frame's share of the work. */
  step(x, z, ms, lead = [0, 0], height = 0) {
    const start = performance.now();
    this.world.hurry = ms>=40;
    this.world.bin.empty(this.world.hurry ? ms / 2 : 1.5 + Math.min(3, this.world.bin.left / 1500)); // more when much has piled up
    planTiles(this,x,z,lead,ms>=40,start,height);
    showFlightDetail(this,x,z,height);
    if (!this.job) {
      for (const [k,t] of this.at) if(this.far(t.i,t.j,x,z)>this.keep &&
          !(MOBILE && this.queue.some(([,i,j]) => i===t.i && j===t.j))){
        t.end(this.world); this.at.delete(k);
        if(ms<40) return true;
      }
      const want=this.queue;
      for (const [, i, j] of want) { const f = this.file(i, j), k = i + ',' + j; if (this.at.has(k) || !f.d) continue; const t = new Tile(i, j, this.world.solid); this.at.set(k, t); const raw=f.d[i + '_' + j] ?? {};
        this.job=t.build(raw,this.world,this.prepare(raw,i,j));
        // Posting terrain to the worker can spend the whole frame allowance.
        // Defer only on creation. An existing job always gets its next slice.
        if (MOBILE && !this.world.hurry && performance.now()-start >= ms) return true;
        break;
      }
    }
    if (!this.job) return false;
    // Include queue planning and worker setup in the mobile budget. Always
    // advance at least once so a slow frame cannot stall a tile indefinitely.
    const end = (MOBILE && !this.world.hurry ? start : performance.now()) + ms;
    do {
      const r = this.job.next();
      if (r.done) { this.job = null; break; }
      if (r.value === 1 && ms < 100) break;
    } while (performance.now() < end);
    return true;
  }
  /** Builds what lies round a place at once, for a jump across town. */
  async settle(x, z, r, tick) { const want = this.wanted(x, z, r); await Promise.all(want.map(([, i, j]) => this.file(i, j).p)); const left = () => want.filter(([, i, j]) => !this.at.get(i + ',' + j)?.ready).length, n = left() || 1; for (let g = 0; left() && g < 4000; g++) { this.step(x, z, 40); tick?.(1 - left() / n); await new Promise(q => setTimeout(q, 0)); } }
  get ready() { return [...this.at.values()].filter(t => t.ready); }
  update(x, z, y) { for (const t of this.at.values()) if (t.ready && t.group.visible) t.update(x, z, y); }
  aloft(on) { if (!!on === !!this.world.aloft) return; this.world.aloft = on; for (const t of this.at.values()) if (t.ready) t.aloft(on); }
  signals(p) { for (const t of this.at.values()) if (t.ready && t.group.visible) t.signals(p); }
  blocks(x, z) { const k = this.world.changed + ':' + Math.round(x / 60) + ',' + Math.round(z / 60); if (k !== this.bk) { this.bk = k; this.bl = this.ready.flatMap(t => t.W.blocks).filter(b => Math.hypot(b[0] - x, b[1] - z) < 330); } return this.bl; }
}

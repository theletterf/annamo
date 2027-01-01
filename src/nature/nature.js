import {parkSeat, fountain, parasol, dock, terminal, shelter, visors} from '../street/streetFurniture.js';
import {shelterFaces} from '../street/shelterAds.js';
import {season,leafTint} from '../sky/season.js';
import {esmorzar,terrace,terraceFar,wasteBin} from '../street/terrace.js';
import benchParts from '../street/metalBench.json';
import { THREE, hash, rod, merge, box, ball, tint, traced, pick, lerp } from '../shared/util.js';
import { lower, TILE } from '../shared/land.js';
import { wood, rootBed, palmCrown, fanCrown, soilBed } from './trees.js';
import { crown, farCrown } from './crown.js';
import { sway } from '../sky/breeze.js';
import { photo, relief } from '../buildings/textures.js';
import { parkedBike, dockedMat } from '../traffic/bike.js';
import { wet } from '../sky/weather.js';
import { scuff } from '../buildings/grime.js';
import { PROPS, inPark, seafront, spots } from '#city/scenery';
import * as FACTS from '#city/facts';
export { wind } from '../sky/breeze.js';
let flora = null;
function seeds(hi) {
  const leafMat = map => sway(new THREE.MeshStandardMaterial({ map: photo(map), alphaTest: .42, side: THREE.DoubleSide, roughness: .8, vertexColors: true }), 'crown', { leaves: 1024, more: q => {
    // The tint of a tree colors its leaves, not its wood.
    q.vertexShader = 'varying float vLeaf;\n' + q.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvLeaf=step(-.5,aHinge.w); if(vLeaf<.5) vColor.rgb=color.rgb;');
    q.fragmentShader = 'varying float vLeaf;\n' + q.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', 'float transmission=pow(max(0.,dot(directionalLights[0].direction,-normalize(vViewPosition))),3.); outgoingLight+=vLeaf*diffuseColor.rgb*vec3(.84,.99,.32)*directionalLights[0].color*(.012+.085*transmission);\n#include <opaque_fragment>');
  } });
  const mat = leafMat('foliage');
  // pines and their like: the same leaves' wind and light, with needles for leaves
  const needled=leafMat('needles');
  const fanLeaved=leafMat('ginkgo'), hearts=leafMat('mulberry'), whips=leafMat('weeping');
  for(const m of [mat,needled,fanLeaved,hearts,whips]) m.userData.retro='crown';
  const leafy=(kind,lobed=false,m=mat)=>[crown(kind,lobed,hi),m,{cell:kind==='round'?80:160,far:hi?80:50,lod:{geo:farCrown(kind,lobed)}}];
  const bark=(name)=>new THREE.MeshStandardMaterial({
    map:photo(name),normalMap:relief(name),normalScale:new THREE.Vector2(.82,.82),
    vertexColors:true,roughness:.93,userData:{retro:'stem'}
  });
  const stem=(palm,name)=>[wood(palm),sway(bark(name),'stem'),{
    cell:75,far:hi?81:53,lod:{geo:wood(palm,true),far:330}
  }];
  const palmLeaves=new THREE.MeshStandardMaterial({map:photo('fronds'),alphaTest:.32,
    side:THREE.DoubleSide,roughness:.86,vertexColors:true});
  const fans=palmLeaves.clone();
  fans.alphaTest=0;
  palmLeaves.userData.retro=fans.userData.retro='palm';
  sway(palmLeaves,'palm');
  sway(fans,'palm');
  fans.color.setRGB(.63,.91,.72);
  const localRoots=bark('plane');
  localRoots.userData.retro='none';
  localRoots.side=THREE.DoubleSide;
  const plane=stem(false,'bark');
  plane[1].color.setRGB(.64,.62,.56);
  const bole=(shape,name,r,g,b)=>{ const s=stem(shape,name); s[1].color.setRGB(r,g,b); return s; };
  return {
    fan:[fanCrown(),fans,{cell:60,far:hi?72:43,lod:{geo:fanCrown(true),far:330}}],
    round:leafy('round'), lobed:leafy('round',true), wide:leafy('wide'), spire:leafy('spire'), oval:leafy('oval'),
    umbrella:leafy('umbrella',true,needled), aleppo:leafy('aleppo',false,needled), column:leafy('column',false,needled), cone:leafy('cone',false,needled),
    bottle:leafy('bottle'), olive:leafy('olive'),
    ginkgo:leafy('ginkgo',true,fanLeaved), magnolia:leafy('magnolia',false,fanLeaved), mulberry:leafy('mulberry',true,hearts), orange:leafy('orange',false,hearts),
    willow:leafy('willow',true,whips), pepper:leafy('pepper',false,whips),
    pineStem:bole('pine','plane',1.5,1.08,.86), bottleStem:bole('bottle','palm',.78,.9,.66),
    kurrajongStem:bole('kurrajong','palm',.78,.9,.66), oliveStem:bole('olive','plane',1.2,1.18,1.08), ombuStem:bole('ombu','plane',1.35,1.25,1.05),
    trunk:stem(false,'plane'), plane, palmStem:stem(true,'palm'),
    roots:[rootBed(),localRoots,{cell:50,far:hi?36:20,shadow:false}],
    pit:[soilBed(),
         new THREE.MeshStandardMaterial({map:photo('treeSoil'),vertexColors:true,roughness:1,color:0xbba389,userData:{retro:'none'}}),
         {far:140,shadow:false}],
    palm:[palmCrown(),palmLeaves,{cell:60,far:hi?72:43,lod:{geo:palmCrown(true),far:330}}]
  };
}
let botany={};
export function setBotany(data) { botany=data; }
const thinned=new Map();
export const tileBotany=(i,j)=>thinned.get(i+'_'+j) ?? botany[i+'_'+j];
/** Some of a tile's trees make room for steps and the like: the list of species has to lose the same ones, or all would lose their kind. */
export function thin(i,j,trees,free) {
  const k=i+'_'+j, all=botany[k], left=trees.map(free);
  // Below the wall by the sea nearly everything is a palm, so a tree of unknown kind is taken for one.
  if(all?.length===trees.length) {
    const kinds=[...all].map((c,n)=>c==='-' && lower(trees[n][0]+i*TILE,trees[n][1]+j*TILE) ? 'd' : c).filter((_,n)=>left[n]);
    if(kinds.join('')!==all) thinned.set(k,kinds);
  }
  return trees.filter((_,n)=>left[n]);
}

// Crown width, total height, silhouette, foliage tint, trunk of its own. A shared mesh for
// each silhouette keeps avenues of different species instanced together.
const trees = {
  p:[1.14,1.15,'round','#fffde3'], h:[.94,.97,'round','#c4dcac'],
  k:[1.3,1.42,'round','#a9c496'], // a hackberry of sixty years
  s:[1.02,.92,'wide','#e2edaf'], t:[1.26,1.08,'wide','#f0ea9e'],
  m:[.87,.85,'wide','#dbefa7'], b:[.92,.9,'bottle','#cfe6a4','kurrajongStem'],
  B:[.92,.9,'bottle','#cfe6a4','bottleStem'],
  j:[1.03,.96,'wide','#c6d6bc'], r:[.68,.74,'round','#d3ac92'],
  o:[.56,.68,'round','#99ba85'], q:[.91,.92,'round','#8aa589'],
  c:[.44,1.29,'spire','#859e87'], l:[.97,1.06,'round','#d1e5ab'],
  e:[.67,1.36,'spire','#a2c3b4'], a:[.82,.9,'round','#c8dca8'],
  w:[.88,1.42,'fan'], d:[1.18,.97,'palm'],
  n:[1.02,1.12,'umbrella','#c2d29a','pineStem'], v:[.95,1.08,'aleppo','#d6dcae','pineStem'],
  z:[.88,1.15,'cone','#a9c4b0'], y:[1,1.05,'column','#8fa982'],
  x:[.86,.98,'oval','#b9d39a'], i:[.86,.84,'olive','#d5ded2','oliveStem'],
  g:[.98,.98,'wide','#c2dc9c','bottleStem'], f:[1.22,.98,'wide','#8caa78','ombuStem'],
  G:[.84,1.06,'ginkgo','#e6eeb8'], M:[.94,.98,'magnolia','#cfe0b8'], R:[1.04,.86,'mulberry','#e4efb4'],
  O:[.66,.76,'orange','#d8ecc0'], W:[1.08,.98,'willow','#eef2c0'], P:[.92,.9,'pepper','#e0e8c4']
};
// How high up each shape holds a line that is thrown at it.
const HOLD={umbrella:7.6,aleppo:7,bottle:6.6,column:8,cone:7,olive:3.8,ginkgo:7,magnolia:6,mulberry:5.5,orange:5,willow:7,pepper:5.5};
export function* plant(t,hi) {
  flora??=seeds(hi);
  const groups={round:[],lobed:[],wide:[],spire:[],oval:[],umbrella:[],aleppo:[],column:[],cone:[],bottle:[],olive:[],ginkgo:[],magnolia:[],mulberry:[],orange:[],willow:[],pepper:[],palm:[],fan:[]}, planes=[], trunks=[], pits=[], stems=[], roots=[];
  const boles={pineStem:[],bottleStem:[],kurrajongStem:[],oliveStem:[],ombuStem:[]};
  const data=tileBotany(t.i,t.j), S=t.seed;
  t.limbs=[];
  t.W.trees.forEach(([x,z,k],i)=>{
    const code=data?.length===t.W.trees.length ? data[i] : '-';
    const [width,height,shape,color,bole]=trees[code]??trees[['p','a','d','n'][k]];
    const pine=shape==='umbrella' ? FACTS.PINE_SIZE : 1; // Rome's pines are old and tall
    const a=x+t.ox,b=z+t.oz, s=(.83+.33*hash(i,3,S))*(inPark(a,b) ? .72 : 1)*pine; // the trees of such a park are a few years old
    const pos=[x,t.height(x,z),z,hash(i,S)*6.3];
    const row=[...pos,[width*s,height*s,width*s]];
    const isPlane=code==='p' || (!trees[code] && k===0);
    if(color) {
      const tone=new THREE.Color(color).multiplyScalar(.86+.24*hash(i,5,S));
      const tint=leafTint(trees[code]?code:['p','a'][k],season,hash(i,9,S));
      if(tint) tone.multiply(new THREE.Color(...tint));
      row.push(tone);
      const r=Math.sqrt(width)*s;
      (isPlane ? planes : bole ? boles[bole] : trunks).push([...pos,[r,height*s,r]]);
    } else {
      stems.push([...pos,row[4]]);
      row.push(new THREE.Color().setRGB(.83+.29*hash(i,6,S),.87+.22*hash(i,7,S),.72+.28*hash(i,8,S)));
    }
    const rootScale=Math.min(1.04,s*Math.sqrt(width)*1.15);
    const rootTint=isPlane ? new THREE.Color().setRGB(1.18,1.27,1.05) : new THREE.Color(0xffffff);
    roots.push([...pos,[rootScale,s,rootScale],rootTint]);
    groups[isPlane ? 'lobed' : shape].push(row);
    t.limbs.push([a,pos[1]+(color ? HOLD[shape] ?? 6.2 : 7.3)*(color ? height*s : row[4][1]),b,color ? Math.min(1.3,width*s) : 0]); // where a line holds: high in the crown
    if(t.paved(x,z)) pits.push([x,pos[1],z,.785,1]);
    const w=.16;
    t.solid.push(Object.assign([a-w,b-w,a+w,b+w],{slim:true}));
    t.solid.push(Object.assign([a-w,b+w,a+w,b-w],{slim:true}));
  });
  for(const [k,rows] of Object.entries(groups)) if(rows.length) { t.many(flora[k],rows); yield; }
  t.many(flora.plane,planes);
  t.many(flora.trunk,trunks);
  t.many(flora.palmStem,stems);
  for(const [k,rows] of Object.entries(boles)) t.many(flora[k],rows);
  t.many(flora.roots,roots);
  t.many(flora.pit,pits);
  yield;
}
export const lit = { bulb: new THREE.MeshStandardMaterial({
  color:'#fff3d8', emissive:'#ffcf8a', emissiveIntensity:0
}) };
let ware = null;
function wares() {
  const m = scuff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15 })), g = '#3c4440', K = {};
  const hoop = x => tint(new THREE.TorusGeometry(.36, .025, 5, 12, Math.PI).translate(x, .45, 0), '#a9adaf');
  const bulb = lit.bulb;
  K.lanternPost = [merge([rod([0,-.25,0],[0,.65,0],.105,g,.08), rod([0,.6,0],[0,5.25,0],.075,g,.05)]), m, { far: 800 }];
  K.wallLamp = [merge([rod([0, 4.7, 0], [0, 5.1, .75], .028, '#1d1f1e'), rod([0, 5.2, 0], [0, 5.1, .75], .018, '#1d1f1e'), box(.1, .7, .06, 0, 4.95, .03, '#1d1f1e'), box(.26, .06, .26, 0, 5.02, .75, '#1d1f1e'), box(.3, .05, .3, 0, 4.62, .75, '#1d1f1e'), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => rod([a * .11, 4.62, .75 + b * .11], [a * .12, 5, .75 + b * .12], .012, '#1d1f1e'))]), m, { far: 800 }];
  K.lamp = [PROPS.lamp?.() ?? merge([rod([0, 0, 0], [0, 1, 0], .11, g, .09), rod([0, 1, 0], [0, 7.6, 0], .07, g, .05), rod([0, 7.5, 0], [0, 7.7, 1.7], .035, g), rod([0, 4.6, 0], [0, 4.7, -.8], .03, g), box(.3, .1, .75, 0, 7.7, 1.75, g), box(.24, .08, .4, 0, 4.7, -.85, g)]), m, PROPS.lampFar ? { far: 30, cell: 100, lod: { geo: PROPS.lampFar(), far: 800 } } : { far: 800 }]; // every ring and flute only for lamps close by
  // a pale post on a concrete foot, a fork, and a round head on it
  K.disc = [merge([rod([0, -.1, 0], [0, 1.1, 0], .15, '#a5a198', .1, 10), rod([0, 1.1, 0], [0, 7.3, 0], .085, '#c9cbc7', .06), rod([0, 7.2, 0], [-.34, 8.05, 0], .035, '#c9cbc7'), rod([0, 7.2, 0], [.34, 8.05, 0], .035, '#c9cbc7'), rod([0, 8.08, 0], [0, 8.24, 0], .52, '#565b5a', .4, 18)]), m, { far: 800 }]; K.discBulb = [rod([0, 8.03, 0], [0, 8.09, 0], .4, '#fff', .4, 18), bulb, { far: 800, shadow: false }];
  K.metalBench=[PROPS.bench?.() ?? merge(benchParts.map((part,i)=>traced(part,i===2?'#a6aaa5':'#515854'))),m,{far:110}];
  K.bench = [parkSeat(),m,{far:145}];
  K.rack = [merge([-1.6, -.8, 0, .8, 1.6].flatMap(x => [hoop(x), rod([x - .36, 0, 0], [x - .36, .45, 0], .025, '#a9adaf'), rod([x + .36, 0, 0], [x + .36, .45, 0], .025, '#a9adaf')])), m, { far: 210 }];
  K.bus = [(PROPS.shelter ?? shelter)(),m,{far:210}];
  K.shelterGlass = [box(3.64,2.19,.018,0,1.27,.62),new THREE.MeshStandardMaterial({
    color:'#93bcc2',transparent:true,opacity:.22,roughness:.22,depthWrite:false
  }),{far:94,shadow:false}];
  K.fount = [(PROPS.fountain ?? fountain)(),m,{far:120}];
  K.urbanBin=[(PROPS.basket ?? wasteBin)(),m,{far:105}];
  K.cups=[esmorzar(),m,{far:32,cell:64,shadow:false}];
  const near={far:30,cell:40}; // all details only for the tables close by
  K.terrace=[terrace(),m,{...near,lod:{geo:terraceFar(),far:130}}];
  K.table = [terrace('#8a969a','#cac8bd'),m,{...near,lod:{geo:terraceFar('#8a969a','#cac8bd'),far:130}}];
  K.post = [dock(),m,{far:135}];
  K.pillar = [terminal(),m,{far:165}];
  K.signal = [PROPS.signal?.() ?? merge([...visors([3.22,2.95,2.68]),rod([0, 0, 0], [0, 3.3, 0], .055, '#4c524e'), box(.28, .85, .2, 0, 2.95, .1, '#1d1f1e'), box(.28, .5, .2, 0, 2.05, .1, '#1d1f1e')]), m, { far: 260 }];
  K.walk = [PROPS.walk?.() ?? merge([...visors([2.43,2.18]),rod([0, 0, 0], [0, 2.6, 0], .05, '#4c524e'), box(.26, .52, .2, 0, 2.3, .1, '#1d1f1e')]), m, { far: 160 }];
  K.mast = [merge([rod([0, 0, 0], [0, 5.6, 0], .09, '#4c524e', .07), rod([0, 5.5, 0], [0, 5.8, 3.4], .055, '#4c524e', .04)]), m, { far: 260 }];
  K.bulb = [PROPS.lampGlow?.() ?? merge([box(.22, .03, .6, 0, 7.64, 1.75), box(.18, .03, .3, 0, 4.65, -.85)]), bulb, { far: 800, shadow: false }]; K.wallBulb = [box(.19, .32, .19, 0, 4.82, .75), bulb, { far: 800, shadow: false }];
  K.shade = [parasol(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }), { far: 300 }]; K.bike = [parkedBike(), dockedMat, { far: 130 }];
  // containers: a rounded grey body on feet, the lid in the colour of what goes in, and a mouth on the pavement side
  const WASTE = ['#5b6063', '#8a5a33', '#e2bb22', '#2463ad', '#2f8a4e'];
  K.bins = WASTE.map((c, t) => { if (PROPS.bin) return [PROPS.bin(c, t), m, { far: 210 }]; const sh = new THREE.Shape(); sh.moveTo(-.5, .12); sh.lineTo(.5, .12); sh.lineTo(.55, 1.1); sh.quadraticCurveTo(.55, 1.5, .1, 1.56); sh.lineTo(-.25, 1.56); sh.quadraticCurveTo(-.55, 1.5, -.55, 1.1); sh.closePath(); const body = new THREE.ExtrudeGeometry(sh, { depth: 1.26, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -.63).rotateY(-Math.PI / 2), g0 = tint(body, '#8f9597'), p = g0.attributes.position, k = g0.attributes.color, L = new THREE.Color(c); for (let i = 0; i < p.count; i += 3) if ((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 > 1.13) for (let q = 0; q < 3; q++) L.toArray(k.array, (i + q) * 3);
    return [merge([g0, box(.72, .3, .05, 0, 1.2, .55, t === 0 || t === 1 ? c : '#17191a'), box(.42, .34, .02, 0, .72, .56, c), box(1.2, .06, .05, 0, .2, .53, '#3b3f41'), ...[-.5, .5].flatMap(x => [...[-.38,.38].map(z=>rod([x-.05,.066,z],[x+.05,.066,z],.066,'#212326'))])]), m, { far: 210 }]; });
  K.topBins = PROPS.topBin ? WASTE.map((c, t) => [PROPS.topBin(c, t), m, { far: 210 }]) : K.bins; // where the city says so, in TOP_BINS
  K.man = (PROPS.men ?? [['#ff3a28', 2.43], ['#35ff86', 2.18]]).map(([c, y]) => [new THREE.CircleGeometry(.085, 10).translate(0, y, .205), new THREE.Color(c)]); K.lens = [['#ff2a1c', 3.22], ['#ffb019', 2.95], ['#2bff7a', 2.68]].map(([c, y]) => [new THREE.CircleGeometry(.09, 10).translate(0, y, .215), new THREE.Color(c)]); K.glow = new THREE.MeshBasicMaterial({ color: '#fff' }); return K;
}
export function* furnish(t) {
  ware ??= wares(); const K = ware, T = t.W.things, y = (x, z) => Math.max(t.height(x, z), seafront(x + t.ox, z + t.oz)), at = (l, off = 0) => l.map(r => [r[0], y(r[0], r[1]), r[1], -r[2] + off, 1]), slim = t.W.lamps.filter(l => !l[3] && inPark(l[0] + t.ox, l[1] + t.oz)).map(([x, z, a]) => [x, y(x, z), z, a, 1]), lamps = t.W.lamps.filter(l => !l[3] && !inPark(l[0] + t.ox, l[1] + t.oz)).map(([x, z, a]) => [x, y(x, z), z, a, 1]);
  const lanterns = t.lanterns.map(l => l.wall ?? l.pose);
  const lanternPosts = t.lanterns.filter(l => !l.wall).map(l => l.pose);
  t.lanterns = null;
  const discs = t.W.lamps.filter(l => l[3] === 3).map(([x, z, a]) => [x, y(x, z), z, a, 1]); t.many(K.disc, discs); t.many(K.discBulb, discs);
  // where a line holds: on the arm of a lamppost, or in the fork under a round one
  t.poles = [...lamps.map(([x, y, z, a]) => [x + t.ox + Math.sin(a) * .9, y + 7.6, z + t.oz + Math.cos(a) * .9, 0]), ...discs.map(([x, y, z]) => [x + t.ox, y + 7.2, z + t.oz, 0])];
  // Share the parked vehicles' contact pass, including on low quality.
  t.bases=[...lamps,...slim,...discs,...lanternPosts].map(([x,y,z])=>[x,y,z,0,.54,.54]);
  t.many(K.lamp, lamps); t.many(K.bulb, lamps); if (slim.length) { const { post, glow } = spots(); t.many([post, K.lamp[1], { far: 500 }], slim); t.many([glow, lit.bulb, { far: 500, shadow: false }], slim); } yield; t.many(K.lanternPost, lanternPosts); t.many(K.wallLamp, lanterns); t.many(K.wallBulb, lanterns); yield;
  const benches=at(T.bench).map((r,i)=>[r[0],r[1],r[2],r[3]+(T.bench[i][3]>0?0:Math.PI),1]);
  for(const [x,y,z,a] of benches) t.bases.push([x,y,z,a,1.63,.52]);
  for(const [x,y,z,a] of at(T.bins)) t.bases.push([x,y,z,a,1.24,.82]);
  // Use matching metal seats and bins around transit stops and café terraces.
  const hubs=[...T.bus,...T.flag,...T.table];
  const metal=r=>hubs.some(([x,z])=>Math.abs(x-r[0])+Math.abs(z-r[2])<8)||hash(Math.floor((r[0]+t.ox)/65),Math.floor((r[2]+t.oz)/65),93)<.22;
  t.many(K.bench,benches.filter(r=>!metal(r)));
  t.many(K.metalBench,benches.filter(metal));
  t.many(K.rack, at(T.rack)); yield; const top = r => !!FACTS.TOP_BINS?.some(([x, z, far]) => Math.hypot(r[0] + t.ox - x, r[1] + t.oz - z) < far);
  for (const [kit, on] of [[K.bins, false], [K.topBins, true]]) kit.forEach((k, i) => t.many(k, T.bins.filter(r => r[3] === i && top(r) === on).map(r => [r[0], y(r[0], r[1]), r[1], r[2], 1]))); yield;
  const stops=at(T.bus).map((r,i)=>[r[0],r[1],r[2],r[3]+(T.bus[i][3]>0?Math.PI:0),1]);
  t.adFaces=shelterFaces(stops,t.ox,t.oz);
  t.many(K.bus,stops);
  t.many(K.shelterGlass,stops);
  t.many(K.fount,at(T.fount));
  t.many(K.urbanBin,at(T.basket)); yield;
  // café tables, on pavements broad enough for them
  const tables = t.tables = T.table.map(r => [r[0], y(r[0], r[1]), r[1], r[2], 1, r[3], r[4], r[5]]), row = r => r.slice(0, 5); // terrace and parasol: tools/passes/terraces.py
  // all tables of a terrace are of one kind
  const patio=r=>r[5]!==undefined ? hash(r[5],28)<.45 : hash(Math.floor((r[0]+t.ox)/32),Math.floor((r[2]+t.oz)/32),28)<.36;
  t.many(K.table,tables.filter(r=>!patio(r)).map(row));
  const furnished=tables.filter(patio).map(row);
  t.many(K.cups,furnished.filter(r=>hash(r[0],r[2],t.seed)<.58));
  t.many(K.terrace,furnished); t.many(K.shade, tables.filter((r, i) => r[5] === undefined ? i % 3 !== 1 : r[6]).map(r => [...r.slice(0, 4), r[5] === undefined ? 1 : [.94, 1, .94], r[7] ?? pick(['#efe6d2', '#b5382c', '#efe6d2', '#2f5a4c', '#e2b458', '#27405e'], r[5] === undefined ? hash(r[0] / 9 | 0, r[2] / 30 | 0, t.seed) : hash(r[5], 29))])); yield;
  // docks: a row of posts, some with a bike, and the pillar with the map
  const posts = [], pill = [], bikes = []; T.dock.forEach((r, i) => { const [x, z, a, , n] = r, dx = Math.cos(a), dz = Math.sin(a); for (let k = 0; k < n; k++) { const s = (k - n / 2) * .72, X = x + dx * s, Z = z + dz * s; posts.push([X, y(X, Z), Z, -a, 1]); if (hash(i, k, t.seed) < .55) bikes.push([X - dz * .8, y(X, Z), Z + dx * .8, -a + Math.PI, 1]); } const s = -n * .36 - .45; pill.push([x + dx * s, y(x + dx * s, z + dz * s), z + dz * s, -a, 1]); }); t.many(K.post, posts); t.many(K.pillar, pill); t.many(K.bike, bikes); yield;
  // signals: which way each looks is settled by the street beside it; the tall ones carry a second head out over the lanes
  const S = T.signal, at4 = (l, a) => l.map(r => [r[0], y(r[0], r[1]), r[1], r[a], 1]), sig = at4(S.filter(r => r[3] & 5), 2), who = S.filter(r => r[3] & 2), walk = at4(who, 4); t.many(K.signal, sig); t.many(K.walk, walk); t.many(K.mast, at4(S.filter(r => r[3] & 8), 4)); yield;
  const M = new THREE.Matrix4(), dark = new THREE.Color('#111'), lamp = ([g, c], l) => { const im = new THREE.InstancedMesh(g, K.glow, l.length); l.forEach((r, i) => { M.makeRotationY(r[3]).setPosition(r[0], r[1], r[2]); im.setMatrixAt(i, M); im.setColorAt(i, dark); }); im.computeBoundingSphere(); t.own(im, false); return [im, c]; }, lens = sig.length ? K.lens.map(k => lamp(k, sig)) : [], man = walk.length ? K.man.map(k => lamp(k, walk)) : [], off = new THREE.Color('#1a1a1a'); let was = '';
  t.signals = phase => { const k = phase.join(); if (k === was) return; was = k; const go = a => phase[Math.sin(a) * Math.cos(a) > 0 ? 0 : 1]; lens.forEach(([im, c], j) => { sig.forEach((r, i) => im.setColorAt(i, go(r[3]) === j ? c : off)); im.instanceColor.needsUpdate = true; }); man.forEach(([im, c], j) => { who.forEach((r, i) => im.setColorAt(i, (j === 1) === (go(r[2]) === 0) ? c : off)); im.instanceColor.needsUpdate = true; }); };
}

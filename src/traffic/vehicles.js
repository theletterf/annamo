import { RETRO as PLAIN } from '../render/retro.js';
import { cut } from '../render/retroShapes.js';
import { THREE, box, clamp, merge, pick, rod, tint } from '../shared/util.js';
import { sharing } from '../render/warm.js';
import { sitting } from '../people/crowd.js';
import { frontZ, radius, rearZ, scooterWheel } from '../player/scooterWheel.js';
import { coachMeshes } from './busKit.js';
import { dusk, plates, seat, sedanGlass } from './carSeats.js';
import { farCar } from './farCar.js';
import { GLASS, MODELS, carPaint, dress, join } from './fleet.js';
import { GLOSSY, METALLIC } from './carFinish.js';
import { livery } from './livery.js';
import { radiusOf, rollingGeometry } from './rolling.js';
/* The vehicles of the city as shapes. Most come from models; some are drawn here as a silhouette from the side, drawn out to its width. */
const side = (pts, w, col, b = .07) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b * .8, bevelSegments: 2, curveSegments: 5 }); return tint(g.translate(0, 0, -(w - 2 * b) / 2).rotateY(-Math.PI / 2), col); };
const wheel = (x, z, r = .32, w = .2, vents = false) => [tint(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2).translate(x, r, z), '#17181a'), tint(new THREE.CylinderGeometry(r * .62, r * .62, w + .02, 10).rotateZ(Math.PI / 2).translate(x, r, z), '#a7abae'),
  // Asymmetric highlights and dark vents make the turn visible on plain hubs.
  ...Array.from({length:vents?5:0},(_,i)=>{
    const a=2*Math.PI*i/5;
    return tint(new THREE.CylinderGeometry(.075*r,.075*r,w+.026,6).rotateZ(Math.PI/2)
      .translate(x,r+.45*r*Math.sin(a),z+.45*r*Math.cos(a)),i?'#303339':'#ece9e1');
  })];
// the front looks to -z; a silhouette is drawn front first, from -x
const moto = (man) => { const f = [...wheel(0, -.62, .27, .12), ...wheel(0, .58, .27, .14), side([[-.42, .45], [-.2, .32], [.25, .3], [.78, .5], [.86, .74], [.2, .78], [.05, .5], [-.3, .52], [-.4, .95], [-.5, .95], [-.62, .55]], .34, '#fff', .05)], g = [rod([0, .55, -.6], [0, 1.02, -.36], .05, '#222'), rod([-.32, .97, -.26], [.32, .97, -.26], .025, '#222'), box(.24, .08, .62, 0, .78, .34, '#1c1c1e'), box(.2, .1, .05, 0, .6, .84, '#a3161a')]; return { paint: f[4], fix: merge([...f.slice(0, 4), ...g, ...(man ? [rod([0, .84, .28], [0, 1.4, .16], .18, '#2f3a4a'), tint(new THREE.SphereGeometry(.14, 8, 6).translate(0, 1.6, .1), '#33363a')] : [])]) }; };
/** A roof box as one buys them: a smooth shell, low and pointed ahead, full behind. */
function roofBox(y){
  const g=new THREE.SphereGeometry(1,28,14), p=g.attributes.position, soft=(v,k)=>Math.sign(v)*Math.abs(v)**k;
  for(let i=0;i<p.count;i++){
    const x=soft(p.getX(i),.45), up=soft(p.getY(i),.5), z=soft(p.getZ(i),.6), nose=clamp((.35-z)/1.35);
    p.setXYZ(i,x*.44*(1-.28*nose*nose),y+.15+up*(up>0?.2*(1-.55*nose**1.6):.05),.1+z*.97);
  }
  g.computeVertexNormals();
  return tint(g,'#23272b');
}
// Distinct silhouettes on the same chassis keep wheelbases and collision sizes.
function variants(K,hi){
  const bars=(h,span)=>[-.43,.67].flatMap(z=>[
    box(span,.066,.08,0,h+.091,z,'#24292d'),
    ...[-1,1].map(s=>box(.085,.225,.1,s*span*.39,h-.03,z,'#3b4143'))]);
  function add(name,base,parts){
    const kit=dress(merge(parts),{metal:.25,rough:.4});
    K[name]={...K[base],base,geos:K[base].geos.map((g,i)=>i===3?g:join([g,kit]))};
  }
  const h=MODELS.q3.h;
  add('touring','q3',[...[-.43,.67].flatMap(z=>[box(1.14,.03,.07,0,h+.055,z,'#24292d'),
      ...[-1,1].map(s=>box(.07,.15,.09,s*.535,h-.02,z,'#24292d'))]),
    roofBox(h-.034)]);
  add('service','van',[...bars(1.95,1.57),
    ...[-1,1].map(s=>box(.06,.09,3.54,s*.29,2.1,.38,'#b3b8b9')),
    ...Array.from({length:11},(_,i)=>box(.54,.048,.045,0,2.1,-1.16+i*.31,'#80898d')),
    ...[-1,1].map(s=>box(.64,.032,.09,0,2.157,.38+s*.97,'#d67535'))]);
  add('camper','kombi',[box(1.42,.16,2.35,0,MODELS.kombi.h+.036,.26,'#ede7d6'),
    box(.75,.07,.63,0,MODELS.kombi.h+.15,.54,'#526368')]);
  // Light bars stay dark on routine patrols. The bodies share the regular
  // wheel rig and collision dimensions of their donor vehicles.
  const lightBar=(y,z)=>[
    box(1.09,.075,.22,0,y+.024,z,'#242932'),
    box(1.16,.09,.2,0,y+.103,z,'#105ac7'),
    box(.41,.094,.21,0,y+.103,z,'#dae5ed')];
  add('guardia','alto',lightBar(MODELS.alto.h-.03,.15));
  add('ambulance','highVan',[...lightBar(2.59,-.76),
    box(.88,.16,.84,0,2.64,.67,'#ebeedc'),
    ...[-1,1].flatMap(s=>[box(.33,.1,.15,s*.63,2.6,2.6,'#1458bd'),
      box(.09,.46,.12,s*.903,1.66,2.74,'#9b171c')])]);
  K.guardia.go=livery(carPaint({hi,rolling:true}),false,[MODELS.alto.h+.02,.15]);
  K.ambulance.go=livery(carPaint({hi,rolling:true}),true,[2.65,-.76]);
  add('chiller','highVan',[
    side([[-.95,2.55],[-.95,2.78],[-.83,2.9],[-.18,2.9],[-.1,2.57]],1.37,'#ecebe7',.036),
    ...[-1,1].flatMap(s=>Array.from({length:7},(_,i)=>box(.018,.16,.03,s*.685,2.72,-.74+.078*i,'#303a3e'))),
    ...[0,1,2,3].map(i=>box(.97,.035,.04,0,2.61+i*.047,-.99,'#32383c'))]);
  // The passenger model follows the taper of the cargo door recesses.
  add('shuttle','van',[-1,1].flatMap(s=>[.5,1.54].map(z=>
    box(.045,.55,.99,0,0,0,'#1c3038').rotateZ(.125*s).translate(s*.918,1.51,z))));
  for (const parked of [true,false]) {
    const suffix=parked?'Parked':'';
    const scooter=parked?'parked':'moto', bike=parked?'vrxParked':'vrx';
    add('courier'+suffix,scooter,[
      box(.22,.17,.13,0,.746,.65,'#303134'),
      box(.39,.06,.41,0,.81,.76,'#24282c'),
      box(.56,.45,.5,0,1.06,.78,'#dd822a'),
      box(.58,.06,.52,0,1.29,.78,'#25272a'),
      box(.57,.04,.51,0,1.15,.78,'#fef4d4')]);
    add('adventure'+suffix,bike,[
      ...[-1,1].flatMap(s=>[box(.2,.34,.47,s*.27,.73,.68,'#454e55'),
        box(.21,.08,.48,s*.27,.88,.68,'#b4b6b5'),
        box(.12,.05,.024,s*.27,.8,.92,'#ad2821')]),
      side([[-.65,.91],[-.51,1.39],[-.48,1.39],[-.59,.91]],.34,'#425361',.01)]);
  }
  const taxi=carPaint({hi,taxi:true,rolling:true});
  K.taxi.go=taxi;
  return taxi;
}

const PAINT = ['#e9e9e6', '#e9e9e6', '#1b1c1f', '#8d9296', '#5b6066', '#27405e', '#7d1f22', '#c8c5ba', '#39443f', '#b7bcc0', '#884536', '#2f5965', '#ece7d9', '#213047', '#62755f', '#979594', '#481f32', '#b4925b'];
/* our own shapes stand in far off, and where no good model was to be had: the delivery van */
const plain = c => join([c.glass && dress(c.glass, { rough: GLASS }), c.paint && dress(c.paint, { paint: 1, rough: .3, metal: .1 }), dress(c.fix, { rough: .32 })].filter(Boolean));
const plainer = g => PLAIN ? cut(g) : g; // whoever sits on one, with fewer faces
const TAXI_MODEL = 'saloon';
function taxiSign(roof) {
  const z = .05, top = roof + .055, bottom = roof - .035;
  const profile = [[z - .082, bottom], [z + .082, bottom], [z + .064, top - .017],
    [z + .04, top], [z - .04, top], [z - .064, top - .017]];
  return dress(side(profile, .34, '#38d66b', .012), { rough: .4 });
}
/** All kinds of vehicles: length, width, materials and shapes, the finest first. And what lights their lamps. */
export function kinds(hi) {
  const mat = carPaint({ hi }), go = carPaint({ hi, rolling:true }), cab = carPaint({ hi, taxi: true }), K = {}, sign = taxiSign(MODELS[TAXI_MODEL].h);
  const real = (n, far) => { const m = MODELS[n], g = m.lods.map((l, i) => { if (n === 'sedan') sedanGlass(l[0]); const p = i < 2 && plates(n); return seat(p ? join([l[0], p]) : sharing(l[0]), ['kombi','deux','q3'].includes(n)); }); K[n] = { l: m.l, w: Math.min(m.w, 1.95), mat, go, geos: [g[0], g[1], g[2], plain(farCar({ l: m.l, w: Math.min(m.w, 1.85), h: m.h, ...far }))] }; };
  real('sedan',{hood:1.1,belt:.93,tail:.55});
  real('quatre',{hood:.7,tail:.45,belt:.89});
  real('alto', { hood: .7, tail: .1 }); real('fiat5', { hood: .6, tail: .15 }); real('deux', { hood: .9, tail: .3 }); real('q3', { belt: .95, tail: .2 }); real('tesla', { belt: 1, tail: .2 }); real('kombi', { hood: .3, belt: 1, tail: .05, van: 1 });
  real('van',{hood:.8,belt:1.05,tail:.1,van:1});
  real('highVan',{hood:.93,belt:1.28,tail:.12,van:1});
  real('coupe',{hood:1.25,belt:.87,tail:.58});
  real('estate',{hood:1.02,belt:.89,tail:.14});
  real('city',{hood:.95,belt:.95,tail:.14});
  real('saloon',{hood:1.25,belt:.92,tail:.55});
  real('wagon',{hood:1.25,belt:.92,tail:.12});
  real('mpv',{hood:.75,belt:1.02,tail:.14});
  const glazing=carPaint({hi,bus:true,rolling:true});
  const articulated=carPaint({hi,bus:'bendy',rolling:true});
  for(const [key,file,material] of [['bus','cityBus',glazing],['bendy','bendy',articulated]]){
    K[key]={l:12,w:2.55,mat:material,go:material,geos:coachMeshes(MODELS[file],key==='bendy')};
  }
  const donor = K[TAXI_MODEL];
  K.taxi = { ...donor, base: TAXI_MODEL, mat: cab, go: cab, geos: donor.geos.map(g => join([g, sign])) };
  const v=MODELS.vespa,man=plainer(sitting()),counts=[];
  const scooters=[1,2].map(level=>{
    const [,,fork,stand,body]=v.lods[level];
    const front=scooterWheel(level),rear=front.clone();
    counts[level]=[front.attributes.position.count,rear.attributes.position.count];
    const base=join([front.translate(0,radius,frontZ),rear.translate(0,radius,rearZ),
      fork.clone().translate(0,-.008,0),body.clone().translate(0,-.008,0)]);
    return {parked:join([base,stand]),moving:join([base,man])};
  });
  const [near,mid]=scooters;
  K.parked={l:v.l,w:.7,mat,go,geos:[near.parked,near.parked,mid.parked,plain(moto(0))]};
  K.moto={...K.parked,geos:[near.moving,near.moving,mid.moving,plain(moto(1))]};
  const vrx=MODELS.vrx;
  const rider=plainer(sitting({hip:new THREE.Vector3(0,.86,.31),lean:.26,
    hands:[-1,1].map(s=>new THREE.Vector3(s*.295,1,-.36)),
    feet:[-1,1].map(s=>new THREE.Vector3(s*.17,.32,.11))}));
  const bike=vrx.lods.map(parts=>join(parts));
  K.vrxParked={l:vrx.l,w:vrx.w,mat,go,geos:[...bike,K.parked.geos[3]]};
  K.vrx={...K.vrxParked,geos:[...bike.map(g=>join([g,rider])),K.moto.geos[3]]};
  const roadster=MODELS.roadster, commuter=plainer(sitting({
    hip:new THREE.Vector3(0,.79,.24),lean:.15,
    hands:[-1,1].map(s=>new THREE.Vector3(s*.31,1.01,-.36)),
    feet:[-1,1].map(s=>new THREE.Vector3(s*.16,.28,.05))}));
  const naked=roadster.lods.map(parts=>join(parts));
  K.roadsterParked={l:roadster.l,w:roadster.w,mat,go,geos:[...naked,K.parked.geos[3]]};
  K.roadster={...K.roadsterParked,geos:[...naked.map(g=>join([g,commuter])),K.moto.geos[3]]};
  const taxi=variants(K,hi);
  for(const [name,k] of Object.entries(K)){
    if(name==='parked'||name.endsWith('Parked')) continue;
    const base=k.base??name;
    k.radius=radiusOf(base);
    // Keep distinct instance attributes even where LODs share a source mesh.
    k.moving={articulated:name==='bendy',roll:true,mat:k.go,geos:k.geos.map((g,i)=>
      rollingGeometry(g,base,i,k.l,base==='vrx'||base==='roadster' ? MODELS[base].lods[i]?.slice(0,2).map(p=>p.attributes.position.count) : counts[i===2?2:1]))};
  }
  return { K, lights(v) { dusk.value = clamp(v); for (const m of [go, cab, taxi, glazing, articulated, K.guardia.go, K.ambulance.go]) m.userData.uOn.value.set(v * 5, .12 + v * 1.6); } };
}
const AXLE_MODELS = { parked: 'moto', vrxParked: 'vrx', roadsterParked: 'roadster', taxi: TAXI_MODEL };
/** The model whose axles a vehicle has. */
export const axles = name => AXLE_MODELS[name] ?? name;
const RETRO = ['#93bcc0','#bd4338','#e3b954','#9bb9a2','#f1e8d4','#517591'], WORK = ['#e9e9e6', '#dfe0dd', '#e9e9e6', '#a9adb0'];
const WORKING = new Set(['service', 'van', 'highVan', 'chiller', 'shuttle']), OLD = new Set(['camper', 'kombi', 'fiat5', 'deux', 'quatre']);
const TWO_WHEELS = /^(parked|moto|vrx|roadster|courier|adventure)/;
// The colors that come as metallic lacquer; white, beige, brick red and the like are plain.
const SOLID = new Set(['#e9e9e6', '#dfe0dd', '#c8c5ba', '#ece7d9', '#7d1f22', '#62755f']);
/** A color for a vehicle of that kind, and how it is lacquered (carFinish.js). `r` runs from 0 to 1. */
export function shade(n, r) {
  if (OLD.has(n)) return new THREE.Color(pick(RETRO, r)).toArray();
  const hex = pick(WORKING.has(n) ? WORK : PAINT, r), color = new THREE.Color(hex).toArray();
  if (!TWO_WHEELS.test(n) && n !== 'taxi') color[1] += 2 * (SOLID.has(hex) ? GLOSSY : METALLIC);
  return color;
}

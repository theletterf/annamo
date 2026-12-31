import {agesAt} from './ages.js';
import * as FACTS from '#city/facts';
import { listAt } from '../shared/lists.js';
// What a public building is, and how it shows. Row numbers are written into world/places.json by tools/world/build_places.py.
// look: openings, material and balconies as in tools/world/facades.md; bay; crown; colors.
export const KINDS=[
  {id:'school',look:'Wbn',alt:'wpn',bay:3.4,crown:'f',colors:['#b0755a','#e6d3ae','#c98d63','#dfc79c','#d9d2c2','#a8654c'],flags:3},
  {id:'hospital',look:'wpn',alt:'Wtn',bay:3.3,crown:'f',colors:['#ece8de','#e2ddd0','#dfe3e2','#ead9bf'],flags:0},
  {id:'clinic',look:'Wtn',alt:'wpn',bay:3.2,crown:'f',colors:['#e9e7df','#dfe4e2','#e6dcc8'],flags:0},
  {id:'market',look:'Wbn',alt:'Wbn',bay:4.4,crown:'f',colors:['#b27a5a','#c79a76','#d6cbb4'],flags:0},
  {id:'university',look:'asn',alt:'Wtn',bay:3.6,crown:'b',colors:['#d9c49c','#cfb98f','#e0d2b2','#d6d2c6'],flags:3},
  {id:'church',look:'apn',alt:'apn',bay:6,crown:'f',colors:['#cdb78f','#c4a77c','#d8c7a2','#b98f6c'],flags:0},
  {id:'library',look:'gtn',alt:'Wtn',bay:3.4,crown:'f',colors:['#d7d2c5','#c9ccca','#c58a63'],flags:1},
  {id:'theatre',look:'dsn',alt:'wpn',bay:3.4,crown:'g',colors:['#d9c39b','#c9a27c','#e2d4b6'],flags:0},
  {id:'museum',look:'dsn',alt:'gtn',bay:3.8,crown:'b',colors:['#d3bf98','#c8b48e','#ddd3bd'],flags:1},
  {id:'police',look:'wtn',alt:'Wtn',bay:3.3,crown:'f',colors:['#d5d7d6','#c4c9cc'],flags:3},
  {id:'fire',look:'wbn',alt:'wbn',bay:4,crown:'f',colors:['#b2553d'],flags:3},
  {id:'hall',look:'dsn',alt:'wpn',bay:3.4,crown:'b',colors:['#dccaa5','#cfbb94','#e4d8bf'],flags:3},
  {id:'station',look:'asn',alt:'asn',bay:4.2,crown:'b',colors:['#d8cdb6'],flags:0},
  {id:'temple',look:'wpn',alt:'wpn',bay:3.4,crown:'f',colors:['#e4dac4'],flags:0},
  // From here on they come from world/uses.json, see cities/barcelona/tools/uses.py: no name is known.
  {id:'office',look:'gtn',alt:'Wtn',bay:3.2,crown:'f',colors:['#b9bfc1','#8f979b','#d5d6d2','#c9bfae','#6f777c']},
  {id:'hotel',look:'wtn',alt:'Wpn',bay:3.3,crown:'f',colors:['#e3dccd','#cfc6b6','#d8d9d6','#b99c7e']},
  {id:'industry',look:'Wpn',alt:'wbn',bay:4.6,crown:'f',colors:['#d2cabb','#b98465','#c4c2bb','#ded5c3']},
  {id:'stores',look:'gtn',alt:'Wtn',bay:3.8,crown:'f',colors:['#d9d6cf','#b8bcbd','#c9bba3']},
  // A post office with a house to itself. It has a name; the others are shops, see POST in trades.js.
  {id:'post',look:'dsn',alt:'wpn',bay:3.4,crown:'b',colors:['#d9c49c','#cdb78f','#e0d2b2'],flags:3},
].map(k=>({...k,...FACTS.CIVIC?.[k.id]}));
export const SCHOOL=0,HOSPITAL=1,CLINIC=2,MARKET=3,CHURCH=5,THEATRE=7,POLICE=9,FIRE=10;
export const INDUSTRY=16, STORES=17;
/** Built before `until`, a house of that kind looked otherwise. */
const ERAS=[
  [1945,{school:['wbn','dsn'],hospital:['wbn','asn'],clinic:['dpn','wpn'],university:['asn','asn'],library:['dsn','asn'],police:['dsn','wpn'],hall:['dsn','asn'],office:['dsn','osn'],hotel:['dpi','dsi'],industry:['abn','wbn'],stores:['dsn','asn']},'b',['#d9c49c','#cdb78f','#e0d2b2','#c9a27c']],
  [1980,{school:['Wbn','wbn'],hospital:['wtn','Wpn'],clinic:['Wtn','wpn'],university:['wtn','Wbn'],library:['Wtn','wbn'],police:['wtn','wpn'],hall:['wsn','wtn'],office:['wtn','Wtn'],hotel:['wtn','Wps'],industry:['Wbn','wpn'],stores:['Wtn','wtn']},'f',null],
  [3000,{school:['Wtn','gtn'],hospital:['Wtn','gtn'],clinic:['gtn','Wtn'],university:['gtn','Wtn'],library:['gtn','gtn'],police:['Wtn','gtn'],hall:['gtn','Wtn'],office:['gtn','gtn'],hotel:['gtn','Wtn'],industry:['Wtn','wtn'],stores:['gtn','gtn']},'f',['#c9ccca','#8f979b','#dcdad3','#a9b0b2','#d2c6b2']],
];
let PLACES={}, USES={}, spots=null;
export const setPlaces=p=>{PLACES=p;spots=null;bells=null;};
let bells=null;
/** Where church bells ring: the front of every church on the map that has them, [x, z]. */
export function churches() {
  return bells??=Object.values(PLACES).flatMap(([,signs])=>signs.filter(s=>s[4]===CHURCH&&!/Evang|Cienciologia|Adventista|Pentecost|Apostòlica|Presbiteriana|Salvació|Avivamiento|Jesucrist/i.test(s[5])).map(([x,z])=>[x,z]));
}
export const setUses=u=>{USES=u;};
const none=[[],[],[],[]];
export const LABEL=['School','Hospital','Health center','Market','University','Church','Library','Theater','Museum','Police','Fire station','Public building','Station','Temple',,,,,'Post office'];
/** All names for the map search: name, a spot on the pavement before it, what it is. */
export function *listed() { for(const [,signs] of Object.values(PLACES)) for(const [x,z,yaw,,kind,name] of signs) yield [name,Math.round(x+Math.sin(yaw)*3),Math.round(z+Math.cos(yaw)*3),LABEL[kind]]; }
const CELL=100, NEAR=22, AWAY=30;
/** The name of the public building whose front someone at x, z stands before, or null. `last` is what this said before: that one stays a little longer. */
export function nearby(x,z,last=null) {
  if(!spots) { // each front in every cell it can be seen from
    spots=new Map();
    for(const [,signs] of Object.values(PLACES)) for(const s of signs) {
      const r=s[3]/2+AWAY;
      for(let i=Math.floor((s[0]-r)/CELL);i<=Math.floor((s[0]+r)/CELL);i++) for(let j=Math.floor((s[1]-r)/CELL);j<=Math.floor((s[1]+r)/CELL);j++) { const k=i+','+j; listAt(spots, k).push(s); }
    }
  }
  let best=null, least=NEAR+2, kept=false;
  for(const [a,b,yaw,len,,name,,own] of spots.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))??[]) {
    const s=Math.sin(yaw), c=Math.cos(yaw), out=(x-a)*s+(z-b)*c, along=Math.max(0,Math.abs((x-a)*c-(z-b)*s)-len/2), d=Math.hypot(out,along);
    if(out<-2) continue; // behind the front, on another street
    if(name===last && d<AWAY) kept=true;
    if(d<NEAR && d+(own?0:2)<least) { least=d+(own?0:2); best=name; } // the building itself goes before a guest in it
  }
  return best??(kept?last:null);
}
/** The places of a tile: which houses are what, where their fronts are and what they are called, the halls under one roof. */
export function placesAt(i,j,units) {
  const [houses,signs,halls,parts=[]]=PLACES[i+'_'+j]??none;
  const kind=new Map(houses), year=agesAt(i,j,units); for(const [b,k] of USES[i+'_'+j]??[]) if(!kind.has(b)) kind.set(b,k);
  return {kind,year,part:new Map(parts),signs,halls:new Map(halls.map(h=>[h[0],{kind:h[1],x:h[2],z:h[3],dx:h[4],dz:h[5],L:h[6],W:h[7],fill:h[8],street:h[9]}]))};
}
const at=(a,r)=>a[Math.min(a.length-1,Math.floor(r*a.length))];
/** The look of such a house in the terms of quarters.js. */
export function civic(kind,r,s,year=0) {
  const K=KINDS[kind], era=year?ERAS.find(e=>year<e[0]&&e[1][K.id]):null, [look,alt]=era?era[1][K.id]:[K.look,K.alt];
  return {look:r<.6?look:alt,bay:K.bay*(.94+s*.14),crown:era?.[2]??K.crown,color:at(era&&look[1]!=='b'&&era[3]||K.colors,s)};
}
/** Only homes and stores have shops at street level. */
export const shopless=kind=>kind!==undefined&&kind!==STORES;
/** How high the walls of a church or a market must be at least: the map often knows only one floor. */
export function eaves(hall,h) { const w=hall.W; return hall.kind===CHURCH?Math.max(h,Math.min(17,Math.max(8.5,w*.62))):Math.max(Math.min(h,12),7); }
/** Splits a ring along the ridge line and lifts each point by its distance from the eaves. */
export function halves(ring,hall,rise) {
  const {x,z,dx,dz,W}=hall, off=p=>-(p[0]-x)*dz+(p[1]-z)*dx, up=p=>Math.max(0,1-Math.abs(off(p))/(W/2))*rise, out=[];
  for(const s of [1,-1]) { const o=[]; ring.forEach((a,i)=>{ const b=ring[(i+1)%ring.length], u=off(a)*s, v=off(b)*s; if(u>=0) o.push([a[0],a[1],up(a)]); if(u*v<0) { const t=u/(u-v); o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,rise]); } }); if(o.length>2) out.push(o); }
  return out;
}

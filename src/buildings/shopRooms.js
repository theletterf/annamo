import {shopGeometryGLSL} from './shopGeometry.js';
import {roomGeometryGLSL} from './roomGeometry.js';
import {schedule} from './business.js';
import {hash} from '../shared/hash.js';
import * as FACTS from '#city/facts';
import {BAR_INTERIOR} from './barInterior.js';
// Trade selection uses the original 32 rooms, including the lettering
// choices in signStyle.js. Pick an alternate only after choosing the trade. Census category 0 includes all dining.
const byTrade={2:10,3:12,4:8,5:16,7:13,8:14,9:11,10:17,11:18,12:19,14:20,15:21,16:22,17:23,18:9,19:24,20:25,22:15,23:7,24:27};
export const displayRoom=(type,name,seed)=>{ const room=roomOf(type,name,seed), own=FACTS.INSIDE?.[room]; return own ? own[seed%own.length] : room; };
function roomOf(type,name,seed){
  const n=(name||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(type===26) return [17,19,23][seed%3]; // to let: a bare modern shop
  if(/\b(bici|bicicletes|bikes?|cycles|cicles)\b/.test(n)) return 28;
  if(/discos|vinils|records|dischi/.test(n)) return 29;
  if(/ferreter|ferramenta/.test(n)) return 30;
  if(/optica|ulleres|ottica|occhiali/.test(n)) return 31;
  if(/gimnas|gym|fitness|palestra/.test(n)) return 26;
  if(/\b(bodega|celler|vinoteca|vins|wine|enoteca)\b/.test(n)) return 6;
  if(type===0 || type===25){
    if(/pizz|trattoria|osteria/.test(n)) return 3;
    if(/caf[eè]|coffee|granja|xocolat|caffe|cioccolat/.test(n)) return 2;
    if(/\b(bar|pub|cocktail|vermut|cerveceria|cerveseria|cocteleria|taverna)\b/.test(n)) return 1;
    if(type===0) return /restaurant|tapes|tapas|cuina|braseria|ristorante|cucina/.test(n)?0:[0,1,2,0][seed%4];
  }
  if(type===1) return /pastis|pastel|dolc|cake|pasticc/.test(n)?5:/forn|fleca|panific|panetter/.test(n)?4:4+seed%2;
  if(type===6) return [12,15,21,24][seed%4]; // sells something, but the census does not say what
  return byTrade[type]??17;
}
// Appended photos in order, keyed by their original room. Never put an
// occupied business behind a vacancy sign.
export const alternatives=[0,1,2,3,4,5,8,9,10,11,12,14,16,18,15,19];
export function variantRoom(base,seed) {
  const i=alternatives.indexOf(base);
  return i>=0 && hash(seed,base,91)<.5 ? 32+i : base;
}
// Six bits for the room, nine for the variation, all within signed Int16.
export const roomSeed=(tile,seed)=>tile<0?seed:-(1+tile+64*(seed%512));

// Every picture is a space again: shopDepth.webp says how near each point of it
// stands (1 for the nearest, 0 at the back wall; it runs with one over the distance).
// In that measure a line of sight stays straight, so the eye can walk along it until
// it meets a shelf, a lamp or the floor. Nothing is a flat card.
//
// How large and how deep each room is, measured by tools/assets/shop_scale.py: metres the
// picture is wide where it is nearest; nearness of the back wall there; height of the
// horizon in the picture; height of the eye that saw it, in metres.
export const ROOMS=[
  [2.08,.11,.50,1.61], [2.01,.17,.55,1.47], [1.25,.12,.51,1.25], [1.72,.29,.55,1.34],
  [1.68,.11,.53,1.52], [1.36,.05,.51,1.40], [1.92,.21,.56,1.32], [.82,.07,.57,1.40],
  [1.13,.08,.57,1.40], [1.89,.05,.55,1.61], [1.46,.14,.58,1.40], [1.50,.15,.55,1.40],
  [2.23,.17,.52,1.20], [2.21,.14,.56,1.22], [2.11,.29,.63,1.33], [1.81,.12,.61,1.40],
  [2.05,.27,.49,1.30], [2.65,.23,.51,1.34], [2.21,.30,.50,1.27], [2.34,.31,.50,1.18],
  [2.05,.27,.54,1.40], [1.99,.26,.62,1.56], [1.72,.31,.54,1.18], [1.05,.20,.63,1.27],
  [2.90,.28,.49,1.40], [2.30,.60,.58,1.27], [2.17,.13,.57,1.23], [2.58,.29,.56,1.43],
  [1.99,.40,.48,1.04], [1.31,.22,.56,1.24], [2.02,.24,.55,1.40], [2.40,.29,.55,1.31],
  // Alternate layouts for the same trades.
  [2.19,.14,.52,1.40], [1.64,.15,.52,1.47], [2.10,.23,.51,1.40], [2.52,.25,.51,1.44],
  [1.97,.12,.50,1.40], [1.82,.10,.51,1.40], [1.86,.08,.54,1.40], [1.81,.13,.53,1.39],
  [1.20,.07,.52,1.40], [1.49,.14,.55,1.40], [2.93,.23,.52,1.50], [2.55,.21,.55,1.40],
  [1.80,.23,.54,1.09], [2.25,.05,.54,1.38], [2.64,.05,.53,1.40], [2.61,.14,.54,1.40],
];
// The photo starts at the inner edge of an empty entrance. Keep the
// calibrated scale there and let the sightline cross the entrance first.
const WIDEST=4.6, SILL=.075, EASE=.35, KNEE=.72;
const f=n=>n.toFixed(3);
const measuredTile=BAR_INTERIOR.tile;
export const pictureWidth=(tile,w,h)=>Math.max(ROOMS[tile][0],Math.min(WIDEST,Math.max(w,1.2*h)));
const entries=ROOMS.map((_,i)=>{
  const trade=i<32?i:alternatives[i-32];
  if(trade<=3 || trade===6) return 1.1; // tables and stools
  if([4,5,8,9,10,11,15,29].includes(trade)) return .75; // window displays
  return .95;
});
export const entryDepth=tile=>entries[tile];
// Inverse depth relative to the inner edge. Roll off the nearest part
// smoothly so even the counter and stools still move against each other.
export const nearness=(tile,d,wide)=>{
  const [own,far]=ROOMS[tile], v=(far+(1-far)*d)*wide/own;
  return EASE+(1-EASE)*(v<=KNEE?v:1-(1-KNEE)**2/(v+1-2*KNEE));
};
// Photographic and landmark panes carry a room id but no census record.
// Infer the hours from the room and use the same clock as the drawn fronts.
export function pictureSchedule(tile){
  const room=tile<32 ? tile : alternatives[tile-32];
  const type=room<4?0:room===4 || room===5?1:room===7?23:
    Number(Object.keys(byTrade).find(k=>byTrade[k]===room)??25);
  return schedule(type,room,18+tile);
}
export const picturedHours=ROOMS.map((_,i)=>pictureSchedule(i));
export const shopGLSL=`
const float picturedHours[${ROOMS.length}]=float[${ROOMS.length}](${picturedHours.map(f)});
float picturedOpening(float tile){ return openFor(picturedHours[int(tile+.5)]); }
uniform sampler2D uDisplay,uDisplayBehind,uDisplayDepth;
${shopGeometryGLSL(BAR_INTERIOR)}
${roomGeometryGLSL}
float displayGeometryWeight(int id,float dist) {
  if (id != ${measuredTile}) return builtRoomWeight(dist);
  return shopGeometryWeight(id,dist);
}
vec4 displayGeometry(int id, vec2 pos, vec2 slope, float wide, vec2 cell) {
  if (id != ${measuredTile})
    return builtRoom(id,pos,slope,wide,uDisplay,id<32?cell:vec2(8.,47.-float(id)),
                    id<32?vec2(4.5,8.):vec2(9.,16.));
  return shopGeometry(pos,slope,wide);
}
const vec4 shopSize[${ROOMS.length}]=vec4[${ROOMS.length}](${ROOMS.map(r=>`vec4(${r.map(f)})`)});
const float shopEntry[${entries.length}]=float[${entries.length}](${entries.map(f)});
float shopNear(float v){
  return ${f(EASE)}+${f(1-EASE)}*(v<=${f(KNEE)}?v:1.-${((1-KNEE)**2).toFixed(4)}/(v-${f(2*KNEE-1)}));
}
// Past the top and bottom of its picture the ceiling and the floor go on. Sideways a room ends in a wall.
vec2 roomAt(vec2 p){ p.y=abs(p.y); p.y=1.-abs(1.-mod(p.y,2.)); return clamp(p,.004,.996); }
/* deep: nearness of the back wall, and what the depth map adds to it */
float roomNear(vec2 p,vec2 cell,vec2 which,vec2 deep){
  float over=max(0.,max(-p.y,p.y-1.));
  return shopNear(deep.x+deep.y*dot(textureLod(uDisplayDepth,(cell+roomAt(p))/vec2(6.,8.),0.).rg,which))+over*1.6;
}
/* st: place on the glass, 0..1; size: of the glass, in metres */
vec3 displayInterior(vec2 st,vec3 ray,vec3 n,vec2 size,float tile,float seed,float night,float opening){
  float dist=length(ray), face=max(.06,-dot(ray,n)/max(.01,dist)); vec3 r=ray/max(.01,dist);
  vec2 slope=vec2(dot(r,vec3(n.z,0.,-n.x)),r.y)/face; // the picture was taken from as far before the glass as it is wide there
  if(seed<.5){st.x=1.-st.x;slope.x=-slope.x;}
  int id=int(tile+.5);
  vec4 own=shopSize[id];
  float entry=shopEntry[id], lit=opening;
  vec2 pos=vec2((st.x-.5)*size.x,st.y*size.y+${f(SILL)});
  // The charcoal frame has a short straight edge. The sides open out
  // behind it so a passing rider can see into the recessed room.
  const float trim=.075, splay=1.2;
  float halfWidth=size.x*.5+.035, ceiling=size.y+${f(SILL)}+.06;
  float gap=halfWidth-sign(slope.x)*pos.x, across=abs(slope.x);
  float sideHit=gap/max(across,.0001);
  if(sideHit>trim) sideHit=across>splay ? trim+(gap-trim*across)/(across-splay) : entry;
  float verticalHit=(slope.y>0.?ceiling-pos.y:pos.y)/max(abs(slope.y),.0001);
  float z=max(0.,min(sideHit,verticalHit));
  if(z<entry){
    vec2 p=pos+slope*z;
    vec3 surface=mix(vec3(.32,.23,.16),vec3(.39,.36,.31),seed);
    if(sideHit<verticalHit){
      vec3 metal=vec3(.078,.081,.083);
      float recess=smoothstep(trim*.75,trim+.14,z);
      float edgeShade=mix(1.,.52,recess);
      surface=metal*edgeShade*(.65+.35*smoothstep(0.,.24,min(p.y,ceiling-p.y)));
    }else if(slope.y<0.){
      vec2 joint=abs(fract(vec2(p.x,z)/.36)-.5);
      surface*=.74-.21*smoothstep(.475,.499,max(joint.x,joint.y));
    }else surface*=.55;
    float shade=.56+.44*smoothstep(0.,.22,entry-z);
    return surface*shade*mix(.68,mix(.026,.85,lit),night);
  }
  pos+=slope*entry*vec2(.5,1.); // only half the way sideways: the whole of it would show mostly wall
  float wide=max(own.x,min(${f(WIDEST)},max(size.x,1.2*size.y)));
  vec2 deep=vec2(own.y,1.-own.y)*wide/own.x, eye=vec2(.5,own.z);
  float back=shopNear(deep.x);
  vec2 cell=tile<32.?vec2(mod(tile,4.),7.-floor(tile*.25)):vec2(4.+floor((tile-32.)/8.),7.-mod(tile,8.));
  vec2 from=eye+(pos-vec2(0.,own.w))/wide, to=eye+slope;
  // The room is as wide as its picture where that is nearest. Short of there, the side walls are
  // plain paint in the colour of the picture's edge: a copy of the room would look like a mirror.
  float geometry = displayGeometryWeight(id,dist);
  float past=abs(pos.x)-wide*.5;
  if(past>0. && (geometry<1. || id==${measuredTile})){
    float ahead=min(entry,2.*past/max(.001,abs(slope.x))), soft=smoothstep(0.,.05,ahead);
    float side=step(0.,pos.x), height=clamp(from.y-slope.y*ahead/wide,0.,1.);
    float sharp=clamp(log2(max(1.,dist*.16/sqrt(face))),0.,4.), rim=.004*exp2(sharp);
    // One colour for the whole wall, out of the middle of that side of the picture, darker low down and in the corner.
    vec2 low=vec2(mix(.14,.86,side),.62);
    vec3 paint=textureLod(uDisplay,tile<32.?(cell+low)/vec2(4.5,8.):(vec2(8.,47.-tile)+low)/vec2(9.,16.),6.).rgb;
    paint=mix(paint,vec3(dot(paint,vec3(.21,.72,.07))),.35)*(.66+.26*height)*(.84+.16*smoothstep(0.,.5,ahead));
    // Right at the pictured part its own edge is still to be seen, so that no seam shows.
    vec2 at=clamp(vec2(side,height),rim,1.-rim);
    vec3 edge=textureLod(uDisplay,tile<32.?(cell+at)/vec2(4.5,8.):(vec2(8.,47.-tile)+at)/vec2(9.,16.),tile<32.?sharp:max(0.,sharp-1.)).rgb;
    paint=mix(edge,paint,soft);
    if (geometry>0. && id!=${measuredTile}) paint=mix(paint,displayGeometry(id,pos,slope,wide,cell).rgb,geometry);
    return paint*mix(1.08,1.24*lit+.035*(1.-lit),night)*(.86+.24*seed)*mix(.27,1.,lit);
  }
  float b = 1.;
  vec3 room = vec3(0.);
  if (geometry < 1.) {
    // Deeper in, a look that gets to a side wall ends on it, and sees what the picture shows there.
    float wall=abs(slope.x)/max(.001,.5-sign(slope.x)*pos.x/wide), end=clamp(wall,back,1.);
    float steps=dist<14.?22.:dist<35.?12.:7., q=1., last=1.;
    // First the room as pictured. Where the eye gets past the edge of something, it goes on in
    // the second picture, which has the furniture taken out and what it hid painted in.
    vec2 on=(to-from)/max(.001,length(to-from))*.016;
    float a=1.,behind=0.; vec2 which=vec2(1.,0.);
    for(int turn=0;turn<2;turn++){
      for(float i=1.;i<=steps;i++){
        q=mix(1.,end,i/steps); if(q>=last) continue;
        if(roomNear(mix(to,from,q),cell,which,deep)>=q) break;
        last=q;
      }
      a=q; b=last; for(int i=0;i<5;i++){ float m=(a+b)*.5; if(roomNear(mix(to,from,m),cell,which,deep)>=m) a=m; else b=m; }
      if(turn==1 || roomNear(mix(to,from,a)+on,cell,which,deep)-a<.055) break; // edges are soft in the picture, so look a little farther on
      behind=1.; which=vec2(0.,1.); last=b;
    }
    vec2 p=mix(to,from,b);
    // One metre of the picture covers fewer pixels the farther and the more aslant it is seen.
    float lod=clamp(log2(max(1.,dist*.16/sqrt(face))),0.,5.);
    // The original 512px cells occupy 2048px of a 2304px sheet. The
    // 256px alternatives form a vertical strip, in the same order as the depth.
    vec2 local=clamp(roomAt(p),.004*exp2(lod),1.-.004*exp2(lod));
    float smallLod=max(0.,lod-1.);
    vec2 front=tile<32.?(cell+local)/vec2(4.5,8.):(vec2(8.,47.-tile)+local)/vec2(9.,16.);
    room=behind>.5?textureLod(uDisplayBehind,(cell+local)/vec2(6.,8.),smallLod).rgb
                      :textureLod(uDisplay,front,tile<32.?lod:smallLod).rgb;
  }
  if (geometry > 0.) {
    vec4 built = displayGeometry(id,pos,slope,wide,cell);
    room = mix(room, built.rgb, geometry);
    b = mix(b, wide/(wide+built.a), geometry);
  }
  if(uBusy>.5 && dist<32. && opening>.85 && seed<.81){
    bool dining=tile<4. || (tile>=32. && tile<36.);
    bool bar=tile==1. || tile==33.;
    bool rush=(uCityHour>12.5 && uCityHour<16.) || uCityHour>19.5;
    float depth=wide*(1./max(.01,b)-1.);
    for(int i=0;i<2;i++){
      if(i==1 && (!dining || !rush)) break;
      bool counter=(bar && i==0) || tile==16. || tile==44.;
      float z=i==0?(counter?(bar?.81:1.32):.78+.56*seed):2.4, side=i==0?1.:-1.;
      if(tile==33.) side=-side; // the alternate bar has its counter on the left
      bool seated=dining && (!bar || i==1);
      vec2 uv=pos+slope*z;
      uv.x-=side*size.x*(seated?.23:bar?.33:.075);
      uv.x*=side;
      // The depth estimate flattens the floor into a ramp. Keep shoppers
      // in the central aisle on their feet while retaining nearer shelves.
      float fade=1.-smoothstep(19.,32.,dist);
      float aisle=1.-smoothstep(.10,.19,abs(uv.x)/size.x);
      float floorBias=seated || counter ? 0. : aisle*(1.-smoothstep(.52,.92,uv.y));
      float visibility=smoothstep(z-.09,z+.02,depth+floorBias*z)*fade;
      if(seated || counter) visibility*=smoothstep(.65,.75,uv.y);
      else room*=1.-.45*fade*(1.-smoothstep(.12,1.,length(uv/vec2(.42,.075))));
      room=occupant(room,uv,seated?2.:bar?1.:seed<.4?0.:3.,seed+float(i)*.45,visibility);
    }
  }
  float level=mix(mix(.62,1.08,smoothstep(back,mix(back,1.,.7),b)),mix(.035,1.24,lit),night); // by day the street lights what stands in front
  return room*level*(.86+.24*seed)*mix(.27,1.,lit);
}`;

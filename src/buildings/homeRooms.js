import { homeLightGLSL } from './homeLight.js';
import { roomGeometryGLSL } from './roomGeometry.js';
import * as FACTS from '#city/facts';

// The rooms behind the windows of homes and offices: panoramas and generated interiors, with a map of how near each
// point stands (tools/assets/home_rooms.py). Row-major in homeRooms.webp and homeDepth.webp, four to a row;
// the right half of homeRooms.webp shows the same rooms without what stands in front.
// From shop_scale.py, in the same units as shopRooms.js. The first 12
// panoramas and the offices use their original common projection.
export const FLATS = [
  [2.45,.20,.53,1.40], [2.66,.26,.53,1.40], [2.63,.26,.54,1.40], [2.60,.25,.53,1.40],
  [1.30,.09,.51,1.40], [2.65,.32,.49,1.35], [2.45,.26,.47,1.42], [2.26,.08,.53,1.40],
  [2.48,.36,.48,1.30], [2.78,.27,.51,1.40], [2.71,.28,.52,1.40], [2.70,.30,.49,1.30],
  [2.26,.20,.52,1.40], [2.14,.15,.53,1.40], [2.07,.21,.54,1.40], [2.30,.28,.47,1.42],
];
export const HOMES = 12+FLATS.length, OFFICES = 8, ACROSS = 4, DOWN = (HOMES + OFFICES) / ACROSS;
/** Metres of the wall that one picture fills: less than in life, so that a window shows more of its room. */
export const ROOM = 2.2;
// As in shopRooms.js: 1 at the glass, FAR at the back wall, linear in one over the distance.
const FAR = .4, EYE = 2.3;

/** Stands in for interiorGLSL once the pictures have loaded (see displays.js). */
export const homeGLSL = `
uniform sampler2D uHomes,uHomesDepth;
${FACTS.ROOM_INTERIORS ? roomGeometryGLSL : ''}
const vec4 flatSize[${FLATS.length}]=vec4[${FLATS.length}](${FLATS.map(r=>`vec4(${r.map(v=>v.toFixed(3))})`)});
${homeLightGLSL}
// Past its sides a room goes on as in a mirror. Its last row runs on as ceiling, its first as floor.
vec2 homeAt(vec2 p){ p.x=abs(p.x); p.x=1.-abs(1.-mod(p.x,2.)); return clamp(p,.006,.994); }
float homeNear(vec2 p,vec2 cell,vec2 which,float back){
  // Above and below the picture the ceiling and the floor go on, towards the window.
  float over=max(0.,max(-p.y,p.y-1.));
  return back+(1.-back)*dot(textureLod(uHomesDepth,(cell+homeAt(p))/vec2(${ACROSS}.,${DOWN}.),0.).rg,which)+over*1.3;
}
/* metres: place on the glass from the middle of the window; win: the same as 0..1 of the window; house: 0..1, the same for all windows of a house */
vec3 homeInterior(vec2 metres,vec2 win,vec3 ray,vec3 n,bool office,float seed,float house,float night,float nimble){
  vec4 home=household(seed), taste=fract(home.wzxy*vec4(7.31,5.17,11.9,3.7)+seed*3.1);
  float tile=office?${HOMES}.+floor(taste.x*${OFFICES - .001}):floor(taste.x*${HOMES - .001});
  float dist=max(.01,length(ray)), face=max(.06,-dot(ray,n)/dist); vec3 r=ray/dist;
  float width=${ROOM.toFixed(1)}, eye=${EYE.toFixed(1)}, back=${FAR};
  vec2 centre=vec2(.5);
  float offset=-.08;
  if(!office && tile>=12.){
    vec4 own=flatSize[int(tile)-12];
    width=own.x; eye=width; centre.y=own.z;
    // The centre of a typical balcony opening is 1.25m from the floor.
    offset=(1.25-own.w)/width;
    back=.35+.65*own.y;
  }
  vec2 st=metres/width+centre, slope=vec2(dot(r,vec3(n.z,0.,-n.x)),r.y)/face*(eye/width);
  st.y+=offset;
  st.x+=(taste.y-.5)*.24; // no two flats hang behind their window in the same place
  if(home.z<.5){st.x=1.-st.x;slope.x=-slope.x;}
  vec2 cell=vec2(mod(tile,${ACROSS}.),${DOWN - 1}.-floor(tile/${ACROSS}.)), from=st, to=centre+slope;
  float geometry = ${FACTS.ROOM_INTERIORS ? 'builtRoomWeight(dist)' : '0.'};
  float b=1., over=0.;
  vec2 p=from;
  vec3 room=vec3(0.);
  if (geometry<1.) {
    float steps=floor((dist<16.?14.:dist<34.?8.:4.)*nimble), q=1., last=1., a=1., behind=0.;
    // First the room as pictured, then, past the edge of something, what it hid (as in shopRooms.js).
    vec2 which=vec2(1.,0.), on=(to-from)/max(.001,length(to-from))*.016;
    for(int turn=0;turn<2;turn++){
      for(float i=1.;i<=steps;i++){
        q=mix(1.,back,i/steps); if(q>=last) continue;
        if(homeNear(mix(to,from,q),cell,which,back)>=q) break;
        last=q;
      }
      a=q; b=last; for(int i=0;i<4;i++){ float m=(a+b)*.5; if(homeNear(mix(to,from,m),cell,which,back)>=m) a=m; else b=m; }
      if(turn==1 || homeNear(mix(to,from,a)+on,cell,which,back)-a<.055) break;
      behind=1.; which=vec2(0.,1.); last=b;
    }
    p=mix(to,from,b);
    over=max(0.,max(-p.y,p.y-1.));
    // From afar one sees little of the back wall, but that large.
    float lod=clamp(max(log2(max(1.,mix(eye,dist,b)*.14/sqrt(face))),2.5*smoothstep(0.,.1,over)),0.,4.);
    float rim=.004*exp2(lod);
    room=textureLod(uHomes,(cell+vec2(behind*${ACROSS}.,0.)+clamp(homeAt(p),rim,1.-rim))/vec2(${2 * ACROSS}.,${DOWN}.),lod).rgb;
  }
  ${FACTS.ROOM_INTERIORS ? `
  if (geometry>0.) {
    vec2 pos=vec2((st.x-.5)*width,metres.y+1.25);
    vec4 built=builtRoom(${FACTS.ROOM_INTERIORS.shops.length}+int(tile),pos,slope*width/eye,width,
                         uHomes,cell,vec2(${2*ACROSS}.,${DOWN}.));
    float near=width/(width+built.a);
    room=mix(room,built.rgb,geometry);
    b=mix(b,near,geometry);
    p=mix(p,mix(to,from,near),geometry);
    over*=1.-geometry;
  }` : ''}
  room=mix(room,vec3(dot(room,vec3(.21,.72,.07)))*vec3(1.05,1.,.92),.35); // muted, or the front turns into a patchwork
  room*=1.-.35*smoothstep(0.,.8,over);
  // Lights: by day the street, strongest near the glass; at night the lamps of the household.
  vec3 level;
  if(office){
    float lit=step(seed,.34);
    level=mix(vec3(mix(.34,.62,b)),vec3(.93,.98,1.)*lit*.95+vec3(.016,.018,.022),night);
  } else {
    vec2 lamp=vec2(.17+.66*home.z,home.y>.87?.4:.76), delta=p-lamp;
    level=mix(vec3(mix(.30,.66,b)),homeLight(seed)*(.45+1.1/(1.+7.*dot(delta,delta))),night);
  }
  if(!office && uBusy>.5 && dist<24. && taste.y<.26 && night>.3){
    float pass=mod(uMoment*.52+seed*131.,18.);
    vec2 uv=metres+slope*1.35+vec2(3.-pass,1.25);
    float visible=mix(1.,smoothstep(1.23,1.39,width*(1./max(.01,b)-1.)),geometry);
    room=occupant(room,uv,3.,taste.z,visible*night*.78*(1.-smoothstep(16.,24.,dist)));
  }
  room*=level*(.85+.3*taste.z);
  // What hangs at the glass: nothing, two curtains, a sheer one, or a blind partly down.
  float wave=.8+.2*sin(metres.x*46.+sin(metres.x*13.)*2.);
  float soft=1.-smoothstep(25.,60.,dist);
  wave=mix(.8,wave,soft);
  // One house, one cloth: ivory, linen, sand or pale gray, a shade lighter or darker from flat to flat.
  vec3 cloth=(house<.35?vec3(.80,.77,.70):house<.6?vec3(.74,.70,.62):house<.8?vec3(.70,.65,.56):vec3(.70,.70,.69))*(.95+.1*taste.w);
  vec3 glow=mix(vec3(.42),level*.55,night); // by day the sky lies on the cloth, at night the lamp shines through
  if(office){
    if(taste.z>.45){ float drop=step(1.-.75*taste.y,win.y); float slat=mix(.62,step(.42,fract(metres.y*22.)),soft); room=mix(room,vec3(.8,.8,.78)*glow,drop*slat*.8); }
  } else if(home.y<.3){
    // open
  } else if(home.y<.62){
    float edge=min(win.x,1.-win.x), width=.07+.2*taste.y;
    room=mix(room,cloth*wave*glow,(1.-smoothstep(width,width+.025,edge))*.94);
  } else if(home.y<.82){
    float open=step(.45,taste.y)*step(taste.z<.5?win.x:1.-win.x,.42);
    room=mix(room,min(cloth*1.18,vec3(.92))*wave*glow,.62*(1.-open));
  } else {
    float hem=1.-.7*taste.y;
    room=mix(room,cloth*glow*(.94+.06*wave),smoothstep(hem-.006,hem+.006,win.y)*.94);
  }
  return room;
}
`;

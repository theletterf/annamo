import { reflects, through, VEHICLE_SHINE, VEHICLE_TINT } from '../render/glass.js';
// One virtual cabin shared by every pane. All coordinates are bus-local metres.
const cabinGLSL = `
varying vec3 vCabRay;
varying float vLoad;
vec3 cabin(vec3 p, vec3 d) {
  #ifdef TRAM
    vec2 depth=ends; // toward the front, toward the back
  #else
    #ifdef ARTICULATED
      bool trailer=vP.z>3.535;
      vec2 depth=trailer?vec2(4.26):vec2(6.32,3.54);
      if(trailer) p.z-=7.76;
    #else
      vec2 depth=vec2(6.32);
    #endif
  #endif
  vec3 invD = mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.0001));
  vec3 bounds = mix(vec3(-1.35,.42,-depth.x),vec3(1.35,2.89,depth.y),step(vec3(0.),d));
  vec3 t = (bounds-p)*invD;
  float endT = min(t.x,min(t.y,t.z));
  vec3 h = p+d*endT;
  vec3 col = vec3(.12,.15,.16);
  if(endT == t.y) {
    if(d.y > 0.) {
      col = vec3(.22,.235,.22);
      if(abs(abs(h.x)-.72)<.066 && abs(fract(h.z*.5)-.5)<.46) col=vec3(.95,.91,.74);
    } else col = vec3(.055,.067,.071);
  } else if(h.y>1.41 && h.y<2.66 && (endT==t.z || abs(fract(h.z/1.405)-.5)<.46)) {
    col = mix(vec3(.13,.21,.23),vec3(.43,.56,.63),h.y-1.41);
  }
  // Closest seat back in the repeated rows, with a clear aisle and door wells.
  float z = (floor(p.z/.84)+step(0.,d.z))*.84;
  float seatT = (z-p.z)*invD.z;
  vec3 seat = p+seatT*d;
  float edge = abs(abs(seat.x)-.83);
  if(seatT>0. && seatT<endT && abs(z)<5.2 && edge<.39 && seat.y>.71 &&
     seat.y<1.68-.14*smoothstep(.30,.39,edge) && !(seat.x>0. && (abs(z)<.7 || abs(z)>4.4))) {
    col = seat.y>1.59 || edge>.35 ? vec3(.27,.29,.26) : vec3(.023,.084,.145);
    endT=seatT;
  }
  // Side profiles, bright grab rails and vertical stanchions on two aisle planes.
  for(int i=0;i<2;i++) {
    float x=(i==0 ? -.48 : .48);
    float hit=(x-p.x)*invD.x;
    if(hit<=0. || hit>=endT) continue;
    vec3 a=p+hit*d;
    float row=abs(fract(a.z/.84+.5)-.5)*.84;
    if(abs(a.y-2.27)<.024 || abs(fract(a.z/1.68+.5)-.5)<.015) {
      col=vec3(.62,.385,.038); endT=hit;
    } else if(abs(a.z)<5.2 && (x<0. || (abs(a.z)>.7 && abs(a.z)<4.4)) &&
        ((row<.065 && a.y>.76 && a.y<1.66) || (row<.34 && abs(a.y-.84)<.067))) {
      col=a.y>1.57 ? vec3(.25,.28,.29) : vec3(.021,.069,.136); endT=hit;
    }
  }
  if(length(vCabRay)<36.) {
    vec3 emptyCab=col;
    #ifdef TRAM
    if(section==0. || section==4.) {
      float desk=(-2.82-p.z)*invD.z;
      vec3 panel=p+desk*d;
      if(desk>0. && desk<endT && abs(panel.x)<.94 && panel.y<1.46) col=vec3(.034,.042,.049);
    }
    #else
    // Inclined steering wheel and the instrument binnacle.
    float wheelT=(-5.68-p.z)*invD.z;
    #ifdef ARTICULATED
      if(trailer) wheelT=-1.;
    #endif
    vec2 wheel=(p+wheelT*d).xy-vec2(-.76,1.43);
    if(wheelT>0. && wheelT<endT && (abs(length(wheel*vec2(1.,1.6))-.226)<.024 ||
       (wheel.y<-.12 && abs(wheel.x)<.45))) col=vec3(.024,.031,.034);
    #endif
    col=mix(col,emptyCab,smoothstep(26.,36.,length(vCabRay)));
  }
  return col;
}
`;

// Both fleets use the same local-space ray, depth tests and glass response.
export function applyCabin(q,section=null,ends=[3.36,3.36]) {
  const tram=section!==null;
  const shared=tram ? '#define TRAM 1\nuniform float section; uniform vec2 ends; varying vec3 vP; varying float vPane;\n' : '';
  const vertex=shared+(tram ? 'attribute float pane;\n' : '');
  const fragment=shared;
  if(tram) { q.uniforms.section={value:section}; q.uniforms.ends={value:ends}; }

  q.vertexShader = vertex + 'varying vec3 vCabRay; varying float vLoad;\n' + q.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        mat3 basis = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          basis *= mat3(instanceMatrix);
        #endif
        #ifdef TRAM
          vLoad=fract(section*.381+.13);
          vP=position;
          vPane=pane;
        #else
          vLoad=0.;
        #ifdef USE_INSTANCING_COLOR
          vLoad=fract(instanceColor.r*57.);
        #endif
        #endif
        vCabRay = mvPosition.xyz * basis;
        #ifdef ARTICULATED
          vCabRay.xz=transpose(joint())*vCabRay.xz;
        #endif
        `);
  q.fragmentShader = fragment + (tram ? '' : 'varying vec3 vP;') + through + cabinGLSL + (tram ? q.fragmentShader : q.fragmentShader.replace('varying vec3 vP;', '')).replace('#include <opaque_fragment>', `
        if(${tram ? 'vPane>.5 && vPane<1.5' : 'glazed>.5'} && length(vCabRay)<60.) {
          vec3 ray=normalize(vCabRay);
          float clear=letThrough(normal,normalize(vViewPosition));
          float fade=smoothstep(.06,.5,clear)*(1.-smoothstep(36.,60.,length(vCabRay)));
          // Tinted glass: the cabin adds to what the pane throws back.
          vec3 seen=cabin(vP,ray)*clear*${tram ? '.045' : 'mix(.05,.09,clamp(uOn.y,0.,1.))'};
          outgoingLight+=seen*fade;
        }
        #include <opaque_fragment>`);
  if(tram) q.fragmentShader=q.fragmentShader
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.05,step(.5,vPane)*step(vPane,1.5));')
    .replace('#include <lights_physical_fragment>','diffuseColor.rgb*=mix(1.,'+VEHICLE_TINT+',step(.5,vPane)*step(vPane,1.5));\n'+reflects('step(.5,vPane)*step(vPane,1.5)',VEHICLE_SHINE));
}

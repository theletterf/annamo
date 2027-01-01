import { carPeople } from '../render/carPeople.js';
import { PLATE as PLATE_STYLE } from '#city/facts';
import { through } from '../render/glass.js';
import * as THREE from 'three';
/* What one sees through the windows of a car: seats, steering wheel, the light from the other side. Nothing of it is
   built: the pane follows the line of sight into a box and draws what it meets, as the buses do (cabin.js). Who sits in it is drawn by people/behindGlass.js. And the number plates. */

/** Shared by every car paint: 0 by day, 1 at night, when the cabins are dark. */
export const dusk = { value: 0 };

// The sedan also uses plain black for the large sloping side panes.
// Restore their glass tag before the taxi, parked and rolling meshes share it.
export function sedanGlass(g) {
  const { position: p, mt } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    if (mt.getX(i) || mt.getY(i) || mt.getZ(i) || mt.getW(i)) continue;
    const x = Math.abs(p.getX(i)), y = p.getY(i), z = p.getZ(i);
    if (y > .93 && y < 1.34 && z > -.82 && z < 1.34 && Math.abs(x + .61 * y - 1.43) < .035)
      mt.array[i * 4 + 1] = 10;
  }
}

/** Where the seats of a model are, from its own panes: [roof, driver's head, sill, back wall] in bytes of 1/80 m, lengths counted from 1.6 m before the middle. */
export function cabinOf(g, forward = false) {
  const { position: p, mt } = g.attributes; let top = -9, sill = 9, front = 9, back = -9;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(mt.getY(i) * 255 - 10) > .6 || mt.getX(i) + mt.getZ(i) + mt.getW(i) > .02 || p.getY(i) < .75) continue;
    top = Math.max(top, p.getY(i)); sill = Math.min(sill, p.getY(i)); front = Math.min(front, p.getZ(i)); back = Math.max(back, p.getZ(i));
  }
  if (top < 0) return null;
  const head = front + (forward ? .78 : .97), byte = v => Math.max(1, Math.min(255, Math.round(v * 80)));
  return [byte(top), byte(head + 1.6), byte(sill), byte(Math.max(back, head + .45) + 1.6)];
}
export function seat(g, forward) {
  const c = cabinOf(g, forward); if (!c) return g;
  const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set(c, i * 4);
  g.setAttribute('cab', new THREE.BufferAttribute(a, 4)); return g;
}

/** Height and distance from the middle of the number plates, front and back, read off the models. */
export const PLATES = {
  alto: [0.5, 2.098, 0.62, 2.021], coupe: [0.5, 2.386, 0.62, 2.385], deux: [0.5, 1.851, 0.62, 1.92], estate: [0.5, 2.087, 0.62, 2.086], fiat5: [.37, 1.585, .55, 1.52],
  highVan: [.45, 2.985, .55, 2.985], kombi: [0.5, 2.145, 0.62, 2.046], q3: [0.5, 1.815, 0.62, 1.867], quatre: [.4, 1.845, .4, 1.845], sedan: [0.5, 2.455, 0.62, 2.455], tesla: [0.5, 1.821, 0.62, 1.825], van: [.52, 2.55, .52, 2.55],
  city: [.5, 2.018, .6, 2.02], saloon: [.5, 2.298, .6, 2.302], wagon: [.5, 2.32, .6, 2.324], mpv: [.5, 2.174, .6, 2.176] };
export const PLATE = 3;   // its kind of lamp in `mt`
/** Two plates; their place on the sheet travels in the color. */
export function plates(name) {
  const at = PLATES[name]; if (!at) return null;
  const pos = [], nor = [], col = [], ix = [];
  [[-1, at[0], at[1]], [1, at[2], at[3]]].forEach(([s, y, z], k) => {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push((u - .5) * .52 * s, y + (v - .5) * .115, z * s); nor.push(0, 0, s); col.push(u, v, 1); }
    ix.push(...[0, 1, 2, 0, 2, 3].map(i => i + k * 4));
  });
  const g = new THREE.BufferGeometry(), mt = new Uint8Array(32); for (let i = 0; i < 8; i++) mt.set([0, 110, 0, PLATE], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('mt', new THREE.BufferAttribute(mt, 4, true)); g.setIndex(ix); return g;
}
// Eight places for figures and letters, as the city's facts.js has them.
const GLYPHS = '0123456789' + PLATE_STYLE.letters, among = (c, i) => [...PLATE_STYLE.pattern].flatMap((k, n) => k === c ? `${i}==${n}.` : []).join(' || ');
let sheet;
function glyphs() {
  if (sheet) return sheet;
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 64 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#000'; g.font = 'bold 60px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...GLYPHS].forEach((s, i) => g.fillText(s, i * 32 + 16, 35, 27));
  sheet = new THREE.CanvasTexture(c); sheet.anisotropy = 4; return sheet;
}

/** How much of a driver or passenger shows by day, of what shows at night. */
const BY_DAY = '.25';
const inside = `
varying vec3 vCarRay; flat varying vec4 vCab; flat varying highp float vWho, vDistance;
uniform sampler2D uPeople; uniform float uDusk; uniform sampler2D uGlyphs;
float whim(float k){ return fract(sin(vWho*917.3+k*12.9898)*4375.545); }
vec3 numberPlate(vec2 q){
  if(q.x<.085) return length(vec2((q.x-.043)*4.5,q.y-.68))<.13 ? vec3(.75,.6,.05) : vec3(.01,.05,.4);
  ${PLATE_STYLE.bands > 1 ? 'if(q.x>.915) return vec3(.01,.05,.4);' : ''}
  float s=(q.x-.115)/${PLATE_STYLE.bands > 1 ? '.785' : '.86'}*8., i=floor(s);
  vec2 size=vec2(1./32.,1.), cont=vec2(s,(q.y-.5)*1.25+.5)*size;
  vec2 du=dFdx(cont), dv=dFdy(cont);
  float edge=step(.025,q.y)*step(q.y,.975)*step(q.x,.99);
  if(i<0. || i>7. || ${among(' ', 'i')} || cont.y<0. || cont.y>1.) return vec3(.72*edge+.02);
  float g=${among('0', 'i')} ? floor(whim(i)*9.99) : 10.+floor(whim(i)*${(PLATE_STYLE.letters.length - .01).toFixed(2)});
  return vec3(.72*edge)*textureGrad(uGlyphs,vec2((g+fract(s))/32.,cont.y),du,dv).r+.01;
}
struct Hit { float t; vec3 n, c; };
/** The nearest of what the line of sight meets: an egg at c, r wide, high and deep. */
bool ball(inout Hit m, vec3 p, vec3 d, vec3 c, vec3 r, vec3 paint){
  vec3 a=(p-c)/r, b=d/r; float A=dot(b,b), B=dot(a,b), q=B*B-A*(dot(a,a)-1.); if(q<0.) return false;
  float t=(-B-sqrt(q))/A; if(t<0. || t>m.t) return false;
  m.t=t; m.n=normalize((a+t*b)/r); m.c=paint; return true;
}
vec3 carInside(vec3 p, vec3 d){
  float roof=vCab.x/80., head=vCab.y/80.-1.6, sill=vCab.z/80., rear=vCab.w/80.-1.6, eye=roof-.2;
  vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.0001));
  vec3 t=(mix(vec3(-.72,.3,head-1.05),vec3(.72,roof+.03,rear),step(vec3(0.),d))-p)*inv;
  float end=max(0.,min(t.x,min(t.y,t.z)));
  vec3 h=p+d*end, col=vec3(.03);
  // The street beyond the other windows, between the pillars.
  if(end==t.y) col=d.y>0. ? vec3(.17,.165,.15) : vec3(.018);
  else if(h.y>sill+.03 && (end==t.z ? abs(h.x)<.62 : abs(h.z-head-.3)>.045)) col=mix(vec3(.1,.105,.1),vec3(.38,.42,.46),clamp((h.y-sill)/(roof-sill),0.,1.));
  vec3 cloth=whim(20.)<.7 ? vec3(.035,.036,.04) : vec3(.17,.135,.095);
  bool bench=rear-head>1.05; Hit m=Hit(end,vec3(0.),col);
  // Seats: two in front, a bench behind if there is room for one.
  for(int i=0;i<2;i++){
    float x=i==0 ? -.36 : .36;
    ball(m,p,d,vec3(x,eye-.5,head+.22),vec3(.25,.4,.085),cloth); ball(m,p,d,vec3(x,eye-.015,head+.225),vec3(.125,.082,.05),cloth*.8);
    if(bench) ball(m,p,d,vec3(x,eye-.07,head+1.13),vec3(.12,.075,.05),cloth*.8);
  }
  if(bench) ball(m,p,d,vec3(0.,eye-.5,head+1.12),vec3(.72,.38,.1),cloth);
#ifdef DRIVEN
  float w=(head-.5-p.z)*inv.z; vec2 r=(p+w*d).xy-vec2(-.36,eye-.42);
  if(w>0. && w<m.t && abs(length(r)-.18)<.017){ m.t=w; m.c=vec3(.012); m.n=vec3(0.); }
#endif
  // Light comes in from above, through the windshield and from both sides.
  if(m.t<end) col=m.c*(dot(m.n,m.n)<.5 ? 1. : .5+.38*m.n.y+.22*abs(m.n.x)-.2*m.n.z);
  return col;
}
`;
/** Lets one see into the cars drawn by carPaint. reach: how far off the cabins fade away, in metres. */
export function applySeats(q, reach) {
  q.uniforms.uPeople = carPeople;
  q.uniforms.uDusk = dusk; q.uniforms.uGlyphs = { value: glyphs() };
  q.vertexShader = 'attribute vec4 cab; varying vec3 vCarRay; flat varying vec4 vCab; flat varying highp float vWho, vDistance;\n' + q.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    mat3 turned=mat3(modelViewMatrix); vWho=0.; vDistance=0.;
    #ifdef USE_INSTANCING
      turned*=mat3(instanceMatrix);
      vDistance=length((modelViewMatrix*instanceMatrix[3]).xyz);
    #endif
    #ifdef USE_INSTANCING_COLOR
      vWho=fract(instanceColor.r*57.);
    #endif
    vCarRay=mvPosition.xyz*turned; vCab=cab;`);
  q.fragmentShader = through + q.fragmentShader.replace('varying vec4 vM; varying vec3 vP;', 'varying vec4 vM; varying vec3 vP;' + inside)
    .replace('float roughnessFactor=', 'if(vM.w*255.>2.5 && vM.w*255.<3.5) diffuseColor.rgb=numberPlate(vColor.xy);\nfloat roughnessFactor=')
    .replace('#include <opaque_fragment>', `
    float away=length(vCarRay);
    if(glazed>.5 && vCab.x>1. && vP.y>vCab.z/80.-.04 && away<${reach.toFixed(1)}) {
      float clear=letThrough(normal,normalize(vViewPosition));
      outgoingLight+=carInside(vP,vCarRay/away)*clear*mix(.05,.012,uDusk)*(1.-smoothstep(${(reach * .6).toFixed(1)},${reach.toFixed(1)},away));
      #ifdef DRIVEN
        vec4 person=textureSize(uPeople,0).x>1 ? texelFetch(uPeople,ivec2(gl_FragCoord.xy),0) : vec4(0.);
        // By day the glass outshines whoever sits behind it; after dark they show in full.
        float shows=mix(${BY_DAY},1.,smoothstep(.5,1.,uDusk));
        if(person.a>0. && abs(person.a*255.-1.-vDistance*5.)<.6)
          outgoingLight=mix(outgoingLight,person.rgb,clear*shows);
      #endif
    }
    #include <opaque_fragment>`);
}

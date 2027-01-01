/* Metallic lacquer, lamps behind glass and grilles for WebGPU: src/traffic/carFinish.js once more, in the card's other language.
   Whatever changes there has to change here. */
import { wgslFn, wgsl, attribute, float, vec3, mix, step, floor, uniform, varying, positionGeometry, positionView, normalViewGeometry, materialClearcoat, materialClearcoatRoughness } from 'three/tsl';

const parts = wgsl(`
fn lampStep(a:f32,b:f32,v:f32)->f32{ return smoothstep(a,b,v); }
/** Color and how brightly it shines; then how much of a mirror it is and how far it leans. */
struct Works { c:vec4f, m:vec3f }
fn roundLamp(at:vec2f,ray:vec2f,red:bool)->Works{
  let p=(at+ray*.02)*2.-1.; let r=length(p); let edge=lampStep(.82,.93,length(at*2.-1.));
  if(red){
    let cell=fract(p*6.)-.5;
    return Works(vec4f(mix(vec3f(.5,.012,.01),vec3f(.12,.003,.003),max(edge,lampStep(.5,1.,r))),1.-.5*min(r,1.)),vec3f(.45*(1.-edge),cell*.9));
  }
  let bulb=1.-lampStep(.16,.24,length((at+ray*.01)*2.-1.)); let flute=sin(p.x*34.);
  return Works(vec4f(mix(mix(vec3f(.8,.82,.84),vec3f(.55,.56,.55),bulb),vec3f(.06),edge),1.1-.8*min(r,1.)),vec3f((1.-edge)*(1.-.8*bulb),-p*.75+vec2f(.14*flute,0.)));
}
fn rimOf(q:vec2f,wide:f32)->f32{ return min(min(q.x,1.-q.x)*wide,min(q.y,1.-q.y)); }
fn tailLamp(at:vec2f,ray:vec2f,wide:f32)->Works{
  let p=clamp(at+ray*.022,vec2f(0.),vec2f(1.)); let rim=rimOf(clamp(at+ray*.008,vec2f(0.),vec2f(1.)),wide);
  let tube=lampStep(.09,.13,rim)*(1.-lampStep(.2,.24,rim)); let within=lampStep(.27,.31,rim);
  let cell=fract(p*vec2f(wide,1.)*7.)-.5; let bevel=max(abs(cell.x),abs(cell.y));
  var c=mix(vec3f(.06,.002,.003),vec3f(.5,.016,.014),tube); c=mix(c,vec3f(.36,.008,.009)*(1.15-.7*lampStep(.3,.5,bevel)),within);
  return Works(vec4f(c,.22+tube*1.25+within*.3),vec3f(within*.5,within*cell*1.1));
}
fn headLamp(at:vec2f,ray:vec2f,wide:f32)->Works{
  let p=at+ray*.06; let near=clamp(at+ray*.012,vec2f(0.),vec2f(1.)); let rim=rimOf(near,wide);
  let fin=lampStep(.3,.5,abs(fract(p.y*7.)-.5)); var c=mix(vec3f(.018,.02,.023),vec3f(.07,.075,.082),fin*clamp(p.y,0.,1.));
  var eye=0.; var mirror=0.; var bend=vec2f(0.);
  for(var i=0;i<2;i++){
    if(i==1 && wide<1.7){ break; }
    let o=vec2f((p.x-select(select(.62,.3,i==0),.5,wide<1.7))*wide,p.y-.56)/.3; let o2=o*o; let r=sqrt(sqrt(dot(o2,o2)));
    let lens=1.-lampStep(.78,.84,r); let ring=lampStep(.82,.87,r)*(1.-lampStep(.98,1.04,r));
    c=mix(c,vec3f(.55,.57,.6),ring); c=mix(c,vec3f(.1,.12,.16),lens);
    mirror=max(mirror,max(ring,lens*.85)); bend+=-o*ring*.8+o*lens*.8; eye=max(eye,lens*(1.-.5*r));
  }
  let strip=lampStep(.06,.09,rim)*(1.-lampStep(.16,.19,rim))*(1.-lampStep(.3,.5,near.y));
  c=mix(c,vec3f(.74,.77,.8),strip);
  return Works(vec4f(c,.05+eye*1.5+strip*1.1),vec3f(mirror,bend)*(1.-strip));
}
fn grille(p:vec3f,w:f32)->Works{
  let q=p.xy/vec2f(.066,.04); let r=vec2f(1.,1.732);
  let a=(q-r*floor(q/r))-r*.5; let s=q-r*.5; let b=(s-r*floor(s/r))-r*.5;
  let h=abs(select(b,a,dot(a,a)<dot(b,b))); let e=.5-max(h.x,dot(h,vec2f(.5,.866)));
  return Works(vec4f(mix(vec3f(.005),vec3f(.045,.047,.05),1.-lampStep(.07-w*.5,.07+w,e)),0.),vec3f(0.));
}
fn flakeNoise(v:vec3f)->f32{ var p=fract(v*.3183099+vec3f(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
`);
/** [color, (light, mirror, 0), where the works face]. The slopes are measured before anything is decided, as the language demands. */
const works = wgslFn(`
fn lampWorks(q:vec3f,kind:f32,n:vec3f,eye:vec3f,place:vec3f)->mat3x3f{
  let dx=dpdx(eye); let dy=dpdy(eye); let qx=dpdx(q.xy); let qy=dpdy(q.xy); let w=fwidth(place.x/.066)*.7+.02;
  let a=cross(dy,n); let b=cross(n,dx); let s=dot(dx,a);
  var u=vec3f(0.); var v=vec3f(0.);
  if(abs(s)>1e-12){ u=(a*qx.x+b*qy.x)/s; v=(a*qx.y+b*qy.y)/s; }
  var k=Works(vec4f(0.,0.,0.,1.),vec3f(0.));
  if(kind>5.5){ k=grille(place,w); }
  else if(kind>3.5){
    var ray=refract(normalize(eye),n,.67); ray/=max(.3,-dot(ray,n));
    let to=clamp(vec2f(dot(u,ray),dot(v,ray)),vec2f(-9.),vec2f(9.)); let red=kind>4.5;
    if(q.z<.02){ k=roundLamp(q.xy,to,red); }
    else if(red){ k=tailLamp(q.xy,to,q.z*8.); }
    else { k=headLamp(q.xy,to,q.z*8.); }
  }
  return mat3x3f(k.c.rgb,vec3f(k.c.a,k.m.x,0.),normalize(n+normalize(u+1e-6)*k.m.y+normalize(v+1e-6)*k.m.z));
}`, [parts]);
const flakes = wgslFn(`
fn metalFlakes(p:vec3f)->vec4f{
  let spot=length(fwidth(p)); let size=.0014*exp2(ceil(log2(max(1.,spot/.0014)))); let c=floor(p/size);
  let lean=vec3f(flakeNoise(c+3.),flakeNoise(c+17.),flakeNoise(c+41.))*2.-1.;
  return vec4f(lean,smoothstep(.8,1.,flakeNoise(c+29.)))*(1.-smoothstep(.0015,.008,spot));
}`, [parts]);
const toward = wgslFn('fn towardEye(n:vec3f,eye:vec3f)->vec3f{ return select(n,-n,dot(n,eye)>0.); }');

/** Sets how the paint and the lamps of m shine. `tint` is the car's color with the signals and the lacquer in it, or null for a single car. */
export function finish(m, material, tint) {
  const mt = attribute('mt', 'vec4'), place = attribute('color', 'vec3'), kind = mt.w.mul(255).round(), bus = !!material.busBody;
  const n = toward(normalViewGeometry, positionView).toVar(), lamp = works(place, kind, n, positionView, positionGeometry).toVar();
  const among = (a, b) => step(a, kind).mul(step(kind, b)), lens = among(.5, 2.5).add(among(3.5, 5.5)), drawn = step(3.5, kind), deep = among(3.5, 5.5);
  const coat = tint ? varying(floor(tint.y.div(2).add(.001))) : float(0), polished = step(.5, coat).mul(mt.x), metallic = polished.mul(step(coat, 1.5));
  const glass = step(mt.y.sub(10 / 255).abs(), .003).mul(step(mt.x.add(mt.z).add(mt.w), .02)), flake = flakes(positionGeometry).mul(metallic).toVar();
  const light = lamp.element(1), lit = mix(float(1), light.x, drawn), facing = n.dot(positionView.normalize()).negate().saturate();
  m.normalNode = mix(n.add(flake.xyz.mul(.07)), lamp.element(2), deep).normalize();
  // Some imports have mirror-smooth rubber and trim; glass and lamps are left as they are.
  const dull = bus ? float(0) : glass.oneMinus().mul(step(kind, .5)), rough = mt.y.max(.05);
  m.roughnessNode = mix(rough, rough.max(mix(float(.32), mix(float(.43), float(.3), metallic), mt.x)), dull);
  m.metalnessNode = mix(mix(mt.z, mix(mt.z.min(mix(float(.76), float(.08), mt.x)), float(.72), metallic), dull), light.y, lens);
  if (material.clearcoat > 0) {
    const shown = polished.max(lens);
    m.clearcoatNode = mix(materialClearcoat.mul(mt.x), float(1), shown);
    m.clearcoatRoughnessNode = mix(materialClearcoatRoughness, float(.045), shown);
    m.clearcoatNormalNode = n;
  }
  return {
    lit,
    /** The color of the car with its lacquer and its lamps. */
    color: body => mix(body.mul(mix(vec3(1), vec3(mix(float(.55), float(1.75), facing.mul(facing)).mul(flake.w.mul(.9).mul(facing).add(1))), metallic)), lamp.element(0), drawn),
    /** What the turn signals make of the light of a lamp. */
    signal(light, says) {
      const flash = uniform(0).onRenderUpdate(() => material.userData.uFlash.value), turn = says.mod(8), side = step(3.5, turn).mul(2).sub(1);
      const asked = step(1.5, turn).mul(step(6, turn).max(step(.5, positionGeometry.x.mul(side))));
      const wide = among(3.5, 4.5).mul(step(.02, place.z)), where = mix(lit.saturate(), place.x.smoothstep(.74, .78), wide);
      return mix(light, vec3(3.4, 1.05, .04), asked.mul(flash).mul(where).mul(lens));
    },
  };
}

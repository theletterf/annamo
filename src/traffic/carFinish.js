/* How modern cars are finished, as GLSL for carPaint in fleet.js: metallic lacquer, and lamps with their works behind clear glass.
   gpuFinish.js says the same for WebGPU. */

/** How a car's color is lacquered. It travels in the green of its color as twice this number, as the signals do in the red. */
export const PLAIN = 0, METALLIC = 1, GLOSSY = 2;

/** What is behind the glass of a lamp, drawn by its place in it (lampPlaces.js): x across, y up, z width by height / 8, or 0 for a round one.
    Last comes how brightly that spot shines when the lamp is on. `lampMirror` is set to how much the spot is a mirror,
    `lampBend` to how far it leans from the glass, across and up. And the mesh of a grille. */
export const lampOptics = `
float lampMirror=0.; vec2 lampBend=vec2(0.); vec3 lampAcross=vec3(0.), lampUp=vec3(0.);
/** Which way the line of sight runs on behind the glass: across and up for each metre of depth. */
vec2 behindGlass(vec3 q, vec3 n, vec3 eye){
  vec3 dx=dFdx(eye), dy=dFdy(eye), a=cross(dy,n), b=cross(n,dx); float s=dot(dx,a); if(abs(s)<1e-12) return vec2(0.);
  vec3 u=(a*dFdx(q.x)+b*dFdy(q.x))/s, v=(a*dFdx(q.y)+b*dFdy(q.y))/s;
  lampAcross=normalize(u+1e-6); lampUp=normalize(v+1e-6);
  vec3 ray=refract(normalize(eye),n,.67); ray/=max(.3,-dot(ray,n));
  return vec2(dot(u,ray),dot(v,ray));
}
vec4 roundLamp(vec2 at, vec2 ray, bool red){
  vec2 p=(at+ray*.02)*2.-1., face=at*2.-1.; float r=length(p), edge=smoothstep(.82,.93,length(face));
  if(red){
    vec2 cell=fract(p*6.)-.5; lampMirror=.45*(1.-edge); lampBend=cell*.9;
    return vec4(mix(vec3(.5,.012,.01),vec3(.12,.003,.003),max(edge,smoothstep(.5,1.,r))),1.-.5*min(r,1.));
  }
  // A bulb before a bowl of chrome, under a fluted glass.
  float bulb=1.-smoothstep(.16,.24,length((at+ray*.01)*2.-1.)), flute=sin(p.x*34.);
  lampMirror=(1.-edge)*(1.-.8*bulb); lampBend=-p*.75+vec2(.14*flute,0.);
  return vec4(mix(mix(vec3(.8,.82,.84),vec3(.55,.56,.55),bulb),vec3(.06),edge),1.1-.8*min(r,1.));
}
vec4 tailLamp(vec2 at, vec2 ray, float wide){
  vec2 p=clamp(at+ray*.022,0.,1.), near=clamp(at+ray*.008,0.,1.); float rim=min(min(near.x,1.-near.x)*wide,min(near.y,1.-near.y));
  // A tube of light runs round it; within lie small prisms that throw light back.
  float tube=smoothstep(.09,.13,rim)*(1.-smoothstep(.2,.24,rim)), within=smoothstep(.27,.31,rim);
  vec2 cell=fract(p*vec2(wide,1.)*7.)-.5; float bevel=max(abs(cell.x),abs(cell.y));
  lampMirror=within*.5; lampBend=within*cell*1.1;
  vec3 c=mix(vec3(.06,.002,.003),vec3(.5,.016,.014),tube); c=mix(c,vec3(.36,.008,.009)*(1.15-.7*smoothstep(.3,.5,bevel)),within);
  return vec4(c,.22+tube*1.25+within*.3);
}
vec4 headLamp(vec2 at, vec2 ray, float wide){
  vec2 p=at+ray*.06, near=clamp(at+ray*.012,0.,1.); float rim=min(min(near.x,1.-near.x)*wide,min(near.y,1.-near.y));
  // Dark works with fins, two square lenses in thin chrome frames, and a strip of light along the lower edge.
  float fin=smoothstep(.3,.5,abs(fract(p.y*7.)-.5)); vec3 c=mix(vec3(.018,.02,.023),vec3(.07,.075,.082),fin*clamp(p.y,0.,1.)); float eye=0.;
  for(int i=0;i<2;i++){
    if(i==1 && wide<1.7) break;
    vec2 o=vec2((p.x-(wide<1.7 ? .5 : i==0 ? .3 : .62))*wide,p.y-.56)/.3; vec2 o2=o*o; float r=sqrt(sqrt(dot(o2,o2)));
    float lens=1.-smoothstep(.78,.84,r), ring=smoothstep(.82,.87,r)*(1.-smoothstep(.98,1.04,r));
    c=mix(c,vec3(.55,.57,.6),ring); c=mix(c,vec3(.1,.12,.16),lens);
    lampMirror=max(lampMirror,max(ring,lens*.85)); lampBend+=ring*-o*.8+lens*o*.8; eye=max(eye,lens*(1.-.5*r));
  }
  float strip=smoothstep(.06,.09,rim)*(1.-smoothstep(.16,.19,rim))*(1.-smoothstep(.3,.5,near.y));
  c=mix(c,vec3(.74,.77,.8),strip); lampMirror*=1.-strip; lampBend*=1.-strip;
  return vec4(c,.05+eye*1.5+strip*1.1);
}
vec4 lampGlass(vec3 q, bool red, vec3 n, vec3 eye){
  vec2 ray=clamp(behindGlass(q,n,eye),-9.,9.);
  if(q.z<.02) return roundLamp(q.xy,ray,red);
  return red ? tailLamp(q.xy,ray,q.z*8.) : headLamp(q.xy,ray,q.z*8.);
}
vec4 grille(vec3 p){ // a honeycomb, dark behind
  vec2 q=p.xy/vec2(.066,.04), r=vec2(1.,1.732), a=mod(q,r)-r*.5, b=mod(q-r*.5,r)-r*.5, h=dot(a,a)<dot(b,b) ? a : b; h=abs(h);
  float e=.5-max(h.x,dot(h,vec2(.5,.866))), w=fwidth(q.x)*.7+.02;
  return vec4(mix(vec3(.005),vec3(.045,.047,.05),1.-smoothstep(.07-w*.5,.07+w,e)),0.);
}
`;
/** Flakes of aluminium in the lacquer: which way those at p lean, and how brightly one glints (w). `mudNoise` is in fleet.js. */
export const metalFlakes = `
vec4 flakes(vec3 p){
  float dot_=length(fwidth(p)), size=.0014*exp2(ceil(log2(max(1.,dot_/.0014)))); vec3 c=floor(p/size);
  vec3 lean=vec3(mudNoise(c+3.),mudNoise(c+17.),mudNoise(c+41.))*2.-1.;
  return vec4(lean,smoothstep(.8,1.,mudNoise(c+29.)))*(1.-smoothstep(.0015,.008,dot_));
}
`;
/** How much of a spot flashes orange with the turn signal: of a headlight its outer end, of any other lamp all of it. */
export const turnSignal = `
float turning(vec3 q, float lamp, float lit){ return lamp>3.5 && lamp<4.5 && q.z>.02 ? smoothstep(.74,.78,q.x) : clamp(lit,0.,1.); }
`;
/** After the normal is known: works lean away from the glass, flakes from the panel. */
export const leanNormal = `
if(vM.w*255.>3.5 && vM.w*255.<5.5) normal=normalize(normal+lampAcross*lampBend.x+lampUp*lampBend.y);
vec4 flake=metallic>.01 ? flakes(vP)*metallic : vec4(0.);
normal=normalize(normal+flake.xyz*.07);`;
/** In place of carPaint's own varnish. Lamps get the glass over their works here; without a second layer the glass is part of the first. */
export const lacquer = `
float facing=clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.);
{ vec3 flop=diffuseColor.rgb*mix(.55,1.75,facing*facing)*(1.+.9*flake.w*facing);
  diffuseColor.rgb=mix(diffuseColor.rgb,flop,metallic); }`;
export const varnish = `
#ifdef USE_CLEARCOAT
material.clearcoat=mix(material.clearcoat*vM.x,1.,max(polished*vM.x,lens))*(1.-mud);
material.clearcoatRoughness=mix(material.clearcoatRoughness,.045,max(polished*vM.x,lens));
material.clearcoatF0=mix(material.clearcoatF0,vec3(.11),lens);
#else
material.specularColor=mix(material.specularColor,vec3(.1),lens*(1.-lampMirror));
material.specularColorBlended=mix(material.specularColorBlended,vec3(.1),lens*(1.-lampMirror));
#endif`;

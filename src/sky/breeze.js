import { MeshDepthMaterial, RGBADepthPacking } from 'three';
import { wet } from './weather.js';
/* Wind in trees. A gust runs over the city and reaches one tree after another; between gusts it is nearly still. In each tree the trunk
   leans and swings slowly, limbs swing on it, branches on them, and every twig turns about the place where it grows. No part is stretched.
   A stronger wind makes the movements wider, never faster: a limb has its own beat. (Multiplying the running time by a frequency that
   changes with the wind makes everything race, the more the longer the game has been running.) */
export const wind = { value: 0 };
/** Where the wind blows to: as the rain drifts. */
export const DIR = [.92, .39];
export const GUST = { along: .06, pace: .5, still: .34, storm: .95 };
const f = n => n.toFixed(4);
const head = `uniform float uW,uG;
  const vec3 AIR=vec3(${f(DIR[0])},0.,${f(DIR[1])}), SIDE=vec3(${f(-DIR[1])},0.,${f(DIR[0])});
  float gustAt(vec2 p){ float a=uW*${f(GUST.pace)}-dot(p,AIR.xz)*${f(GUST.along)}; return (.5+.29*sin(a)+.18*sin(a*2.7+dot(p,SIDE.xz)*.05))*(${f(GUST.still)}+uG*${f(GUST.storm)}); }
  float ownBeat(vec2 p){ p=fract(p*vec2(.1031,.1130)); return fract((p.x+p.y)*(p.x*p.y*17.+31.7))*6.2832; }
  vec3 stemBend(float y,float k,float b){ float h=y*.125; return h*h*k*(AIR*(.11+.05*sin(uW*2.1+b))+SIDE*.032*sin(uW*1.73+b*2.)); }
  vec3 toLocal(mat4 m,vec3 d){ return vec3(dot(m[0].xyz,d)/dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,d)/dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,d)/dot(m[2].xyz,m[2].xyz)); }
`;
const start = `#ifdef USE_INSTANCING
  { vec2 root=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz; float k=gustAt(root), own=ownBeat(root);`;
const parts = {
  // Grass bends with the wind, more towards the tip, and waves run across a lawn.
  blade: ['', `
    vec3 at=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; float wave=dot(at.xz,AIR.xz), beat=own+position.x*7.3+position.z*11.1;
    float bend=k*(1.1+.7*sin(uW*2.2-wave*.8)+.3*sin(uW*4.7+beat));
    transformed+=toLocal(instanceMatrix,(AIR*bend+SIDE*k*.35*sin(uW*3.1+beat))*max(0.,transformed.y)*length(instanceMatrix[1].xyz));`],
  stem: ['', 'transformed+=toLocal(instanceMatrix,stemBend(max(0.,position.y*length(instanceMatrix[1].xyz)),k,own));'],
  crown: ['attribute vec4 aHinge,aBend;', `
    float a=aBend.y+own, b=aBend.w+own*2.;
    vec3 go=stemBend(aHinge.y*length(instanceMatrix[1].xyz),k,own);
    go+=aBend.x*k*(AIR*(.06+.085*sin(uW*2.83+a))+vec3(0.,.05,0.)*sin(uW*2.41+a*2.)+SIDE*.05*sin(uW*2.17+a*3.));
    go+=aBend.z*k*(AIR*.05*sin(uW*4.3+b)+vec3(0.,.04,0.)*sin(uW*3.67+b*2.)+SIDE*.035*sin(uW*4.9+b*3.));
    if(aHinge.w>0.){
      vec3 r=position-aHinge.xyz, d=normalize(toLocal(instanceMatrix,AIR)); float c=aHinge.w+own;
      vec3 turn=cross(r/1.3,d)*k*.17+vec3(sin(c*3.),cos(c*2.),sin(c*5.))*(.012+.075*k)*(sin(uW*(5.6+1.3*sin(c*7.))+c)+.45*sin(uW*9.1+c*3.));
      vec3 t=cross(turn,r); transformed=aHinge.xyz+r+t+.5*cross(turn,t);
    }
    transformed+=toLocal(instanceMatrix,go);`],
  // Fronds grow from the heart of a palm. Neighbors move nearly alike, those across go their own way.
  palm: ['', `
    vec3 r=position-vec3(.11,7.6,.79); float far=smoothstep(.35,3.,length(r.xz)); far*=far;
    float q=atan(r.z,r.x), a=own+2.2*sin(q*3.+own)+1.6*sin(q*5.+2.*own)+r.y*.7;
    vec3 go=stemBend(min(position.y,7.6)*length(instanceMatrix[1].xyz),k,own);
    go+=far*k*(AIR*(.16+.12*sin(uW*2.3+a))+vec3(0.,.24,0.)*sin(uW*2.9+a)+SIDE*.13*sin(uW*3.4+a*2.));
    transformed+=toLocal(instanceMatrix,go);`]
};
/** To lay into a vertex shader. */
export function blow(q, part) {
  q.uniforms.uW = wind; q.uniforms.uG = wet.uGust;
  const [own, move] = parts[part];
  q.vertexShader = head + own + '\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${start}${move}}\n#endif`);
}
/** Seen from afar the small pictures of a texture lose the fine gaps and tips; this keeps as many leaves as there are close by. */
const dense = size => ['#include <map_fragment>', `#include <map_fragment>
  { vec2 a=dFdx(vMapUv)*${f(size)}, b=dFdy(vMapUv)*${f(size)}; diffuseColor.a*=1.+.28*max(0.,.5*log2(max(dot(a,a),dot(b,b)))); }`];
/** A card seen from its edge would be a streak: it fades, and those behind it show. */
const edge = `
  { vec3 n=cross(dFdx(vViewPosition),dFdy(vViewPosition)); diffuseColor.a*=mix(1.,smoothstep(.06,.34,abs(dot(n,vViewPosition))/max(1e-9,length(n)*length(vViewPosition))),vLeaf); }`;
/** The finishing pass blends each picture with the ones before. Alpha above 1 tells it to lean less on those here, or moving leaves would smear. */
const lively = ['#include <dithering_fragment>', `#include <dithering_fragment>
  gl_FragColor.a=1.+clamp(.35+vGo,0.,1.)*(1.-smoothstep(12.,55.,length(vViewPosition)));`];
/** Moves a material, and its shadow with it. `more` changes the shader further. */
export function sway(mat, part, { leaves = 0, more } = {}) {
  mat.onBeforeCompile = q => {
    blow(q, part);
    if (part !== 'stem') {
      q.vertexShader = 'varying float vGo;\n' + q.vertexShader.replace('float own=ownBeat(root);', 'float own=ownBeat(root); vGo=k;');
      q.fragmentShader = 'varying float vGo;\n' + q.fragmentShader.replace(...lively);
    }
    if (leaves) q.fragmentShader = q.fragmentShader.replace(dense(leaves)[0], dense(leaves)[1] + edge);
    more?.(q);
  };
  mat.customProgramCacheKey = () => 'sway-' + part + leaves + (more ?? '');
  const dark = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: mat.map && mat.alphaTest ? mat.map : null, alphaTest: mat.alphaTest });
  dark.onBeforeCompile = q => { blow(q, part); if (leaves) q.fragmentShader = q.fragmentShader.replace(...dense(leaves)); };
  dark.customProgramCacheKey = () => 'sway-dark-' + part + leaves;
  mat.shade = dark;
  return mat;
}

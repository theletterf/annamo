/* GLSL's own functions, as WGSL says them. */
import {isSampler,element,scalar,shape,vector,width,wgsl} from './types.js';

const plain=(name,type)=>(e,a)=>({s:`${name}(${a.map(x=>x.s).join()})`,t:type ?? a[0].t});
const compare=op=>(e,[a,b])=>({s:`(${a.s}${op}${b.s})`,t:vector('bool',width(a.t))});

// Where nothing works out how blurred a picture should be, as in a vertex shader, the sharpest is taken.
function look(e,[t,at,bias]){
  if(deep(t)) return depth(e,t,at);
  const where=place(t,at);
  if(e.stage==='vertex') return {s:`textureSampleLevel(${t.s},${t.sampler},${where},0.0)`,t:'vec4'};
  return {s:bias ? `textureSampleBias(${t.s},${t.sampler},${where},${bias.s})` : `textureSample(${t.s},${t.sampler},${where})`,t:'vec4'};
}
// WebGL counts the rows of what it has drawn itself from the bottom, WebGPU from the top.
const place=(t,at)=>t.t==='sampler2DArray' ? `${at.s}.xy,i32(floor(${at.s}.z+0.5))` : t.look ? `vec2<f32>(${at.s}.x,1.0-${at.s}.y)` : at.s;
const deep=t=>t.look==='depth' || t.look==='spots';
const depth=(e,t,at)=>({s:`vec4<f32>(${e.polyfill(t.look,['vec2'])}(${t.s},${at.s}),0.0,0.0,1.0)`,t:'vec4'});
function fetch(e,[t,at,lod]){
  const row=t.look && `vec2<i32>(${at.s}.x,i32(textureDimensions(${t.s}).y)-1-${at.s}.y)`;
  if(row) return {s:deep(t) ? `vec4<f32>(textureLoad(${t.s},${row},0),0.0,0.0,1.0)` : `textureLoad(${t.s},${row},${lod.s})`,t:'vec4'};
  return {s:t.t==='sampler2DArray' ? `textureLoad(${t.s},${at.s}.xy,${at.s}.z,${lod.s})` : `textureLoad(${t.s},${at.s},${lod.s})`,t:'vec4'};
}

export const BUILT={
  texture:look,texture2D:look,textureCube:look,
  textureLod:(e,[t,at,lod])=>deep(t) ? depth(e,t,at) : ({s:`textureSampleLevel(${t.s},${t.sampler},${place(t,at)},${lod.s})`,t:'vec4'}),
  textureGrad:(e,[t,at,x,y])=>({s:`textureSampleGrad(${t.s},${t.sampler},${place(t,at)},${x.s},${y.s})`,t:'vec4'}),
  texelFetch:fetch,
  textureSize:(e,[t,lod])=>({s:`vec2<i32>(textureDimensions(${t.s},${lod?.s ?? '0'}))`,t:'ivec2'}),
  atan:(e,a)=>plain(a.length>1?'atan2':'atan')(e,a),
  inversesqrt:plain('inverseSqrt'),
  // Counted from the top in WebGPU, from the bottom in WebGL.
  dFdx:plain('dpdx'),dFdy:(e,[a])=>({s:`(-dpdy(${a.s}))`,t:a.t}),
  mod:(e,a)=>({s:`${e.polyfill('mod',[a[0].t])}(${a.map(x=>x.s).join()})`,t:a[0].t}),
  // WGSL refuses smoothstep with its ends the wrong way round, which GLSL lets pass and the game uses.
  smoothstep:(e,a)=>({s:`${e.polyfill('smoothstep',[a[0].t])}(${a.map(x=>x.s).join()})`,t:a[0].t}),
  pow:(e,a)=>({s:`${e.polyfill('pow',[a[0].t])}(${a.map(x=>x.s).join()})`,t:a[0].t}),
  clamp:(e,a)=>({s:`min(max(${a[0].s},${a[1].s}),${a[2].s})`,t:a[0].t}),
  inverse:(e,[a])=>({s:`${e.polyfill('inverse'+shape(a.t)[0],[a.t])}(${a.s})`,t:a.t}),
  length:plain('length','float'),distance:plain('distance','float'),dot:plain('dot','float'),
  any:plain('any','bool'),all:plain('all','bool'),not:(e,[a])=>({s:`(!${a.s})`,t:a.t}),
  lessThan:compare('<'),greaterThan:compare('>'),lessThanEqual:compare('<='),greaterThanEqual:compare('>='),equal:compare('=='),notEqual:compare('!='),
  isnan:(e,[a])=>({s:`(${a.s}!=${a.s})`,t:vector('bool',width(a.t))}),
  matrixCompMult:(e,[a,b])=>({s:`${e.polyfill('multiply',[a.t])}(${a.s},${b.s})`,t:a.t}),
  faceforward:plain('faceForward'),roundEven:plain('round'),
  floatBitsToUint:(e,[a])=>({s:`bitcast<${wgsl(vector('uint',width(a.t)))}>(${a.s})`,t:vector('uint',width(a.t))}),
  floatBitsToInt:(e,[a])=>({s:`bitcast<${wgsl(vector('int',width(a.t)))}>(${a.s})`,t:vector('int',width(a.t))}),
  uintBitsToFloat:(e,[a])=>({s:`bitcast<${wgsl(vector('float',width(a.t)))}>(${a.s})`,t:vector('float',width(a.t))}),
};
for(const n of 'abs acos asin ceil cos cosh cross degrees exp exp2 floor fract fwidth log log2 max min mix normalize radians reflect refract round sign sin sinh sqrt step tan tanh transpose trunc'.split(' ')) BUILT[n]=plain(n);
// step(edge,x) and mix(a,b,t) give what their sides are; mix by truth picks.
BUILT.mix=(e,a)=>scalar(a[2].t)==='bool' ? {s:`select(${a.map(x=>x.s).join()})`,t:a[0].t} : plain('mix')(e,a);

const minor=`let b00=m[0][0]*m[1][1]-m[0][1]*m[1][0]; let b01=m[0][0]*m[1][2]-m[0][2]*m[1][0]; let b02=m[0][0]*m[1][3]-m[0][3]*m[1][0];
let b03=m[0][1]*m[1][2]-m[0][2]*m[1][1]; let b04=m[0][1]*m[1][3]-m[0][3]*m[1][1]; let b05=m[0][2]*m[1][3]-m[0][3]*m[1][2];
let b06=m[2][0]*m[3][1]-m[2][1]*m[3][0]; let b07=m[2][0]*m[3][2]-m[2][2]*m[3][0]; let b08=m[2][0]*m[3][3]-m[2][3]*m[3][0];
let b09=m[2][1]*m[3][2]-m[2][2]*m[3][1]; let b10=m[2][1]*m[3][3]-m[2][3]*m[3][1]; let b11=m[2][2]*m[3][3]-m[2][3]*m[3][2];`;
const nearest=kind=>(n)=>`fn ${n}(t:${kind},at:vec2<f32>)->f32{ let d=vec2<f32>(textureDimensions(t));
return textureLoad(t,vec2<i32>(clamp(vec2<f32>(at.x,1.0-at.y)*d,vec2<f32>(0.0),d-1.0)),0); }`;
export const POLYFILL={
  depth:nearest('texture_depth_2d'),spots:nearest('texture_depth_multisampled_2d'),
  mod:(n,[t])=>`fn ${n}(a:${t},b:${t})->${t}{ return a-b*floor(a/b); }`,
  smoothstep:(n,[t])=>`fn ${n}(a:${t},b:${t},x:${t})->${t}{ let k=saturate((x-a)/(b-a)); return k*k*(3.0-2.0*k); }`,
  // Of a hair below nothing, pow gives no number at all; WebGL's drivers mostly give nothing.
  pow:(n,[t])=>`fn ${n}(a:${t},b:${t})->${t}{ return pow(max(a,${t}(0.0)),b); }`,
  multiply:(n,[t])=>`fn ${n}(a:${t},b:${t})->${t}{ var m=a; for(var i=0;i<${t[3]};i++){ m[i]=a[i]*b[i]; } return m; }`,
  inverse2:(n,[t])=>`fn ${n}(m:${t})->${t}{ return ${t}(m[1][1],-m[0][1],-m[1][0],m[0][0])*(1.0/determinant(m)); }`,
  inverse3:(n,[t])=>`fn ${n}(m:${t})->${t}{ return transpose(${t}(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1])))*(1.0/determinant(m)); }`,
  inverse4:(n,[t])=>`fn ${n}(m:${t})->${t}{ ${minor}
return ${t}(m[1][1]*b11-m[1][2]*b10+m[1][3]*b09,m[0][2]*b10-m[0][1]*b11-m[0][3]*b09,m[3][1]*b05-m[3][2]*b04+m[3][3]*b03,m[2][2]*b04-m[2][1]*b05-m[2][3]*b03,
m[1][2]*b08-m[1][0]*b11-m[1][3]*b07,m[0][0]*b11-m[0][2]*b08+m[0][3]*b07,m[3][2]*b02-m[3][0]*b05-m[3][3]*b01,m[2][0]*b05-m[2][2]*b02+m[2][3]*b01,
m[1][0]*b10-m[1][1]*b08+m[1][3]*b06,m[0][1]*b08-m[0][0]*b10-m[0][3]*b06,m[3][0]*b04-m[3][1]*b02+m[3][3]*b00,m[2][1]*b02-m[2][0]*b04-m[2][3]*b00,
m[1][1]*b07-m[1][0]*b09-m[1][2]*b06,m[0][0]*b09-m[0][1]*b07+m[0][2]*b06,m[3][1]*b01-m[3][0]*b03-m[3][2]*b00,m[2][0]*b03-m[2][1]*b01+m[2][2]*b00)*(1.0/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06)); }`,
};
export {isSampler,element};

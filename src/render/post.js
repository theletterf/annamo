import { gpuQuality, historyCut } from './gpuQuality.js';
import { drawCarPeople } from './carPeople.js';
import {MOBILE} from '../shared/detail.js';
import { THREE, clamp } from '../shared/util.js';
import { behind } from './behind.js';
import { reflecting } from '../shared/visibility.js';
import { H } from '../shared/land.js';
/* What happens to a picture between the scene and the screen: shade in the corners, a smooth blend with the pictures before it,
   an eye that gets used to the light, glare, film tones. */
const VS = 'out vec2 vUV; void main(){ vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(vUV*2.-1.,0.,1.); }', HEAD = 'precision highp float; in vec2 vUV; layout(location=0) out highp vec4 o;\n#define uv vUV\n';
const HALF = THREE.HalfFloatType, L = 'float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }\n';
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const DEEP = 'uniform highp sampler2D tD; uniform mat4 uInv; vec3 at(vec2 p,float d){ vec4 q=uInv*vec4(p*2.-1.,DEPTH,1.); return q.xyz/q.w; }\n';

export function makePost(renderer, scene, cam, hi, sky, wet) {
  const native = !!renderer.isWebGPURenderer, can = name => native || !!renderer.getContext().getExtension(name);
  const improved = gpuQuality(renderer);
  if (!can('EXT_color_buffer_float') && !can('EXT_color_buffer_half_float')) return null;
  /** Shaders are made for the picture they will draw into: for the screen they would be others. For the whole scene, or for one thing. */
  const shadersFor = (picture, what = scene) => { renderer.setRenderTarget(picture); try { return renderer.compileAsync(what, cam, scene); } finally { renderer.setRenderTarget(null); } };
  if(MOBILE) return mobilePicture(renderer,scene,cam,shadersFor);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const quad = new THREE.Mesh(tri), stage = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; stage.add(quad); stage.matrixWorldAutoUpdate = false;
  const pass = (fs, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + fs.replace('DEPTH', native ? 'd' : 'd*2.-1.'), uniforms, depthTest: false, depthWrite: false, toneMapped: false }); // how deep a dot lies goes from 0 to 1 in WebGPU, from -1 in WebGL
  const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, eye); };
  /** The film's colors are the screen's own. WebGPU would otherwise do them over. */
  const show = m => {
    const { outputColorSpace, toneMapping } = renderer;
    if (native) Object.assign(renderer, { outputColorSpace: THREE.LinearSRGBColorSpace, toneMapping: THREE.NoToneMapping });
    run(m, null);
    if (native) Object.assign(renderer, { outputColorSpace, toneMapping });
  };
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HALF, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  // The occlusion and blur passes store visibility and depth, both half floats.
  const aoFormat = can('EXT_color_buffer_float') ? THREE.RGFormat : THREE.RGBAFormat;
  const occlusion = (w, h) => rt(w / 2, h / 2, { format: aoFormat });
  const v2 = () => ({ value: new THREE.Vector2() }), m4 = () => ({ value: new THREE.Matrix4() }), T = () => ({ value: null }), F = (v = 0) => ({ value: v });

  // light that cannot get into corners: what stands in the way in front of a surface, near and a little further off
  const ao = pass(DEEP + `uniform vec2 uPx; uniform float uT,uK; float n1(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    void main(){ vec2 c=(floor(uv/uPx)+.5)*uPx; float d=textureLod(tD,c,0.).r; if(d>=1.){ o=vec4(1.,1e4,0.,1.); return; } vec3 P=at(c,d); float z=-P.z; vec2 e=uPx;
      vec3 r=at(c+vec2(e.x,0.),textureLod(tD,c+vec2(e.x,0.),0.).r)-P, l=P-at(c-vec2(e.x,0.),textureLod(tD,c-vec2(e.x,0.),0.).r), t=at(c+vec2(0.,e.y),textureLod(tD,c+vec2(0.,e.y),0.).r)-P, b=P-at(c-vec2(0.,e.y),textureLod(tD,c-vec2(0.,e.y),0.).r);
      vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)); float a=0., rot=n1(gl_FragCoord.xy+5.588238*uT)*6.2832, js=n1(gl_FragCoord.yx+vec2(17.3,3.1)+3.77*uT);
      const int S=12; for(int i=0;i<S;i++){ float k=(float(i)+js)/float(S), R=mix(.045,1.95,k*k), g=float(i)*2.39996+rot; vec2 off=vec2(cos(g),sin(g))*min(R*uK/z,.22)*vec2(uPx.x/uPx.y,1.); vec2 q=(floor((c+off)/uPx)+.5)*uPx; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) continue;
        vec3 V=at(q,textureLod(tD,q,0.).r)-P; float m=dot(V,V), c=max(0.,dot(V,N)-.007-.0012*z)/sqrt(m+1e-5); // Reversed smoothstep bounds are undefined on some GPUs.
        float falloff=1.-smoothstep(R*R*.6,R*R*5.+.05,m);
        a+=c*falloff*(1.+.97*(1.-smoothstep(.006,.19,m))); }
      a=clamp(1.-a/float(S)*2.1,0.,1.); o=vec4(mix(a,1.,smoothstep(70.,150.,z)),z,0.,1.); }`, { tD: T(), uInv: m4(), uPx: v2(), uT: F(), uK: F(1) });
  const blur = pass(`uniform sampler2D tA; uniform vec2 uD; void main(){ vec2 c=textureLod(tA,uv,0.).rg; float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=textureLod(tA,uv+uD*float(i),0.).rg; float k=exp(-float(i*i)*.16)*max(0.,1.-abs(q.g-c.g)*(14./(c.g+.5))); s+=q.r*k; w+=k; } o=vec4(s/w,c.g,0.,1.); }`, { tA: T(), uD: v2() });
  // the shade laid on, and air between here and there: brighter towards the sun
  // Wet ground mirrors what the picture already holds. Rays start short and grow, since most of what one sees in a street stands upright and near.
  const MIRROR = `uniform sampler2D tC,tB; uniform float uWet,uTime; uniform mat4 uProj; const int STEPS=${hi ? 26 : 9};
    float hsh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    float vns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+vec2(1.,1.)),f.x),f.y); }
    float deep(vec2 q){ return at(q,textureLod(tD,q,0.).r).z; }
    vec3 mirror(vec3 c,vec3 P,float w,mat3 cam,vec3 eye){ vec3 V=normalize(P), up=vec3(cam[0].y,cam[1].y,cam[2].y); float s=-dot(V,up); if(s<=.004) return c;
      vec3 G=cam*P+eye; float z=-P.z, rough=(1.-w)*(1.-smoothstep(14.,60.,z));
      // Perturb reflections mostly along the view plane using non-periodic noise so tall lights stretch vertically without zigzagging sideways.
      vec3 along=V+up*s;
      ${improved ? 'if(dot(along,along)<.00001) return c;' : ''}
      vec3 fwd=normalize(along), side=normalize(cross(fwd,up));
      float near=1.-smoothstep(4.,24.,z);
      float nL=(vns(G.xz*2.7+vec2(3.1,7.4))-.5)*.65+(vns(G.xz*9.3+vec2(11.7,2.3))-.5)*.35;
      float nS=(vns(G.xz*3.3+vec2(17.2,5.9))-.5)*.65+(vns(G.xz*10.7+vec2(1.9,13.1))-.5)*.35;
      float amp=(.0005+.011*rough)*near*min(1.,s*4.5);
      vec3 N=normalize(up+fwd*(nL*amp)+side*(nS*amp*.14));
      // Ponds and the harbor mirror too, and their ripples move.
      if(w>=1.){ vec2 g=G.xz*1.4+vec2(.5,.35)*uTime; float far=1.-smoothstep(10.,90.,z); N=normalize(up+(fwd*(vns(g)-.5)+side*(vns(g.yx*1.3+7.)-.5)*.3)*.05*far*min(1.,s*3.)); }
      vec3 R=reflect(V,N); float F=.03+.97*pow(1.-clamp(dot(-V,N),0.,1.),4.2); float t=.12+z*.012, last=0., j=${hi ? 'hsh(gl_FragCoord.xy+5.588238*mod(floor(uTime*60.),8.))' : '.5'}; vec3 glow=vec3(0.); t*=${hi ? '1.+.18*j' : '1.'}; bool hit=false; vec2 q=vec2(0.);
      ${improved ? 'bool inFront=false;' : ''}
      ${improved && hi ? 'int raySteps=int(mix(26.,16.,smoothstep(20.,100.,z))); float rayGrowth=pow(1.235,26./float(raySteps));' : ''}
      for(int i=0;i<STEPS;i++){ ${improved && hi ? 'if(i>=raySteps) break;' : ''} vec3 Q=P+R*t; vec4 h=uProj*vec4(Q,1.); if(h.w<=.05) break; q=h.xy/h.w*.5+.5; if(q.x<0.||q.x>1.||q.y>1.||q.y<0.) break; float g=deep(q)-Q.z; /* lamps and signs: small, bright, and drawn out by the rough ground */ vec3 b=textureLod(tB,q,0.).rgb; glow+=max(b-.75,0.)*exp(-abs(g)/(.3*t+.4)); if(g>0.&&g<.35+t*.55${improved ? '&&inFront' : ''}){ hit=true; break; }
        ${improved ? 'inFront=g<=0.;' : ''} last=t; t*=${improved && hi ? 'rayGrowth' : hi ? '1.235' : '1.8'}; }
      c+=min(glow*${hi ? '.55' : '1.15'},vec3(3.))*F*(.5+.5*w); if(!hit) return c; float a=last,b=t; for(int i=0;i<${hi ? 5 : 4};i++){ float m=(a+b)*.5; vec3 Q=P+R*m; vec4 h=uProj*vec4(Q,1.); q=h.xy/h.w*.5+.5; if(deep(q)>Q.z) b=m; else a=m; }
      // Rough asphalt draws lights out into upright streaks.
      float y=(.003+.022*rough)*min(1.,8./z)*(b/(b+3.));
      vec3 r=${hi
        ? '(min(textureLod(tC,q,0.).rgb,vec3(14.))*2.+min(textureLod(tC,vec2(q.x,clamp(q.y+y*.5,0.,1.)),0.).rgb,vec3(14.))*1.5+min(textureLod(tC,vec2(q.x,clamp(q.y-y*.5,0.,1.)),0.).rgb,vec3(14.))*1.5+min(textureLod(tC,vec2(q.x,clamp(q.y+y,0.,1.)),0.).rgb,vec3(14.))+min(textureLod(tC,vec2(q.x,clamp(q.y-y,0.,1.)),0.).rgb,vec3(14.)))/7.'
        : '(min(textureLod(tC,q,0.).rgb,vec3(14.))*2.+min(textureLod(tC,vec2(q.x,clamp(q.y+y,0.,1.)),0.).rgb,vec3(14.))+min(textureLod(tC,vec2(q.x,clamp(q.y-y,0.,1.)),0.).rgb,vec3(14.)))*.25'};
      float edge=smoothstep(0.,.06,q.x)*smoothstep(0.,.06,1.-q.x)*smoothstep(0.,.1,1.-q.y)
        ${improved ? '*smoothstep(0.,.06,q.y)' : ''}; return mix(c,r,clamp(F*edge*(.62+.38*w)*1.1,0.,.94)); }`;
  const lay = pass(L + DEEP + MIRROR + `uniform sampler2D tA; uniform vec3 uSun,uAir; uniform mat4 uCam; uniform float uAO; void main(){ vec4 c4=textureLod(tC,uv,0.); vec3 c=min(c4.rgb,vec3(60.)); float d=textureLod(tD,uv,0.).r;
      ${hi ? `if(uAO>0.&&d<1.){ // Reject half-resolution occlusion that belongs to a different surface.
        vec2 occ=textureLod(tA,uv,0.).rg;
        float depth=-at(uv,d).z;
        float trust=1.-smoothstep(.06,.32,abs(occ.y-depth)/max(1.,depth*.16));
        float a=mix(1.,occ.x,trust); a=mix(a,1.,smoothstep(.6,3.5,lum(c))*.55); c*=mix(vec3(1.),pow(vec3(a),vec3(1.,1.06,1.12)),uAO); }` : ''}
      vec3 P=at(uv,d); if(d<1.&&(uWet>0.?c4.a<.95:c4.a<.5)) c=mirror(c,P,clamp((1.-c4.a)*2.04-1.,0.,1.),mat3(uCam),uCam[3].xyz); float z=d>=1.?1400.:min(length(P),1400.); vec3 V=normalize(mat3(uCam)*P); float m=max(0.,dot(V,uSun));
      float horizon=1.-smoothstep(.02,.38,abs(V.y));
      float mist=horizon*smoothstep(35.,440.,z)*.095;
      if(d<1.) c=mix(c,uAir*(.56+.25*m),mist);
      c+=uAir*(1.-exp(-z*.0016))*(pow(m,7.)*.5+pow(m,2.)*.09); o=vec4(c,1.); }`, { tC: T(), tA: T(), tD: T(), tB: T(), uWet: wet.uWet, uTime: wet.uTime, uProj: m4(), uInv: m4(), uCam: m4(), uSun: { value: new THREE.Vector3() }, uAir: { value: new THREE.Color() }, uAO: F(1) });
  // each picture looks through a slightly different spot in every dot; laid over one another they are smooth
  const mix = pass(L + DEEP + `uniform sampler2D tC,tH,tM; uniform vec2 uPx; uniform mat4 uCam,uWas,uTurn; uniform vec3 uMe; uniform float uNew;
    vec3 Y(vec3 c){ c=c/(1.+lum(c)); return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 X(vec3 y){ vec3 c=max(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.); return c/max(1e-3,1.-lum(c)); }
    vec3 old(vec2 p){ vec2 s=1./uPx, q=p*s, t=floor(q-.5)+.5, f=q-t, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, a=(t-1.)*uPx, b=(t+w2/w12)*uPx, c=(t+2.)*uPx;
      vec4 r=vec4(textureLod(tH,vec2(b.x,a.y),0.).rgb,1.)*w12.x*w0.y+vec4(textureLod(tH,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w12.y+vec4(textureLod(tH,b,0.).rgb,1.)*w12.x*w12.y+vec4(textureLod(tH,vec2(c.x,b.y),0.).rgb,1.)*w3.x*w12.y+vec4(textureLod(tH,vec2(b.x,c.y),0.).rgb,1.)*w12.x*w3.y; return max(r.rgb/r.a,0.); }
    void main(){ vec3 c=textureLod(tC,uv,0.).rgb; if(uNew>=1.){ o=vec4(c,1.); return; } vec2 bp=uv; float bd=1.; vec3 m=vec3(0.),s=vec3(0.),here=Y(c); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 q=uv+vec2(i,j)*uPx; float d=textureLod(tD,q,0.).r; if(d<bd){ bd=d; bp=q; } vec3 y=Y(textureLod(tC,q,0.).rgb); m+=y; s+=y*y; }
      m/=9.; s=sqrt(max(s/9.-m*m,0.)); vec4 w=uCam*vec4(at(bp,bd),1.); vec3 r=w.xyz-uMe; if(dot(r.xz,r.xz)<1.9&&r.y>.06&&r.y<2.4) w=uTurn*w; vec4 p=uWas*w; vec2 q=uv+(p.xy/p.w*.5+.5)-bp;
      if(p.w<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.){ o=vec4(c,1.); return; } vec3 h=Y(old(q)), e=s*1.3+.0008; vec3 g=h-m, k=abs(g)/e; float x=max(k.x,max(k.y,k.z)); if(x>1.) h=m+g/x; float v=length((q-uv)/uPx); o=vec4(X(mix_(h,here,max(uNew+.24*clamp(textureLod(tM,uv,0.).a-1.,0.,1.),clamp(v*.006,0.,.12)))),1.); }`.replace('mix_', 'mix'), { tC: T(), tH: T(), tM: T(), tD: T(), uInv: m4(), uPx: v2(), uCam: m4(), uWas: m4(), uTurn: m4(), uMe: { value: new THREE.Vector3() }, uNew: F(1) });
  const down = pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uCap; vec3 s(float x,float y){ return min(textureLod(tA,uv+vec2(x,y)*uPx,0.).rgb,vec3(uCap)); } void main(){ vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125; o=vec4(c,1.); }`, { tA: T(), uPx: v2(), uCap: F(40) });
  const up = pass(`uniform sampler2D tA,tB; uniform vec2 uPx; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) c+=textureLod(tA,uv+vec2(i,j)*uPx,0.).rgb*float((2-abs(i))*(2-abs(j)))/16.; o=vec4(mix(textureLod(tB,uv,0.).rgb,c,.62),1.); }`, { tA: T(), tB: T(), uPx: v2() });
  // the eye: how bright the picture is on the whole, the middle and the street counting most
  const meter = pass(L + `uniform sampler2D tA,tO; uniform float uRate; uniform vec3 uRange; void main(){ float s=0.,w=0.; for(int i=0;i<16;i++) for(int j=0;j<12;j++){ vec2 p=(vec2(i,j)+.5)/vec2(16.,12.); vec2 q=p-vec2(.5,.42); float k=exp(-dot(q,q)*5.); s+=log2(clamp(lum(textureLod(tA,p,0.).rgb),.002,4.))*k; w+=k; } float e=clamp(uRange.x/exp2(s/w),uRange.y,uRange.z), was=texelFetch(tO,ivec2(0),0).r; o=vec4(uRate>=1.||!(was>0.)?e:mix(was,e,uRate),0.,0.,1.); }`, { tA: T(), tO: T(), uRate: F(1), uRange: { value: new THREE.Vector3(.2, .6, 2) } });
  const film = pass(L + `uniform sampler2D tC,tB,tE; uniform vec2 uPx; uniform float uGlare,uT,uSharp,uGain;
    vec3 agx(vec3 c){ const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859); c=I*(A*c); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; return 15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232; }
    vec3 agxOut(vec3 c){ const mat3 O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405),B=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187); c=O*c; c=pow(max(c,0.),vec3(2.2)); return clamp(B*c,0.,1.); }
    float n(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec3 c=textureLod(tC,uv,0.).rgb; if(uSharp>0.){ vec3 a=textureLod(tC,uv+vec2(uPx.x,0.),0.).rgb,b=textureLod(tC,uv-vec2(uPx.x,0.),0.).rgb,d=textureLod(tC,uv+vec2(0.,uPx.y),0.).rgb,e=textureLod(tC,uv-vec2(0.,uPx.y),0.).rgb, lo=min(c,min(min(a,b),min(d,e))),h=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c-(a+b+d+e)*.25)*uSharp,lo,h); }
      c=mix(c,textureLod(tB,uv,0.).rgb,uGlare); vec2 q=uv-.5; c*=1.-dot(q,q)*.31; c*=texelFetch(tE,ivec2(0),0).r*uGain; c=agx(c); float g=lum(c); c=pow(max(c,0.),vec3(1.3))*1.1; g=lum(c); c=g+(c-g)*1.11; c=agxOut(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); float k=n(gl_FragCoord.xy+fract(uT*.618)*vec2(311.,173.))-.5; o=vec4(c+k*(.014*(1.-c)+.004),1.); }`, { tC: T(), tB: T(), tE: T(), uPx: v2(), uGlare: F(.05), uT: F(), uSharp: F(hi ? .55 : 0), uGain: F(1) });

  let w = 0, h = 0, main, laid, past = [], shade = [], chain = [], back = [], eyes = [rt(1, 1), rt(1, 1)], n = 0, k = 0, still = 0; const V = new THREE.Vector2(), VP = new THREE.Matrix4(), was = new THREE.Matrix4(), me0 = { x: 0, y: 0, z: 0, yaw: 0 }, A = new THREE.Matrix4(), B = new THREE.Matrix4(), seen = new THREE.Vector3(); let fov = 0;
  const direction = new THREE.Vector3(), previousDirection = new THREE.Vector3(), projection = new THREE.Matrix4();

  function cameraHistory(dt) {
    cam.getWorldDirection(direction);
    const turn = improved && historyCut(previousDirection, direction);
    if (turn || seen.distanceTo(cam.position) > 9 + 60 * dt || Math.abs(cam.fov - fov) > 9) n = 0;
    previousDirection.copy(direction);
    seen.copy(cam.position);
    fov = cam.fov;
  }

  function projectionForDepth() {
    projection.copy(cam.projectionMatrix);
    A.copy(cam.projectionMatrixInverse);
    VP.multiplyMatrices(projection, cam.matrixWorldInverse);
  }
  const drop = () => { for (const r of [main, laid, ...past, ...shade, ...chain, ...back]) r?.dispose(); };
  // WebGPU knows one look to a dot or four, nothing in between. With one alone the railings would be solid: their bars are a matter of how many looks they take.
  const fit = () => { renderer.getDrawingBufferSize(V); if (V.x === w && V.y === h) return; drop(); w = V.x; h = V.y; const depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); main = rt(w, h, { samples: native ? 4 : 2, depthBuffer: true, depthTexture }); laid = rt(w, h); past = hi ? [rt(w, h), rt(w, h)] : []; shade = hi ? [occlusion(w, h), occlusion(w, h)] : []; chain = []; back = []; for (let a = w / 2, b = h / 2, i = 0; i < 6 && (i === 0 || a > 6 && b > 6); i++, a /= 2, b /= 2) { chain.push(rt(a, b)); back.push(rt(a, b)); } n = 0; };
  return {
    /** Photo mode puts its lens here (depthOfField.js), and how much brighter or darker it wants the picture. */
    lens: null, gain: 1,
    /** The debug panel's settings, each a factor on the game's own. */
    tune: { exposure: 1, shade: 1, glare: 1, sharpen: 1 },
    warm(...what) { fit(); return shadersFor(main,...what); },
    /** The next picture starts afresh: after a jump, nothing is left of the one before. */
    cut() { n = 0; still = 0; },
    draw(me, dt, night) {
      fit(); const u = m => m.uniforms;
      cameraHistory(dt); k++;
      cam.updateMatrixWorld();
      if (!improved) projectionForDepth();
      const inv = A;
      if (hi) { const i = k % 8 + 1; cam.setViewOffset(w, h, halton(i, 2) - .5, halton(i, 3) - .5, w, h); }
      renderer.setRenderTarget(main); drawCarPeople(renderer, scene, cam); renderer.clear(); renderer.render(scene, cam);
      // Depth and color were drawn with this exact projection, including the
      // subpixel jitter. Retain it for ray marching and history reprojection.
      if (improved) projectionForDepth();
      if (hi) cam.clearViewOffset();
      const D = main.depthTexture;
      if (hi) { const q = u(ao); q.tD.value = D; q.uInv.value.copy(inv); q.uPx.value.set(1 / w, 1 / h); q.uT.value = k % 16; q.uK.value = .5 / Math.tan(cam.fov * Math.PI / 360); run(ao, shade[0]); const b = u(blur); b.tA.value = shade[0].texture; b.uD.value.set(2 / w, 0); run(blur, shade[1]); b.tA.value = shade[1].texture; b.uD.value.set(0, 2 / h); run(blur, shade[0]); }
      { const q = u(lay); q.uProj.value.copy(projection); q.tB.value = chain[Math.min(1, chain.length - 1)].texture; q.tC.value = main.texture; q.tD.value = D; q.tA.value = hi ? shade[0].texture : null; q.uAO.value = hi ? this.tune.shade : 0; q.uInv.value.copy(inv); q.uCam.value.copy(cam.matrixWorld); q.uSun.value.copy(sky.dir); q.uAir.value.copy(sky.air); run(lay, laid); }
      let out = laid;
      if (hi) { const [a, b] = past, q = u(mix); q.tC.value = laid.texture; q.tH.value = a.texture; q.tM.value = main.texture; q.tD.value = D; q.uInv.value.copy(inv); q.uPx.value.set(1 / w, 1 / h); q.uCam.value.copy(cam.matrixWorld); q.uWas.value.copy(was); q.uMe.value.set(me.x, me.y, me.z); // what rides along moves with the rider, not with the street
        const t = q.uTurn.value.makeTranslation(me0.x, me0.y, me0.z); t.multiply(B.makeRotationY(me.yaw - me0.yaw)).multiply(B.makeTranslation(-me.x, -me.y, -me.z)); q.uNew.value = n ? Math.max(.07, 1 / (n + 1)) : 1; run(mix, b); past = [b, a]; out = b; }
      n++; was.copy(VP); Object.assign(me0, { x: me.x, y: me.y, z: me.z, yaw: me.yaw });
      if (this.lens) out = this.lens.apply(out.texture, D, w, h, cam);
      { const q = u(down); let src = out; q.uCap.value = 40; chain.forEach(c => { q.tA.value = src.texture; q.uPx.value.set(1 / src.width, 1 / src.height); run(down, c); src = c; q.uCap.value = 1e3; }); const p = u(up); let low = chain[chain.length - 1]; for (let i = chain.length - 2; i >= 0; i--) { p.tA.value = low.texture; p.tB.value = chain[i].texture; p.uPx.value.set(1 / low.width, 1 / low.height); run(up, back[i]); low = back[i]; }
        const m = u(meter); m.tA.value = chain[Math.min(3, chain.length - 1)].texture; m.tO.value = eyes[0].texture; m.uRate.value = still++ < 2 ? 1 : 1 - Math.exp(-dt * 1.6); m.uRange.value.set(.28 - night * night * .195, .7, 2.6 + (1 - night) * night * 4); run(meter, eyes[1]); eyes.reverse();
        const f = u(film); f.tC.value = out.texture; f.tB.value = low.texture; f.tE.value = eyes[0].texture; f.uPx.value.set(1 / w, 1 / h); f.uGlare.value = (.045 + night * .05) * this.tune.glare; f.uSharp.value = (hi ? .55 : 0) * this.tune.sharpen; f.uT.value = k % 97; f.uGain.value = this.gain * this.tune.exposure; show(film); }
    } };
}

/** From a dot on a side of the cube, (across, up, 1), to where it looks: the six sides as graphics cards lay them out. */
const SIDES = [[0, 0, 1, 0, -1, 0, -1, 0, 0], [0, 0, -1, 0, -1, 0, 1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]].map(m => new THREE.Matrix3(...m));
/** An empty cube for surroundings the way three.js keeps them for its materials: sharp at the first level, softer on each smaller one.
    three.js makes its own no smaller than 256 dots a side, which takes several times the work and shows no more than was photographed. */
function softened(n) {
  const c = new THREE.WebGLCubeRenderTarget(n, { type: HALF, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.LinearSRGBColorSpace });
  for (let s = n; s >= 8; s /= 2) c.texture.mipmaps.push({ width: s, height: s });
  c.texture.name = 'PMREM'; c.texture.isPMREMTexture = true; return c;
}
/** Light as it is in this very street: now and then the surroundings are photographed all round, one side at a time, and what they give back lights the shade. */
export class Probe {
  constructor(renderer, scene, hi) {
    this.r = renderer; this.scene = scene; this.n = hi ? 128 : 64; this.rt = new THREE.WebGLCubeRenderTarget(this.n, { type: HALF, generateMipmaps: false }); this.cc = new THREE.CubeCamera(.4, 5200, this.rt); this.cc.coordinateSystem = renderer.coordinateSystem; this.cc.updateCoordinateSystem(); this.pm = new THREE.PMREMGenerator(renderer); this.side = 0; this.wait = 0; this.left = 0; this.every = MOBILE ? 10 : hi ? 3 : 6; this.stride = MOBILE ? 27 : 9; /* metres from one round to the next: each side draws the street once more */ this.live = null; this.fresh = null;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: HEAD + 'uniform samplerCube tA; uniform mat3 uSide; uniform float uK,uLod; void main(){ o=vec4(textureLod(tA,uSide*vec3(uv*2.-1.,1.),uLod).rgb,uK); }', uniforms: { tA: { value: null }, uSide: { value: null }, uLod: { value: 0 }, uK: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.quad.frustumCulled = false; this.stage = new THREE.Scene(); this.stage.add(this.quad); this.eye = new THREE.Camera();
  }
  one(i) { const r = this.r, s = r.shadowMap, a = s.autoUpdate, b = s.needsUpdate, e = this.scene.environmentIntensity; s.autoUpdate = s.needsUpdate = !this.shadows; this.shadows = true; this.scene.environmentIntensity = Math.min(e, .85); this.hide?.(true); r.setRenderTarget(this.rt, i); r.clear(); const c = this.cc.children[i], p = this.cc.position; if (behind.mirrors) behind.begin(c, H(p.x, p.z)); reflecting.from = p; r.render(this.scene, c); reflecting.from = null; behind.end(); this.hide?.(false); r.setRenderTarget(null); s.autoUpdate = a; s.needsUpdate = b; this.scene.environmentIntensity = e; }
  bake() { const first = !this.live; if (first) { this.fresh = softened(this.n); this.live = softened(this.n); } this.pm.fromCubemap(this.rt.texture, this.fresh); if (first) this.blend(1); else this.left = 40; }
  /** Brings the picture in use nearer to the fresh one, on every level of softness or on each second one. */
  blend(k, turn = -1) { const u = this.quad.material.uniforms, r = this.r, a = r.autoClear, { live } = this; u.tA.value = this.fresh.texture; u.uK.value = k; r.autoClear = false;
    live.texture.mipmaps.forEach(({ width }, lod) => { if (lod % 2 === turn) return; u.uLod.value = lod; live.viewport.set(0, 0, width, width); for (let i = 0; i < 6; i++) { u.uSide.value = SIDES[i]; r.setRenderTarget(live, i, lod); r.render(this.stage, this.eye); } });
    live.viewport.set(0, 0, this.n, this.n); r.setRenderTarget(null); r.autoClear = a; this.scene.environment = live.texture; }
  // Bootstrap the sky once. Scene materials need this environment when
  // their programs are compiled, before the first street reflection.
  prime(x,y,z) {
    if(this.live) return;
    const was=this.scene.children.filter(o=>o.visible && o!==this.dome);
    for(const o of was) o.visible=false;
    try {
      this.cc.position.set(x,y,z);
      this.cc.updateMatrixWorld(true);
      for(let i=0;i<6;i++) this.one(i);
      this.bake();
    } finally { for(const o of was) o.visible=true; }
  }
  *capture(x,y,z) {
    this.shadows=false;
    this.cc.position.set(x,y,z);
    this.cc.updateMatrixWorld(true);
    for(let i=0;i<6;i++){
      this.one(i);
      yield i+1;
    }
    this.bake();
    this.blend(1);
    this.left=0;
    this.side=0;
    this.seen=[x,z];
  }
  // In play, finish a jump or hour change before drawing the next frame.
  now(x,y,z) {
    this.prime(x,y,z);
    for(const _ of this.capture(x,y,z)) {}
  }
  step(x, y, z) {
    // Landing from the aerial view changes altitude without moving a block.
    // Replace all six faces together, including when the flight was skipped.
    if (Math.abs(this.cc.position.y - y) > 35) return this.now(x,y,z);
    if (this.left > 0) { this.left--; this.blend(.17, this.left % 2); } if (!this.side && this.seen && Math.hypot(x - this.seen[0], z - this.seen[1]) < this.stride || ++this.wait < this.every) return; if (!this.side) this.seen = [x, z]; this.wait = 0; if (!this.side) { this.cc.position.set(x, y, z); this.cc.updateMatrixWorld(true); } this.one(this.side++); if (this.side === 6) { this.side = 0; this.bake(); } }
}

// With smooth edges each dot looks at four spots. An iPhone 15 took 2.3 ms more for a picture, so the player chooses.
const SPOTS=4;

// One reduced HDR scene and one display pass. Limit local sharpening near
// bright lamps so interpolation does not turn dark edges into black halos.
function mobilePicture(renderer,scene,cam,shadersFor){
  const city=new THREE.WebGLRenderTarget(1,1,{type:HALF,resolveDepthBuffer:false});
  const size=new THREE.Vector2(), pixel=new THREE.Vector2();
  const material=new THREE.ShaderMaterial({
    uniforms:{image:{value:city.texture},pixel:{value:pixel}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform sampler2D image;
      uniform vec2 pixel;
      void main(){
        vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y);
        vec3 c=texture2D(image,p).rgb;
        vec3 avg=.25*(texture2D(image,p+x).rgb+texture2D(image,p-x).rgb+
                      texture2D(image,p+y).rgb+texture2D(image,p-y).rgb);
        gl_FragColor=vec4(c+clamp((c-avg)*.32,-c*.14,c*.14),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material), eye=new THREE.Camera();
  quad.frustumCulled=false;
  return {
    lens:null,gain:1,tune:{exposure:1},
    warm:(...what)=>shadersFor(city,...what),cut(){},
    smooth(on){
      const samples=on ? SPOTS : 0;
      if(city.samples!==samples){ city.samples=samples; city.dispose(); }
    },
    resize(scale){
      renderer.getDrawingBufferSize(size);
      size.multiplyScalar(scale).floor().max(new THREE.Vector2(1,1));
      city.setSize(size.x,size.y);
      pixel.set(1/size.x,1/size.y);
    },
    draw(){
      // The lens needs to know how far everything is. The ride does without.
      if(!!city.depthTexture!==!!this.lens){
        city.depthTexture?.dispose();
        city.depthTexture=this.lens ? new THREE.DepthTexture(1,1,THREE.UnsignedIntType) : null;
        city.resolveDepthBuffer=!!this.lens;
        city.dispose();
      }
      renderer.setRenderTarget(city);
      drawCarPeople(renderer, scene, cam);
      behind.begin(cam,H(cam.position.x,cam.position.z));
      renderer.render(scene,cam);
      behind.end();
      material.uniforms.image.value=this.lens ? this.lens.apply(city.texture,city.depthTexture,city.width,city.height,cam).texture : city.texture;
      renderer.toneMappingExposure=.9*this.gain*this.tune.exposure;
      renderer.setRenderTarget(null);
      renderer.render(quad,eye);
    }
  };
}

import { SPARE } from '../shared/util.js';
import { RETRO } from '../render/retro.js';
/* What years of weather do to a wall. The big buildings are drawn in clean colors; this lays over them, in the shader and without a
   picture of its own (a phone gives a shader sixteen, and some sheets are close to that): tones that drift from stone to stone, streaks
   where rain runs down, soot under ledges and on top of them, damp at the foot, courses of blocks or bricks, and a rough skin.
   Everything is measured in metres and fades out where it would be finer than a dot of the picture. */

const NOISE = `
  float agHash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  float agNoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(agHash(i),agHash(i+vec3(1,0,0)),f.x),mix(agHash(i+vec3(0,1,0)),agHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(agHash(i+vec3(0,0,1)),agHash(i+vec3(1,0,1)),f.x),mix(agHash(i+vec3(0,1,1)),agHash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/** `m` grows old. `glass`: its shader knows from \`pane\` what is glass, which stays clean. `courses`: how far blocks and bricks show, for walls
    that have none painted on them. `amount`: how old. */
export function weathered(m, { glass = false, courses = 0, amount = 1 } = {}) {
  if (RETRO) return m; // plain colors are what that look is about
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (q, r) => {
    was?.call(m, q, r);
    q.vertexShader = 'varying vec3 agP, agN;\n' + q.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nagP=position; agN=normal;');
    q.fragmentShader = 'varying vec3 agP, agN;\n' + q.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE}`)
      .replace('#include <metalnessmap_fragment>', `
        // Between corners that look opposite ways the normal passes through nothing.
        vec3 agUp=normalize(agN+vec3(1e-5,2e-5,3e-5)); if(!gl_FrontFacing && abs(agUp.y)>.5) agUp.y=abs(agUp.y);
        float agDot=max(length(fwidth(agP)),1e-4), agRelief=0.;
        {
          vec3 c=diffuseColor.rgb; float light=dot(c,vec3(.3,.59,.11)), top=max(c.r,.004);
          float warm=smoothstep(.06,.3,(c.r-c.b)/top)*step(c.b,c.r), brick=smoothstep(.62,.8,(c.r-c.b)/top)*smoothstep(.06,.12,c.r)*step(c.g,c.r*.62);
          float old=${amount.toFixed(2)}*mix(.55,1.,warm)*smoothstep(.008,.05,light)${glass ? '*(1.-pane)' : ''};
          float upright=1.-smoothstep(.35,.8,abs(agUp.y)), flatTop=smoothstep(.45,.9,agUp.y), under=smoothstep(.45,.9,-agUp.y);
          float broad=agNoise(agP*.13), patchy=agNoise(agP*vec3(.55,.42,.55)+7.);
          // rain runs down in narrow bands that come and go
          float run=agNoise(agP*vec3(1.6,.07,1.6)+3.), thin=${SPARE ? '.5' : 'mix(.5,agNoise(agP*vec3(6.5,.22,6.5)+11.),1.-smoothstep(.05,.16,agDot))'};
          float streak=smoothstep(.46,.78,run*.62+thin*.32+patchy*.22)*upright;
          float foot=(1.-smoothstep(.1,.9+2.6*patchy,agP.y))*upright;
          float tone=1.+old*((broad-.5)*.5+(patchy-.5)*.42);
          vec3 stain=mix(vec3(1.),vec3(.36,.33,.29),streak*.66*old);
          stain*=mix(vec3(1.),vec3(.55,.52,.45),foot*.8*old);
          stain*=mix(vec3(1.),vec3(.58,.58,.5),flatTop*(.45+.55*patchy)*old);
          stain*=mix(vec3(1.),vec3(.7,.66,.6),under*.8*old);
          // ochre where it is dry, gray where it is not
          vec3 hue=mix(vec3(1.04,1.,.92),vec3(.92,.98,1.05),smoothstep(.3,.7,agNoise(agP*.31+19.)));
          diffuseColor.rgb*=tone*stain*mix(vec3(1.),hue,old*warm);
          ${courses ? `{ float bend=length(fwidth(agUp))/agDot, flatness=1.-smoothstep(.1,.3,bend), wall=upright*warm*${courses.toFixed(2)};
            if(wall>.01) {
              vec2 size=mix(vec2(.92,.44),vec2(.29,.074),step(.5,brick)), side=normalize(agUp.xz+vec2(1e-5));
              // round a tower only the beds between the courses show, for along it there is nothing to measure by
              vec2 at=vec2(dot(agP.xz,vec2(side.y,-side.x)),agP.y)/size, wide=fwidth(at); if(flatness<.5) at.x=wide.x=0.; at.x+=.5*mod(floor(at.y),2.);
              vec2 cell=floor(at+vec2(flatness<.5?.25:0.,0.)), gap=min(fract(at),1.-fract(at)), joint=1.-smoothstep(vec2(.012,.026),vec2(.012,.026)+wide*1.2,gap);
              joint.x*=flatness; float fine=max(wide.x,wide.y), seen=wall*(1.-smoothstep(.15,.6,fine)), own=agHash(vec3(cell,4.))-.5;
              diffuseColor.rgb*=1.+wall*(1.-smoothstep(.3,.9,fine))*own*mix(.18,.4,brick)-seen*mix(.36,.25,brick)*max(joint.x,joint.y);
              agRelief-=seen*.006*max(joint.x,joint.y);
            } }` : ''}
          float near=1.-smoothstep(.012,.06,agDot);
          ${SPARE ? '' : `if(near>0.) {
            float rough=agNoise(agP*5.5), pits=agNoise(agP*23.);
            agRelief+=near*old*(.011*rough+.0035*pits);
            diffuseColor.rgb*=1.+near*old*((pits-.5)*.17+(rough-.5)*.12);
          }`}
          roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor+.1-.22*streak,.35,1.),old);
        }
        #include <metalnessmap_fragment>`)
      .replace('#include <clearcoat_normal_fragment_begin>', `
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), rx=cross(sy,normal), ry=cross(normal,sx); float det=dot(sx,rx);
          vec3 grade=sign(det)*(dFdx(agRelief)*rx+dFdy(agRelief)*ry)/max(abs(det),1e-9);
          vec3 bent=normal-grade/max(1.,length(grade)*1.6);
          if(dot(bent,bent)>.05) normal=normalize(bent); }
        #include <clearcoat_normal_fragment_begin>`);
  };
  m.customProgramCacheKey = () => key + 'aged' + glass + courses + amount;
  return m;
}

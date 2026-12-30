import {box,merge,rod,THREE} from '../shared/util.js';
import {wet} from '../sky/weather.js';
import {moment} from './business.js';
import {FLAG} from '#city/facts';

// Draw on the existing colour sheets so worn surfaces retain their relief.
export function paintShutter(t,index){
  const g=t.c;
  g.save();
  if(index===1){
    g.translate(21,72);
    g.transform(1,-.16,-.22,1,0,0);
    g.lineJoin=g.lineCap='round';
    const mark=new Path2D('M0 0 L6 -22 L12 1 M1 -7 L12 -8 M16 0 L18 -19 Q36 -24 18 -9 L30 2 M28 -20 L40 -20 M34 -21 L32 1 M55 -17 Q40 -25 42 -14 Q44 -9 53 -8 Q58 -1 42 1 M-3 6 Q17 1 61 5 L44 7');
    g.strokeStyle='#202025cc'; g.lineWidth=2.2; g.stroke(mark);
    g.strokeStyle='#ece2c0a3'; g.lineWidth=.55; g.translate(.54,-.48); g.stroke(mark);
  } else if(index===2){
    g.translate(74,54); g.rotate(.12);
    g.fillStyle='#efe8d4'; g.fillRect(0,0,9,13);
    g.fillStyle='#ac4f34'; g.fillRect(.6,.7,7.8,7);
    g.fillStyle='#393536';
    for(let i=0;i<3;i++) g.fillRect(1,9+i,6-i,.4);
  }
  g.restore();
}

export function fittings(t,i){
  // The number and the buzzers occupy the masonry beside the entrance.
  const g=t.c;
  g.save();
  g.fillStyle='#2c3837'; g.fillRect(9,39,9,6.8);
  g.fillStyle='#e7e3ca'; g.textAlign='center'; g.font='bold 5px serif';
  g.fillText(String([92,17,103,34,61,8][i]),13.5,44.1);
  g.restore();
  t.r(11,63,5.2,12,'#42382f',{h:160});
  t.r(11.25,63.25,4.7,11.5,'#ada28a',{h:175,g:92});
  for(let k=0;k<6;k++) t.r(12,64+k*.43,3,.18,'#574d40');
  for(let k=0;k<6;k++){
    t.r(11.7,67.6+k*1.1,2.7,.67,'#ded9c8');
    t.r(15,67.6+k*1.1,.5,.5,'#282828');
  }
  t.r(81,67,10,7,'#5d574d',{h:174});
  for(let k=0;k<3;k++) t.r(82,68+k*2,8,.52,'#1c1c19',{h:76});
  t.shade(9,39,9,6,'#ffeeb963','#ffeeb900');
}

// Weighted hems move more than the fixed bar. The phase follows the house.
export function cloth(mat, hem = false){
  const base=mat.onBeforeCompile, key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+(hem?'-hem':'-cloth');
  mat.onBeforeCompile=q=>{
    base.call(mat,q);
    q.uniforms.uAir=moment; q.uniforms.uSquall=wet.uGust;
    q.vertexShader='uniform float uAir,uSquall;\n'+q.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase=uAir*1.82+instanceMatrix[3].x*.51+position.x*5.;
        float swing=(.016+.039*uSquall)*sin(phase)*clamp(position.z,0.,1.1)${hem ? "*(1.-smoothstep(.85,1.29,position.y))" : ""};
        transformed.y+=swing;
        transformed.z+=swing*.45;
      #endif`);
  };
  return mat;
}

export function siteDetails(K,std){
  const n=FLAG.stripes.length;
  K.flag=[merge(FLAG.stripes.map((c,i)=>FLAG.upright
    ? box(1.13/n,.793,.015,((i+.5)/n-.5)*1.13,.688,1.038,c)
    : box(1.13,.793/n+.001,.015,0,1.04-i*.792/n,1.038,c))),
    cloth(std()),{far:105,shadow:false}];
  const steel='#7b8381', bars=[];
  for(const s of [-1,1]){
    for(const z of [.1,1.02]){
      bars.push(box(.056,6.7,.056,s*1.41,3.31,z,steel));
      for(let j=0;j<7;j++) bars.push(box(.09,.16,.09,s*1.41,.2+.16*j,z,j%2?'#ece7d9':'#d14427'));
    }
    bars.push(rod([s*1.41,2.62,1.03],[-s*1.41,5.3,1.03],.019,steel));
  }
  for(const y of [2.62,5.3]) bars.push(box(3,.12,1.1,0,y,.56,'#797268'),
    box(3,.18,.07,0,y+.1,1.075,'#cf8033'),box(3,.046,.045,0,y+1.05,1.03,steel));
  // Striped temporary works fence along the wall, clear of the traffic lane.
  for(let i=0;i<11;i++) bars.push(box(.245,.22,.07,(i-5)*.245,.84,1.02,i%2?'#f0ede2':'#cf4324'));
  K.works=[merge(bars),std(),{far:112}];
}

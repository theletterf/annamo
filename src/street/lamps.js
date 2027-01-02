import {beamGLSL,poolGLSL,spillUniforms} from './spill.js';
import { drawLights } from './roadFields.js';
import { canvas } from '../shared/util.js';
import { TILE } from '../shared/land.js';
import { brings, brought } from '../render/warm.js';
import { tileMask } from '../render/tileMask.js';
import { wet } from '../sky/weather.js';

// One stationary irradiance map shared by the road, paint, pavement and façades.
// Include the outermost row of adjacent tiles so a pool can straddle a seam.
export const lampLevel = {value:0};
let border = {};
export function setBorders(data) { border=data; }

export const borders=(i,j)=>border[i+'_'+j]??[];
export function lampField(tile,lights) {
  const size=512, data=lights ?? drawLights(canvas,[...tile.W.lamps,...tile.W.masts??[],...borders(tile.i,tile.j)]);
  const surfaces=new Map(), tex=tileMask(tile,data,size,surfaces);
  return (base,wall=false)=>{
    if(surfaces.has(base)) return surfaces.get(base);
    const mat=brings(base.clone(), tex, ...brought(base));
    mat.customProgramCacheKey=()=>base.customProgramCacheKey()+'-streetlight-'+wall;
    mat.onBeforeCompile=q=>{
      base.onBeforeCompile(q);
      Object.assign(q.uniforms,spillUniforms);
      q.uniforms.uLamps={value:tex};
      q.uniforms.uLevel=lampLevel;
      if(!wall) q.uniforms.uLampWet=wet.uWet;
      q.vertexShader='varying vec2 vLamp; varying vec3 vStreetPoint;\n'+q.vertexShader.replace('#include <project_vertex>',
        'vStreetPoint=(modelMatrix*vec4(position,1.)).xyz; vLamp=position.xz/'+TILE+'.;\n#include <project_vertex>');
      q.fragmentShader=`${beamGLSL}
${wall?"":poolGLSL}
varying vec2 vLamp; varying vec3 vStreetPoint; uniform sampler2D uLamps; uniform float uLevel;${wall?'':' uniform float uLampWet;'}\n`+
        q.fragmentShader.replace('#include <opaque_fragment>',`
          if(uLevel>0.) outgoingLight+=diffuseColor.rgb*vec3(1.,.69,.39)*uLevel*
            texture2D(uLamps,vLamp).r*${wall?'(.44*(1.-smoothstep(4.,10.,vP.y)))':'1.22*(1.-.55*uLampWet)'};
          if(uLevel>.001){
            outgoingLight+=uLevel*diffuseColor.rgb*vec3(1.35,1.31,1.18)*headlights(vStreetPoint);
            ${wall?'':'outgoingLight+=uLevel*(diffuseColor.rgb+.075)*windowSpill(vStreetPoint.xz,uLampWet);'}
          }
          #include <opaque_fragment>`);
    };
    surfaces.set(base,mat);
    return mat;
  };
}

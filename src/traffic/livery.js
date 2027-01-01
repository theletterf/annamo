import { WORDS } from '#city/facts';
import { THREE, canvas } from '../shared/util.js';

// Project lettering onto painted panels only, leaving glass, wheels and trim intact.
// `bar` [y, z] says where the blue lights start and stand: they flash on a car that is on call.
export function livery(material, medical, bar) {
  const sheet = canvas(1024, 512), g = sheet.getContext('2d');
  const rect = (color,x,y,w,h) => {
    g.fillStyle = color;
    g.fillRect(x,y,w,h);
  };
  const navy='#102e58', yellow='#eced29', red='#d82b21';
  function label(color,text,x,y,size,width) {
    g.fillStyle = color;
    g.font = '900 '+size+'px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(text,x,y,width);
  }
  rect(medical ? yellow : '#fafafa',0,0,1024,512);
  if (medical) {
    rect(red,0,305,1024,40);
    rect(red,0,360,1024,10);
    label(navy,WORDS.ambulance[0],600,165,52,434);
    label(navy,WORDS.ambulance[1],600,229,62,388);
    g.translate(292,185);
    for(let i=0;i<3;i++){
      rect('#14579b',-18,-76,36,152);
      g.rotate(Math.PI/3);
    }
  } else {
    rect(navy,0,222,1024,196);
    for(let i=0;i<24;i++) rect(i%2 ? yellow : '#2077b9',i*44,364,44,44);
    label('#ffffff',WORDS.police[0],512,310,49,460);
    label('#ffffff',WORDS.police[1],512,350,29,270);
  }
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  material.livery={map,medical};
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + (medical ? 'sem' : 'gub');
  material.onBeforeCompile = shader => {
    compile(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(vSays>=8. && vP.y>${bar[0].toFixed(3)} && abs(vP.z-(${bar[1].toFixed(3)}))<.13 && abs(vP.x)>.21)
        outgoingLight+=vec3(.055,.52,3.8)*mix(.1,1.,vP.x>0.?uFlash:1.-uFlash);
      #include <opaque_fragment>`);
    shader.uniforms.uLivery = {value:map};
    shader.fragmentShader = 'uniform sampler2D uLivery;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      if(vM.x>.5){
        vec2 uv=vec2(.5-sign(vP.x)*(vP.z-${medical?'1.04':'0.0'})/${medical?'4.55':'4.5'},vP.y/${medical?'2.78':'1.6'});
        vec3 coat=texture2D(uLivery,uv).rgb;
        if(abs(vP.x)<.72) coat=${medical?'vec3(.84,.86,.022)':'vec3(.96)'};
        ${medical ? `if(vP.z>2.78 && vP.y>.66 && vP.y<1.46)
          coat=mix(vec3(.82,.87,.02),vec3(.77,.023,.012),step(.5,fract((vP.y+.7*abs(vP.x))*3.5)));` : ''}
        diffuseColor.rgb=coat;
      }`);
  };
  return material;
}

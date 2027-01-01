import * as THREE from 'three';

/* How walls, roofs and the ground look, worked out dot by dot instead of from pictures, so that nothing has to be fetched for them. */
const NOISE = `
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

/** A line of bricks or blocks: how dark the joint is, and a number for each stone in z. */
const WALL = `
  varying vec4 vFace; varying vec3 vPlace;
  ${NOISE}
  float seen(float w,float size){ return 1.-smoothstep(size*.3,size*.9,w); }
  float hole(vec2 p,vec2 c,vec2 half_,vec2 w){ vec2 d=smoothstep(half_+w,half_-w,abs(p-c)); return d.x*d.y; }
  float arch(vec2 p,float wide,float spring,float scale,vec2 w){ float in_=smoothstep(wide+w.x,wide-w.x,abs(p.x-.5)); vec2 q=vec2(p.x-.5,(p.y-spring)*scale); float r=smoothstep(wide+w.x,wide-w.x,length(q)); return p.y<spring ? in_ : r; }
  vec3 blocks(vec3 c,vec2 p,vec2 size,float deep){ p/=size; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 f=abs(fract(p)-.5),w=fwidth(p); float k=seen(max(w.x,w.y),.5);
    float joint=max(smoothstep(.5-.035-w.x,.5,f.x),smoothstep(.5-.05-w.y,.5,f.y)); return c*(1.+k*((hash(vec2(floor(p.x),row))-.5)*.16-joint*deep)); }
  vec3 flats(vec3 c,vec2 p,float top,float seed){ vec2 w=fwidth(p),cell=vec2(floor(p.x),0.); float x=fract(p.x),k=seen(max(w.x,w.y*.3),.6); vec3 wood=vec3(.16,.085,.045);
    float stain=noise(vec2(p.x*1.3,p.y*.35)); c*=.86+.22*stain; c=mix(c,c*vec3(.78,.6,.52),smoothstep(1.1,.9,p.y)*.8);
    if(p.y<3.6){ float shop=step(.3,hash(cell+seed)); float o=hole(vec2(x,p.y),vec2(.5,1.3),vec2(.36,1.35),vec2(w.x,w.y))*shop; c=mix(c,vec3(.035,.025,.02)+vec3(.1,.06,.03)*smoothstep(2.6,0.,p.y),o*k);
      float beam=hole(vec2(x,p.y),vec2(.5,2.78),vec2(.42,.13),w)*shop; c=mix(c,wood,beam*k); return c; }
    float row=floor((p.y-3.6)/3.1),y=mod(p.y-3.6,3.1); if((row+1.)*3.1+3.6>top+.9) return c*(1.-.25*smoothstep(top-.5,top,p.y));
    float h=hash(vec2(cell.x,row)+seed); float o=hole(vec2(x,y),vec2(.5,1.55),vec2(.15,.62),w); c=mix(c,vec3(.05,.04,.035),o*k*step(.12,h));
    float leaf=max(hole(vec2(x,y),vec2(.27,1.55),vec2(.07,.64),w),hole(vec2(x,y),vec2(.73,1.55),vec2(.07,.64),w)); c=mix(c,mix(wood*1.6,vec3(.2,.25,.17),step(.6,hash(vec2(seed,7.)))),leaf*k*step(.45,h));
    float ledge=hole(vec2(.5,y),vec2(.5,.06),vec2(1.,.09),w); return c*(1.-.28*ledge*k); }
  vec3 town(vec3 c,vec2 p,float seed){ vec2 w=fwidth(p),cell=vec2(floor(p.x),3.); float x=fract(p.x),k=seen(max(w.x,w.y*.3),.6),h=hash(cell+seed); c=mix(c,vec3(.33,.065,.035),smoothstep(1.35+w.y,1.35-w.y,p.y)*.85); c*=.88+.2*noise(p*vec2(1.3,.6));
    float door=hole(vec2(x,p.y),vec2(.5,1.3),vec2(.28,1.35),w)*step(.84,h); c=mix(c,vec3(.13,.07,.035),door*k); float slit=hole(vec2(x,p.y),vec2(.5,3.9),vec2(.1,.28),w)*step(h,.5); return mix(c,vec3(.05),slit*k); }
  vec3 tiles(vec3 c,vec2 p){ vec2 w=fwidth(p); float a=seen(w.x,.5),b=seen(w.y,.55); float ridge=.5+.5*cos(p.x*12.566); c*=1.-a*.42*(1.-ridge); c*=1.-b*.22*smoothstep(.82,1.,fract(p.y/.55)); return c*(.84+.3*noise(p*.45)+(hash(floor(p/vec2(.5,.55)))-.5)*.16*min(a,b)); }
  vec3 arcade(vec3 c,vec2 p,float top){ vec2 w=fwidth(p); float k=seen(max(w.x,w.y),.55),x=fract(p.x),y=fract(p.y); if(p.y<0.) return c*.9;
    c=blocks(c,p*vec2(3.2,5.),vec2(1.3,.62),.16); float o=arch(vec2(x,y),.3,.48,1.25,w); float low=step(.02,y); c=mix(c,vec3(.045,.036,.03)+vec3(.1,.075,.05)*smoothstep(.5,0.,y),o*low*k);
    float post=smoothstep(.11,.03,min(x,1.-x)); c*=1.+k*(.1*post-.3*smoothstep(.012,0.,abs(min(x,1.-x)-.1))); float band=smoothstep(.86-w.y,.86+w.y,y); c*=1.+k*band*.1; c*=1.-k*.3*smoothstep(.02+w.y,0.,abs(y-.86)); return c; }
  vec3 seats(vec3 c,vec2 p){ vec2 w=fwidth(p); float k=seen(w.y,.8); c*=1.-k*.34*smoothstep(.35,.0,fract(p.y/.8)); float stair=smoothstep(.06,.03,abs(fract(p.x/14.)-.5)); return c*(1.+.08*stair)*(.93+.1*noise(p*.3)); }
  vec3 relief(vec3 c,vec2 p){ float turn=p.x*.055+p.y*.62,w=fwidth(turn); float k=seen(w,.7); c*=1.-k*.3*smoothstep(.1,0.,abs(fract(turn)-.5)-.4); return c*(1.-k*.3*noise(vec2(p.x*2.6,p.y*3.2))); }
  vec3 dress(vec3 c){ float look=floor(vFace.z+.5); vec2 p=vFace.xy;
    if(look<.5) return c*(.93+.1*noise(vPlace.xz*.7+vPlace.y));
    if(look<1.5) return flats(c,p,vFace.w,floor(vFace.x/11.));
    if(look<2.5) return town(c,p,floor(vFace.x/11.));
    if(look<3.5) return tiles(c,p);
    if(look<4.5) return blocks(c*(.9+.14*noise(p*.5)),p,vec2(1.5,.72),.24);
    if(look<5.5) return arcade(c,p,vFace.w);
    if(look<6.5) return blocks(c*(.84+.26*noise(p*.28)),p,vec2(.6,.22),.2);
    if(look<7.5) return seats(c,p);
    return relief(c,p); }`;

/** Adds lines to the shader of a material. */
function patched(material, change) {
  material.onBeforeCompile = change;
  material.customProgramCacheKey = () => material.name;
  return material;
}
export function wallMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'old walls' });
  return patched(m, s => {
    s.vertexShader = 'attribute vec4 aFace; varying vec4 vFace; varying vec3 vPlace;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb*=vColor.rgb;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFace=aFace; vPlace=position;');
    s.fragmentShader = WALL + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=dress(diffuseColor.rgb);');
  });
}

const GROUND = `
  uniform sampler2D plan; uniform vec4 spot; varying vec3 vPlace;
  ${NOISE}
  // Stones of no regular shape: how near the joint is, and a number for the stone.
  vec2 stones(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,n=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+71.3))*.72+.14,r=g+o-f; float d=dot(r,r); if(d<a){ b=a; a=d; n=hash(i+g+5.7); } else if(d<b) b=d; } return vec2(sqrt(b)-sqrt(a),n); }
  vec3 dress(vec3 c){ vec2 p=vPlace.xz; vec3 k=texture2D(plan,(p-spot.xy)/spot.zw).rgb; float near=1.-smoothstep(28.,62.,length(vPlace-cameraPosition)),n=noise(p*.11),m=noise(p*.9);
    vec3 earth=mix(vec3(.43,.31,.2),vec3(.53,.41,.27),n)*(.86+.24*m),basalt=vec3(.15,.145,.14)*(.86+.3*n),pale=vec3(.55,.49,.39)*(.88+.2*n),grass=mix(vec3(.13,.185,.05),vec3(.24,.25,.09),n)*(.74+.5*m);
    if(near>0.&&k.r>.02){ vec2 s=stones(p*1.35); basalt*=mix(1.,(.8+.42*s.y)*(.42+.62*smoothstep(.015,.15,s.x)),near); }
    if(near>0.&&k.g>.02){ vec2 q=p*mat2(.86,.5,-.5,.86)/1.7,f=abs(fract(q)-.5); pale*=mix(1.,(.93+.13*hash(floor(q)))*(1.-.3*smoothstep(.465,.495,max(f.x,f.y))),near); }
    if(near>0.){ float g=noise(p*7.)*.6+noise(p*19.)*.4,t=noise(vec2(p.x*23.,p.y*9.))*.5+noise(p*31.)*.5; earth*=mix(1.,.8+.4*g,near); grass*=mix(1.,.55+.9*t,near); basalt*=mix(1.,.9+.2*g,near); pale*=mix(1.,.94+.12*g,near); }
    basalt=mix(basalt,basalt*.6+earth*.3,.35*noise(p*.35));
    float all=k.r+k.g+k.b; return (basalt*k.r+pale*k.g+grass*k.b)+earth*max(0.,1.-all); }`;
/** `picture`: what lies on the ground, over the rectangle `box`. */
export function groundMaterial(picture, [a, b, c, d]) {
  const plan = new THREE.Texture(picture), spot = new THREE.Vector4(a, b, c - a, d - b);
  plan.flipY = false; plan.generateMipmaps = false; plan.minFilter = THREE.LinearFilter; plan.anisotropy = 4; plan.needsUpdate = true;
  return patched(new THREE.MeshLambertMaterial({ name: 'old ground' }), s => {
    Object.assign(s.uniforms, { plan: { value: plan }, spot: { value: spot } });
    s.vertexShader = 'varying vec3 vPlace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPlace=position;');
    s.fragmentShader = GROUND + '\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=dress(diffuseColor.rgb);');
  });
}

/** The river: green near by, and the sky in it further off. */
export function waterMaterial(time, sky) {
  return patched(new THREE.MeshLambertMaterial({ name: 'old water' }), s => {
    Object.assign(s.uniforms, { time, sky: { value: sky } });
    s.vertexShader = 'varying vec3 vPlace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPlace=position;');
    s.fragmentShader = `uniform float time; uniform vec3 sky; varying vec3 vPlace; ${NOISE}
      vec3 dress(vec3 c){ vec2 p=vPlace.xz; vec3 to=normalize(cameraPosition-vPlace); float far=1.-smoothstep(40.,260.,length(cameraPosition-vPlace)); vec2 w=vec2(noise(p*.9+time*.35)-.5,noise(p*.9+9.-time*.3)-.5)*.5*far+vec2(noise(p*.16+time*.1)-.5,noise(p*.16-time*.08+4.)-.5)*.3;
        float f=pow(1.-clamp(to.y+w.x*.5,0.,1.),3.); return mix(vec3(.075,.12,.085)*(1.+w.y*.6),sky*.7,clamp(.1+f*1.1+w.x*.12,0.,.9)); }\n` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=dress(diffuseColor.rgb);');
  });
}

import * as THREE from 'three';

/* How walls, roofs and the ground look, worked out dot by dot instead of from pictures, so that nothing has to be fetched for them. */
const NOISE = `
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

/** A line of bricks or blocks: how dark the joint is, and a number for each stone in z. */
const WALL = `
  varying vec4 vFace; varying vec3 vPlace,vOut; flat varying vec2 vHouse;
  ${NOISE}
  float seen(float w,float size){ return 1.-smoothstep(size*.3,size*.9,w); }
  float hole(vec2 p,vec2 c,vec2 half_,vec2 w){ vec2 d=smoothstep(half_+w,half_-w,abs(p-c)); return d.x*d.y; }
  float arch(vec2 p,float wide,float spring,float scale,vec2 w){ float in_=smoothstep(wide+w.x,wide-w.x,abs(p.x-.5)); vec2 q=vec2(p.x-.5,(p.y-spring)*scale); float r=smoothstep(wide+w.x,wide-w.x,length(q)); return p.y<spring ? in_ : r; }
  vec3 blocks(vec3 c,vec2 p,vec2 size,float deep){ p/=size; float row=floor(p.y); p.x+=.5*mod(row,2.); vec2 f=abs(fract(p)-.5),w=fwidth(p); float k=seen(max(w.x,w.y),.5);
    float joint=max(smoothstep(.5-.035-w.x,.5,f.x),smoothstep(.5-.05-w.y,.5,f.y)); return c*(1.+k*((hash(vec2(floor(p.x),row))-.5)*.16-joint*deep)); }
  // The same numbers as dice() in fronts.js, to the last digit: whole numbers under 289 stay exact.
  float perm(float x){ return mod((34.*x+1.)*x,289.); }
  float dice(float bay,float row,float seed){ return perm(perm(perm(mod(seed,289.))+bay)+row)/289.; }
  /** How far a ray goes until it meets a box, or -1. */
  float meets(vec3 o,vec3 r,vec3 lo,vec3 hi){ vec3 a=(lo-o)/r,b=(hi-o)/r,n=min(a,b),f=max(a,b); float t=max(n.x,max(n.y,n.z)); return t<min(f.x,min(f.y,f.z))&&t>0.?t:-1.; }
  vec3 planks(vec2 p,float n){ float x=fract(p.x*n); return vec3(.15,.085,.045)*(.75+.5*hash(vec2(floor(p.x*n),3.)))*(1.-.6*smoothstep(.1,0.,min(x,1.-x))); }
  /** The line of sight as it goes on into a wall: along it in bays, up and inwards in metres. */
  vec3 sight(){ vec3 v=normalize(vPlace-cameraPosition),n=normalize(vOut); v=vec3(dot(v,vec3(-n.z,0.,n.x))/3.3,v.y,max(.06,abs(dot(v,n)))); return v+vec3(1e-4); }
  /** What one sees through the door of a shop at (x, y): a room, a counter with pots sunk into it, shelves, or crates and sacks. */
  vec3 shop(vec3 o,float kind,float luck){ vec3 r=sight(),room=vec3(.04,2.95,3.);
    if(kind<.3) return planks(o.xy+r.xy*.18/r.z,13.)*1.3;
    vec3 far=(mix(vec3(room.x,0.,0.),vec3(1.-room.x,room.y,room.z),step(0.,r))-o)/r; float t=min(far.x,min(far.y,far.z)); vec3 q=o+r*t,c;
    if(t==far.y) c=r.y>0.?vec3(.12,.07,.04):vec3(.3,.25,.2);
    else if(t==far.x) c=q.y<1.2?vec3(.3,.08,.05):vec3(.48,.38,.26);
    else { c=q.y<1.2?vec3(.3,.08,.05):vec3(.5,.4,.27); float shelf=mod(q.y,.62),jar=abs(fract(q.x*9.)-.5); if(q.y>1.2&&q.x<.66){ if(shelf<.07) c=vec3(.13,.07,.035); else if(shelf<.07+.34*(1.-jar*jar*9.)&&hash(vec2(floor(q.x*9.),floor(q.y/.62)+luck*50.))>.2) c=vec3(.42,.19,.1); }
      if(q.x>.7&&q.x<.92&&q.y<2.05) c=vec3(.03,.02,.015); }
    c*=mix(.62,.16,clamp(q.z/3.,0.,1.));
    bool bar=kind<.7; float b=bar?meets(o,r,vec3(.1,-.1,.14),vec3(.58,.95,.86)):meets(o,r,vec3(.16,-.1,1.),vec3(.42,.35+luck*.9,1.9));
    if(b>0.){ q=o+r*b; if(!bar) c=planks(q.yx,5.)*.9; else if(q.y>.94){ vec2 pot=vec2(fract(q.x*6.5)-.5,(q.z-.5)*2.); c=mix(vec3(.02),vec3(.4,.37,.33),smoothstep(.3,.36,length(pot*vec2(1.,.55)))); } else c=abs(fract(q.x*4.2)-.5)<.4&&abs(q.y-.5)<.3?vec3(.36,.07,.04):vec3(.5,.42,.3); c*=.62-.2*q.z*(bar?1.:.5); }
    return c; }
  /** A front of brick, of plaster, or of plaster that has come off in places. */
  vec3 front(vec3 c,vec2 p,float up,float seed){ float kind=dice(0.,99.,seed),stain=noise(vec2(p.x*1.3,p.y*.35)); vec2 m=vec2(p.x*3.3,up); vec3 clay=blocks(mix(vec3(.4,.19,.115),vec3(.47,.27,.16),dice(3.,99.,seed))*(.82+.3*noise(m*.3)),m,vec2(.42,.105),.34);
    if(kind<.24) return clay; c*=.84+.24*stain;
    if(p.y<1.15&&dice(1.,98.,seed)<.5) c=mix(vec3(.33,.065,.035),c,smoothstep(.45,.9,noise(m*1.7+seed))*.55);
    if(kind<.42&&up<3.5) return clay;
    c=mix(c,c*vec3(.78,.6,.52),smoothstep(1.1,.9,p.y)*.6); float bare=noise(m*.55+seed*3.1)*.72+noise(m*2.3)*.28; return mix(c,clay,smoothstep(.74,.76,bare)*step(.6,kind)); }
  /** For pack see packWall() in houses.js. The ground floor of each bay stands on the street before it, or is a bare wall where the hill is higher. */
  vec3 flats(vec3 c,vec2 p,float pack,float seed){ vec2 w=fwidth(p); float top=mod(pack,512.)*.1,lift=floor(pack/32768.)*.1-25.6+(mod(floor(pack/512.),64.)-32.)*.05*(floor(p.x)+.5),up=p.y; p.y=up>3.6?up:up-lift; float bay=floor(p.x),x=p.x-bay,k=seen(max(w.x,w.y*.3),.6); bool brick=dice(0.,99.,seed)<.24; vec3 wood=vec3(.16,.085,.045); c=front(c,p,up,seed);
    if(up<3.6){ if(lift>.7) return c; float kind=dice(bay,50.,seed); if(kind>.12){ float o=hole(vec2(x,p.y),vec2(.5,1.3),vec2(.36,1.35),w)*k;
        float beam=hole(vec2(x,p.y),vec2(.5,2.78),vec2(.42,.13),w),bow=1.-pow((x-.5)/.42,2.); c=mix(c,vec3(.38,.16,.09),smoothstep(.13,.1,abs(p.y-3.-bow*.24))*step(0.,bow)*k*step(.5,dice(bay,52.,seed)));
        if(o>.01) c=mix(c,shop(vec3(x,p.y,0.),kind,dice(bay,51.,seed)),o); return mix(c,wood,beam*k*step(up,3.59)); }
      float door=hole(vec2(x,p.y),vec2(.5,1.05),vec2(.17,1.1),w); c=mix(c,planks(vec2(x,p.y),14.),door*k); return mix(c,wood,hole(vec2(x,p.y),vec2(.5,2.25),vec2(.21,.1),w)*k); }
    float row=floor((p.y-3.6)/3.1),y=mod(p.y-3.6,3.1); if((row+1.)*3.1+3.6>top+.9) return c*(1.-.25*smoothstep(top-.5,top,p.y));
    float h=dice(bay,row,seed),o=hole(vec2(x,y),vec2(.5,1.55),vec2(.15,.62),w)*k; vec3 leafs=mix(wood*1.6,vec3(.2,.25,.17),step(.6,dice(2.,97.,seed)));
    if(brick) c=mix(c,vec3(.5,.24,.14),hole(vec2(x,y),vec2(.5,2.31),vec2(.2,.13),w)*k);
    if(o>.01){ vec3 r=sight(); vec2 d=vec2(x,y)+r.xy*.3/r.z; float in_=step(abs(d.x-.5),.15)*step(abs(d.y-1.55),.62); vec3 hole_=h<.25?leafs*(.7+.3*step(.25,fract(d.y*9.)))*step(.006,abs(d.x-.5)):vec3(.045,.036,.03); c=mix(c,mix(c*(d.y<.93?1.05:.55),hole_,in_),o); }
    if(h>=.25&&h<.62) c=mix(c,leafs*(.8+.2*step(.25,fract(y*9.))),max(hole(vec2(x,y),vec2(.27,1.55),vec2(.07,.64),w),hole(vec2(x,y),vec2(.73,1.55),vec2(.07,.64),w))*k);
    c=mix(c,c*1.18,hole(vec2(x,y),vec2(.5,.88),vec2(.19,.05),w)*k);
    float ledge=hole(vec2(.5,y),vec2(.5,.06),vec2(1.,.09),w); return c*(1.-.28*ledge*k); }
  vec3 town(vec3 c,vec2 p,float seed){ vec2 w=fwidth(p); float bay=floor(p.x),x=p.x-bay,k=seen(max(w.x,w.y*.3),.6),h=dice(bay,50.,seed); c=mix(c,vec3(.33,.065,.035),smoothstep(1.35+w.y,1.35-w.y,p.y)*.85); c*=.88+.2*noise(p*vec2(1.3,.6));
    float post=max(hole(vec2(x,p.y),vec2(.18,1.4),vec2(.05,1.5),w),max(hole(vec2(x,p.y),vec2(.82,1.4),vec2(.05,1.5),w),hole(vec2(x,p.y),vec2(.5,2.95),vec2(.42,.14),w)))*step(.84,h); c=mix(c,vec3(.56,.47,.34),post*k);
    float door=hole(vec2(x,p.y),vec2(.5,1.3),vec2(.26,1.45),w)*step(.84,h); c=mix(c,planks(vec2(x,p.y),8.)*step(.008,abs(x-.5)),door*k); float slit=hole(vec2(x,p.y),vec2(.5,3.9),vec2(.1,.28),w)*step(h,.5); return mix(c,vec3(.05),slit*k); }
  /** Woven stripes of two colours, or one. */
  vec3 cloth(vec3 c,vec2 p){ vec2 w=fwidth(p); float k=seen(w.x,.4),s=smoothstep(-.1,.1,sin(p.x*7.854)); return c*mix(1.,mix(1.,1.9,s),k*step(0.,p.y))*(.9+.16*noise(p*3.)); }
  vec3 tiles(vec3 c,vec2 p){ vec2 w=fwidth(p); float a=seen(w.x,.3),b=seen(w.y,.36); float ridge=.5+.5*cos(p.x*12.566); c*=1.-a*.42*(1.-ridge); c*=1.-b*.22*smoothstep(.82,1.,fract(p.y/.55)); return c*(.84+.3*noise(p*.45)+(hash(floor(p/vec2(.5,.55)))-.5)*.16*min(a,b)); }
  vec3 arcade(vec3 c,vec2 p,float top){ vec2 w=fwidth(p); float k=seen(max(w.x,w.y),.55),x=fract(p.x),y=fract(p.y); if(p.y<0.) return c*.9;
    c=blocks(c,p*vec2(3.2,5.),vec2(1.3,.62),.16); float o=arch(vec2(x,y),.3,.48,1.25,w); float low=step(.02,y); c=mix(c,vec3(.045,.036,.03)+vec3(.1,.075,.05)*smoothstep(.5,0.,y),o*low*k);
    float post=smoothstep(.11,.03,min(x,1.-x)); c*=1.+k*(.1*post-.3*smoothstep(.012,0.,abs(min(x,1.-x)-.1))); float band=smoothstep(.86-w.y,.86+w.y,y); c*=1.+k*band*.1; c*=1.-k*.3*smoothstep(.02+w.y,0.,abs(y-.86)); return c; }
  vec3 seats(vec3 c,vec2 p){ vec2 w=fwidth(p); float k=seen(w.y,.8); c*=1.-k*.34*smoothstep(.35,.0,fract(p.y/.8)); float stair=smoothstep(.06,.03,abs(fract(p.x/14.)-.5)); return c*(1.+.08*stair)*(.93+.1*noise(p*.3)); }
  vec3 relief(vec3 c,vec2 p){ float turn=p.x*.055+p.y*.62,w=fwidth(turn); float k=seen(w,.7); c*=1.-k*.3*smoothstep(.1,0.,abs(fract(turn)-.5)-.4); return c*(1.-k*.3*noise(vec2(p.x*2.6,p.y*3.2))); }
  vec3 dress(vec3 c){ float look=floor(vFace.z+.5); vec2 p=vFace.xy;
    if(look<.5) return c*(.93+.1*noise(vPlace.xz*.7+vPlace.y));
    if(look<1.5) return flats(c,p,vHouse.x,vHouse.y);
    if(look<2.5) return town(c,p,vHouse.y);
    if(look<3.5) return tiles(c,p);
    if(look<4.5) return blocks(c*(.9+.14*noise(p*.5)),p,vec2(1.5,.72),.24);
    if(look<5.5) return arcade(c,p,vFace.w);
    if(look<6.5) return blocks(c*(.84+.26*noise(p*.28)),p,vec2(.6,.22),.2);
    if(look<7.5) return seats(c,p);
    if(look<8.5) return relief(c,p);
    return cloth(c,p); }`;

/** Adds lines to the shader of a material. */
function patched(material, change) {
  material.onBeforeCompile = change;
  material.customProgramCacheKey = () => material.name;
  return material;
}
export function wallMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'old walls' });
  return patched(m, s => {
    s.vertexShader = 'attribute vec4 aFace; varying vec4 vFace; varying vec3 vPlace,vOut; flat varying vec2 vHouse;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb*=vColor.rgb;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFace=aFace; vPlace=position; vOut=normal; vHouse=vec2(aFace.w,floor(color.a*255.+.5));');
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

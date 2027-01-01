/* The house fronts' GLSL of buildings/city.js and grime.js, said again in WGSL for gpuWalls.js. A change there belongs here too. */
import {wgslFn} from 'three/tsl';

const h2=wgslFn(`fn h2(p:vec2f)->f32{
  var q=fract(vec3f(p.x,p.y,p.x)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}`);

const n2=wgslFn(`fn n2(p:vec2f)->f32{
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2f(1.,0.)),f.x),mix(h2(i+vec2f(0.,1.)),h2(i+vec2f(1.,1.)),f.x),f.y);
}`,[h2]);

/** Openings are set back: where on the sheet the eye lands, the reveal's shade if it hits the side, and what of the sun reaches in. */
export const recess=wgslFn(`fn recess(vf:vec2f,p:vec3f,n:vec3f,view:vec3f,sun:vec3f,rc:vec4f,deep:f32)->vec4f{
  let gx=dpdx(vf);
  let gy=dpdy(vf);
  let tangent=vec3f(n.z,0.,-n.x);
  let mt=dot(p,tangent);
  let scale=vec2f(length(vec2f(gx.x,gy.x))/max(1e-6,length(vec2f(dpdx(mt),dpdy(mt)))),
    length(vec2f(gx.y,gy.y))/max(1e-6,length(vec2f(dpdx(p.y),dpdy(p.y)))));
  var at=vf;
  var reveal=0.;
  var lit=1.;
  let cell=fract(vf);
  if(deep>0. && cell.x>rc.x && cell.y>rc.y && cell.x<rc.z && cell.y<rc.w && abs(n.y)<.5){
    let facing=max(.12,-dot(view,n));
    let o=vec2f(dot(view,tangent),view.y)/facing*deep*scale;
    let behind=cell+o;
    var k=vec2f(9.);
    if(o.x>0.){ k.x=(rc.z-cell.x)/o.x; } else if(o.x<0.){ k.x=(rc.x-cell.x)/o.x; }
    if(o.y>0.){ k.y=(rc.w-cell.y)/o.y; } else if(o.y<0.){ k.y=(rc.y-cell.y)/o.y; }
    if(min(k.x,k.y)<1.){
      reveal=.66;
      if(k.y<k.x){ reveal=select(.95,.42,o.y>0.); }
    } else { at=vf+o; }
    let ln=dot(sun,n);
    if(ln>.03 && reveal<.01){
      let q=behind+vec2f(dot(sun,tangent),sun.y)/ln*deep*scale;
      let e=smoothstep(rc.xy-.012,rc.xy+.012,q)*(1.-smoothstep(rc.zw-.012,rc.zw+.012,q));
      lit=e.x*e.y;
    }
  }
  return vec4f(at,reveal,lit);
}`);

/** Green shutters and shop woodwork, which differ from house to house. */
export const joinery=wgslFn(`fn joinery(t:vec3f,m:vec4f,l:vec3f,store:f32,plain:f32)->vec3f{
  var c=t;
  if(l.x<8.5 && t.g>t.r*1.12 && t.g>t.b*1.12){
    let k=h2(vec2f(l.z,4.7));
    if(k<.42){ c=vec3f(1.25,.72,.45)*t.g; } else if(k<.55){ c=vec3f(2.6,2.5,2.2)*t.g; }
  }
  if(l.x>store-.5 && l.x<plain-.5 && m.b>.17){
    let own=h2(vec2f(l.z,8.3));
    let tone=h2(vec2f(l.z,2.9));
    let wood=smoothstep(.05,.09,m.a)*(1.-smoothstep(.12,.2,m.a));
    var coat=vec3f(3.4,3.4,3.3);
    if(own<.3){ coat=vec3f(1.); } else if(own<.45){ coat=vec3f(1.9,1.75,1.5); } else if(own<.6){ coat=vec3f(.75,1.05,1.); }
    else if(own<.75){ coat=vec3f(1.35,.9,.72); } else if(own<.88){ coat=vec3f(.55); }
    c*=mix(vec3f(1.),coat*(.8+.45*tone),wood);
  }
  return c;
}`,[h2]);

/** The house's own color, and the painted band or pattern some have round their openings. */
export const paint=wgslFn(`fn paint(base:vec3f,m:vec4f,tint:vec3f,s:f32,p:vec3f,n:vec3f,l:vec3f,w:vec2f,cell:vec2f,rc:vec4f,cm:vec2f)->vec3f{
  let dr=floor((s+.5)/8.);
  let stuff=s-8.*dr;
  var wall=tint;
  if(stuff>3.5 && stuff<4.5){
    wall=mix(wall,vec3f(.56,.51,.42),step(p.y,11.2));
    wall=mix(wall,vec3f(.72,.68,.6),step(abs(p.y-11.25),.22));
  } else if(stuff>4.5){
    let z=abs(fract(w.x*2.6/3.3)-.5)*2.;
    wall=mix(wall,vec3f(.78,.76,.7),step(fract((p.y-4.1-z*1.25)/3.2),.13));
  }
  var c=base*mix(vec3f(1.),wall,m.a);
  let q=max(rc.xy-cell,cell-rc.zw)/max(cm,vec2f(.05));
  let d=max(q.x,q.y);
  let soft=fwidth(d)+.004;
  let g=w*2.6/.46;
  let busy=smoothstep(.12,.4,max(fwidth(g.x),fwidth(g.y)));
  if(dr>.5 && rc.z>rc.x && abs(n.y)<.5){
    let plain=smoothstep(.8,.95,m.a);
    let framed=step(.5,dr-2.*floor(dr/2.));
    if(dr>1.5){
      let f=fract(g)-.5;
      let r=length(f);
      let a=atan2(f.y,f.x);
      let motif=h2(vec2f(l.z,6.1));
      var mo=max(1.-smoothstep(.02,.07,abs(r-.42)),1.-smoothstep(.08,.13,r));
      if(motif<.34){ mo=1.-smoothstep(.02,.07,abs(r-.27-.09*cos(a*6.))); } else if(motif<.67){ mo=1.-smoothstep(.04,.09,abs(abs(f.x)+abs(f.y)-.4)); }
      mo=mix(mo,.25,busy);
      let inner=select(.2,.36,framed>.5);
      let field=smoothstep(inner,inner+soft,d)*plain;
      c=mix(c,c*.82,field*(1.-mo));
      c=mix(c,c*1.09+.01,field*mo);
    }
    if(framed>.5){
      let band=smoothstep(.12-soft,.12+soft,d)*(1.-smoothstep(.34-soft,.34+soft,d))*plain;
      var coat=mix(c*1.3+.05,vec3f(.72,.68,.58),.45);
      if(stuff>.5){ coat=vec3f(.6,.55,.45); }
      c=mix(c,coat,band);
    }
  }
  return c;
}`,[h2]);

/** Plaster grain, brick, courses of stone, and the stains of years. \`grain\` and \`brick\` are the scans at the wall's own places. */
export const masonry=wgslFn(`fn masonry(base:vec3f,m:vec4f,s:f32,p:vec3f,w:vec2f,grain:f32,brick:vec3f,mean:vec3f)->vec3f{
  let dr=floor((s+.5)/8.);
  let stuff=s-8.*dr;
  var kind=stuff;
  if(stuff>3.5 && stuff<4.5){ kind=select(2.,1.,p.y<11.5); }
  else if(stuff>4.5){
    let z=abs(fract(w.x*2.6/3.3)-.5)*2.;
    kind=select(1.,0.,fract((p.y-4.1-z*1.25)/3.2)<.13);
  }
  var c=base;
  let at=w*2.6;
  let a=min(1.,m.a*1.3);
  var size=vec2f(1.1,.42);
  if(kind>2.5){ size=vec2f(1.35,.9); }
  let fw=fwidth(at/size)+.0001;
  if(kind>.5 && kind<1.5){ c*=mix(vec3f(1.),clamp(brick/mean,vec3f(.25),vec3f(2.2)),a); }
  else {
    c*=mix(1.,grain*1.62,a);
    var g=at/size;
    let row=floor(g.y);
    if(kind<=2.5){ g.x+=(row-2.*floor(row/2.))*.5; }
    let f=fract(g);
    let e=min(f,1.-f)*size;
    let joint=1.-smoothstep(.008,.02+max(fw.x*size.x,fw.y*size.y),min(e.x,e.y));
    if(kind>1.5){
      c*=1.-a*joint*select(.42,.3,kind>2.5)/(1.+18.*max(fw.x,fw.y));
      c*=1.+a*(h2(floor(g)+row)-.5)*select(.13,.05,kind>2.5);
    }
  }
  let age=n2(vec2f((p.x+p.z)*.9,p.y*.13))*n2(p.xz*.21+p.y*.17);
  c*=1.03-.32*age;
  return c*mix(.72,1.,smoothstep(0.,1.6,p.y));
}`,[h2,n2]);

/** grime.js wallGLSL: damp foot, runs, fallen plaster, scrawls and torn posters. */
export const grime=wgslFn(`fn grime(marks:texture_2d<f32>,marksSampler:sampler,base:vec3f,m:vec4f,s:f32,p:vec3f,n:vec3f,house:f32,w:vec2f,g:f32,view:vec3f)->vec3f{
  var c=base;
  let at=w*2.6;
  let dx=dpdx(at);
  let dy=dpdy(at);
  if(abs(n.y)>=.2){ return c; }
  let near=1.-smoothstep(55.,90.,length(view));
  let glassy=m.b<.17;
  let wallish=smoothstep(.3,.6,m.a);
  if(!glassy){
    let top=.3+g*(.45+.7*n2(vec2f(at.x*.8,3.))+.25*n2(at*4.));
    let damp=1.-smoothstep(top-.14,top+.06,p.y);
    c*=mix(vec3f(1.),vec3f(.68,.64,.56),damp*g);
    c*=1.-.35*g*damp*(1.-smoothstep(0.,.45,p.y))*n2(at*7.);
    let run=smoothstep(.55,.85,n2(vec2f(at.x*7.,at.y*.35)))*smoothstep(.35,.7,n2(at*.45+9.));
    c*=1.-.34*g*run*mix(1.,.4,smoothstep(4.,8.,p.y));
    let patchy=n2(at*.55+31.)+.22*n2(at*3.)+.1*n2(at*11.);
    let edge=1.06-.16*g;
    var bare=wallish*smoothstep(.55,.75,g)*(1.-smoothstep(4.,7.,p.y));
    if(s>.5 && s<1.5){ bare=0.; }
    c=mix(c,vec3f(.34,.27,.21)*(.75+.5*n2(at*14.)),smoothstep(edge,edge+.02,patchy)*bare);
    c*=1.-.4*smoothstep(edge-.015,edge,patchy)*(1.-smoothstep(edge,edge+.02,patchy))*bare;
  }
  var mark=vec4f(0.);
  if(p.y>.25 && p.y<2.45 && near>0.){
    let cell=vec2f(at.x/1.9,(p.y-.25)/2.2);
    let id=vec2f(floor(cell.x),house);
    let h=h2(id+.37);
    let u=(fract(cell)-vec2f(.05+.1*h2(id+2.),.1+.2*h2(id+4.)))/vec2f(.85,.55);
    if(h<.75*g*g && u.x>0. && u.x<1. && u.y>0. && u.y<1.){
      let k=floor(h2(id+8.)*8.);
      let uv=(vec2f(k-4.*floor(k/4.),2.-floor(k/4.))+u)*vec2f(.25,1./3.);
      let to=vec2f(.25/(1.9*.85),1./3./(2.2*.55));
      let t=textureSampleGrad(marks,marksSampler,uv,dx*to,dy*to);
      mark=vec4f(t.rgb,t.a*.92*near);
    }
    let q=vec2f(at.x/1.5,(p.y-.75)/1.5);
    let pid=vec2f(floor(q.x),house+.5);
    if(!glassy && m.a>.7 && q.y>0. && q.y<1. && h2(pid+19.)<.22*g*g){
      let k=floor(h2(pid+23.)*4.);
      let uv=vec2f((k+fract(q.x))*.25,q.y/3.);
      let to=vec2f(.25/1.5,1./3./1.5);
      let t=textureSampleGrad(marks,marksSampler,uv,dx*to,dy*to);
      mark=mix(mark,vec4f(t.rgb*(.62+.2*n2(at*9.)),1.),t.a*near);
    }
    if(!glassy){ c=mix(c,mark.rgb,mark.a); }
  }
  return c;
}`,[h2,n2]);

/** What the indirect light keeps: runoff below ledges, the warm bounce off the pavement, and the dim foot of the wall. */
export const bounce=wgslFn(`fn bounce(m:vec4f,p:vec3f,n:vec3f,w:vec2f,view:vec3f,night:f32)->vec4f{
  var water=0.;
  let far=length(view);
  let grime=n2(w*vec2f(36.,.78))*.55+n2(w*vec2f(81.,2.8))*.45;
  if(m.a>.35 && abs(n.y)<.2 && far<65.){ water=smoothstep(.57,.84,grime)*(1.-smoothstep(38.,65.,far)); }
  let warm=(1.-abs(n.y))*(1.-smoothstep(1.,13.,p.y))*(1.-night);
  var keep=vec3f(1.-water*.32);
  keep*=mix(vec3f(1.),vec3f(1.23,1.12,1.01),warm);
  keep*=mix(.67,1.,smoothstep(.1,.75,p.y));
  return vec4f(keep,1.-water*.21);
}`,[n2]);

/** The relief of the scan and of the plaster, and a hair of tilt for each pane. Returns the bent normal. */
export const bend=wgslFn(`fn bend(m:vec4f,vf:vec2f,house:f32,grain:vec2f,n:vec3f)->vec3f{
  var tilt=vec2f(h2(floor(vf)+house),h2(floor(vf)-house))-.5;
  let q=(m.rg*2.-1.)*.9+tilt*.05*step(m.b,.17)+(grain*2.-1.)*.32*min(1.,m.a*1.3);
  var t=vec3f(1.,0.,0.);
  if(abs(n.y)<=.9){ t=normalize(cross(vec3f(0.,1.,0.),n)); }
  let b=cross(n,t);
  return normalize(n*sqrt(max(.05,1.-dot(q,q)))+t*q.x+b*q.y);
}`,[h2]);

/** The ribbed blind of a shop that is shut: its color, and 1 where it hangs. */
export const blind=wgslFn(`fn blind(cell:vec2f,vf:vec2f,l:vec3f,opening:f32,far:f32,g:f32,marks:texture_2d<f32>,marksSampler:sampler,painted:vec3f)->vec4f{
  let t=cell.y-.645+.615*(1.-opening);
  if(opening>=1. || l.y==-1. || abs(cell.x-.5)>=.44 || cell.y<=.03 || cell.y>=.645 || t<=0.){ return vec4f(0.); }
  let slat=fract(t*floor(vf.y)*.05*14.);
  let shade=.68+.27*slat-.39*(1.-smoothstep(0.,.11,slat));
  var metal=mix(vec3f(.16,.18,.17),vec3f(.39,.35,.30),h2(vec2f(l.z,l.z)));
  metal*=select(mix(shade,.76,smoothstep(12.,38.,far)),.28,t<.014);
  if(l.y< -2. && h2(vec2f(l.z,8.))<.24 && far<38.){ metal=mix(metal,painted,.72*(1.-smoothstep(27.,38.,far))); }
  let u=(vec2f(cell.x,t)-vec2f(.12,.05))/vec2f(.76,.34);
  let own=vec2f(l.z,floor(vf.x)+5.);
  if(h2(own)<.95*g*g && u.x>0. && u.x<1. && u.y>0. && u.y<1.){
    let k=floor(h2(own+3.)*8.);
    let uv=(vec2f(k-4.*floor(k/4.),2.-floor(k/4.))+u)*vec2f(.25,1./3.);
    let tag=textureSampleLevel(marks,marksSampler,uv,1.);
    metal=mix(metal,tag.rgb,tag.a*.92*(1.-smoothstep(55.,90.,far)));
  }
  return vec4f(metal,1.);
}`,[h2]);

/** homeLight.js: the bulb behind a window, or the dark of an empty room. */
export const homeLight=wgslFn(`fn homeLight(seed:f32,hour:f32,activity:f32)->vec3f{
  var h=fract((seed+.17)*vec4f(31.73,59.29,17.41,89.83));
  h=fract(h*(h.wxyz+3.71));
  var bulb=vec3f(.70,.80,1.);
  if(h.y<.35){ bulb=vec3f(1.,.67,.41); } else if(h.y<.75){ bulb=vec3f(1.,.75,.51); } else if(h.y<.96){ bulb=vec3f(1.,.84,.66); }
  var awake=activity;
  if(activity<0.){
    awake=.09+.59*smoothstep(16.,21.,hour)*(1.-smoothstep(22.,24.,hour))+.32*smoothstep(5.,8.,hour)*(1.-smoothstep(8.,11.,hour));
  }
  if(h.x<awake){ return bulb*(.5+1.35*h.z); }
  return vec3f(.014,.019,.031);
}`);

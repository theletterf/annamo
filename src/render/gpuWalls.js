/* The house fronts for WebGPU, effect for effect as the shader in buildings/city.js draws them. The arithmetic is in gpuWallsCode.js. */
import {PhysicalLightingModel,Vector3} from 'three/webgpu';
import {varying,attribute,vec2,vec3,vec4,float,uniform,uniformArray,texture,sampler,positionGeometry,positionWorld,cameraPosition,normalGeometry,cameraViewMatrix,specularColor,specularColorBlended,mix,smoothstep,step,dFdx,dFdy} from 'three/tsl';
import {rooms,live,openFor} from './gpuWindows.js';
import {SHINE,SHOP_SHINE,SHOP_SHOWS} from './glass.js';
import {recess,joinery,paint,masonry,grime,bounce,bend,blind,homeLight} from './gpuWallsCode.js';

/** Towards the sun; the sky of gpu.js hands over its own. */
export const sunward={value:new Vector3(0,1,0)};

// The same numbers as h2 in the WebGL shader, so a house gets the same variant in both.
const hash2=p=>{
  const a=vec3(p.x,p.y,p.x).mul(.1031).fract(), q=a.add(a.dot(a.yzx.add(33.33)));
  return q.x.add(q.y).mul(q.z).fract();
};
const flat=(name,type)=>varying(attribute(name,type)).setInterpolation('flat','either');

class WallLight extends PhysicalLightingModel{
  constructor(keep,sun){ super(); this.keep=keep; this.sunShare=sun; }
  direct(input,builder){ super.direct({...input,lightColor:input.lightColor.mul(this.sunShare)},builder); }
  indirect(builder){ super.indirect(builder); builder.context.reflectedLight.indirectDiffuse.mulAssign(this.keep); }
}

// Everything the other parts ask about one dot of a wall.
function surveyWall({s,layout}){
  const f=attribute('fuv','vec2'), l=flat('fl','vec4');
  const p=vec3(positionGeometry.x,positionGeometry.y.sub(attribute('by','float')),positionGeometry.z);
  const n=normalGeometry, view=positionWorld.sub(cameraPosition);
  const variant=hash2(f.floor().add(vec2(7.13,3.71).mul(l.z)));
  const layer=l.x.add(variant.mul(l.y.max(1).mul(.999)).floor()).add(.5).floor();
  const shopfront=step(layout.store-.5,layer).mul(step(layout.plain-.5,layer).oneMinus());
  const plain=step(layout.store-.5,layer);
  const table=layer.min(layout.store-1).toInt();
  const rc=mix(uniformArray(s.rec.slice(0,layout.store),'vec4').element(table),vec4(...s.rec[layout.store].toArray()),shopfront);
  const deep=uniformArray(s.dep.slice(0,layout.store),'float').element(table).mul(plain.oneMinus());
  const set=mix(deep,mix(float(.13),float(.3),step(layout.store+18.5,layer).mul(step(layer,layout.store+19.5))),shopfront);
  const sun=uniform(sunward.value).onRenderUpdate(()=>sunward.value);
  const hit=recess({vf:f,p,n,view,sun,rc,deep:set});
  const across=p.x.mul(n.z).sub(p.z.mul(n.x));
  const per=(a,b)=>vec2(a,b).length();
  const cm=vec2(per(dFdx(f).x,dFdy(f).x).div(per(dFdx(across),dFdy(across)).max(1e-6)),
    per(dFdx(f).y,dFdy(f).y).div(per(dFdx(p.y),dFdy(p.y)).max(1e-6)));
  const w=mix(vec2(across,p.y),p.xz,step(.5,n.y.abs())).div(2.6);
  return {f,l,p,n,view,variant,layer:layer.clamp(0,s.n-1).toInt(),shopfront,rc,hit,cm,w,cell:f.fract()};
}

// The sheets at the dot the eye really reaches, or the bare side of a reveal.
function sheets(s,at){
  const gx=dFdx(at.f), gy=dFdy(at.f), seen=at.hit.z.lessThanEqual(0);
  const color=texture(s.col,at.hit.xy).depth(at.layer).grad(gx,gy);
  const surface=texture(s.mat,at.hit.xy).depth(at.layer).grad(gx,gy);
  return {t:seen.select(color.rgb,vec3(.8).mul(at.hit.z)),m:seen.select(surface,vec4(.5,.5,.9,1))};
}

function wallColor(fronts,at,t,m){
  const {layout}=fronts, grain=fronts.grain(), marks=fronts.marks();
  const vs=flat('fl','vec4').w, colour=attribute('color','vec4'), at26=at.w.mul(2.6);
  const joined=joinery({t,m,l:at.l.xyz,store:layout.store,plain:layout.plain});
  const painted=paint({base:joined,m,tint:colour.rgb,s:vs,p:at.p,n:at.n,l:at.l.xyz,w:at.w,cell:at.cell,rc:at.rc,cm:at.cm});
  const plaster=texture(grain,at.w).depth(0);
  const brick=texture(grain,at26.div(1.05)).depth(1).rgb;
  const built=masonry({base:painted,m,s:vs,p:at.p,w:at.w,grain:plaster.b,brick,mean:uniform(fronts.mean())});
  const worn=grime({marks:texture(marks),marksSampler:sampler(marks),base:built,m,s:vs,p:at.p,n:at.n,house:at.l.z,w:at.w,g:colour.a,view:at.view});
  return {wall:worn,plaster,grit:colour.a};
}

// Glass, what shows through it, and the light that comes out of it.
function windows(fronts,at,t,m,night){
  const {layout,kinds,roomPhotos}=fronts, l=at.l;
  const store=step(layout.store-.5,l.x).mul(step(layout.plain-.5,l.x).oneMinus());
  const business=step(layout.shop-.5,l.x);
  const pane=smoothstep(.1,.17,m.b).oneMinus().mul(step(.17,m.b).oneMinus()).mul(step(layout.plain-.5,l.x).oneMinus());
  const film=smoothstep(.045,.13,t.r.max(t.g).max(t.b)).mul(store);
  const weight=pane.mul(film.oneMinus()).mul(mix(mix(float(.78),float(.38),business),float(.95),store));
  const clock={hour:uniform(0).onRenderUpdate(()=>0),rest:uniform(0).onRenderUpdate(()=>0),home:uniform(-1).onRenderUpdate(()=>-1)};
  const found=roomPhotos();
  if(found) Object.assign(clock,{hour:live(found.U.uCityHour),rest:live(found.U.uRestDay),home:live(found.U.uHomeActivity)});
  const opening=mix(float(1),openFor(l.y,clock.hour,clock.rest),at.shopfront);
  const seed=mix(at.variant,l.z.mul(.137).fract(),store);
  const lit=mix(step(seed,mix(float(.43),float(.81),business)),opening,store);
  const dark=vec3(.035,.029,.024);
  const drawn=dark.mul(night.oneMinus()).add(vec3(.27,.18,.105).mul(lit).mul(night));
  const home=mix(dark,homeLight({seed,hour:clock.hour,activity:clock.home}).mul(.29),night);
  const empty=mix(home,drawn,business);
  const kind=uniformArray(kinds,'float').element(l.x.sub(layout.store).clamp(0,kinds.length-1).toInt());
  const photo=rooms(roomPhotos,night,at.cell,at.variant,store,kind,l.y);
  const detail=smoothstep(55,120,at.view.length()).oneMinus();
  const inside=photo?mix(empty,photo,detail):empty;
  return {store,business,pane,film,weight,opening,lit,inside};
}

// Shop lamps and the light in the room, as far as it comes through the glass at this slant.
function glow(fronts,at,win,t,wall,normal,night){
  const {layout}=fronts;
  const lamp=step(layout.shop-.5,at.layer.toFloat()).mul(step(at.layer.toFloat(),layout.shop+5.5));
  const near=at.cell.sub(vec2(.5,.52)).mul(vec2(2.7,3.6)).length().oneMinus().max(0);
  const bulb=step(at.cell.x.sub(.135).abs(),.045).mul(step(at.cell.y.sub(.576).abs(),.034));
  const lamps=wall.mul(vec3(.48,.27,.12).mul(near).add(bulb)).mul(night).mul(lamp);
  const slant=normal.dot(at.view.normalize()).abs().clamp(0,1).oneMinus(), s2=slant.mul(slant);
  const passes=s2.mul(s2).mul(slant).oneMinus().mul(1-Number(SHINE));
  const shows=mix(float(1),mix(float(Number(SHOP_SHOWS.day)),float(Number(SHOP_SHOWS.night)),night),win.business);
  const out=win.inside.mul(win.weight).mul(shows).add(t.mul(win.film).mul(win.pane).mul(win.lit).mul(night).mul(.42));
  return lamps.add(out.mul(passes).mul(step(.001,win.pane)));
}

// The ribbed blind of a shop that is shut, in front of the glass.
function shutter(fronts,at,win,grit){
  const {s,layout}=fronts, marks=fronts.marks();
  const drop=at.cell.y.sub(.645).add(win.opening.oneMinus().mul(.615));
  const painted=texture(s.col,vec2(at.cell.x,drop.mul(1.18).add(.03))).depth(layout.store-2).level(1).rgb;
  const hung=blind({cell:at.cell,vf:at.f,l:at.l.xyz,opening:win.opening,far:at.view.length(),g:grit,marks:texture(marks),marksSampler:sampler(marks),painted});
  return {colour:hung.rgb,shut:hung.a.mul(at.shopfront)};
}

export function facades(m,fronts){
  const night=uniform(fronts.night.value).onRenderUpdate(()=>fronts.night.value);
  const at=surveyWall(fronts);
  const {t,m:surface}=sheets(fronts.s,at);
  const {wall,plaster,grit}=wallColor(fronts,at,t,surface);
  const normal=bend({m:surface,vf:at.f,house:at.l.z,grain:plaster.rg,n:at.n});
  const win=windows(fronts,at,t,surface,night);
  const {colour,shut}=shutter(fronts,at,win,grit);
  const pane=win.pane.mul(shut.oneMinus());
  m.vertexColors=false; // the wall's color goes only where the sheet says it is wall
  m.colorNode=mix(wall.mul(win.weight.oneMinus()),colour,shut);
  m.roughnessNode=mix(surface.b.max(.06),float(.65),shut);
  m.normalNode=normal.transformDirection(cameraViewMatrix);
  m.emissiveNode=glow(fronts,at,win,t,wall,normal,night).mul(shut.oneMinus());
  const kept=bounce({m:surface,p:at.p,n:at.n,w:at.w,view:at.view,night});
  const sun=mix(float(.12),float(1),at.hit.w).mul(kept.w);
  m.setupLightingModel=()=>new WallLight(kept.rgb,sun);
  const shine=mix(float(Number(SHINE)),mix(float(Number(SHOP_SHINE.day)),float(Number(SHOP_SHINE.night)),night),win.store);
  const plainVariants=m.setupVariants;
  m.setupVariants=function(builder){
    plainVariants.call(this,builder);
    const glass=vec3(shine,shine,shine.add(.012));
    specularColor.assign(mix(specularColor,glass,pane));
    specularColorBlended.assign(mix(specularColorBlended,glass,pane));
  };
}

import {varying,attribute,vec2,vec3,uniform,uniformArray,positionWorld,cameraPosition,normalWorld,texture,mix,smoothstep,step,uv,materialColor,hash,diffuseColor,positionGeometry} from 'three/tsl';

function rooms(m,roomPhotos,night,cell,id,shop,kind,pane,code){
  const found=roomPhotos();
  if(!found) return;
  const {U,ACROSS,DOWN,HOMES}=found;
  const ray=positionWorld.sub(cameraPosition), n=normalWorld;
  const slope=vec2(ray.x.mul(n.z).sub(ray.z.mul(n.x)),ray.y).div(ray.dot(n).negate().max(.5)).clamp(-1,1);
  // March from the glass towards each photograph using its own depth sheet.
  function sample(index,size,depth,photo,home){
    const base=vec2(index.mod(size.x),size.y.sub(1).sub(index.div(size.x).floor()));
    const from=cell.sub(.5).mul(home ? .43 : .66).add(.5);
    const target=slope.mul(home?.42:.36).add(.5);
    const at=p=>base.add(p.clamp(.015,.985)).div(size);
    let p=from;
    for(let i=0;i<3;i++){
      const near=texture(depth.value,at(p)).level(0).r;
      p=mix(target,from,near.mul(.7).add(.14));
    }
    const coord=at(p);
    return texture(photo.value,home?coord.mul(vec2(.5,1)):coord).rgb;
  }
  const store=sample(kind,vec2(6,8),U.uDisplayDepth,U.uDisplay,false);
  const flat=sample(id.mul(HOMES).floor(),vec2(ACROSS,DOWN),U.uHomesDepth,U.uHomes,true);
  const home=live(U.uHomeActivity);
  const power=mix(step(home.lessThan(0).select(.57,home.oneMinus()),id),
    code ? openFor(code,live(U.uCityHour),live(U.uRestDay)) : 1,shop);
  const light=mix(mix(vec3(.48),vec3(.19),shop),mix(vec3(.026,.036,.057),vec3(1.3,1,.75),power),night);
  m.emissiveNode=mix(flat,store,shop).mul(light).mul(pane);
}
export function facades(m,{s,layout,night,kinds,roomPhotos}){
  const f=attribute('fuv','vec2');
  // One value for a whole wall, as WebGL's flat varying: blended across it, a hair's difference makes another random room in every dot.
  const l=varying(attribute('fl','vec4')).setInterpolation('flat','either');
  const id=hash(l.z.add(f.x.floor().mul(157)).add(f.y.floor().mul(97)).abs().toUint());
  const shop=step(layout.store-.5,l.x).mul(step(layout.plain-.5,l.x).oneMinus());
  const layer=l.x.add(id.mul(l.y.max(1)).floor().mul(shop.oneMinus())).clamp(0,s.n-1).toInt();
  const albedo=texture(s.col,f).depth(layer), surface=texture(s.mat,f).depth(layer);
  const pane=smoothstep(.1,.17,surface.b).oneMinus().mul(step(layout.plain-.5,l.x).oneMinus());
  m.colorNode=albedo.rgb;
  m.roughnessNode=surface.b.max(.085);
  const kind=uniformArray(kinds,'float').element(l.x.sub(layout.store).clamp(0,kinds.length-1).toInt());
  rooms(m,roomPhotos,uniform(night.value).onRenderUpdate(()=>night.value),f.fract(),id,shop,kind,pane,l.y);
}

export function photos(m,{mask,night,roomPhotos,picturedHours}){
  const pane=texture(mask,uv()), image=materialColor.rgb;
  const bright=image.dot(vec3(.3,.59,.11));
  const confidence=step(.25,pane.a).mul(smoothstep(.13,.34,bright).oneMinus());
  m.colorNode=image.div(bright.mul(.6).add(1));
  m.roughnessNode=mix(.88,.08,confidence);
  const kind=pane.b.mul(255).mod(12).floor().mul(4).add(pane.b.mul(97).mod(4).floor());
  const code=uniformArray(picturedHours,'float').element(kind.toInt());
  rooms(m,roomPhotos,uniform(night.value).onRenderUpdate(()=>night.value),pane.rg,pane.b.min(.999),step(.8,pane.a),kind,confidence,code);
}

// The business schedule is packed into a signed integer on each fascia.
const live = value => uniform(value.value).onRenderUpdate(() => value.value);
function openFor(code,hour,restDay){
  const packed=code.negate(), interval=packed.mod(16384);
  const start=interval.div(128).floor().mul(.25);
  const end=interval.mod(128).mul(.25);
  const a=hour.sub(start).add(36).mod(24).sub(12);
  const b=end.sub(hour).add(36).mod(24).sub(12);
  const fade=a.abs().lessThan(.25).select(a,b).mul(2).add(.5).saturate();
  const open=step(end.sub(start),hour.sub(start).add(24).mod(24)).oneMinus();
  const daily=code.lessThan(-2).select(a.abs().min(b.abs()).lessThan(.25).select(fade,open),code.equal(-1).select(0,1));
  return daily.mul(restDay.mul(step(16384,packed)).oneMinus());
}
export function signage(m,{night,cityHour,restDay,letters}){
  const power=uniform(night.value).onRenderUpdate(()=>night.value);
  const glow=attribute('glow','float').mul(openFor(attribute('hours','float'),live(cityHour),live(restDay)));
  if(letters){
    const glyph=texture(m.map).r;
    const edge=texture(m.map,uv().add(vec2(-.8/m.map.image.width,1/m.map.image.height))).r;
    m.colorNode=vec3(glyph.add(glyph.sub(edge).max(0).mul(.13)));
    m.opacityNode=glyph.max(edge.mul(.66)).mul(smoothstep(24,55,positionWorld.sub(cameraPosition).length()).oneMinus());
  }
  m.emissiveNode=diffuseColor.rgb.mul(glow).mul(power);
}

export function lamps(m,{tex,wall,TILE,lampLevel,wet}){
  const level=uniform(lampLevel.value).onRenderUpdate(()=>lampLevel.value);
  const rain=uniform(wet.uWet.value).onRenderUpdate(()=>wet.uWet.value);
  const pool=texture(tex,positionGeometry.xz.div(TILE)).r;
  const intensity=wall?smoothstep(4,10,positionGeometry.y.sub(attribute('by','float'))).oneMinus().mul(.44):rain.mul(.55).oneMinus().mul(1.22);
  const light=diffuseColor.rgb.mul(vec3(1,.69,.39)).mul(level).mul(pool).mul(intensity);
  m.emissiveNode=light.add(m.emissiveNode??vec3(0));
  if(!wall && m.userData.paving){
    m.roughnessNode=mix(m.roughness,.18,rain);
    m.colorNode=m.colorNode.mul(rain.mul(.26).oneMinus());
  }
}

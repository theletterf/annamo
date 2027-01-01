import {TAXI} from '#city/facts';
import {cabin} from './gpuCabin.js';
import {finish} from './gpuFinish.js';
import {attribute,vec2,vec3,uniform,positionGeometry as p,positionLocal,normalLocal,instanceColor,diffuseColor,mix,step,float,texture} from 'three/tsl';

// Apply axle roll, steering and the bend of articulated buses in local space.
function wheels(m,flex){
  const setup=m.setupPosition;
  m.setupPosition=function(builder){
    const axle=attribute('axle','vec3'), spin=attribute('spin','vec4'), lock=attribute('lock','vec2');
    const roll=flex?spin.xy:mix(spin.xy,spin.zw,step(0,axle.y));
    const joint=mix(vec2(1,0),spin.zw,p.z.sub(2.76).div(1.55).saturate()).normalize();
    const turn=(q,a)=>vec2(q.x.mul(a.x).sub(q.y.mul(a.y)),q.y.mul(a.x).add(q.x.mul(a.y)));
    function transform(v,point){
      const offset=axle.mul(point), yz=turn(v.yz.sub(offset.xy),roll).add(offset.xy);
      const xz=vec2(v.x,yz.y);
      const steered=mix(turn(xz.sub(offset.zy),lock).add(offset.zy),xz,step(0,axle.y));
      const q=mix(v,vec3(steered.x,yz.x,steered.y),step(.001,axle.x)).toVar();
      if(!flex) return q;
      const hinge=vec2(0,3.535*point);
      const bent=turn(q.xz.sub(hinge),joint.mul(vec2(1,-1))).add(hinge);
      return vec3(bent.x,q.y,bent.y);
    }
    positionLocal.assign(transform(p,1));
    normalLocal.assign(transform(normalLocal,0));
    return setup.call(this,builder);
  };
}

export function paint(m,material){
  const mt=attribute('mt','vec4'), {uPaint,uOn}=material.userData;
  if(material.defines.DRIVEN) wheels(m,!!material.defines.ARTICULATED);
  const setup=m.setupDiffuseColor;
  m.setupDiffuseColor=function(builder){
    setup.call(this,builder);
    const tint=builder.object.instanceColor ? instanceColor : vec3(1);
    const shine=finish(this,material,builder.object.instanceColor ? instanceColor : null);
    const rgb=vec3(tint.xy.mod(2),tint.z).mul(uniform(uPaint.value));
    const body=attribute('color','vec3').mul(mix(vec3(1),rgb,mt.x));
    diffuseColor.rgb.assign(body);
    if(material.livery){
      const {medical,map}=material.livery;
      const x=p.x.sign().mul(p.z.sub(medical ? 1.04 : 0)).div(medical ? -4.55 : -4.5).add(.5);
      const coat=texture(map,vec2(x,p.y.div(medical ? 2.78 : 1.6))).rgb;
      diffuseColor.rgb.assign(mix(body,coat,step(.72,p.x.abs()).mul(mt.x)));
    }
    if(material.defines.TAXI){
      const door=step(-.9,p.z).mul(step(p.z,1.08)).mul(step(p.y,.93));
      diffuseColor.rgb.assign(mix(body,mix(vec3(...TAXI.body),vec3(...TAXI.doors),door),mt.x));
    }
    diffuseColor.rgb.assign(shine.color(diffuseColor.rgb));
    const says=builder.object.instanceColor?tint.x.div(2).add(.0005).floor():float(0);
    const kind=mt.w.mul(255).round(), lamp=kind.greaterThan(3.5).select(kind.sub(3),kind);
    const on=uniform(uOn.value);
    this.emissiveNode=shine.signal(vec3(1,.93,.8).mul(on.x).mul(lamp.equal(1).select(shine.lit,0))
      .add(vec3(1,.02,.012).mul(on.y.mul(.8).add(says.mod(2).mul(on.y.mul(-.4).add(1.7)))).mul(lamp.equal(2).select(shine.lit,0))),says);
  };
  if(material.busBody){
    const setupBus=m.setupDiffuseColor;
    m.setupDiffuseColor=function(builder){
      setupBus.call(this,builder);
      const glass=step(mt.y.sub(10/255).abs(),.003).mul(step(mt.x.add(mt.z).add(mt.w),.02));
      this.emissiveNode=this.emissiveNode.add(cabin(glass,-1));
    };
  }
}

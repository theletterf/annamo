/* The eye and the film of post.js for WebGPU: how bright the picture is on the whole sets the exposure, then the same tones. */
import {QuadMesh,NodeMaterial,RenderTarget,HalfFloatType,NearestFilter} from 'three/webgpu';
import {Fn,Loop,texture,uniform,vec2,vec3,vec4,float,mat3,max,exp,exp2,log2,mix,dot,sRGBTransferOETF} from 'three/tsl';

const lum=c=>c.dot(vec3(.2126,.7152,.0722));

// The numbers of post.js, row by row here where GLSL lists them column by column.
const agx=Fn(([color])=>{
  const A=mat3(.6274,.3293,.0433,.0691,.9195,.0113,.0164,.0880,.8956);
  const I=mat3(.856627153315983,.0951212405381588,.0482516061458583,.137318972929847,.761241990602591,.101439036467562,.11189821299995,.0767994186031903,.811302368396859);
  const c=log2(max(I.mul(A.mul(color)),vec3(1e-10))).add(12.47393).div(16.5).clamp(0,1).toVar();
  const x2=c.mul(c), x4=x2.mul(x2);
  return x4.mul(x2).mul(15.5).sub(x4.mul(c).mul(40.14)).add(x4.mul(31.96)).sub(x2.mul(c).mul(6.868)).add(x2.mul(.4298)).add(c.mul(.1191)).sub(.00232);
});
const agxOut=Fn(([color])=>{
  const O=mat3(1.1271005818144368,-.11060664309660323,-.016493938717834573,-.1413297634984383,1.157823702216272,-.016493938717834257,-.14132976349843826,-.11060664309660294,1.2519364065950405);
  const B=mat3(1.6605,-.5876,-.0728,-.1246,1.1329,-.0083,-.0182,-.1006,1.1187);
  return B.mul(max(O.mul(color),vec3(0)).pow(vec3(2.2))).clamp(0,1);
});

/** `source` is the texture node of the scene before tones, which the eye looks at. */
export function makeFilm(source){
  const target=()=>new RenderTarget(1,1,{type:HalfFloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter});
  let eyes=[target(),target()], seen=0, last=performance.now();
  const rate=uniform(1), dark=uniform(0);
  const before=texture(eyes[0].texture), now=texture(eyes[0].texture);
  const meter=new NodeMaterial();
  meter.depthTest=meter.depthWrite=false;
  meter.fragmentNode=Fn(()=>{
    const sum=float(0).toVar(), weight=float(0).toVar();
    Loop(16,12,({i,j})=>{
      const p=vec2(i,j).add(.5).div(vec2(16,12)), q=p.sub(vec2(.5,.58));
      const k=exp(dot(q,q).mul(-5));
      sum.addAssign(log2(lum(source.sample(p).level(0).rgb).clamp(.002,4)).mul(k));
      weight.addAssign(k);
    });
    // lifted at night, but never so far that night looks like day
    const key=dark.mul(dark).mul(-.195).add(.28), top=dark.oneMinus().mul(dark).mul(4).add(2.6);
    const want=key.div(exp2(sum.div(weight))).clamp(.7,top);
    const was=before.sample(vec2(.5)).r;
    return vec4(was.greaterThan(0).select(mix(was,want,rate),want),0,0,1);
  })();
  const quad=new QuadMesh(meter);

  return {
    /** A new street: the eye looks afresh. */
    cut(){ seen=0; },
    /** Looks at the picture just drawn; what it finds tells on the next one. */
    look(renderer,night){
      const t=performance.now(), dt=Math.min(.25,(t-last)/1000); last=t;
      rate.value=seen++<2 ? 1 : 1-Math.exp(-dt*1.6);
      dark.value=night;
      const was=renderer.getRenderTarget();
      before.value=eyes[0].texture;
      renderer.setRenderTarget(eyes[1]);
      quad.render(renderer);
      renderer.setRenderTarget(was);
      eyes.reverse();
      now.value=eyes[0].texture;
    },
    /** Light from the scene in, colors for the screen out. */
    tone(light){
      const exposure=now.sample(vec2(.5)).r;
      let c=agx(light.mul(exposure));
      c=max(c,vec3(0)).pow(vec3(1.3)).mul(1.1);
      const g=lum(c);
      c=agxOut(mix(vec3(g),c,1.11));
      return sRGBTransferOETF(c);
    }
  };
}

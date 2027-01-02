async function sample(r,target){
  if(r.isWebGLRenderer){
    const pixels=new Uint8Array(target.width*target.height*4);
    r.readRenderTargetPixels(target,0,0,target.width,target.height,pixels);
    return pixels;
  }
  await r.backend.device.queue.onSubmittedWorkDone();
  return new Uint8Array(await r.readRenderTargetPixelsAsync(target,0,0,target.width,target.height));
}

function visible(pixels){
  return pixels.some((channel,i)=>i%4!==3 && channel>8);
}

async function particles(r,T,make,amount,label){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.1,80);
  const effect=make(scene,true);
  const target=new T.WebGLRenderTarget(96,96);
  const rider={yaw:0,v:0}, shade=new T.Color(.6,.7,.8);
  r.setRenderTarget(target);
  effect.step(.02,amount,rider,camera,shade,0,96);
  r.render(scene,camera);
  const a=await sample(r,target);
  effect.step(.29,amount,rider,camera,shade,0,96);
  r.render(scene,camera);
  const b=await sample(r,target);
  r.setRenderTarget(null);
  target.dispose();
  if(!visible(a) || !visible(b)) throw Error(label+' did not draw');
  if(!a.some((v,i)=>v!==b[i])) throw Error(label+' did not animate');
}

async function ripples(r,T,wetGLSL,noiseGLSL){
  const shared={uWet:{value:1},uRain:{value:1},uTime:{value:1}};
  const m=new T.MeshStandardMaterial({roughness:1});
  m.onBeforeCompile=q=>{
    Object.assign(q.uniforms,shared);
    q.fragmentShader=noiseGLSL+wetGLSL+q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.5+.4*rings(vViewPosition.xy).x);');
  };
  const scene=new T.Scene(), eye=new T.PerspectiveCamera(60,1,.1,80);
  eye.position.z=3;
  scene.add(new T.Mesh(new T.PlaneGeometry(3,3),m));
  const target=new T.WebGLRenderTarget(32,32);
  r.setRenderTarget(target);
  r.render(scene,eye);
  const a=await sample(r,target);
  shared.uTime.value=1.3;
  r.render(scene,eye);
  const b=await sample(r,target);
  r.setRenderTarget(null);
  target.dispose();
  if(!visible(a) || !a.some((v,i)=>v!==b[i])) throw Error('Raindrop ripples did not animate');
}

export async function checkWeather(r,T){
  const {makeRain,wetGLSL,noiseGLSL}=await import('/src/sky/weather.js');
  const {makeSnowfall}=await import('/src/sky/snowfall.js');
  await particles(r,T,makeRain,1,'Rain');
  await particles(r,T,makeSnowfall,1,'Snow');
  await ripples(r,T,wetGLSL,noiseGLSL);
}

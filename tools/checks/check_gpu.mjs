// Compile a small scene and wait for native shader and pipeline validation.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
const server=await createServer({server:{port:0,host:'127.0.0.1'},logLevel:'error'});
await server.listen();
let browser;
const errors=[];
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const t=await browser.newPage({hasTouch:process.argv.includes('--mobile')});
 t.on('pageerror',e=>errors.push(e.message));
 t.on('console',m=>{
   if(m.type()==='error' || /THREE.TSL:|GPUValidationError|pipeline creation failed/.test(m.text())) errors.push(m.text().slice(0,800));
 });
 await t.route('**/preview.html',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}));
 await t.goto(server.resolvedUrls.local[0]+'preview.html');
 await t.evaluate(async()=>{
  const {nativeRenderer}=await import('/src/render/gpu.js'), {THREE:T}=await import('/src/shared/util.js');
  const r=await nativeRenderer(document.querySelector('canvas'));
  r.setSize(128,96);
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(60,1,.1,100);
  cam.position.z=5;
  const g=new T.PlaneGeometry(1,1);
  function put(attrs,m){
    const geometry=g.clone();
    for(const [name,n] of Object.entries(attrs))geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(4*n).fill(.5),n));
    const o=new T.Mesh(geometry,m);
    scene.add(o);return o;
  }
  const tex=new T.DataTexture(new Uint8Array(64).fill(125),4,4);tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  const night={value:.6};
  // A patched material, as the city writes them: GLSL put into the chunks of three.js.
  const own=new T.MeshStandardMaterial({map:tex});
  own.onBeforeCompile=q=>{
    q.uniforms.uNight=night;
    q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;');
    q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNight; varying float vGlow;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfor(int i=0;i<2;i++) totalEmissiveRadiance+=vGlow>.2 ? vec3(uNight) : vec3(0.);');
  };
  put({glow:1},own);
  const std=()=>new T.MeshStandardMaterial();
  const {sway}=await import('/src/sky/breeze.js');
  for(const part of ['stem','crown','palm']){
    const m=sway(std(),part), o=put({aHinge:4,aBend:4},m), many=new T.InstancedMesh(o.geometry,m,2);
    scene.remove(o); for(const i of [0,1]) many.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0)); scene.add(many);
  }
  const {makeStorm}=await import('/src/sky/storm.js');
  const storm=makeStorm(scene);
  storm.strike(new T.Vector3());storm.step(1,cam,96);
  const bolt=r.library.fromMaterial(storm.mesh.material);
  if(bolt.blending!==T.CustomBlending || bolt.blendDst!==T.OneFactor) throw Error('Lightning must add light');
  const {makeRain}=await import('/src/sky/weather.js');
  const rain=makeRain(scene,true); rain.mesh.visible=true;rain.mesh.geometry.instanceCount=1;
  scene.add(new T.HemisphereLight());
  cam.updateMatrixWorld();
  r.setRenderTarget(new T.WebGLRenderTarget(64,64,{type:T.HalfFloatType,samples:4})); r.render(scene,cam);
  r.setRenderTarget(null); r.render(scene,cam);
  const {gpuFrames}=await import('/src/render/graphics.js');
  const {begin,later,settled,oneColor}=await import('/src/shared/later.js');
  const rooms=later('/shopBehind.webp',oneColor(0,0,0),0,true);
  begin(r);
  await settled();
  if((r.hasFeature('texture-compression-bc') || r.hasFeature('texture-compression-etc2')) && !rooms.isCompressedTexture)
    throw Error('Expected packed room texture');
  own.map=rooms;
  own.needsUpdate=true;
  const queue=r.backend.device.queue;
  await new Promise((resolve,reject)=>{
    let count=0;
    const next=gpuFrames(queue,()=>{
      if(++count===6) return resolve();
      cam.position.x+=.1;
      r.render(scene,cam);
      next();
    },reject);
    next();
  });
  await queue.onSubmittedWorkDone();

  await checkAerial();
  async function checkAerial(){
    // Fly past the boundary where two already-drawn materials get their
    // full aerial photograph. Keep a second camera using the old bindings.
    r.backend.device.addEventListener('uncapturederror',e=>console.error(e.error.message));
    const {plain,bringPhoto,ride}=await import('/src/shared/later.js');
    const thumb=document.createElement('canvas');
    thumb.width=thumb.height=256;
    const ctx=thumb.getContext('2d');
    ctx.fillStyle='#ff00ff';ctx.fillRect(0,0,256,256);
    const old=plain(thumb), photo={value:old,materials:[]};
    old.colorSpace=T.SRGBColorSpace;old.anisotropy=4;
    const area=new T.Scene(), other=cam.clone();
    for(const x of [-.5,.5]){
      const m=new T.MeshBasicMaterial();photo.materials.push(m);
      m.onBeforeCompile=q=>{
        q.uniforms.uO=photo;
        q.fragmentShader='uniform sampler2D uO;\n'+q.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=texture2D(uO,vec2(.5)).rgb;');
      };
      const mesh=new T.Mesh(g,m);
      mesh.position.x=x;area.add(mesh);
    }
    cam.position.x=other.position.x=0;
    const target=new T.WebGLRenderTarget(64,64);
    r.setRenderTarget(target);
    const draw=async eye=>{
      r.render(area,eye);
      return r.readRenderTargetPixelsAsync(target,28,32,1,1);
    };
    const first=await draw(cam);
    await draw(other);
    ride(r);
    const {ortho}=await (await fetch('/world/city.json')).json();
    const piece=ortho.rects.findIndex((_,i)=>!(ortho.bare??[]).includes(i) && i>=2*ortho.nx);
    bringPhoto(photo,`/world/ortho-${piece%ortho.nx}_${Math.floor(piece/ortho.nx)}.webp`,0,true);
    await settled();
    if(photo.value===old) throw Error('Photo did not load');
    for(const eye of [cam,other]){
      const after=await draw(eye);
      if(first[0]<200 || first[2]<200 || first[1]>20 || after.slice(0,3).every((v,i)=>v===first[i]))
        throw Error('Aerial photograph did not replace thumbnail: '+first+' -> '+after);
    }
    r.setRenderTarget(null);
    target.dispose();
  }

 });
 await t.waitForTimeout(500);
 if(errors.length) throw Error(errors.join('\n'));
 console.log('WebGPU material checks passed');
} finally {await browser?.close();await server.close()}

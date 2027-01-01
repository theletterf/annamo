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
  const tex=new T.DataTexture(new Uint8Array(64).fill(125),4,4);tex.needsUpdate=true;
  const arr=new T.DataArrayTexture(new Uint8Array(128).fill(130),4,4,2);arr.needsUpdate=true;
  const night={value:.6};
  const {bringDisplays,hasHomes,roomPhotos}=await import('/src/buildings/displays.js');
  bringDisplays(true);
  if(!hasHomes()) throw Error('No interior sheets');
  const std=()=>new T.MeshStandardMaterial();
  const wall=std();wall.fronts={s:{n:2,col:arr,mat:arr},layout:{store:1,plain:2},night,kinds:[0,1],roomPhotos};
  wall.lamps={tex,wall:true,TILE:400,lampLevel:night,wet:{uWet:night}};
  put({fl:4,fuv:2,by:1},wall);
  const m=std();m.map=tex;m.signLight={night,cityHour:night,letters:true};put({glow:1,hours:1},m);
  const plate=std();plate.map=tex;plate.plate={night};put({cell:4},plate);
  for(const kind of ['dog','bird','lead']){const m=std();m.creature=kind;m.wag=night;put({aRig:4,iD:4,iA:3,iB:3,iS:1},m);}
  const {sway}=await import('/src/sky/breeze.js');
  for(const part of ['stem','crown','palm']){
    const m=sway(std(),part), o=put({aHinge:4,aBend:4},m), many=new T.InstancedMesh(o.geometry,m,2);
    scene.remove(o); for(const i of [0,1]) many.setMatrixAt(i,new T.Matrix4().makeTranslation(i,0,0)); scene.add(many);
  }
  const tram=std();tram.tramSection={section:0,logo:tex};put({pane:1},tram);
  const r1=new T.MeshPhysicalMaterial(); r1.userData={uPaint:{value:new T.Color()},uOn:{value:new T.Vector2()}};r1.busBody=true;r1.defines.DRIVEN=1;put({color:3,spin:4,lock:2,axle:3,mt:4},r1);
  const {dressSea,U}=await import('/src/nature/water.js');
  U.uRip.value=U.uShore.value=tex;
  for(const fan of [true,false]) put({},dressSea(std(),{},true,fan));
  const {makeStorm}=await import('/src/sky/storm.js');
  const storm=makeStorm(scene);
  storm.strike(new T.Vector3());storm.step(1,cam,96);
  const bolt=r.library.fromMaterial(storm.mesh.material);
  if(bolt.blending!==T.CustomBlending || bolt.blendDst!==T.OneFactor) throw Error('Lightning must add light');
  const {makeRain}=await import('/src/sky/weather.js');
  const rain=makeRain(scene,true); rain.mesh.visible=true;rain.mesh.geometry.instanceCount=1;
  scene.add(new T.HemisphereLight());
  r.carve(r,{},tex,256);
  const post=r.finish(r,scene,cam,true);
  post.resize?.(.7);await post.warm();post.draw();
  await r.backend.device.queue.onSubmittedWorkDone();

 });
 await t.waitForTimeout(500);
 if(errors.length) throw Error(errors.join('\n'));
 console.log('WebGPU material checks passed');
} finally {await browser?.close();await server.close()}

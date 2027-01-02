export async function checkQuality(renderer, T) {
  const { StreetProbe }=await import('/src/render/gpuProbe.js');
  const { makePost }=await import('/src/render/post.js');
  const { behind }=await import('/src/render/behind.js');
  behind.mirrors=false;
  const scene=new T.Scene();
  scene.background=new T.Color(.12,.22,.35);
  const camera=new T.PerspectiveCamera(60,4/3,.2,600);
  camera.position.set(0,2,5);
  camera.lookAt(0,0,-1);
  const lamp=new T.Mesh(new T.BoxGeometry(1,2,1),new T.MeshBasicMaterial({color:0xffddaa}));
  lamp.position.set(1,1,-2);
  scene.add(lamp);
  const surface=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({roughness:.28,metalness:.4,transparent:true,opacity:.35}));
  surface.rotation.x=-Math.PI/2;
  scene.add(surface);
  const probe=new StreetProbe(renderer,scene,true);
  probe.prime(0,2,0);
  for(const _ of probe.capture(0,2,0)) { /* draw the six initial faces */ }
  probe.refresh();
  for(let i=0;i<18;i++) probe.step(11,2,0);
  if(probe.side!==0 || probe.left!==40) throw Error('A refreshed reflection did not finish in six scheduled faces');
  const calls=renderer.info.render.calls;
  probe.step(11,2,0);
  if(renderer.info.render.calls-calls!==6) throw Error('A blend frame must update one cube level');
  if(probe.left!==39) throw Error('The reflection blend did not advance');
  const wet={uWet:{value:1},uTime:{value:0}};
  const sky={dir:new T.Vector3(0,1,0),air:new T.Color(.2,.25,.3)};
  const post=makePost(renderer,scene,camera,true,sky,wet);
  const rider={x:0,y:0,z:0,yaw:0};
  for(let frame=0;frame<4;frame++){
    wet.uTime.value=frame/60;
    camera.rotation.y=frame===3 ? .5 : frame*.01;
    post.draw(rider,1/60,.8);
  }
  await renderer.backend.device.queue.onSubmittedWorkDone();

  const lighter=makePost(renderer,scene,camera,false,sky,wet);
  const device=renderer.backend.device;
  device.pushErrorScope('validation');
  lighter.draw(rider,1/60,.8);
  const error=await device.popErrorScope();
  if(error) throw Error(`The Lighter picture failed: ${error.message}`);
}

export async function checkFarCountry(r,T,cam,g){
  // The distant photograph may be late or absent. Render the terrain
  // material with the stand-in still bound, as it is at startup in Rome.
  const far=await import('/src/buildings/far.js');
  const {land}=await import('/src/shared/land.js');
  const {loadImages}=await import('/src/shared/util.js');
  await loadImages();
  land.load({x0:0,z0:0,nx:2,nz:2,d:[0,0,0,0]});
  const city={
    rect:[2,2,4,4], ortho:{x0:2,z0:2,cell:2,nx:1,nz:1,rects:[[2,2,4,4]],bare:[0]},
    beyond:{x0:-1,z0:-1,n:2,m:2,s:2,d:[0,0,0,0]}, tiles:[]
  };
  far.buildFar(new T.Scene(),city,true,{x:0,z:0});
  const scene=new T.Scene(), eye=cam.clone(), target=new T.WebGLRenderTarget(32,32);
  eye.position.x=0;
  scene.add(new T.Mesh(g,far.soilAt(0,0)),new T.HemisphereLight(0xffffff,0xffffff,3));
  const device=r.backend.device;
  device.pushErrorScope('validation');
  r.setRenderTarget(target);
  r.render(scene,eye);
  const error=await device.popErrorScope();
  if(error) throw Error(error.message);
  const [red,green,blue]=await r.readRenderTargetPixelsAsync(target,16,16,1,1);
  r.setRenderTarget(null);
  target.dispose();
  if(!(green>red && red>blue)) throw Error(`The far terrain stand-in did not draw: ${red}, ${green}, ${blue}`);
}

export async function checkAerial(r,T,cam,g){
  // Fly past the boundary where two already-drawn materials get their
  // full aerial photograph. Keep a second camera using the old bindings.
  r.backend.device.addEventListener('uncapturederror',e=>console.error(e.error.message));
  const {plain,bringPhoto,ride,settled}=await import('/src/shared/later.js');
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

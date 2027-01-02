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

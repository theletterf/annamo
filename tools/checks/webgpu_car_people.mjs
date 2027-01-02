function occupants(T, distance=3, y=.35) {
  const people=new T.Scene();
  const shape=new T.PlaneGeometry(1,1);
  const material=new T.ShaderMaterial({
    vertexShader:'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`void main(){ gl_FragColor=vec4(1.,.04,.02,${(1+5*distance).toFixed(4)}/255.); }`
  });
  const face=new T.Mesh(shape,material);
  face.position.y=y;
  people.add(face);
  return people;
}

function windshield(T,carPeople) {
  const geometry=new T.PlaneGeometry(4,4);
  const material=new T.MeshStandardMaterial({roughness:1});
  material.onBeforeCompile=q=>{
    q.uniforms.uPeople=carPeople;
    q.fragmentShader='uniform sampler2D uPeople;\n'+q.fragmentShader.replace('#include <opaque_fragment>', `
      vec4 person=textureSize(uPeople,0).x>1 ? texelFetch(uPeople,ivec2(gl_FragCoord.xy),0) : vec4(0.);
      if(abs(person.a*255.-16.)<.6) outgoingLight=person.rgb;
      #include <opaque_fragment>
    `);
  };
  return new T.Mesh(geometry,material);
}

export async function checkCarPeople(r,T){
  const {drawCarPeople,carPeople}=await import('/src/render/carPeople.js');
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.1,80);
  scene.add(windshield(T,carPeople));
  camera.position.z=3;
  const target=new T.WebGLRenderTarget(32,32);
  r.setRenderTarget(target);
  async function pixel(y){
    if(!r.isWebGLRenderer) return r.readRenderTargetPixelsAsync(target,16,y,1,1);
    const rgba=new Uint8Array(4);
    r.readRenderTargetPixels(target,16,31-y,1,1,rgba);
    return rgba;
  }
  r.render(scene,camera);
  if((await pixel(13))[0]>5) throw Error('Empty car showed an occupant');
  scene.carPeople=occupants(T);
  drawCarPeople(r,scene,camera);
  r.render(scene,camera);
  if((await pixel(13))[0]<180 || (await pixel(24))[0]>5) throw Error('Car occupant missing or vertically flipped');
  scene.carPeople.visible=false;
  drawCarPeople(r,scene,camera);
  r.render(scene,camera);
  if((await pixel(13))[0]>5) throw Error('An absent occupant stayed in the glass');
  r.setRenderTarget(null);
  target.dispose();
}


function pane(T,material,glass) {
  const shape=new T.PlaneGeometry(.8,.6).translate(glass ? -.4 : .4,1.1,0);
  const bytes=[0,glass ? 10 : 120,0,0];
  shape.setAttribute('mt',new T.Uint8BufferAttribute([...bytes,...bytes,...bytes,...bytes],4,true));
  shape.setAttribute('cab',new T.Uint8BufferAttribute([112,128,64,200,112,128,64,200,112,128,64,200,112,128,64,200],4));
  shape.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(1),3));
  shape.setAttribute('axle',new T.Float32BufferAttribute(new Float32Array(12),3));
  shape.setAttribute('spin',new T.InstancedBufferAttribute(new Float32Array([1,0,1,0]),4));
  shape.setAttribute('lock',new T.InstancedBufferAttribute(new Float32Array([1,0]),2));
  const mesh=new T.InstancedMesh(shape,material,1);
  mesh.setMatrixAt(0,new T.Matrix4());
  return mesh;
}

export async function checkCarAppearance(r,T){
  const {drawCarPeople}=await import('/src/render/carPeople.js');
  const {carPaint}=await import('/src/traffic/fleet.js');
  const {dusk}=await import('/src/traffic/carSeats.js');
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.1,80);
  const material=carPaint({rolling:true});
  camera.position.set(0,1.1,3);
  scene.add(pane(T,material,true),pane(T,material,false));
  scene.carPeople=occupants(T,camera.position.length(),1.1);
  const target=new T.WebGLRenderTarget(32,32);
  r.setRenderTarget(target);
  const pixel=async (x,light)=>{
    dusk.value=light;
    drawCarPeople(r,scene,camera);
    r.render(scene,camera);
    if(!r.isWebGLRenderer) return (await r.readRenderTargetPixelsAsync(target,x,16,1,1))[0];
    const rgba=new Uint8Array(4);
    r.readRenderTargetPixels(target,x,15,1,1,rgba);
    return rgba[0];
  };
  const day=await pixel(13,0), night=await pixel(13,1), door=await pixel(19,1);
  r.setRenderTarget(null);
  target.dispose();
  if(day<10 || night<day*2 || door>8) throw Error(`Car glass day, night and door pixels: ${day}, ${night}, ${door}`);
}

function occupants(T) {
  const people=new T.Scene();
  const shape=new T.PlaneGeometry(1,1);
  const material=new T.ShaderMaterial({
    vertexShader:'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'void main(){ gl_FragColor=vec4(1.,.04,.02,16./255.); }'
  });
  const face=new T.Mesh(shape,material);
  face.position.y=.35;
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

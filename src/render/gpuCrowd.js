/* `?webgpu=1&cull=card`: the things that stand in many copies (trees, benches, lamps and the like) are gathered from all the
   squares of the city into one batch for each shape and material, and the graphics card picks the copies in view. The squares'
   own meshes are still chosen by distance as ever, and still throw the shadows; the main view just no longer draws them.
   All batches lie in one set of buffers, so that two passes on the card serve them all. */
import {InstancedMesh,BufferGeometry,Frustum,Matrix4,Vector4,StorageBufferAttribute,StorageInstancedBufferAttribute,IndirectStorageBufferAttribute,BundleGroup} from 'three/webgpu';
import {Fn,If,Loop,instanceIndex,storage,uniform,uniformArray,atomicAdd,atomicStore,vec4,float,uint,max} from 'three/tsl';

/** Layers: the squares' own meshes (shadows and mirrors only), and the gathered ones (main view only). */
export const OWN=2, GATHERED=3;
const COPIES=98304, SHAPES=768, WORDS=5;

// Copies carry their place and their color. A shape with anything else per copy cannot be gathered.
const fits=m=>m.isInstancedMesh && !m.geometry.isInstancedBufferGeometry && m.material.visible && !m.material.transparent
  && !Object.values(m.geometry.attributes).some(a=>a.isInstancedBufferAttribute);

export function makeCrowd(renderer,scene,cam){
  // Each batch draws from its own stretch of the buffers, which needs the indirect call to say where it begins.
  if(!renderer.backend.device.features.has('indirect-first-instance')) return null;
  const pools=new Map(), planes=Array.from({length:6},()=>new Vector4()), uPlanes=uniformArray(planes,'vec4');
  const frustum=new Frustum(), view=new Matrix4(), stats={pools:0,copies:0,meshes:0};
  let end=0;
  // Before the first picture: a split shadow copies its camera then.
  scene.traverse(o=>{ if(o.isDirectionalLight && o.shadow) o.shadow.camera.layers.enable(OWN); });
  // The card decides what shows, so the calls themselves never change: they are written down once and replayed.
  const calm=new BundleGroup();
  calm.matrixAutoUpdate=false;
  scene.add(calm);

  const attribute=(Type,size,n=COPIES)=>new Type(new Float32Array(n*size),size);
  const from=attribute(StorageBufferAttribute,16), tint=attribute(StorageBufferAttribute,4);
  const to=attribute(StorageInstancedBufferAttribute,16), tinted=attribute(StorageInstancedBufferAttribute,4);
  const owner=new StorageBufferAttribute(new Uint32Array(COPIES),1); // which batch a copy belongs to, plus one
  const shapes=attribute(StorageBufferAttribute,4,SHAPES*2); // per batch: the ball round its shape; how far it sways, where it begins
  const calls=new IndirectStorageBufferAttribute(new Uint32Array(SHAPES*WORDS),1);

  const counters=storage(calls,'uint',SHAPES*WORDS).toAtomic(), filled=uniform(0,'uint'), batches=uniform(0,'uint');
  const reset=Fn(()=>{
    If(instanceIndex.lessThan(batches),()=>{ atomicStore(counters.element(instanceIndex.mul(WORDS).add(1)),uint(0)); });
  })().compute(SHAPES);
  const source=storage(from,'mat4',COPIES).toReadOnly(), seen=storage(to,'mat4',COPIES);
  const colorIn=storage(tint,'vec4',COPIES).toReadOnly(), colorOut=storage(tinted,'vec4',COPIES);
  const whose=storage(owner,'uint',COPIES).toReadOnly(), about=storage(shapes,'vec4',SHAPES*2).toReadOnly();
  const pick=Fn(()=>{
    If(instanceIndex.lessThan(filled),()=>{
      const mine=whose.element(instanceIndex);
      If(mine.greaterThan(0),()=>{
        const batch=mine.sub(1), ball=about.element(batch.mul(2)), more=about.element(batch.mul(2).add(1));
        const M=source.element(instanceIndex);
        const center=M.mul(vec4(ball.xyz,1)).xyz;
        const size=max(M.element(0).xyz.length(),max(M.element(1).xyz.length(),M.element(2).xyz.length()));
        const reach=size.mul(ball.w).add(more.x);
        const out=float(0).toVar();
        Loop(6,({i})=>{
          const p=uPlanes.element(i);
          out.assign(max(out,p.xyz.dot(center).add(p.w).add(reach).negate()));
        });
        If(out.lessThanEqual(0),()=>{
          const at=uint(more.y).add(atomicAdd(counters.element(batch.mul(WORDS).add(1)),uint(1))).toVar();
          seen.element(at).assign(M);
          colorOut.element(at).assign(colorIn.element(instanceIndex));
        });
      });
    });
  })().compute(COPIES);

  function batch(key,mesh,need){
    const room=Math.ceil(need*1.5/16)*16, index=pools.size;
    if(index>=SHAPES || end+room>COPIES) return null;
    const shape=mesh.geometry, geometry=new BufferGeometry().setIndex(shape.index);
    for(const name in shape.attributes) geometry.setAttribute(name,shape.attributes[name]);
    geometry.groups=shape.groups;
    shape.boundingSphere ?? shape.computeBoundingSphere();
    geometry.boundingSphere=shape.boundingSphere.clone();
    const ball=shape.boundingSphere, at=end;
    const call=index*WORDS, indexed=!!shape.index;
    calls.array.fill(0,call,call+WORDS);
    calls.array[call]=indexed ? shape.index.count : shape.attributes.position.count;
    calls.array[call+(indexed ? 4 : 3)]=at;
    calls.needsUpdate=true;
    geometry.setIndirect(calls,call*4);
    shapes.array.set([ball.center.x,ball.center.y,ball.center.z,ball.radius, mesh.material.sway ? 3 : 1,at,0,0],index*8);
    shapes.needsUpdate=true;

    const drawn=new InstancedMesh(geometry,mesh.material,0);
    drawn.instanceMatrix=to;
    if(mesh.instanceColor) drawn.instanceColor=tinted;
    drawn.frustumCulled=false;
    drawn.receiveShadow=mesh.receiveShadow;
    drawn.matrixAutoUpdate=false;
    drawn.layers.set(GATHERED);
    drawn.count=room;
    calm.add(drawn);
    calm.needsUpdate=true;

    end+=room;
    const made={drawn,geometry,index,at,room,n:0,stamp:''};
    pools.set(key,made);
    batches.value=pools.size;
    filled.value=end;
    return made;
  }

  /** Starts the buffers over, when a batch has outgrown its stretch or they are full. */
  function clear(){
    for(const p of pools.values()){
      calm.remove(p.drawn);
      // The shape's own attributes stay: the squares still use them.
      for(const name of Object.keys(p.geometry.attributes)) p.geometry.deleteAttribute(name);
      p.geometry.setIndex(null);
      p.geometry.indirect=null;
    }
    pools.clear();
    calm.needsUpdate=true;
    owner.array.fill(0);
    owner.needsUpdate=true;
    end=0;
    batches.value=filled.value=0;
  }

  const m4=new Matrix4(), world=new Matrix4();
  function fill(p,meshes){
    let n=p.at;
    for(const mesh of meshes) for(let i=0;i<mesh.count;i++,n++){
      mesh.getMatrixAt(i,m4);
      world.multiplyMatrices(mesh.matrixWorld,m4).toArray(from.array,n*16);
      const c=mesh.instanceColor?.array;
      tint.array[n*4]=c ? c[i*3] : 1; tint.array[n*4+1]=c ? c[i*3+1] : 1; tint.array[n*4+2]=c ? c[i*3+2] : 1;
    }
    p.n=n-p.at;
    owner.array.fill(p.index+1,p.at,n);
    owner.array.fill(0,n,p.at+p.room);
    from.addUpdateRange(p.at*16,p.room*16);
    tint.addUpdateRange(p.at*4,p.room*4);
    from.needsUpdate=tint.needsUpdate=owner.needsUpdate=true;
  }

  /** What stands on the squares' shelves and shows at its distance, sorted by shape and material. */
  function gather(){
    const found=new Map();
    for(const group of scene.children) for(const shelf of group.children){
      if(!shelf.all || !group.visible) continue;
      for(const mesh of shelf.all){
        if(!mesh.visible || !fits(mesh)) continue;
        const key=mesh.geometry.id+' '+mesh.material.id+(mesh.instanceColor ? ' c' : '');
        let list=found.get(key);
        if(!list) found.set(key,list=[]);
        list.push(mesh);
      }
    }
    for(const list of found.values()){
      list.need=0; list.stamp='';
      for(const m of list){ list.need+=m.count; list.stamp+=m.id+','; }
    }
    return found;
  }

  function place(found){
    for(const [key,list] of found){
      let p=pools.get(key);
      if(p && list.need>p.room) return false;
      p??=batch(key,list[0],list.need);
      if(!p) return false;
    }
    return true;
  }

  function update(){
    cam.layers.enable(GATHERED);
    const found=gather();
    if(!place(found)){ clear(); place(found); }
    stats.copies=stats.meshes=0;
    for(const [key,list] of found){
      const p=pools.get(key);
      // What found no room is drawn by its squares, as without the card's help.
      for(const m of list) m.layers.set(p ? OWN : 0);
      if(!p) continue;
      if(p.stamp!==list.stamp){ fill(p,list); p.stamp=list.stamp; }
      stats.copies+=list.need; stats.meshes+=list.length;
    }
    for(const [key,p] of pools) if(!found.has(key) && p.n){ fill(p,[]); p.stamp=''; }
    stats.pools=pools.size;
    cam.updateMatrixWorld();
    view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view,cam.coordinateSystem);
    frustum.planes.forEach((q,i)=>planes[i].set(q.normal.x,q.normal.y,q.normal.z,q.constant));
    if(pools.size) renderer.compute([reset,pick]);
  }
  return {update,stats};
}

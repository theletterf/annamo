/* WebGPU takes no more than eight buffers of numbers for a shape, and a car alone has nine. Shapes with many get them woven into two for the
   graphics chip: one for the corners, one for the copies. The game goes on writing to its own, and a change there is copied over. */
import {BufferGeometry,InterleavedBuffer,InstancedInterleavedBuffer,InterleavedBufferAttribute} from 'three/webgpu';

// The place and the colour of each copy take up two more.
const MANY=6;
const woven=new WeakMap();

function copy(array,stride,{a,at}){
  const n=a.itemSize;
  for(let i=0,from=0,to=at;i<a.count;i++,to+=stride) for(let k=0;k<n;k++) array[to+k]=a.array[from++];
}
function weave(list,instanced){
  let stride=0;
  const parts=list.map(([name,a])=>{ const part={name,a,at:stride,seen:a.version}; stride+=a.itemSize; return part; });
  const array=new Float32Array(stride*Math.max(...list.map(([,a])=>a.count)));
  for(const p of parts) copy(array,stride,p);
  const buffer=instanced ? new InstancedInterleavedBuffer(array,stride,list[0][1].meshPerAttribute) : new InterleavedBuffer(array,stride);
  // three.js asks for the version before it sends anything.
  Object.defineProperty(buffer,'version',{get(){
    for(const p of parts) if(p.seen!==p.a.version){ p.seen=p.a.version; copy(array,stride,p); }
    return parts.reduce((sum,p)=>sum+p.seen,0);
  },set(){}});
  return parts.map(p=>[p.name,new InterleavedBufferAttribute(buffer,p.a.itemSize,p.at,p.a.normalized)]);
}
function look(geometry){
  const all=Object.entries(geometry.attributes), plain=all.filter(([,a])=>a.array instanceof Float32Array && !a.isInterleavedBufferAttribute);
  const groups=[plain.filter(([,a])=>!a.isInstancedBufferAttribute),plain.filter(([,a])=>a.isInstancedBufferAttribute)];
  const out={of:all.map(([,a])=>a),twin:{}};
  let left=all.length;
  for(const [i,list] of groups.entries()) if(left>MANY && list.length>1){ Object.assign(out.twin,Object.fromEntries(weave(list,i===1))); left-=list.length-1; }
  return out;
}
/** From now on three.js gets the woven numbers of shapes with many. */
export function weaveShapes(){
  BufferGeometry.prototype.getAttribute=function(name){
    const own=this.attributes, names=Object.keys(own);
    if(names.length<=MANY) return own[name];
    let known=woven.get(this);
    if(!known || known.of.length!==names.length || names.some((n,i)=>own[n]!==known.of[i])) woven.set(this,known=look(this));
    return known.twin[name] ?? own[name];
  };
}

import { drawLights, drawTracks } from './roadFields.js';
import { land } from '../shared/land.js';
import { preparePavement } from './pavement.js';
import { ahead } from './ahead.js';

self.onmessage=({data})=>{
  if(data.rings){
    land.rings=data.rings;
    return;
  }
  land.take(data.ground);
  const result=preparePavement(data.ox,data.oz,data.raised);
  if(typeof OffscreenCanvas!=='undefined' && typeof Path2D!=='undefined') {
    const canvas=size=>new OffscreenCanvas(size,size);
    const edges=data.edges.map(([a,b,one,w,n,points,lanes])=>{
      let x=0,z=0;
      const path=points.map((v,i)=>(i%2 ? z+=v : x+=v)*.1);
      return [a,b,one,w,n,path,lanes.map(v=>v*.1)];
    });
    const lamps=data.lamps.map(([x,z,a,k])=>[x*.1,z*.1,a,k]);
    result.tracks=drawTracks(canvas,data.high ? 1024 : 512,edges);
    result.lights=drawLights(canvas,lamps.concat(data.border));
  }
  const {mask}=result;
  self.postMessage({...result,id:data.id,mask:mask.slice()},Object.values(result).filter(x=>x!==mask).map(x=>x.buffer));
  try { for(const extra of ahead(data)) self.postMessage({id:data.id,extra}); }
  catch(e) { console.warn('worked out on the page instead: '+e.message); }
};

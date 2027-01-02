import { Transit, point } from './transit.js';

export function pose(path,d) {
  const [x,z]=point(path,d),[a,b]=point(path,d-3),[u,v]=point(path,d+3);
  return [x,z,Math.atan2(a-u,b-v)];
}

// Build shared track strips once. Only nearby 200 m cells enter the scene.
export function tramNetwork(data) {
  const timetable=new Transit(data), cells=new Map(), seen=new Set(), stops=[];
  for(const [op,line,id,offsets,names] of data.patterns) {
    const path=timetable.path(id);
    offsets.forEach((d,i)=>{
      const [x,z,yaw]=pose(path,d);
      const old=stops.find(stop=>stop.name===names[i] && Math.hypot(x-stop.x,z-stop.z)<65);
      if(old) old.lines.add(line);
      else stops.push({x,z,yaw,name:names[i],lines:new Set([line])});
    });
    for(let i=1;i<path.length;i++) {
      const [x,z]=path[i-1],[u,v]=path[i],l=Math.hypot(u-x,v-z);
      if(l<.05) continue;
      const key=[Math.round(x+u),Math.round(z+v),Math.round(l*2)].join();
      if(seen.has(key)) continue;
      seen.add(key);
      const cx=200*Math.floor(x/200)+100,cz=200*Math.floor(z/200)+100;
      const k=cx+','+cz;
      if(!cells.has(k)) cells.set(k,{x:cx,z:cz,segments:[]});
      cells.get(k).segments.push([x,z,u,v,l]);
    }
  }
  return {timetable,cells:[...cells.values()],stops};
}
/** Do the trams pass below the roads above them here? `below` is true where no line of the city runs over a viaduct, or a list of such places, [x, z, radius]. */
export const beneath=(x,z,places)=>places===true || !!places?.some(([u,v,r])=>Math.hypot(x-u,z-v)<r);

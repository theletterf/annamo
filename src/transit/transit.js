import {CLOCK} from '#city/facts';
import {rail} from '../subway/lines.js';
import { listAt } from '../shared/lists.js';

const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:CLOCK.timeZone,
  year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function local(now) {
  const [y,m,d,h,mi,s]=clock.format(now*1000).match(/\d+/g).map(Number);
  return [Date.UTC(y,m-1,d),now-(h*3600+mi*60+s+now%1)];
}
// The snapshot holds one weekday (1), one Saturday (2) and one Sunday (4).
// Public holidays run the Sunday service.
const holidays=new Set(CLOCK.holidays);
export function dayKind(ms) {
  const d=new Date(ms), weekday=d.getUTCDay();
  if(weekday===0 || holidays.has(d.getUTCMonth()+1+'-'+d.getUTCDate())) return 4;
  return weekday===6 ? 2 : 1;
}

export function point(points,d) {
  let a=0,b=points.length-1;
  while(b-a>1) {
    const i=(a+b)>>1;
    if(points[i][2]<d) a=i; else b=i;
  }
  const [x,z,s]=points[a],[u,v,t]=points[b];
  const f=Math.min(1,Math.max(0,(d-s)/(t-s||1)));
  return [x+(u-x)*f,z+(v-z)*f];
}

// Use the city's real clock, including yesterday's trips after midnight.
// The rider's light slider is independent of transit time.
export class Transit {
  constructor(data) {
    const {paths,trips,...rest}=data;
    // A big city has hundreds of thousands of corners and departures, too many for a list each: they stay packed,
    // and only the paths of vehicles close by are unpacked.
    this.data=rest;
    this.packed=paths.map(p=>Float32Array.from(rail(p).flat()));
    this.unpacked=new Map();
    this.trips=Int32Array.from(trips.flat());
    // Trips are sorted by departure. A refresh needs only those that overlap now.
    this.duration=data.times.reduce((m,t)=>Math.max(m,t.at(-1)),0);
    this.runs=[];
    this.checked=-Infinity;
  }
  /** One path as points [x, z, metres so far]. */
  path(index) {
    let points=this.unpacked.get(index);
    if(!points) {
      points=[];
      const p=this.packed[index];
      for(let i=0;i<p.length;i+=3) points.push([p[i],p[i+1],p[i+2]]);
      this.unpacked.set(index,points);
    }
    return points;
  }
  /** All of them, for the few lines of the trams. */
  get paths() { return this.packed.map((_,i)=>this.path(i)); }
  /** Where a path is after d metres: point() without unpacking it. */
  place(index,d) {
    const p=this.packed[index];
    let a=0,b=p.length/3-1;
    while(b-a>1) {
      const i=(a+b)>>1;
      if(p[i*3+2]<d) a=i; else b=i;
    }
    a*=3; b*=3;
    const f=Math.min(1,Math.max(0,(d-p[a+2])/(p[b+2]-p[a+2]||1)));
    return [p[a]+(p[b]-p[a])*f,p[a+1]+(p[b+1]-p[a+1])*f];
  }
  refresh(now) {
    this.unpacked.clear(); // whoever still drives along one keeps it
    const {trips}=this, {times,patterns}=this.data, count=trips.length/4;
    const [day,midnight]=local(now);
    this.runs=[];
    for(const offset of [0,-1]) {
      const kind=dayKind(day+offset*86400000), start=midnight+offset*86400;
      let lo=0,hi=count;
      while(lo<hi) {
        const mid=(lo+hi)>>1;
        if(trips[mid*4+1]<now-start-this.duration) lo=mid+1;
        else hi=mid;
      }
      for(let i=lo;i<count;i++) {
        const days=trips[i*4], begin=trips[i*4+1], pattern=trips[i*4+2], timing=trips[i*4+3];
        if(begin+start>now+35) break;
        if(!(days&kind) || begin+start+times[timing].at(-1)<now) continue;
        const [op,number,index,dist,names]=patterns[pattern];
        this.runs.push({id:day/86400000+offset+'/'+i,pattern,op,number,to:names?.at(-1)??'',path:index,dist,
          time:times[timing].map(v=>start+begin+v)});
      }
    }
    this.checked=now;
  }
  /** When the next vehicles are timed at stops: refs are [pattern, stop] pairs. Sorted, soonest first. */
  arrivals(now,refs,horizon=1800) {
    const {trips}=this, {times}=this.data;
    if(!this.byPattern) {
      this.byPattern=new Map();
      for(let i=0;i<trips.length;i+=4) listAt(this.byPattern,trips[i+2]).push(i);
    }
    const [day,midnight]=local(now), found=[];
    for(const offset of [1,0,-1]) {
      const kind=dayKind(day+offset*86400000), start=midnight+offset*86400;
      for(const [pattern,stop] of refs) for(const i of this.byPattern.get(pattern)??[]) {
        const days=trips[i], begin=trips[i+1], timing=trips[i+3];
        const at=start+begin+times[timing][stop];
        // `before` is when it is timed at the stop before this one.
        if(days&kind && at>=now && at<=now+horizon) found.push({pattern,stop,at,before:stop ? start+begin+times[timing][stop-1] : null});
      }
    }
    return found.sort((a,b)=>a.at-b.at);
  }
  nearby(now,x,z,radius) {
    if(now-this.checked>15 || now<this.checked) this.refresh(now);
    const result=[];
    for(const r of this.runs) {
      const {time,dist}=r;
      if(now<time[0] || now>=time.at(-1)) continue;
      let j=1;
      while(time[j]<=now) j++;
      const span=time[j]-time[j-1], dwell=Math.min(7,span*.16);
      const speed=(dist[j]-dist[j-1])/(span-dwell);
      const s=dist[j-1]+Math.max(0,now-time[j-1]-dwell)*speed;
      const [a,b]=this.place(r.path,s);
      if((x-a)**2+(z-b)**2<radius**2) result.push({...r,points:this.path(r.path),s,speed:now<time[j-1]+dwell ? 0 : speed});
    }
    return result;
  }
}

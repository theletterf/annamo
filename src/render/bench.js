import {BENCH,CITY,START} from '#city/facts';
import {graphicsURL} from './graphics.js';
import {breakdown,lapReport,lapsOf,makeWatch,turnsReport,worstStretch,LAP,LAPS,LAPS_TIME} from './benchWhy.js';
/* A repeatable minute on one street (BENCH in the city's facts.js), for any phone or computer: open the game with ?bench.
   Same streets, traffic, light and picture size on every run, so two results can be set side by side. */
export function routeFor(mode) {
  return mode==='start' ? {...START, speed:0, seconds:BENCH.seconds} : BENCH;
}
export const ROUTE=routeFor(new URLSearchParams(globalThis.location?.search).get('bench'));
const $=s=>document.querySelector(s);

/** Chance and the bus clock are fixed before anything is built. */
export function steady() {
  let seed=126;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const start=performance.now();
  Date.now=()=>1798016622000+Math.floor(performance.now()-start);
}

/** Turns frame intervals (ms) and whether streets were being built in each into the numbers worth telling. */
export function summary(frames,busy=[]) {
  const n=frames.length;
  if(!n) return null;
  const sorted=[...frames].sort((a,b)=>a-b), total=frames.reduce((a,b)=>a+b,0);
  const at=q=>sorted[Math.min(n-1,Math.ceil(n*q)-1)];
  const worst=sorted.slice(-Math.max(1,Math.round(n*.01)));
  const slow=frames.map((v,i)=>v>50?i:-1).filter(i=>i>=0);
  return {seconds:total/1000, fps:n*1000/total,
    low:1000*worst.length/worst.reduce((a,b)=>a+b,0),
    p50:at(.5), p95:at(.95), worst:sorted[n-1],
    stutters:slow.length, building:slow.filter(i=>busy[i]).length};
}

export function verdict({fps,low}) {
  if(fps>=55 && low>=30) return 'Smooth, with room to spare.';
  if(fps>=40) return low>=20 ? 'Good to ride.' : 'Good to ride, with some hitches.';
  if(fps>=24) return 'Rideable, but not smooth.';
  return 'Too slow for this picture setting.';
}

// Sample the renderer counters without retaining any scene objects.
// These estimates exclude driver allocations and the browser compositor.
export function gpuMemory(memory) {
  const snapshot=()=>({bytes:memory.total, textures:memory.textures, programs:memory.programs});
  const start=snapshot();
  let peak=start.bytes;
  return {
    sample(){ peak=Math.max(peak,memory.total); },
    result(){ return {start, end:snapshot(), peak:Math.max(peak,memory.total)}; }
  };
}

function memoryLines(stats) {
  if(!stats) return [];
  const {start,end,peak}=stats, mib=n=>Math.round(n/1048576);
  return [
    `WebGPU resources tracked by three.js (MiB): ${mib(start.bytes)} start, ${mib(peak)} peak, ${mib(end.bytes)} end`,
    `Textures: ${start.textures} → ${end.textures}, shader programs: ${start.programs} → ${end.programs}`
  ];
}

export function report(r,about) {
  const v=n=>n.toFixed(n<100?1:0);
  return [`${CITY} speed test (${about.version})`,
    ...(about.stationary ? ['Stationary at the starting point'] : []),
    `${v(r.fps)} FPS on average, ${v(r.low)} in the slowest 1%`,
    `Frame time: ${v(r.p50)} ms typical, ${v(r.p95)} ms at 95%, ${v(r.worst)} ms worst`,
    `Stutters over 50 ms: ${r.stutters}, of which ${r.building} while streets were loading`,
    ...(about.freezes === undefined ? [] : [
      `Foreground freezes of at least two seconds: ${about.freezes}${about.freezes ? `, longest ${v(about.longestFreeze)} ms` : ''}`
    ]),
    `Picture: ${about.quality}, ${about.width} x ${about.height}${about.edges ? ', smooth edges' : ''}${about.rain ? ', in the rain' : ''}`,
    ...(about.paced ? ['The browser gives 30 pictures a second at most here, as in low power mode'] : []),
    `Graphics: ${about.gpu}`, ...(about.card ? [about.card] : []),
    `JavaScript heap: ${about.memory}`,...memoryLines(about.resources),
    `Ready to ride after ${v(about.ready/1000)} s`,...(about.arrived ? [`Every picture there after ${v(about.arrived/1000)} s`] : []),...(about.why ?? [])].join('\n');
}

export function makeBench(game,about) {
  const card=$('#bench'), text=$('#benchText'), frames=[], busy=[], rows=[], lapped=[], watch=makeWatch(game,about.why);
  let time=0, skip=30, done=false, from=null, lap=null, lapTime=0; // from: where on the route the laps start, in seconds
  const why=about.why;
  const order=lapsOf(why,watch.webgl);
  const usesTurns=watch.webgl && (why==='hidden' || why==='reflections');
  let freezes=0, longestFreeze=0, visibilityChanged=false;
  const visibility=()=>{ visibilityChanged=true; };
  document.addEventListener('visibilitychange',visibility);
  const gpu=game.renderer.isWebGPURenderer, gl=gpu ? null : game.renderer.getContext(), info=gl?.getExtension('WEBGL_debug_renderer_info');
  const resources=gpu ? gpuMemory(game.renderer.info.memory) : null;
  function finish() {
    done=true;
    document.removeEventListener('visibilitychange',visibility);
    const r=summary(frames,busy);
    const all={...about, stationary:ROUTE.speed===0, why:[...breakdown(rows),...(from!==null ? (usesTurns ? turnsReport(lapped,why) : lapReport(lapped,watch.webgl)) : [])], gpu:gpu ? 'WebGPU'+(game.renderer.crowd ? ', trees and furniture culled on the card' : '') : gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      freezes,longestFreeze,
      width:game.renderer.domElement.width, height:game.renderer.domElement.height,
      memory:performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576)+' MB' : 'not reported'};
    if(resources) all.resources=resources.result();
    window.__bench={...r,...all};
    $('#benchVerdict').textContent=verdict(r);
    text.textContent=report(r,all);
    card.hidden=false;
    game.mode='menu';
    $('#menu').hidden=true;
    $('#benchCopy').focus({preventScroll:true});
  }
  $('#benchCopy').onclick=async e=>{
    const b=e.currentTarget;
    try {
      if(navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({text:text.textContent});
      await navigator.clipboard.writeText(text.textContent);
      b.textContent='Copied';
    } catch(err) {
      if(err.name==='AbortError') return;
      getSelection().selectAllChildren(text);
      b.textContent='Press copy on your keyboard';
    }
  };
  const again=(q,rain=about.rain)=>{ const u=new URL(location); if(q) u.searchParams.set('q',q); if(rain) u.searchParams.set('rain',''); else u.searchParams.delete('rain'); location.assign(u); };
  $('#benchRain').textContent=about.rain ? 'Test it dry' : 'Test it in the rain';
  $('#benchRain').onclick=()=>again(null,!about.rain);
  $('#benchAgain').onclick=()=>again();
  const other=about.quality==='Full' ? 'low' : 'high';
  $('#benchOther').textContent=other==='low' ? 'Test with less detail' : 'Test with full detail';
  $('#benchOther').onclick=()=>again(other);
  $('#benchRide').onclick=()=>{ location.assign(graphicsURL(new URL(location.pathname,location.href),gpu)); };
  return {
    watch,
    get done() { return done; },
    /** One frame: the interval before it, and whether a street was being built. */
    sample(ms,working) {
      if(done) return;
      if(document.hidden) return;
      if(visibilityChanged) { visibilityChanged=false; return; }
      if(ms>=2000) {
        freezes++;
        longestFreeze=Math.max(longestFreeze,ms);
      }
      resources?.sample();
      // What the ride does not wait for would disturb the count while it comes in.
      if(!about.arrived) return;
      // The first frames still compile shaders and upload the starting streets.
      if(skip>0) { skip--; return; }
      // Coming back to a hidden page is no stutter.
      const row=ms<2000 && watch.took(ms);
      if(from!==null) {
        if(row && lap.counts) lapped.push({...row,lap:lap.i});
        if(ms<2000) lapTime+=ms;
        lap=watch.lap(lapTime,from);
        if(!lap) finish();
        return;
      }
      if(ms<2000) { frames.push(ms); busy.push(working); time+=ms; }
      if(row) rows.push(row);
      if(time<ROUTE.seconds*1000) return;
      if(why) { from=worstStretch(rows,LAP); lap=watch.lap(0,from); } else finish();
    },
    place(me,tiles) {
      const d=(lap ? lap.second : Math.min(time/1000,ROUTE.seconds))*ROUTE.speed;
      Object.assign(me,{yaw:ROUTE.yaw,v:ROUTE.speed,x:ROUTE.x+d*Math.sin(ROUTE.yaw),z:ROUTE.z-d*Math.cos(ROUTE.yaw)});
      me.y=me.gy=tiles.height(me.x,me.z);
      me.roll=d/.218;
      me.foot=0;
    },
    get second() { return time/1000; },
    get left() { return Math.max(0,Math.ceil(ROUTE.seconds-time/1000+(why ? LAPS_TIME*order.length/LAPS.length-lapTime/1000 : 0))); }
  };
}

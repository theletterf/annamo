/* Why a frame of the speed test takes long. Every frame notes how long the game's own work took and what was drawn in it.
   With ?bench&why, short laps follow on the slowest stretch, each with one thing left out: what makes a lap faster is what costs. */
const mean=l=>l.length ? l.reduce((a,b)=>a+b,0)/l.length : 0;
const at=(l,q)=>{ const s=[...l].sort((a,b)=>a-b); return s[Math.min(s.length-1,Math.ceil(s.length*q)-1)] ?? 0; };
const pct=(l,f)=>l.length ? Math.round(100*l.filter(f).length/l.length)+'%' : 'none';
const ms=n=>n.toFixed(1);

/** From here on a frame is slow: it missed at least one refresh of the screen, or nearly. */
export const slowFrom=rows=>at(rows.map(r=>r.ms),.5)*1.35;

/** rows: one a frame, {ms, script, logic, streets, draw, shadow, mirror, second}. Times in ms; the last two say what was drawn anew. */
export function breakdown(rows) {
  if(!rows.length) return [];
  const limit=slowFrom(rows), slow=r=>r.ms>limit, of=k=>rows.map(r=>r[k]);
  // The graphics card works behind, so a heavy frame may only hold up the one after it.
  const behind=(k,n)=>pct(rows.filter((r,i)=>i>=n && rows[i-n][k]),slow);
  const tens=[];
  for(const r of rows) (tens[Math.floor(r.second/10)]??=[]).push(r);
  return [`Slow frames (over ${ms(limit)} ms): ${pct(rows,slow)}. In each 10 s: ${Array.from(tens,t=>pct(t ?? [],slow)).join(', ')}`,
    `Script a frame: ${ms(at(of('script'),.5))} ms typical, ${ms(at(of('script'),.95))} ms at 95%; ${ms(mean(rows.filter(slow).map(r=>r.script)))} ms in slow frames, ${ms(mean(rows.filter(r=>!slow(r)).map(r=>r.script)))} ms in others`,
    `Script on average: game ${ms(mean(of('logic')))} ms, streets ${ms(mean(of('streets')))} ms, drawing ${ms(mean(of('draw')))} ms`,
    ...(rows.every(r=>r.shadow) ? [] : [`Slow when shadows are drawn: ${behind('shadow',0)}, one frame later ${behind('shadow',1)}, two later ${behind('shadow',2)}`]), // drawn in every frame they single out none
    `Slow when reflections are drawn: ${behind('mirror',0)}, one frame later ${behind('mirror',1)}`];
}

/** Where to start the laps: the stretch with most slow frames in the last part of the ride, whose streets are still standing. */
export function worstStretch(rows,seconds,back=25) {
  if(!rows.length) return 0;
  const limit=slowFrom(rows), end=rows.at(-1).second, first=Math.max(0,end-back), last=Math.max(first,end-seconds);
  let best=last, most=-1;
  for(let s=last;s>=first;s-=.5) {
    const n=rows.filter(r=>r.second>=s && r.second<s+seconds && r.ms>limit).length;
    if(n>most) { most=n; best=s; }
  }
  return best;
}

/** What is left out, the smallest things first. A lap with everything on comes before and after each: the phone can keep its
    pace from the lap before, fast or slow, and then a cut seems to help that does not. */
export const CUTS=[
  ['few','A fifth fewer dots'],['shadow','Shadows not renewed'],['mirror','Reflections not renewed'],['logic','Traffic and people stand still'],
  ['copies','No trees, people, cars or furniture'],['dots','A quarter of the dots'],['card','Nothing sent to the graphics card']];
const WEBGPU_CUTS=CUTS.filter(([k])=>['few','mirror','logic','dots'].includes(k));
const lapsFor=cuts=>['all',...cuts.flatMap(([k])=>[k,'all'])];
export const LAPS=lapsFor(CUTS);
const WEBGPU_LAPS=lapsFor(WEBGPU_CUTS);
const SHARE={few:.9,dots:.5}; // of the width and of the height
export const LAP=5;
const SETTLE=.8; // seconds; the first moments after a switch are not counted
export const LAPS_TIME=LAPS.length*(LAP+SETTLE);
/** ?bench&why=hidden: by turns with and without the things that houses hide, see behind.js. */
export const HIDDEN=['all','every','all','every','all','every','all','every','all'];
/** ?bench&why=reflections: the same for what is left out of the reflections alone. */
export const MIRRORS=HIDDEN.map(k=>k==='every' ? 'mirrors' : k);
export const lapsOf=(why,webgl=true)=>!webgl ? WEBGPU_LAPS : why==='hidden' ? HIDDEN : why==='reflections' ? MIRRORS : LAPS;

/** rows: frames with the number of their lap. */
export function lapReport(rows,webgl=true) {
  const laps=lapsFor(webgl ? CUTS : WEBGPU_CUTS).map((_,i)=>rows.filter(r=>r.lap===i).map(r=>r.ms)), fps=i=>laps[i].length ? ms(1000/mean(laps[i])) : '0';
  return [`Laps of ${LAP} s with one thing left out, and with everything on before and after:`,
    ...(webgl ? CUTS : WEBGPU_CUTS).map(([,name],i)=>`- ${name}: ${fps(2*i+1)} FPS, ${ms(at(laps[2*i+1],.95))} ms at 95% (before ${fps(2*i)}, after ${fps(2*i+2)})`)];
}

/** Laps by turns: each one, and then all of a kind together. Frames that renew a reflection also stand alone: they are few, and an average hides them. */
export function turnsReport(rows,why='hidden') {
  const order=lapsOf(why), left=k=>k==='all', of=f=>rows.filter(r=>f(order[r.lap])), slow=slowFrom(rows);
  const line=l=>`${l.length ? ms(1000/mean(l.map(r=>r.ms))) : '0'} FPS, ${ms(at(l.map(r=>r.ms),.95))} ms at 95%, script for drawing ${ms(mean(l.map(r=>r.draw)))} ms`;
  const laps=f=>order.flatMap((k,i)=>f(k) ? [ms(1000/(mean(rows.filter(r=>r.lap===i).map(r=>r.ms)) || Infinity))] : []).join(', ');
  const mirror=f=>{ const l=of(f).filter(r=>r.mirror); return `${l.length} frames, ${ms(at(l.map(r=>r.ms),.5))} ms typical, ${ms(mean(l.map(r=>r.ms)))} ms on average, ${pct(l,r=>r.ms>slow)} slow`; };
  const every=k=>!left(k), out=why==='reflections' ? 'What houses hide is left out of reflections' : 'What houses hide is left out', whole=why==='reflections' ? 'Reflections drawn whole, as before' : 'Everything drawn, as before';
  return [`Laps of ${LAP} s by turns:`,
    `- ${out}: ${line(of(left))} (laps ${laps(left)})`,
    `- ${whole}: ${line(of(every))} (laps ${laps(every)})`,
    `Frames that renew a reflection: ${mirror(left)} with it left out; ${mirror(every)} as before`];
}

/** Watches the frames of a game that draws with WebGL or WebGPU. */
export function makeWatch(game,laps=false) {
  const R=game.renderer, probe=game.sky.probe, webgl=!R.isWebGPURenderer;
  const order=lapsOf(laps,webgl);
  let now=null, last=null, part='', since=0, off='all';
  const close=t=>{ if(part) now[part]+=t-since; since=t; };
  const one=probe.one, step=probe.step;
  let inProbe=false;
  probe.one=function(i) { if(now) now.mirror=true; inProbe=true; try { return one.call(this,i); } finally { inProbe=false; } };
  probe.step=function(...a) { if(off!=='mirror') return step.apply(this,a); };
  if(webgl) {
    const map=R.shadowMap, shadows=map.render;
    map.render=function(lights,...rest) {
      if(off==='shadow' && !inProbe) return;
      if(now && !inProbe && lights.length && (map.autoUpdate || map.needsUpdate)) now.shadow=true;
      return shadows.call(this,lights,...rest);
    };
  }
  if(webgl && laps) {
    const direct=R.renderBufferDirect;
    R.renderBufferDirect=function(cam,scene,geo,mat,o,group) { if(off!=='copies' || !(o.isInstancedMesh || geo.isInstancedBufferGeometry)) return direct.call(this,cam,scene,geo,mat,o,group); };
    const gl=R.getContext();
    for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements']) { const real=gl[n]; gl[n]=function(...a) { if(off!=='card') real.apply(gl,a); }; }
  }
  const choose=k=>{ if(k===off) return; const was=SHARE[off]; off=k; if(game.behind) { game.behind.on=k!=='every'; game.behind.mirrors=k!=='mirrors'; } if(was!==SHARE[k]) game.fit(); };
  return {
    webgl,
    get dots() { return SHARE[off] ?? 1; },
    get still() { return off==='logic'; },
    /** A frame begins; the one before is complete. */
    begin(second) { last=now; now={ms:0,script:0,logic:0,streets:0,draw:0,shadow:!webgl,mirror:false,second}; part=''; since=performance.now(); },
    at(name) { if(!now) return; close(performance.now()); part=name; },
    end() { if(!now) return; close(performance.now()); part=''; now.script=now.logic+now.streets+now.draw; },
    /** What the frame before did, now that one knows how long it took. */
    took(ms) { return last && {...last,ms}; },
    choose,
    /** Laps from `start` (seconds along the route) on: where to be and what to leave out after `time` ms. */
    lap(time,start) {
      const each=LAP+SETTLE, t=time/1000, i=Math.floor(t/each);
      if(i>=order.length) { choose('all'); return null; }
      choose(order[i]);
      return {i,counts:t-i*each>SETTLE,second:start+t-i*each-SETTLE};
    }
  };
}

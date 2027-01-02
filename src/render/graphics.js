export function rendererChoice(query, saved) {
  if (query.has('webgpu')) return query.get('webgpu') === '0' ? 'webgl' : 'webgpu';
  return saved === 'webgl' || saved === 'webgpu' ? saved : 'auto';
}

export function wantsWebGPU(choice, touch) {
  return choice === 'webgpu' || choice === 'auto' && !touch;
}

// Keep explicit links and recovery independent of the device default.
export function graphicsURL(href,native){
  const u=new URL(href);
  u.searchParams.set('webgpu', native ? '1' : '0');
  return u;
}

// The original canvas cannot acquire WebGL after getting a GPU context.
// A replacement navigation also drops the failed device and its resources.
export function guardDevice(renderer,reload){
  let pending=false;
  const fail=(reason,source)=>{
    if(pending) return;
    pending=true;
    reload(reason,source);
  };
  renderer.onDeviceLost=info=>fail(info,'Device lost');
  renderer.backend.device.addEventListener('uncapturederror',event=>fail(event.error,'GPU error'));
  return fail;
}

// Animation callbacks run outside boot's promise. A thrown render error
// otherwise leaves the last frame on screen without scheduling another.
export function guardFrame(tick,fail){
  return now=>{
    try { tick(now); }
    catch(error){ fail(error,'Frame exception'); }
  };
}

// Four samples of HDR colour and depth alone cost 48 bytes per pixel,
// before the resolved images, history and reflections. Budget for 1440p.
export function gpuRatio(w,h,ratio,limit){
  return Math.min(ratio,Math.sqrt(2560*1440/(w*h)),limit/Math.max(w,h));
}

// A killed tab cannot report device loss. Ordinary reloads fire pagehide.
// Keep this note local to the tab, including while the city is loading.
export function tryWebGPU(page){
  const key='annamo-webgpu-open';
  const mark=active=>{
    try {
      if(active) page.sessionStorage.setItem(key,'1');
      else page.sessionStorage.removeItem(key);
    } catch { /* Storage may be disabled. */ }
  };
  try {
    if(page.sessionStorage.getItem(key)){
      mark(false);
      page.history.replaceState(page.history.state,'',graphicsURL(page.location.href,false));
      return false;
    }
  } catch { /* Storage may be disabled. */ }
  mark(true);
  page.addEventListener('pagehide',()=>mark(false));
  page.addEventListener('pageshow',e=>{ if(e.persisted) mark(true); });
  return true;
}

// Let the CPU prepare one picture while the GPU finishes the previous
// one. Beyond that, wait before asking the browser for another frame.
export function gpuFrames(queue,schedule,fail){
  let pending=0, waiting=false, stopped=false;
  const stop=error=>{
    if(stopped) return;
    stopped=true;
    fail(error,'Queue failure');
  };
  function done(){
    pending--;
    if(waiting && !stopped){
      waiting=false;
      schedule();
    }
  }
  return ()=>{
    if(stopped || waiting) return;
    try {
      queue.onSubmittedWorkDone().then(done,stop);
      if(++pending===2) waiting=true;
      else schedule();
    } catch(error){ stop(error); }
  };
}

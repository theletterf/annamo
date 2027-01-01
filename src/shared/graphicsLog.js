// The last minute stays in this tab. Only a failure leaves a log across
// visits. No log or coordinates are sent to the server by this module.
const LIVE='annamo-graphics-live', LAST='annamo-graphics-log', NOTICE='annamo-graphics-notice';
function read(page,storage,key){
  try { return JSON.parse(page[storage].getItem(key)); } catch { return null; }
}
function write(page,storage,key,value){
  try {
    if(value) page[storage].setItem(key,JSON.stringify(value));
    else page[storage].removeItem(key);
  } catch { /* The console and download still work without storage. */ }
}

function failure(source,error){
  return {
    source, type:error?.name || error?.constructor?.name,
    reason:error?.reason, message:String(error?.message ?? error).slice(0,2000),
    stack:String(error?.stack ?? '').slice(0,6000)
  };
}

export function graphicsLog(page,version,show){
  const session='sessionStorage', local='localStorage';
  const notice=read(page,session,NOTICE), interrupted=read(page,session,LIVE);
  write(page,session,NOTICE,null);
  write(page,session,LIVE,null);
  let current, timer, sample;
  function publish(log,announce){
    write(page,local,LAST,log);
    console.warn('Annamo graphics log',JSON.stringify(log));
    show(log,announce);
  }
  if(interrupted && Array.isArray(interrupted.samples)){
    publish({...interrupted,failure:{source:'Interrupted tab',message:'No final error was recorded. Cause unknown.'}},true);
  } else {
    const saved=notice || read(page,local,LAST);
    if(saved) show(saved,!!notice);
  }
  function record(){
    if(!current) return;
    try {
      current.samples.push({ms:Math.round(page.performance.now()),...sample()});
      if(current.samples.length>13) current.samples.shift();
      write(page,session,LIVE,current);
    } catch { /* A renderer can disappear while being inspected. */ }
  }
  function stop(){
    page.clearInterval(timer);
    write(page,session,LIVE,null);
  }
  function start(){
    if(!current) return;
    record();
    timer=page.setInterval(record,5000);
  }
  page.addEventListener('pagehide',stop);
  page.addEventListener('pageshow',e=>{ if(e.persisted) start(); });
  return {
    begin(renderer,snapshot){
      stop();
      current={version,renderer,started:new Date().toISOString(),browser:page.navigator.userAgent,samples:[]};
      sample=snapshot;
      start();
    },
    fail(source,error,reloading=false){
      if(!current) return;
      record();
      const log={...current,failure:failure(source,error)};
      current=null;
      stop();
      if(reloading) write(page,session,NOTICE,log);
      publish(log,true);
    }
  };
}

export function graphicsSample(renderer,game,quality,hour){
  const canvas=renderer?.domElement, memory=renderer?.info?.memory;
  return {
    mode:game?.mode ?? 'loading',quality,hour,
    width:canvas?.width,height:canvas?.height,
    x:Math.round(game?.me?.x ?? 0),z:Math.round(game?.me?.z ?? 0),
    tiles:game?.tiles?.at?.size,renderCalls:renderer?.info?.render?.calls,
    textures:memory?.textures,geometries:memory?.geometries,programs:memory?.programs,
    trackedBytes:memory?.total,textureBytes:memory?.texturesSize,
    heapBytes:globalThis.performance?.memory?.usedJSHeapSize
  };
}

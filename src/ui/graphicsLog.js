/** Available in Picture after the notice is dismissed, even on a later visit. */
export function showGraphicsLog(log,announce){
  const save=()=>{
    const file=new Blob([JSON.stringify(log,null,2)],{type:'application/json'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(file);
    link.download='annamo-graphics.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  const button=document.querySelector('#graphicsLog');
  button.hidden=false;
  button.onclick=save;
  if(!announce) return;
  const notice=document.querySelector('#graphicsNotice');
  notice.querySelector('span').textContent=log.renderer+' · '+log.failure.source;
  notice.querySelector('button').onclick=save;
  notice.querySelector('button:last-child').onclick=()=>{ notice.hidden=true; };
  notice.hidden=false;
}

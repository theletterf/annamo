// The ride that speed_check.mjs and fps_check.mjs measure: the street of ?bench on a phone's settings, stepped by hand. Every run
// shows the same pictures, because chance and the clock are fixed and the streets are finished between two frames.
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {preview} from 'vite';
import {ROOT} from '../city.mjs';

export const value=n=>process.argv.slice(2).find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3);
export const QUERY='?bench&still&fix&q=mobile', PHONE={hasTouch:true,viewport:{width:393,height:695}};
const PATIENCE=300e3;

/** Serves a built game from its folder. */
export async function serve(dir) {
  if(!existsSync(join(dir,'index.html'))) throw Error(`There is no built game in ${dir}: npm run build`);
  const server=await preview({root:ROOT,configFile:false,logLevel:'warn',build:{outDir:dir},preview:{port:0,host:'127.0.0.1'}});
  return {dir,url:server.resolvedUrls.local[0],runs:[]};
}

/** Opens the game and waits until one can ride. Radio and the like stay out. `wrong` gathers what the page throws. */
export async function start(page,url) {
  const home=new URL(url).origin, wrong=[];
  page.on('pageerror',e=>wrong.push(String(e.stack||e).slice(0,600)));
  await page.route(u=>u.origin!==home && u.protocol.startsWith('http'),r=>r.abort());
  await page.goto(url+QUERY,{waitUntil:'domcontentloaded',timeout:60e3});
  await page.waitForFunction(()=>window.__game && !document.querySelector('#go').disabled,null,{timeout:PATIENCE,polling:100})
    .catch(()=>{ throw Error(['The game does not start.',...wrong].join('\n')); });
  return wrong;
}

/** Runs in the page: presses Start and leaves window.__ride. Its frame(measure) moves on by `step` ms and returns what
    `measure` makes of drawing that frame; `streets` adds up the time spent on building the streets in between. */
export async function prepare(step) {
  const g=window.__game, t=g.tiles, rest=()=>new Promise(r=>setTimeout(r,0));
  await g.settled(); await rest();
  let seed=126, now=performance.now(), lead;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const began=now, date=Date.now(); Date.now=()=>date+Math.floor(now-began);
  const build=t.step, standing=()=>t.wanted(g.me.x,g.me.z).every(([,i,j])=>t.at.get(i+','+j)?.ready);
  t.step=(x,z,ms,l)=>{ lead=l; return false; };
  const ride=window.__ride={streets:0,async frame(measure) {
    const seen=await measure(()=>g.frame(now+=step));
    for(;;) {
      const a=performance.now(), worked=build.call(t,g.me.x,g.me.z,30,lead); if(worked) ride.streets+=performance.now()-a;
      if(!worked && standing()) return seen;
      await rest();
    }
  }};
  document.querySelector('#go').click(); g.mode='ride';
  for(let i=0;i<20;i++) await ride.frame(draw=>draw()); // the first frames still set things up
  ride.streets=0;
}

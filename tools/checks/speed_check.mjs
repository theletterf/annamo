// Compares the speed of built games: the same street as ?bench, on a phone's settings, stepped by hand in a browser without a graphics card.
//   npm run check:speed                                       the game in dist/, or CITY's, by itself
//   npm run check:speed -- --base=/path/to/main/dist          beside another build
//   npm run check:speed -- --base=... --out=speed.md          and the table in a file; --runs=2 for a quick look
// Nothing is drawn: only the game's own work is timed, and what it asks of the graphics card is counted. The counts are nearly the
// same in every run. Times depend on the machine, so both builds take turns and only a clear difference is called one.
// It informs and never judges: a slower game does not make it fail. See "Speed check" in docs/engine.md.
import {existsSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {extname,join,resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {openBrowser} from './browser.mjs';
import {chosen,load,outDir,ROOT} from '../city.mjs';
import {PHONE,prepare,serve,start,value} from './ride_along.mjs';
import {table} from './speed_table.mjs';

/** Runs in the page before the game: no draw reaches the graphics card, but each is counted. */
function count() {
  const n=window.__drawn={draws:0,triangles:0}, G=WebGL2RenderingContext.prototype;
  const note=(mode,vertices,copies)=>{ n.draws++; if(mode===4) n.triangles+=vertices/3*copies; }; // 4: TRIANGLES
  G.drawElements=(m,c)=>note(m,c,1); G.drawArrays=(m,_,c)=>note(m,c,1); G.drawRangeElements=(m,_,__,c)=>note(m,c,1);
  G.drawElementsInstanced=(m,c,_,__,k)=>note(m,c,k); G.drawArraysInstanced=(m,_,c,k)=>note(m,c,k);
  addEventListener('DOMContentLoaded',()=>{
    const go=document.querySelector('#go');
    new MutationObserver(()=>{ if(!go.disabled) window.__ready??=performance.now(); }).observe(go,{attributes:true});
  });
}

/** Rides along in the page and notes each frame. */
async function along() {
  const g=window.__game, R=g.renderer, drawn=window.__drawn, out={script:[],draws:[],triangles:[]}, shaders=R.info.programs.length;
  for(let i=0;i<600 && g.mode==='ride';i++) await window.__ride.frame(draw=>{
    drawn.draws=drawn.triangles=0;
    const a=performance.now(); draw(); out.script.push(performance.now()-a);
    out.draws.push(drawn.draws); out.triangles.push(drawn.triangles);
  });
  return {...out,streets:window.__ride.streets,shaders,late:R.info.programs.length-shaders};
}

const at=(l,q)=>[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.ceil(l.length*q)-1)], mean=l=>l.reduce((a,b)=>a+b,0)/l.length;
const sizes=new Map();
/** What a file weighs on its way: text goes packed. */
function weight(file) {
  if(!sizes.has(file)) sizes.set(file,!existsSync(file) || statSync(file).isDirectory() ? 0
    : /\.(html|js|css|json|svg)$/.test(extname(file)) ? gzipSync(readFileSync(file)).length : statSync(file).size);
  return sizes.get(file);
}

async function run(browser,{dir,url},warming=false) {
  const context=await browser.newContext(PHONE), page=await context.newPage(), home=new URL(url).origin, files=new Set();
  try {
    page.on('requestfinished',r=>{ if(r.url().startsWith(home)) files.add(decodeURIComponent(new URL(r.url()).pathname)); });
    await page.addInitScript(count);
    const wrong=await start(page,url);
    const ready=await page.evaluate(()=>window.__ready);
    if(warming) return;
    await page.evaluate(()=>window.__game.settled());
    const loaded=[...files].reduce((n,f)=>n+weight(join(dir,f.endsWith('/') ? f+'index.html' : f)),0)/1e6;
    await page.evaluate(prepare,50);
    const r=await page.evaluate(along);
    if(wrong.length) throw Error(wrong.join('\n'));
    return {frame:at(r.script,.5),slow:at(r.script,.95),streets:r.streets/1000,ready:ready/1000,
      draws:mean(r.draws),triangles:mean(r.triangles)/1000,peak:at(r.triangles,.95)/1000,shaders:r.shaders,late:r.late,loaded};
  } finally { await context.close(); }
}

const city=chosen(), {facts}=await load(city), base=value('base');
const here=await serve(join(ROOT,outDir(city))), there=base && await serve(resolve(base)), browser=await openBrowser();
let failed=false;
try {
  await run(browser,here,true); // the first start of all is slower, whichever build has it
  for(let i=0;i<+(value('runs') ?? 4);i++) for(const side of there ? i%2 ? [here,there] : [there,here] : [here]) {
    const began=Date.now(); side.runs.push(await run(browser,side));
    console.log(`${side===here ? 'this build' : 'base'}, run ${i+1} (${((Date.now()-began)/1000).toFixed(0)} s): ${JSON.stringify(side.runs.at(-1),(_,v)=>typeof v==='number' ? +v.toFixed(2) : v)}`);
  }
  const text=table(facts.CITY,here.runs,there?.runs);
  console.log('\n'+text); if(value('out')) writeFileSync(value('out'),text+'\n');
} catch(e) { failed=true; console.error(e.message); }
await browser.close().catch(()=>{});
process.exit(failed ? 1 : 0);

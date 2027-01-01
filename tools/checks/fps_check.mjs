// Compares the frames per second of two built games on a machine with a graphics card. Needs Google Chrome, or CHROMIUM=/path/to/another.
//   npm run check:fps                                       the game in dist/, or CITY's, by itself
//   npm run check:fps -- --base=/path/to/main/dist          beside another build
//   npm run check:fps -- --base=... --out=fps.md            and the table in a file; --rounds=1 for a quick look
// Each frame is drawn to its end before the next one begins. Both builds are open at once and take turns every 5 frames, as the
// machines on GitHub are shared and get slower and faster by themselves: only the two columns can be compared, not two reports.
// Like speed_check.mjs it informs and never judges. See "Speed check" in docs/engine.md.
import {writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import {chosen,load,outDir,ROOT} from '../city.mjs';
import {PHONE,prepare,serve,start,value} from './ride_along.mjs';
import {fpsTable,typical} from './speed_table.mjs';

const TURNS=60, TURN=5, STEP=100; // 300 frames, 100 ms of the ride apart
const ROUNDS=+(value('rounds') ?? 2), TRIES=3; // who goes first changes every round

/** Chrome once never answered when asked to close on GitHub's Macs, and a finished test was lost. So nobody waits for it longer than this. */
const closing=thing=>Promise.race([thing.close().catch(()=>{}),new Promise(ok=>setTimeout(ok,10e3))]);

/** The graphics card that the browser draws with. Without one there is nothing to measure. */
async function card(browser) {
  const page=await browser.newPage();
  const name=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2'), info=gl?.getExtension('WEBGL_debug_renderer_info');
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'none';
  });
  await page.close();
  if(/none|SwiftShader|llvmpipe|software/i.test(name) && !process.argv.includes('--software')) throw Error('No graphics card here: '+name);
  return name;
}

/** Rides `frames` frames in the page and times each: until it is drawn, and how long the graphics card worked on it. */
async function turn(frames) {
  const gl=window.__game.renderer.getContext(), timer=gl.getExtension('EXT_disjoint_timer_query_webgl2'), dot=new Uint8Array(4), out=[];
  const rest=()=>new Promise(r=>setTimeout(r,0));
  for(let i=0;i<frames;i++) out.push(await window.__ride.frame(async draw=>{
    const q=timer && gl.createQuery(), a=performance.now();
    if(q) gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
    draw();
    if(q) gl.endQuery(timer.TIME_ELAPSED_EXT);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dot); // waits until all is drawn
    const frame=performance.now()-a;
    if(!q) return {frame};
    for(let n=0;n<500 && !gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);n++) await rest();
    const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6; gl.deleteQuery(q);
    return {frame,card:ms};
  }));
  return out;
}

/** All builds along the whole way, by turns. */
async function round(browser,sides,r) {
  const contexts=[], began=Date.now();
  const open=async side=>{
    const context=await browser.newContext({...PHONE,deviceScaleFactor:3}); contexts.push(context);
    const page=await context.newPage(), wrong=await start(page,side.url);
    await page.evaluate(prepare,STEP); if(wrong.length) throw Error(wrong.join('\n'));
    return {page,wrong,frames:[]};
  };
  try {
    const opened=await Promise.all(sides.map(open)), pages=new Map(sides.map((side,i)=>[side,opened[i]]));
    console.log(`  open after ${((Date.now()-began)/1000).toFixed(0)} s`);
    for(const side of sides) await pages.get(side).page.evaluate(turn,1); // what starting left to draw is out of the way
    for(let t=0;t<TURNS;t++) for(const side of (t+r)%2 ? sides.toReversed() : sides) {
      const p=pages.get(side); p.frames.push(...await p.page.evaluate(turn,TURN));
      if(p.wrong.length) throw Error(p.wrong.join('\n'));
    }
    return sides.map(side=>pages.get(side).frames);
  } finally { await Promise.all(contexts.map(closing)); }
}

const city=chosen(), {facts}=await load(city), base=value('base');
const sides=[await serve(join(ROOT,outDir(city))),...(base ? [await serve(resolve(base))] : [])];
const browser=await chromium.launch({...(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {channel:'chrome'}),
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='darwin' ? ['--use-angle=metal'] : [])]});
let failed=false;
try {
  console.log('Graphics card: '+await card(browser));
  for(let r=0,left=TRIES;r<ROUNDS;r++) {
    const began=Date.now();
    try { (await round(browser,sides,r)).forEach((frames,i)=>sides[i].runs.push(frames)); }
    // The machine may run short of graphics memory, and the game then starts anew. Ride that round again.
    catch(e) { if(!left--) throw e; console.log(`round ${r+1} again: ${String(e.message).slice(0,300)}`); r--; continue; }
    console.log(`round ${r+1} (${((Date.now()-began)/1000).toFixed(0)} s): ${sides.map(s=>typical([s.runs.at(-1).map(f=>f.frame)]).toFixed(1)).join(' and ')} ms a frame`);
  }
  const of=side=>side && {frame:side.runs.map(run=>run.map(f=>f.frame)),card:side.runs.every(run=>run.some(f=>f.card>0)) ? side.runs.map(run=>run.map(f=>f.card ?? 0)) : null};
  const text=fpsTable(facts.CITY,of(sides[0]),of(sides[1]));
  console.log('\n'+text); if(value('out')) writeFileSync(value('out'),text+'\n');
} catch(e) { failed=true; console.error(e.message); }
await closing(browser);
process.exit(failed ? 1 : 0);

// Opens the built game in a real browser and fails if it cannot be played.
//   npm run check:start                 the game in dist/, or CITY's
//   npm run check:start -- --all        and every square of the city (slower)
//   npm run check:start -- --part=...   only ride, squares or full
//   npm run check:start -- --url=...    a published copy
// GitHub runs the parts side by side. On Cloudflare `npm run build` runs it before main is
// published: if it fails, so does the build, and the published game stays as it was.
// See "Launch check" in the README.
import {execSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {openBrowser} from './browser.mjs';
import {chosen,outDir} from '../city.mjs';
import {checkGamepad} from './gamepad_check.mjs';

const args=process.argv.slice(2), flag=n=>args.includes('--'+n), value=n=>args.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3);
const CLOUDFLARE=!!process.env.WORKERS_CI, BRANCH=process.env.WORKERS_CI_BRANCH;
if(flag('ci') && (!CLOUDFLARE || BRANCH && BRANCH!=='main')) {
  console.log(CLOUDFLARE ? 'Launch check left to GitHub: this is a preview.' : 'Launch check skipped. Run it with: npm run check:start');
  process.exit(0);
}
// Slow machines draw this in software. A start takes some 20 s on four cores.
const PATIENCE=420e3, SAMPLE=60;
// Each commit looks at other squares, so that a few pushes cover the whole city.
const turn=()=>{ try { return parseInt((process.env.WORKERS_CI_COMMIT_SHA ?? process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD',{stdio:['ignore','pipe','ignore']}).toString()).slice(0,6),16)||0; } catch { return 0; } };

// Some browser extensions wrap these calls and expect an element, never text.
// The game once stopped at 98% in Safari for that reason.
function strictPage() {
  for(const [proto,names] of [[Element.prototype,['append','prepend','before','after','replaceWith','replaceChildren']],[Node.prototype,['appendChild','insertBefore']]])
    for(const name of names) {
      const real=proto[name];
      proto[name]=function(...list) {
        for(const x of name==='insertBefore' ? list.slice(0,1) : list)
          if(!x?.nodeName) throw Error(`${name}() was given text ("${String(x).slice(0,40)}"). Use textContent: some extensions stop the game here.`);
        return real.apply(this,list);
      };
    }
}

async function start(browser,url,label,strict,units=UNITS) {
  const page=await browser.newPage({hasTouch:flag('mobile'),viewport:{width:320,height:180}}), wrong=[], began=Date.now(), home=new URL(url).origin;
  const note=t=>{ t=String(t).slice(0,600); if(!wrong.includes(t)) wrong.push(t); };
  page.on('pageerror',e=>note(e.stack||e));
  page.on('console',m=>{ if(m.type()==='error' && !/Failed to load resource/.test(m.text())) note(m.text()); else if(/unavailable|photo sheet/.test(m.text())) note(m.text()); });
  if(flag('webgpu')) page.on('console',m=>{
    if(/GPUValidationError|THREE.TSL:.*Error|Render pipeline creation failed/.test(m.text())) note(m.text());
  });
  page.on('response',r=>{ if(r.status()>=400 && r.url().startsWith(home)) note(`${r.status()} ${r.url()}`); });
  page.on('crash',()=>note('The page crashed'));
  if(flag('fallback')) await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  if(strict) await page.addInitScript(strictPage);
  if(units<UNITS) await page.addInitScript(fewUnits,units);
  // The page may wait long for its turn while the others draw, so it gets as long to arrive as to start.
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:PATIENCE});
  console.log(`  ${label}: page there after ${((Date.now()-began)/1000).toFixed(0)} s`);
  await page.waitForFunction(()=>window.__game && !document.querySelector('#go').disabled || /failed|can’t draw/.test(document.querySelector('#what').textContent),null,{timeout:PATIENCE,polling:500}).catch(()=>{});
  const state=await page.evaluate(()=>({go:!!window.__game && !document.querySelector('#go').disabled,what:document.querySelector('#what').textContent,bar:document.querySelector('#bar i').style.transform}));
  if(!state.go) throw Error(`${label}: the game does not start. It stopped with the bar at ${state.bar||'its start'}: "${state.what}"\n${wrong.join('\n')}`);
  console.log(`  ${label}: ready after ${((Date.now()-began)/1000).toFixed(0)} s`);
  if(flag('mobile')){
    const settings=await page.evaluate(()=>({
      quality:document.querySelector('#quality').value,
      adaptive:document.querySelector('#adapt').checked,
      radius:window.__game.tiles.near
    }));
    if(settings.quality!=='mobile' || !settings.adaptive || settings.radius!==215)
      throw Error('Unexpected touch settings '+JSON.stringify(settings));
  }
  const crowd=await tooMany(page,units);
  if(crowd) throw Error(`${label}: ${crowd}`);
  return {page,wrong,label};
}

/** The most textures any one fragment shader reads, if more than a Mac or a phone allows. The software card here allows
    32, so nothing fails by itself. WebGPU is left out. */
const UNITS=16;
const crowded=limit=>{
  const r=window.__game.renderer; if(!r.isWebGLRenderer) return 0;
  const gl=r.getContext(), kinds=new Set(Object.getOwnPropertyNames(WebGL2RenderingContext).filter(n=>/SAMPLER_(2D|3D|CUBE)/.test(n)).map(n=>gl[n]));
  let most=0;
  for(const {program} of r.info.programs) {
    const source=gl.getShaderSource(gl.getAttachedShaders(program).find(s=>gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER));
    let n=0;
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) { const u=gl.getActiveUniform(program,i);
      if(kinds.has(u.type) && new RegExp(`uniform[^;]*sampler[^;]*\\b${u.name.replace('[0]','')}\\b`).test(source)) n+=u.size; }
    most=Math.max(most,n);
  }
  return most>limit ? most : 0;
};

const tooMany=async(page,units=UNITS)=>{ const n=await page.evaluate(crowded,units); return n && `a shader reads ${n} textures where ${units} are allowed. What it paints turns black there.`; };
/** Brave on an Android phone allowed no more than this. */
const FEW=13;
/** Runs in the page before the game: the browser says that it allows fewer textures in a shader. */
function fewUnits(units) {
  const G=WebGL2RenderingContext.prototype, real=G.getParameter;
  G.getParameter=function(k) { return k===this.MAX_TEXTURE_IMAGE_UNITS ? units : real.call(this,k); };
}

/** Press Start, then ride a little by every means, through day, night and storm.
    The full picture gets a short ride, as it draws slowly here. */
const ride=(page,short)=>page.evaluate(async short=>{
  const g=window.__game, out=[]; let time=performance.now();
  // Without a graphics card a picture takes a second or more: move n times, draw the last one.
  const draw=[g.renderer.render,g.post?.draw], hush=on=>{ g.renderer.render=on ? ()=>{} : draw[0]; if(g.post) g.post.draw=on ? ()=>{} : draw[1]; };
  const run=async n=>{ hush(true); for(let i=1;i<n;i++) g.frame(time+=50); hush(false); g.frame(time+=50); await new Promise(r=>setTimeout(r,0)); };
  document.querySelector('#go').click(); g.mode='ride'; await run(1);
  await g.settled(); await run(1); // the pictures that may come after the start (src/shared/later.js)
  if(short) { g.key.KeyW=1; await run(8); g.key.KeyW=0; if(!(g.me.v>0)) out.push('The scooter does not move'); const e=g.renderer.getContext().getError(); return e ? [...out,'WebGL error '+e] : out; }
  for(const code of ['Digit2','Digit3','Digit4','Digit5','Digit6','Digit9','Digit1']) {
    dispatchEvent(new KeyboardEvent('keydown',{code})); dispatchEvent(new KeyboardEvent('keyup',{code}));
    g.key.KeyW=1; await run(12); g.key.KeyW=0;
    if(!(g.me.v>0)) out.push(`${g.me.travel}: does not move`);
    if(!Number.isFinite(g.me.x+g.me.y+g.me.z)) out.push(`${g.me.travel}: lost its place`);
  }
  g.setHour(22); await run(1); g.weather.set('storm',true); await run(3); g.weather.set('snow',true); await run(3); g.weather.set('clear',true); g.setHour(12); await run(1);
  g.act.menu(); if(document.querySelector('#menu').hidden) out.push('The pause menu does not open'); if(!document.querySelector('#version span').textContent) out.push('The pause menu shows no version'); g.act.menu();
  g.act.map(); await run(1); if(document.querySelector('#map').hidden) out.push('The map does not open'); g.act.map();
  const gl=g.renderer.getContext().getError(); if(gl) out.push('WebGL error '+gl);
  return out;
},!!short);

/** Raise the given squares one after the other, as riding there would. */
const raise=(page,squares)=>page.evaluate(async ({squares,size})=>{
  const g=window.__game, t=g.tiles, bad=[];
  for(const [i,j] of squares) {
    const k=i+','+j, x=(i+.5)*size, z=(j+.5)*size;
    try {
      // Both pages draw through one graphics process. While it works on a frame of the full picture, this page can stand
      // still for most of a minute on a slow machine. Such a pause counts as one second, so only the square's own time adds up.
      for(let spent=0,last=performance.now();!t.at.get(k)?.ready;) {
        if(spent>60e3) throw Error('not ready after a minute');
        t.step(x,z,200); await new Promise(r=>setTimeout(r,0));
        const now=performance.now(); spent+=Math.min(1e3,now-last); last=now;
      }
    } catch(e) { bad.push(`Square ${k}, near ?at=${x},${z}: ${e.stack||e}`); if(bad.length>4) break; }
  }
  return bad;
},{squares,size:400}); // metres, TILE in src/shared/land.js

async function main() {
  const began=Date.now(), at=()=>` (${((Date.now()-began)/1000).toFixed(0)} s)`; let server, browser, url=value('url');
  if(!url) {
    const dir=outDir(chosen());
    if(!existsSync(new URL(`../../${dir}/index.html`,import.meta.url))) throw Error('Build the game first: npm run build');
    const {preview}=await import('vite');
    server=await preview({root:new URL('../..',import.meta.url).pathname,configFile:false,logLevel:'warn',build:{outDir:dir},preview:{port:+(process.env.PORT ?? 4199),host:'127.0.0.1'}});
    url=server.resolvedUrls.local[0];
  }
  try {
    try { browser=await openBrowser(flag('webgpu') || flag('mobile') ? ['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader'] : []); }
    catch(e) {
      const why=`Launch check: no browser would run here, so the game was NOT checked.\n${String(e.message).slice(0,1200)}`;
      // A problem of the build machine should not lock the game out of its own site. GitHub still reports it.
      if(CLOUDFLARE) { console.warn('\nWARNING. '+why+'\n'); return 0; }
      throw Error(why);
    }
    console.log('Launch check');
    const problems=[], report=(g,list)=>problems.push(...[...list,...g.wrong].map(t=>g.label+': '+t));
    const startPath=url+'?still&nofly&q=low&t=17', low=startPath+'&webgpu=0';
    if(flag('gamepad')){
      const game = await start(browser, low.replace('q=low', 'q=mobile'), 'Gamepad', true);
      report(game, await checkGamepad(game.page));
      if (problems.length) throw Error(problems.join('\n'));
      console.log('Gamepad and mouse checks passed'+at());
      return 0;
    }
    if(flag('mobile') && !flag('webgpu')){
      const phone=await start(browser,startPath.replace('&q=low',''),'Mobile',true);
      if(!await phone.page.evaluate(()=>window.__game.renderer.isWebGLRenderer)) throw Error('Expected mobile to default to WebGL');
      report(phone,await ride(phone.page));
      if(problems.length) throw Error(problems.join('\n'));
      console.log('Mobile ride passed'+at());
      return 0;
    }
    if(flag('fallback')){
      const fallback=await start(browser,startPath,'No WebGPU adapter',true);
      const gl=await fallback.page.evaluate(()=>window.__game.renderer.isWebGLRenderer);
      if(!gl) throw Error('Expected WebGL fallback');
      report(fallback,await ride(fallback.page,true));
      if(problems.length) throw Error(problems.join('\n'));
      console.log('WebGL fallback launched and rode'+at());
      return 0;
    }
    if(flag('webgpu')){
      const full=flag('full');
      const path=(flag('mobile') ? startPath.replace('&q=low','')+'&webgpu=1' : startPath.replace('q=low',full?'q=high':'q=low'))+(flag('slow')?'&slow':'');
      const gpu=await start(browser,path,'WebGPU',true);
      const failures=await gpu.page.evaluate(async()=>{
        const g=window.__game, r=g.renderer;
        if(!r.backend?.isWebGPUBackend) return ['WebGPU unavailable or fell back to WebGL'];
        const device=r.backend.device;
        const issues=[];
        device.addEventListener('uncapturederror',event=>issues.push(event.error.message));
        document.querySelector('#go').click();
        g.mode='ride';
        g.key.KeyW=1;
        g.frame(performance.now()+50);
        await device.queue.onSubmittedWorkDone();
        if(!(g.me.v>0)) issues.push('Scooter failed to move');
        g.weather.set('storm',true);
        g.setHour(23);
        document.querySelector('#zombies').click();
        if(!g.people.zombies) issues.push('Zombie mode did not start');
        g.frame(performance.now()+50);
        await device.queue.onSubmittedWorkDone();
        return issues;
      });
      if(value('capture')) await gpu.page.screenshot({path:value('capture'),timeout:PATIENCE});
      report(gpu,failures);
      if(problems.length) throw Error(problems.join('\n'));
      if(flag('recovery')){
        const page=gpu.page;
        // The static preview has no reporting Worker. Keep the deliberate
        // failure out of production crash reports on published copies too.
        await page.route(new URL('/report',page.url()).href,route=>{
          const request=route.request();
          if(request.method()==='POST' && request.postData()?.includes('Simulated render failure'))
            return route.fulfill({status:204});
          return route.continue();
        });
        const expected=await page.evaluate(()=>{
          const g=window.__game;
          g.renderer.render=()=>{throw Error('Simulated render failure');};
          g.frame(performance.now()+50);
          return [g.me.x,g.me.z];
        });
        await page.waitForURL(u=>u.searchParams.get('webgpu')==='0',{timeout:PATIENCE});
        await page.waitForFunction(()=>window.__game?.renderer.isWebGLRenderer,null,{timeout:PATIENCE});
        const restored=await page.evaluate(()=>[window.__game.me.x,window.__game.me.z]);
        if(restored.some((v,i)=>Math.abs(v-expected[i])>.01)) throw Error('Recovery lost the rider position');
        if(gpu.wrong.length) throw Error(gpu.wrong.join('\n'));
        console.log('Recovered from a render exception in WebGL at the same position'+at());
      }
      console.log('Native WebGPU launched, rode and switched to night and zombies'+at());
      return 0;
    }
    // Each part starts the game by itself, so that GitHub can give each a machine of its own.
    const parts={
      ride:async()=>{
        const g=await start(browser,low,'lighter picture',true); report(g,await ride(g.page));
        report(g,[await tooMany(g.page)].filter(Boolean)); // night, storm and other vehicles bring shaders of their own
        console.log('  rode by scooter, on foot, by bicycle and by car'+at()); return g;
      },
      full:async()=>{
        const g=await start(browser,low.replace('q=low','q=high'),'full picture');
        report(g,await ride(g.page,true)); report(g,[await tooMany(g.page)].filter(Boolean)); console.log('  rode with the full picture'+at()); await g.page.close();
        const few=await start(browser,low.replace('q=low','q=mobile'),`a phone with ${FEW} textures`,false,FEW);
        report(few,await ride(few.page)); report(few,[await tooMany(few.page,FEW)].filter(Boolean)); console.log(`  rode with ${FEW} textures in a shader`+at()); await few.page.close();
      },
      squares:async ready=>{
        const g=ready ?? await start(browser,low,'lighter picture',true);
        const all=await g.page.evaluate(()=>[...window.__game.tiles.has].map(k=>k.split(',').map(Number)));
        const step=flag('all') ? 1 : Math.max(1,Math.floor(all.length/SAMPLE)), first=turn()%step, squares=all.filter((_,i)=>i%step===first);
        report(g,await raise(g.page,squares));
        console.log(`  raised ${squares.length} of ${all.length} squares`+at());
      }
    };
    const part=value('part');
    if(part) {
      if(!parts[part]) throw Error(`There is no part "${part}". Choose one of: ${Object.keys(parts).join(', ')}`);
      await parts[part]();
    } else {
      const light=await parts.ride();
      // Raising streets keeps one core busy and drawing keeps the others, so these two go together.
      if(!problems.length) await Promise.all([parts.full(),parts.squares(light)]);
    }
    if(problems.length) throw Error(problems.join('\n\n'));
    console.log(`The game starts and rides (${((Date.now()-began)/1000).toFixed(0)} s).`);
    return 0;
  } finally { await browser?.close().catch(()=>{}); await new Promise(r=>server ? server.httpServer.close(r) : r()); }
}
main().then(code=>process.exit(code),e=>{ console.error(`\nLAUNCH CHECK FAILED. This version must not be published.\n\n${e.message}\n`); process.exit(1); });

// Runs the marathon of a built city in a real browser, without drawing it, and says where a runner gets stuck or into the water.
// With the barriers and police cars of the mode in place.
//   CITY=<city> npm run build && CITY=<city> node tools/checks/marathon_check.mjs [--part=1/3]
// The runner follows the line of world/marathon.json, a point a few metres ahead, and is pushed out of walls as in the game.
import {openBrowser} from './browser.mjs';
import {chosen,outDir} from '../city.mjs';

const value=n=>process.argv.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3), [part,parts]=(value('part') ?? '1/1').split('/').map(Number);
const {preview}=await import('vite'), server=await preview({root:new URL('../..',import.meta.url).pathname,build:{outDir:outDir(chosen())},preview:{port:0},logLevel:'error'});
const browser=await openBrowser(), page=await browser.newPage({viewport:{width:320,height:180}});
let bad=0;
try {
  const url=server.resolvedUrls.local[0]+'?marathon&nofly&still&q=mobile';
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60e3});
  await page.waitForFunction(()=>window.__game && !document.querySelector('#go').disabled || /failed|can’t draw/.test(document.querySelector('#what').textContent),null,{timeout:300e3,polling:500});
  if(!await page.evaluate(()=>!!window.__game)) throw Error(await page.evaluate(()=>document.querySelector('#what').textContent));
  await page.waitForFunction(()=>window.__game.solid.by.has('closures'),null,{timeout:60e3});
  const pieces=await page.evaluate(async()=>{
    const {line}=await (await fetch('./world/marathon.json')).json(), p=[[line[0],line[1]]];
    for(let i=2;i<line.length;i+=2) { const [x,z]=[line[i-2],line[i-1]], l=Math.hypot(line[i]-x,line[i+1]-z), n=Math.ceil(l); for(let k=1;k<=n;k++) p.push([x+(line[i]-x)*k/n,z+(line[i+1]-z)*k/n]); }
    window.__line=p; window.__runner={x:p[0][0],z:p[0][1]}; return Math.ceil(p.length/150);
  });
  const from=Math.floor(pieces*(part-1)/parts), to=Math.floor(pieces*part/parts);
  for(let k=from;k<to;k++) {
    const found=await page.evaluate(async k=>{
      const {tiles,solid}=window.__game, L=window.__line, i0=k*150, i1=Math.min(L.length-1,i0+150), out=[];
      await tiles.settle(...L[Math.floor((i0+i1)/2)],130);
      solid.noCars=true;
      let me={x:L[i0][0],z:L[i0][1],gy:undefined}, stuck=0, wide=0;
      for(let i=i0;i<i1;i++) {
        const aim=L[Math.min(L.length-1,i+4)], d=Math.hypot(aim[0]-me.x,aim[1]-me.z)||1, step=Math.min(1.25,d), was={x:me.x,z:me.z};
        for(let q=0;q<4;q++) { me.x+=(aim[0]-me.x)/d*step/4; me.z+=(aim[1]-me.z)/d*step/4; solid.out(me,.28,me.gy); }
        const gy=tiles.height(me.x,me.z,me.gy), rise=me.gy===undefined ? 0 : gy-me.gy; me.gy=gy;
        const off=Math.hypot(L[i][0]-me.x,L[i][1]-me.z), here=(why)=>out.push([why,i,Math.round(me.x),Math.round(me.z),+off.toFixed(1)]);
        if(!tiles.tile(me.x,me.z)) here('no map');
        if(Math.abs(rise)>1.2) here(`step of ${rise.toFixed(1)} m`);
        stuck=off>9 ? stuck+1 : 0;
        if(stuck===4) { here('stuck'); me={x:L[i+4]?.[0]??me.x,z:L[i+4]?.[1]??me.z,gy:undefined}; stuck=0; }
      }
      return out;
    },k);
    for(const f of found) { bad++; console.log(`km ${(f[1]/1000).toFixed(2)} ${f[0]} at ?at=${f[2]},${f[3]}, ${f[4]} m off the line`); }
    if((k-from)%20===0) console.log(`  … ${k-from} of ${to-from}`);
  }
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} places to look at` : 'The whole course can be run');
process.exitCode=bad ? 1 : 0;

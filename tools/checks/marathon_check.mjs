// Runs the marathon of a built city in a real browser, without drawing it, and says where a runner gets stuck or into the water.
// With the barriers and police cars of the mode in place.
//   CITY=<city> npm run build && CITY=<city> node tools/checks/marathon_check.mjs [--part=1/3]
// The game's own autopilot runs along the line of world/marathon.json, and is pushed out of walls as in the game.
import {openBrowser} from './browser.mjs';
import {chosen,outDir} from '../city.mjs';

const value=n=>process.argv.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3), [part,parts]=(value('part') ?? '1/1').split('/').map(Number);
const {preview}=await import('vite'), server=await preview({root:new URL('../..',import.meta.url).pathname,build:{outDir:outDir(chosen())},preview:{port:0},logLevel:'error'});
const browser=await openBrowser(), page=await browser.newPage({viewport:{width:320,height:180}});

/** In the page: cuts the line into steps of a metre, and says how many pieces of 150 m that makes. */
async function cut() {
  const {line}=await (await fetch('./world/marathon.json')).json(), p=[[line[0],line[1]]];
  for(let i=2;i<line.length;i+=2) { const [x,z]=[line[i-2],line[i-1]], l=Math.hypot(line[i]-x,line[i+1]-z), n=Math.ceil(l); for(let k=1;k<=n;k++) p.push([x+(line[i]-x)*k/n,z+(line[i+1]-z)*k/n]); }
  window.__line=p; return Math.ceil(p.length/150);
}
/** In the page: runs piece k, and gives what went wrong: [what, metre of the line, x, z, metres off the line]. */
async function runPiece(k) {
  const {tiles,solid,pilot}=window.__game, L=window.__line, i0=k*150, i1=Math.min(L.length-1,i0+150), out=[];
  await tiles.settle(...L[Math.floor((i0+i1)/2)],130);
  solid.noCars=true; window.__game.race.stands.settle({x:L[i0][0],z:L[i0][1]}); // the arches, signs and tables stand there too
  const leg=L.slice(Math.max(0,i0-6),i1+12), first=leg[0], me={travel:'foot',legs:{walk:3.8,run:5},x:first[0],z:first[1],yaw:Math.atan2(leg[1][0]-first[0],first[1]-leg[1][1]),v:3.8,steer:0,lean:0,gy:window.__gy};
  const far=k=>Math.hypot(leg[k][0]-me.x,leg[k][1]-me.z);
  const here=(why,i)=>out.push([why,i0+Math.max(0,i),Math.round(me.x),Math.round(me.z),+far(i).toFixed(1)]);
  const end=leg.length-7, most=(end/3.8+12)*15;
  let i=0, ghost=false, n=0;
  function move() {
    pilot.step(me,1/15,{width:.54,length:.6,radius:.28});
    me.x+=Math.sin(me.yaw)*me.v/15; me.z-=Math.cos(me.yaw)*me.v/15;
    if(!pilot.ghost) solid.out(me,.28,me.gy);
    for(let k=i+1;k<Math.min(leg.length,i+40);k++) if(far(k)<=far(i)) i=k; // also round a turning point, as the race itself looks
  }
  function look() {
    const gy=tiles.height(me.x,me.z,me.gy), rise=me.gy===undefined ? 0 : gy-me.gy; me.gy=gy;
    if(Math.abs(rise)>1.2) here(`step of ${rise.toFixed(1)} m`,i);
    if(pilot.ghost && !ghost) here('stuck at a wall',i);
    ghost=pilot.ghost;
    if(i===end-6) window.__gy=me.gy;
  }
  pilot.start(leg.flat(),me,true);
  for(;i<end && n<most*3;n++) {
    move();
    if(!tiles.tile(me.x,me.z)) { here('no map',i); break; }
    look();
  }
  if(n>=most) here(`${Math.round((n-most)/15)+12} s late`,Math.min(i,leg.length-1));
  pilot.off();
  return out;
}
async function open() {
  await page.goto(server.resolvedUrls.local[0]+'?marathon&nofly&still&q=mobile',{waitUntil:'domcontentloaded',timeout:60e3});
  await page.waitForFunction(()=>window.__game && !document.querySelector('#go').disabled || /failed|can’t draw/.test(document.querySelector('#what').textContent),null,{timeout:300e3,polling:500});
  if(!await page.evaluate(()=>!!window.__game)) throw Error(await page.evaluate(()=>document.querySelector('#what').textContent));
  await page.waitForFunction(()=>window.__game.solid.by.has('closures'),null,{timeout:60e3});
}
/** Runs this part of the course. Gives the number of places to look at. */
async function runPart() {
  const pieces=await page.evaluate(cut), from=Math.floor(pieces*(part-1)/parts), to=Math.floor(pieces*part/parts);
  let bad=0;
  for(let k=from;k<to;k++) {
    for(const [why,s,x,z,off] of await page.evaluate(runPiece,k)) { bad++; console.log(`km ${(s/1000).toFixed(2)} ${why} at ?at=${x},${z}, ${off} m off the line`); }
    if((k-from)%20===0) console.log(`  … ${k-from} of ${to-from}`);
  }
  for(const [kind,x,z] of await page.evaluate(()=>window.__game.race.stands.sites.filter(s=>s.at===null).map(s=>[s.kind,s.p.x,s.p.z]))) { bad++; console.log(`no room for the ${kind} at ?at=${x},${z}`); }
  return bad;
}
let bad=0;
try { await open(); bad=await runPart(); } finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} places to look at` : 'The whole course can be run');
process.exitCode=bad ? 1 : 0;

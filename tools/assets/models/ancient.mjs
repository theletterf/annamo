// Takes monuments for an ancient city out of res-publicae/roma (MIT), whose buildings are code. Its builders run in a browser without a network;
// what nobody can see from the streets is left out, and the rest becomes plain triangles. See cities/roma/tools/ancient_models.mjs for the call.
// The project's textures, statues and carvings stay behind: src/antiquity/surface.js draws the stone, and a simple figure stands for each statue.
import http from 'node:http';
import {createReadStream,existsSync,writeFileSync} from 'node:fs';
import {extname,join,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {openBrowser} from '../../checks/browser.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url)), [list,clone,out]=process.argv.slice(2);
if(!out) { console.error('node tools/assets/models/ancient.mjs LIST.mjs CLONE OUT.json'); process.exit(1); }
const {MODELS,STUFF,SHAFTS}=await import(pathToFileURL(resolve(list)).href);
const CM=100, PAGE='<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>';

/** Serves the other project's code, three.js and our page, and nothing else. */
function serve() {
  const from=[['/take.js',join(ROOT,'tools/assets/models/ancient_page.js')],['/three/',join(ROOT,'node_modules/three')+sep],['/',resolve(clone)+sep]];
  const server=http.createServer((ask,answer)=>{
    const path=decodeURIComponent(ask.url.split('?')[0]);
    if(path==='/') { answer.setHeader('content-type','text/html'); answer.end(PAGE); return; }
    const [start,base]=from.find(([p])=>path.startsWith(p)), file=base.endsWith(sep) ? join(base,path.slice(start.length)) : base;
    if(!file.startsWith(base) || extname(file)!=='.js' || !existsSync(file)) { answer.statusCode=404; answer.end(); return; }
    answer.setHeader('content-type','text/javascript'); createReadStream(file).pipe(answer);
  });
  return new Promise(ok=>server.listen(0,'127.0.0.1',()=>ok(server)));
}

const names=Object.keys(STUFF), skin=k=>{ const i=names.indexOf(k); return i<0 ? names.indexOf('fine') : i; };
const round=(v,d=2)=>+v.toFixed(d);

/** From a place there to one here: [across, up, towards the front], with the plan scaled, moved and, along the middle line, spread. */
function plan({scale:[su,sv]=[1,1],move:[du,dv]=[0,0],widen:[from,to,end]=[1,1,1]}) {
  const wide=u=>u>=end ? u : u<from ? u*to/from : to+(u-from)*(end-to)/(end-from);
  return (u,y,v)=>[Math.sign(u)*wide(Math.abs(u*su))+du,y,v*sv+dv];
}
/** Triangles with shared corners, in centimetres: `p` the corners, `k` the stuff of each, `i` the triangles. Across, up, and towards the front. */
function weld({at,kind},how) {
  const known=new Map(), p=[], k=[], index=[], {box,lift}=how, lay=plan(how);
  kind.forEach((stuff,t)=>{
    const three=[0,1,2].map(c=>{ const o=t*9+c*3; const q=lay(at[o],at[o+1],-at[o+2]); if(lift?.stuff===stuff && Math.abs(q[0])<lift.within) q[1]=Math.max(q[1],lift.to); return q; }), mid=[0,2].map(a=>(three[0][a]+three[1][a]+three[2][a])/3);
    if(box && (mid[0]<box[0] || mid[0]>box[1] || mid[1]<box[2] || mid[1]>box[3])) return;
    const ids=three.map(q=>{
      const c=q.map(v=>Math.round(v*CM)), key=c.join()+'/'+stuff;
      if(!known.has(key)) { known.set(key,k.length); p.push(...c); k.push(skin(stuff)); }
      return known.get(key);
    });
    if(new Set(ids).size===3) index.push(...ids);
  });
  return {p,k,index};
}
const text=(T,a)=>Buffer.from(new T(a).buffer).toString('base64');
function model(raw,how) {
  const {p,k,index}=weld(raw,how), lay=plan(how), set=([x,y,z,...more])=>[...lay(x,y,-z),...more], wide=k.length>65535, [a,b,c,d]=how.box ?? [-1e9,1e9,-1e9,1e9], near=([u,,v])=>u>=a && u<=b && v>=c && v<=d;
  if(p.some(v=>Math.abs(v)>32767)) throw Error('a monument is over 327 metres from its middle');
  return {
    ...wide && {wide}, i:text(wide ? Uint32Array : Uint16Array,index), p:text(Int16Array,p), k:text(Uint8Array,k),
    columns:raw.columns.map(set).map(([x,y,z,h,dia,,tint])=>[round(x),round(y),round(z),round(h),round(dia/2),tint]).filter(near),
    statues:raw.statues.map(set).map(([x,y,z,h,face])=>[round(x),round(y),round(z),round(h),round(face)]).filter(near)
  };
}

const server=await serve(), home=`http://127.0.0.1:${server.address().port}/`, browser=await openBrowser();
async function take(name,how) {
  const page=await browser.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(home) ? r.continue() : r.abort());
  // a statue asks for the look of its bronze, which is not there
  await page.route('**/src/geobuf.js',async r=>{ const got=await r.fetch(); await r.fulfill({response:got,body:(await got.text()).replaceAll(').material',')?.material')}); });
  await page.goto(home+'?mobile');
  const raw=await page.evaluate(async how=>(await import('/take.js')).take(how),how), made=model(raw,how);
  console.log(`${name}: ${raw.before} triangles, ${Buffer.from(made.i,'base64').length/(made.wide ? 12 : 6)} kept, ${made.columns.length} columns, ${made.statues.length} statues, half ${raw.half.map(Math.round)}`);
  await page.close();
  return [name,made];
}
try {
  const all=Object.entries(MODELS), made={};
  // four at a time: each draws some hundred pictures in software
  await Promise.all([0,1,2,3].map(async()=>{ for(let m;(m=all.shift());) { const [n,o]=await take(...m); made[n]=o; } }));
  const models=Object.fromEntries(Object.keys(MODELS).map(n=>[n,made[n]]));
  writeFileSync(out,JSON.stringify({source:'res-publicae/roma, MIT',stuff:names.map(n=>STUFF[n]),shafts:SHAFTS,models})+'\n');
} finally { await browser.close(); server.close(); }

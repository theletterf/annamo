// One game, several cities, each published by itself. `CITY=<name>` picks the folder in cities/;
// without it everything is Barcelona, as it always was. See "More than one city" in the README.
import {cpSync,createReadStream,existsSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {extname,join,relative,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {packRoofs,roofGroups,withRoofs} from './roof_tiles.mjs';
import {reading,readingRow,structured} from './pages.mjs';
import {REPO} from '../src/shared/repo.js';
import {deflate,hasMesh,pack} from './assets/models/pack.mjs';

export const ROOT=fileURLToPath(new URL('..',import.meta.url)), HOME='barcelona';
const CITIES=join(ROOT,'cities'), PUBLIC=join(ROOT,'public');
/** What in public/ belongs to Barcelona alone. Other cities bring their own in cities/<name>/public. */
export const OWN=['world','towns','monuments','metro','museums','stops','PHOTOS.md','social.jpg','favicon.ico','favicon.svg','apple-touch-icon.png'];

export const cities=()=>readdirSync(CITIES,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort();

export function chosen(env=process.env) {
  const id=env.CITY || HOME;
  if(!cities().includes(id)) throw Error(`There is no city "${id}". Choose one of: ${cities().join(', ')}`);
  return id;
}

/** The folder of a city's world files, for the tools that read or write them. */
export const worldOf=id=>pathToFileURL(join(id===HOME ? PUBLIC : join(CITIES,id,'public'),'world')+sep);

/** Each city is built into a folder of its own, so that none can be published at another's address by mistake. */
export const outDir=id=>id===HOME ? 'dist' : 'dist-'+id;

export async function load(id) {
  const from=f=>import(pathToFileURL(join(CITIES,id,f)).href);
  const [facts,site]=await Promise.all([from('facts.js'),from('site.js')]);
  const json=f=>{ const at=join(CITIES,id,f); return existsSync(at) ? JSON.parse(readFileSync(at,'utf8')) : null; };
  return {id,facts,site:site.default,credits:readFileSync(join(CITIES,id,'credits.html'),'utf8'),pages:json('pages.json'),tours:json('tours.json')?.tours ?? []};
}

/** index.html with the city's words in it. */
export function fill(html,city) {
  const {facts,site,credits}=city;
  const words={...site,credits,reading:readingRow(city),structured:structured(city),city:facts.CITY,game:facts.GAME,repo:REPO,bikes:facts.WORDS.bikes,swinger:facts.WORDS.swinger,lizard:facts.WORDS.lizard,dust:facts.WORDS.dust};
  return html.replace(/\{\{(\w+)\}\}/g,(_,k)=>{
    if(typeof words[k]!=='string') throw Error(`index.html asks for {{${k}}}, which ${facts.CITY} does not have`);
    return words[k];
  });
}

/** What gives a city away: its name, the game's, and its addresses. */
export function traces({facts,site}) {
  const host=new URL(site.url).host;
  return {names:[facts.CITY], marks:[facts.GAME,host,host.split('.')[0]]};
}
const letter='[\\p{L}\\p{N}]', word=(t,before=letter)=>new RegExp(`(?<!${before})${t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?!${letter})`,'iu');
/** In a script, a name after a slash or an underscore belongs to a time zone or a stream's address: Europe/Madrid, r5_madrid. */
const INSIDE='[\\p{L}\\p{N}_/]';

/** Where a page mentions another city. Its name may stand in data (streets are called after cities), its game and addresses nowhere. */
export function mentions(files,others) {
  const found=[];
  for(const {name,text} of files) for(const other of others) {
    const {names,marks}=traces(other);
    for(const t of [...marks,.../\.(html|js|css)$/.test(name) ? names : []]) {
      const m=word(t,names.includes(t) && name.endsWith('.js') ? INSIDE : letter).exec(text);
      if(m) found.push(`${name}: "${text.slice(Math.max(0,m.index-40),m.index+t.length+40).replace(/\s+/g,' ')}"`);
    }
  }
  return found;
}
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory() ? walk(join(dir,d.name)) : [join(dir,d.name)]);
const TEXT=/\.(html|js|css|json|md|txt|svg|webmanifest)$/;

/** A page without the note that names the game it is made from (`original` in site.js). Only that note, word for word, is let through. */
export const withoutNote=(text,{original})=>original ? text.replace(original,'') : text;

/** Reads the built page and stops the build if it leads to, or names, another city. */
export async function keepApart(id,dir) {
  const others=await Promise.all(cities().filter(c=>c!==id).map(load));
  if(!others.length) return;
  const {site}=await load(id);
  const files=walk(dir).filter(f=>TEXT.test(f)).map(f=>({name:relative(dir,f),text:readFileSync(f,'utf8')}));
  for(const f of files) if(f.name==='index.html') f.text=withoutNote(f.text,site);
  const found=mentions(files,others);
  if(found.length) throw Error(`The page of ${id} mentions another city:\n${found.slice(0,20).join('\n')}`);
}

/** A model as the game fetches it, or null if the file is none. */
async function packed(file) {
  if(file.endsWith('.bin')) return deflate(readFileSync(file));
  const model=JSON.parse(readFileSync(file,'utf8'));
  return hasMesh(model) ? pack(model) : null;
}
/** In a built city every model becomes a .mesh. */
async function packModels(out) {
  for(const dir of ['models','monuments','ancient','museums'].map(d=>join(out,d)).filter(existsSync)) for(const f of walk(dir).filter(f=>/\.(json|bin)$/.test(f))) {
    const data=await packed(f); if(!data) continue;
    writeFileSync(f.replace(/\.\w+$/,'.mesh'),data); rmSync(f);
  }
}

const TYPES={'.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.mp3':'audio/mpeg','.woff2':'font/woff2','.md':'text/markdown','.txt':'text/plain'};

/** The game asks for facts that not every city has (FACTS.NAME in src/). That such a name is missing is no news. */
const quiet=(level,log,tell)=>{ if(!(log.code==='IMPORT_IS_UNDEFINED' && /cities\/\w+\/facts\.js/.test(log.message))) tell(level,log); };

/** `cf build` and `cf deploy` set this variable: then Cloudflare's plugin builds the page and the code of the Worker
    together. A plain `vite build` makes only the page, into the city's own folder. */
async function publishing(env=process.env) {
  if(env.CLOUDFLARE_VITE_FORCE_BUILD_OUTPUT!=='true') return [];
  return [(await import('@cloudflare/vite-plugin')).cloudflare()];
}

/** The pages of a city: the game, and past.html where its folder has an ancient city (tools/world/build_ancient.py). */
export function pages(id) {
  const old=existsSync(join(CITIES,id,'ancient.json'));
  return {index:join(ROOT,'index.html'),...old && {past:join(ROOT,'past.html')}};
}

/** The settings of the build for a city. */
export async function forCity(id) {
  const city=await load(id), dir=join(CITIES,id), mine=join(dir,'public'), home=id===HOME;
  const survey=join(dir,'roofs.json'), world=home ? PUBLIC : mine;
  const groups=()=>roofGroups(existsSync(survey) ? JSON.parse(readFileSync(survey,'utf8')) : {});
  const plugin={
    name:'city',
    transformIndexHtml:{order:'pre',handler:html=>fill(html,city)},
    // While developing: the city's own files first, and none that are Barcelona's alone.
    configureServer(server) {
      let roofs=groups();
      server.watcher.on('all',(_,file)=>{ if(file===survey) roofs=groups(); });
      server.middlewares.use((req,res,next)=>{
        const name=/^\/world\/(-?\d+_-?\d+\.json)(?:\?|$)/.exec(req.url)?.[1];
        if(!roofs.has(name)) return next();
        res.setHeader('Content-Type','application/json');
        res.end(withRoofs(join(world,'world',name),roofs.get(name)));
      });
      server.middlewares.use(async (req,res,next)=>{
        const path=/^\/((?:models|monuments|ancient|museums)\/[\w/-]+)\.mesh(?:\?|$)/.exec(req.url)?.[1];
        const file=path && [mine,PUBLIC].flatMap(d=>['.json','.bin'].map(e=>join(d,path+e))).find(existsSync);
        if(!file) return next();
        try { res.setHeader('Content-Type','application/octet-stream'); res.end(await packed(file)); } catch(e) { next(e); }
      });
      if(!home) server.middlewares.use((req,res,next)=>{
        const path=decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/,''), file=join(mine,path);
        if(file.startsWith(mine+sep) && existsSync(file) && statSync(file).isFile()) {
          res.setHeader('Content-Type',TYPES[extname(file)] ?? 'application/octet-stream');
          return createReadStream(file).pipe(res);
        }
        if(OWN.includes(path.split('/')[0])) { res.statusCode=404; return res.end(); }
        next();
      });
    },
    async writeBundle({dir:out}) {
      if(this.environment.name!=='client') return; // the code of the Worker is no page
      if(!home) {
        cpSync(PUBLIC,out,{recursive:true,filter:f=>!OWN.includes(relative(PUBLIC,f).split(sep)[0])});
        if(existsSync(mine)) cpSync(mine,out,{recursive:true});
      }
      packRoofs(join(out,'world'),groups());
      await packModels(out);
      // Chrome and Edge report a tab that died by themselves, to the address named here.
      if(city.site.reports) writeFileSync(join(out,'_headers'),`/*\n  Reporting-Endpoints: crash-reporting="${city.site.reports}", default="${city.site.reports}"\n`);
      /* With this page an address that does not exist is answered without running the Worker's code. Without it every probe of a
         bot for /xmlrpc.php and the like reaches the code, and Workers Issues takes them for trouble and sends an email. */
      writeFileSync(join(out,'404.html'),`<!doctype html><meta charset="utf-8"><title>Not found</title><p>Nothing here. <a href="/">${city.facts.GAME}</a>\n`);
      for(const [name,text] of Object.entries(reading(city))) writeFileSync(join(out,name),text);
      await keepApart(id,out);
    }
  };
  return {
    define:{__REPORTS__:JSON.stringify(city.site.reports)},
    plugins:[plugin,...await publishing()],
    resolve:{alias:{'#city/facts':join(dir,'facts.js'),'#city/scenery':join(dir,'scenery.js'),'#city/pitches':join(dir,'pitches.js'),'#city/tex':join(dir,'tex')}},
    build:{outDir:outDir(id),emptyOutDir:true,copyPublicDir:home,rollupOptions:{onLog:quiet}},
    environments:{client:{build:{rollupOptions:{input:pages(id)}}}} // the Worker has an entry of its own
  };
}

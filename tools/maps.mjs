// The finished maps are too heavy for git: each is an archive on a GitHub release of its own, and maps.json says which one a city
// has now. Before a build, `npm test` or `npm run dev` the map is fetched from there, if it is not there yet.
//
//   node tools/maps.mjs [city]            fetches the maps that maps.json names, or that of one city
//   node tools/maps.mjs publish <city>    makes a release of the map as it is in the folder, and names it in maps.json
//
// A map with changes of one's own, as after a rebuild, is never replaced. A city that maps.json does not name has its map in git.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ROOT,chosen,worldOf} from './city.mjs';
import {REPO} from '../src/shared/repo.js';

const LIST=join(ROOT,'maps.json');
const json=file=>existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : null;
const save=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const sum=(file,kind)=>createHash(kind).update(readFileSync(file)).digest('hex');
const run=(command,args)=>execFileSync(command,args,{stdio:['ignore','inherit','inherit'],env:{...process.env,COPYFILE_DISABLE:'1'}});

/** Where a city keeps its map, and the note of what was fetched into it. */
export const placeOf=id=>({folder:fileURLToPath(worldOf(id)),note:join(ROOT,'cities',id,'.map.json')});
const address=({release},id)=>`${REPO}/releases/download/${release}/${id}.tar.gz`;

/** Every file of a map: [size, time of its last change, checksum]. A file as it was in `before` is not read again. */
export function listing(folder,before={}) {
  const files={};
  for(const d of readdirSync(folder,{withFileTypes:true,recursive:true})) {
    if(!d.isFile()) continue;
    const file=join(d.parentPath,d.name), name=file.slice(join(folder,'/').length).replaceAll('\\','/');
    const {size,mtimeMs}=statSync(file), old=before[name];
    files[name]=old && old[0]===size && old[1]===mtimeMs ? old : [size,mtimeMs,sum(file,'sha1')];
  }
  return files;
}

/** What is new, gone and different between two listings. */
export function changes(before,after) {
  return {
    added:Object.keys(after).filter(n=>!before[n]),
    gone:Object.keys(before).filter(n=>!after[n]),
    changed:Object.keys(after).filter(n=>before[n] && before[n][2]!==after[n][2])
  };
}
const same=c=>!c.added.length && !c.gone.length && !c.changed.length;

export const pack=(folder,archive)=>run('tar',['-czf',archive,'-C',folder,'.']);

/** Fetches an archive, checks it and puts it in the place of `folder`, which stays as it is if anything goes wrong. */
export function fetchMap({sha256},url,{folder,note}) {
  const whole=folder.replace(/[\\/]+$/,''), fresh=whole+'.new';
  mkdirSync(dirname(whole),{recursive:true});
  const work=mkdtempSync(join(tmpdir(),'map-')), archive=join(work,'map.tar.gz');
  try {
    run('curl',['-fsSL','--retry','5','--retry-all-errors','--connect-timeout','20','-o',archive,url]);
    const got=sum(archive,'sha256');
    if(got!==sha256) throw Error(`${url} is not the map that maps.json names: its checksum is ${got}, not ${sha256}`);
    rmSync(fresh,{recursive:true,force:true}); mkdirSync(fresh);
    run('tar',['-xzf',archive,'-C',fresh]);
    rmSync(whole,{recursive:true,force:true}); renameSync(fresh,whole);
    save(note,{sha256,files:listing(whole)});
  } finally { rmSync(work,{recursive:true,force:true}); rmSync(fresh,{recursive:true,force:true}); }
}

/** Is a map there, and may it be replaced? 'missing', 'fetched' (as it came) or 'own' (with changes, or from elsewhere). */
export function state({folder,note}) {
  if(!existsSync(folder) || !readdirSync(folder).length) return 'missing';
  const was=json(note);
  return was && same(changes(was.files,listing(folder,was.files))) ? 'fetched' : 'own';
}

/** Sees to it that a city's map is there, in the version that `named` asks for. Says what it did. */
export function ensureMap(id,named=json(LIST)?.[id],place=placeOf(id),url=named && address(named,id)) {
  if(!named) return 'in git';
  const now=state(place), right=json(place.note)?.sha256===named.sha256;
  if(now==='fetched' && right) return 'there';
  if(now==='own') {
    console.warn(`The map of ${id} has changes of its own and stays. To get the one of maps.json (${named.release}), delete ${place.folder}`);
    return 'own';
  }
  console.log(`Fetching the map of ${id}: ${named.release}`);
  fetchMap(named,url,place);
  return 'fetched';
}

const size=files=>`${(Object.values(files).reduce((s,f)=>s+f[0],0)/1e6).toFixed(0)} MB`;
/** What a new map changes, in a few lines: for the release and for the pull request. */
export function summary(before,after) {
  const {added,gone,changed}=changes(before,after), squares=l=>l.filter(n=>/^-?\d+_-?\d+\.json$/.test(n)).length;
  const line=(l,what)=>`- ${l.length} files ${what}, ${squares(l)} of them with squares`;
  const others=[...added,...gone,...changed].filter(n=>!/\d+\.\w+$/.test(n)).sort();
  return [`${Object.keys(after).length} files, ${size(after)}.`,
    ...Object.keys(before).length ? ['',`Since the last map (${size(before)}):`,line(changed,'changed'),line(added,'new'),line(gone,'gone')] : [],
    ...Object.keys(before).length && others.length ? [`- Not squares or pictures: ${others.join(', ')}`] : []].join('\n');
}

const gh=(...args)=>execFileSync('gh',args,{stdio:['ignore','pipe','inherit']}).toString();
/** map-roma-2027-01-02, or with -2 behind it if that is taken. */
export function freeName(id,taken,day=new Date().toISOString().slice(0,10)) {
  const name=`map-${id}-${day}`;
  let n=1; while(taken.includes(n>1 ? `${name}-${n}` : name)) n++;
  return n>1 ? `${name}-${n}` : name;
}

/** The files of the map that maps.json names now, to compare a new one with. None for a city whose first archive this is. */
function published(id,work,{note}) {
  const named=json(LIST)?.[id], was=json(note);
  if(!named) return {};
  if(was?.sha256===named.sha256) return was.files;
  const old={folder:join(work,'old'),note:join(work,'old.json')};
  fetchMap(named,address(named,id),old);
  return json(old.note).files;
}

function publish(id) {
  const place=placeOf(id);
  if(state(place)==='missing') throw Error(`There is no map to publish in ${place.folder}`);
  const repo=new URL(REPO).pathname.slice(1), work=mkdtempSync(join(tmpdir(),'map-')), archive=join(work,id+'.tar.gz');
  try {
    const before=published(id,work,place), files=listing(place.folder,before), text=summary(before,files);
    pack(place.folder,archive);
    const taken=JSON.parse(gh('api',`repos/${repo}/git/matching-refs/tags/map-${id}-`)).map(r=>r.ref.replace('refs/tags/',''));
    const release=freeName(id,taken), sha256=sum(archive,'sha256');
    const about=`The finished map of ${id}, which the build fetches (\`maps.json\`, \`tools/maps.mjs\`). This is no version of the game.\n\n${text}\n\nWhere the data come from and under which terms: \`ASSETS.md\` and \`cities/${id}/credits.html\`.`;
    gh('release','create',release,archive,'--repo',repo,'--title',`Map of ${id}, ${release.replace(`map-${id}-`,'')}`,'--notes',about,'--latest=false');
    save(LIST,{...json(LIST),[id]:{release,sha256}});
    save(place.note,{sha256,files});
    console.log(`${REPO}/releases/tag/${release}\n\n${text}\n\nmaps.json for the commit:\n${readFileSync(LIST,'utf8')}`);
  } finally { rmSync(work,{recursive:true,force:true}); }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [what,city]=process.argv.slice(2), named=json(LIST) ?? {};
  if(what==='publish') {
    if(!city) throw Error('Which city? node tools/maps.mjs publish <city>');
    publish(chosen({CITY:city}));
  }
  else for(const id of what ? [what] : Object.keys(named)) ensureMap(id,named[id]);
}

// The finished maps are too heavy for git: each is an archive on a GitHub release of its own, and maps.json says which one a city
// has now. Before a build, `npm test` or `npm run dev` the map is fetched from there, if it is not there yet.
//
//   node tools/maps.mjs [city]            fetches the maps that maps.json names, or that of one city
//   node tools/maps.mjs offer <city>      packs the map as it is in the folder for the waiting room, and names it in maps.json
//   node tools/maps.mjs release           makes the releases that maps.json names and that are not there yet, from the waiting room
//   node tools/maps.mjs publish <city>    makes a release of the map in the folder at once, and names it in maps.json
//
// The waiting room is a public bucket on Cloudflare. A map stays there while its pull request is open; merging makes the release
// (.github/workflows/maps.yml), and the bucket drops its copy by itself after a while.
//
// A map with changes of one's own, as after a rebuild, is never replaced. A city that maps.json does not name has its map in git.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ROOT,chosen,worldOf} from './city.mjs';
import {REPO} from '../src/shared/repo.js';
import {versionAt} from './version.mjs';

const LIST=join(ROOT,'maps.json');
const json=file=>existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : null;
const save=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const sum=(file,kind)=>createHash(kind).update(readFileSync(file)).digest('hex');
const run=(command,args)=>execFileSync(command,args,{stdio:['ignore','inherit','inherit'],env:{...process.env,COPYFILE_DISABLE:'1'}});

/** Where a city keeps its map, and the note of what was fetched into it. */
export const placeOf=id=>({folder:fileURLToPath(worldOf(id)),note:join(ROOT,'cities',id,'.map.json')});
const BUCKET='annamo-maps', WAITING='https://pub-3fb24186741543e7a60a35a4e7b16134.r2.dev';
const waiting=({release},id)=>`${WAITING}/${release}/${id}.tar.gz`;
/** Where a map may be: on its release or, until its pull request is merged, in the waiting room. */
const addresses=(named,id)=>[`${REPO}/releases/download/${named.release}/${id}.tar.gz`,waiting(named,id)];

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

const curl=(url,to,...more)=>run('curl',['-fsSL','--retry','5',...more,'--connect-timeout','20','-o',to,url]);
/** Downloads from the first address that has it. If none does, the first is tried once more, patiently. Says which it was. */
function download(urls,to) {
  for(const url of urls.length>1 ? urls : []) try { curl(url,to); return url; } catch { console.log(`Not at ${url}`); }
  curl(urls[0],to,'--retry-all-errors');
  return urls[0];
}
function checkedDownload({sha256},urls,to) {
  const url=download(urls,to), got=sum(to,'sha256');
  if(got!==sha256) throw Error(`${url} is not the map that maps.json names: its checksum is ${got}, not ${sha256}`);
}

/** Fetches an archive, checks it and puts it in the place of `folder`, which stays as it is if anything goes wrong. */
export function fetchMap(named,urls,{folder,note}) {
  const whole=folder.replace(/[\\/]+$/,''), fresh=whole+'.new';
  mkdirSync(dirname(whole),{recursive:true});
  const work=mkdtempSync(join(tmpdir(),'map-')), archive=join(work,'map.tar.gz');
  try {
    checkedDownload(named,urls,archive);
    rmSync(fresh,{recursive:true,force:true}); mkdirSync(fresh);
    run('tar',['-xzf',archive,'-C',fresh]);
    rmSync(whole,{recursive:true,force:true}); renameSync(fresh,whole);
    save(note,{sha256:named.sha256,files:listing(whole)});
  } finally { rmSync(work,{recursive:true,force:true}); rmSync(fresh,{recursive:true,force:true}); }
}

/** Is a map there, and may it be replaced? 'missing', 'fetched' (as it came) or 'own' (with changes, or from elsewhere). */
export function state({folder,note}) {
  if(!existsSync(folder) || !readdirSync(folder).length) return 'missing';
  const was=json(note);
  return was && same(changes(was.files,listing(folder,was.files))) ? 'fetched' : 'own';
}

/** Sees to it that a city's map is there, in the version that `named` asks for. Says what it did. */
export function ensureMap(id,named=json(LIST)?.[id],place=placeOf(id),urls=named && addresses(named,id)) {
  if(!named) return 'in git';
  const now=state(place), right=json(place.note)?.sha256===named.sha256;
  if(now==='fetched' && right) return 'there';
  if(now==='own') {
    console.warn(`The map of ${id} has changes of its own and stays. To get the one of maps.json (${named.release}), delete ${place.folder}`);
    return 'own';
  }
  console.log(`Fetching the map of ${id}: ${named.release}`);
  fetchMap(named,urls,place);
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
/** map-roma-2027.01.02.1218: the moment it was published, written as in the versions of the game (tools/version.mjs). */
export const nameOf=(id,when=Date.now())=>`map-${id}-${versionAt(when/1000)}`;

/** The files of the map that maps.json names now, to compare a new one with. None for a city whose first archive this is. */
function published(id,work,{note}) {
  const named=json(LIST)?.[id], was=json(note);
  if(!named) return {};
  if(was?.sha256===named.sha256) return was.files;
  const old={folder:join(work,'old'),note:join(work,'old.json')};
  fetchMap(named,addresses(named,id),old);
  return json(old.note).files;
}

const inWork=what=>{ const work=mkdtempSync(join(tmpdir(),'map-')); try { return what(work); } finally { rmSync(work,{recursive:true,force:true}); } };

/** Packs the map in a city's folder, hands it to `send` and names it in maps.json. Prints what changed, for the pull request. */
function name(id,send) {
  const place=placeOf(id);
  if(state(place)==='missing') throw Error(`There is no map to publish in ${place.folder}`);
  inWork(work=>{
    const archive=join(work,id+'.tar.gz'), before=published(id,work,place), files=listing(place.folder,before), text=summary(before,files);
    pack(place.folder,archive);
    const named={release:nameOf(id),sha256:sum(archive,'sha256')}, at=send(named,id,archive,text);
    save(LIST,{...json(LIST),[id]:named});
    save(place.note,{sha256:named.sha256,files});
    console.log(`${at}\n\n${text}\n\nmaps.json for the commit:\n${readFileSync(LIST,'utf8')}`);
  });
}

const OURS=new URL(REPO).pathname.slice(1);
function makeRelease({release},id,archive,text) {
  const about=`The finished map of ${id}, which the build fetches (\`maps.json\`, \`tools/maps.mjs\`). This is no version of the game.\n\n${text}\n\nWhere the data come from and under which terms: \`ASSETS.md\` and \`cities/${id}/credits.html\`.`;
  gh('release','create',release,archive,'--repo',OURS,'--title',`Map of ${id}, ${release.replace(`map-${id}-`,'')}`,'--notes',about,'--latest=false');
  return `${REPO}/releases/tag/${release}`;
}

/** Leaves the archive on this computer, to be put in the bucket: that takes a key, which this script does not need to know. */
function keep(named,id,archive) {
  const here=join(tmpdir(),`${named.release}.tar.gz`);
  copyFileSync(archive,here);
  return `Put ${here} in the bucket ${BUCKET} as ${named.release}/${id}.tar.gz, before the pull request.`;
}

/** The maps of `list` that have no release yet, by what `tags` says there is. */
export const unreleased=(list,tags)=>Object.entries(list).filter(([,{release}])=>!tags.includes(release));

function releaseAll() {
  const tags=gh('api',`repos/${OURS}/releases?per_page=100`,'--paginate','--jq','.[].tag_name').split('\n');
  const todo=unreleased(json(LIST) ?? {},tags);
  if(!todo.length) console.log('Every map that maps.json names has its release.');
  for(const [id,named] of todo) inWork(work=>{
    const archive=join(work,id+'.tar.gz'), folder=join(work,'map'); mkdirSync(folder);
    checkedDownload(named,[waiting(named,id)],archive);
    run('tar',['-xzf',archive,'-C',folder]);
    console.log(makeRelease(named,id,archive,summary({},listing(folder))));
  });
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [what,city]=process.argv.slice(2), named=json(LIST) ?? {}, send={publish:makeRelease,offer:keep}[what];
  if(send) {
    if(!city) throw Error(`Which city? node tools/maps.mjs ${what} <city>`);
    name(chosen({CITY:city}),send);
  }
  else if(what==='release') releaseAll();
  else for(const id of what ? [what] : Object.keys(named)) ensureMap(id,named[id]);
}

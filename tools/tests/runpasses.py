"""Runs passes over finished squares on a copy of their data, to see what they write.

Shared by tools/tests/test_passes.py (a small square of fixtures/) and tools/tests/compare_passes.py (the whole of both cities). Each pass runs as it is run
by hand, in a tree of its own. Finished squares have been through their passes already, so the data are first put a little out of order
(`disturb`): furniture shifted into the lanes, houses lifted off the ground, houses standing twice, paving across streets. The files that a
pass reads from downloads are made up from the squares themselves (`downloads`)."""
import glob,json,math,os,shutil,subprocess,sys,tomllib
from pathlib import Path

TOOLS=Path(__file__).resolve().parents[1]; ROOT=TOOLS.parent
FOLDERS=tomllib.loads((TOOLS/'pyproject.toml').read_text())['tool']['hatch']['build']['dev-mode-dirs']
WORLDS={'barcelona':'public/world','roma':'cities/roma/public/world'}
# name -> (city, script, what follows it on the command line; WORK is the folder of the made-up downloads)
PASSES={
    'twins':        ('barcelona','passes/twins.py',['--write']),
    'restand':      ('barcelona','passes/restand.py',[]),
    'clear_lanes':  ('barcelona','passes/clear_lanes.py',['--write']),
    'road_audit':   ('barcelona','passes/road_audit.py',['--write']),
    'open_roads':   ('barcelona','passes/open_roads.py',['WORK','--write']),
    'bike_lanes':   ('barcelona','passes/bike_lanes.py',['WORK','--write']),
    'build_lamps':  ('barcelona','passes/build_lamps.py',[]),
    'mapped_signs': ('roma','passes/mapped_signs.py',['WORK','--write']),
    'playgrounds':  ('roma','passes/playgrounds.py',['WORK','--write']),
    'terraces':     ('roma','passes/terraces.py',['WORK','--write']),
    'squares':      ('roma','passes/squares.py',['WORK','--write']),
    'bus_stops':    ('roma','passes/bus_stops.py',['WORK/infrastructure.json','--write']),
    'street_posts': ('roma','passes/street_posts.py',['WORK','--write']),
    'street_bins':  ('roma','passes/street_bins.py',['--write']),
    'forest':       ('roma','world/forest.py',['WORK']),
    'industry':     ('roma','world/industry.py',['WORK']),
}

def tree(at,tools,world):
    """What a pass may read, at `at`: the tools to try, the cities' own files and a copy of each world in `world` (city -> folder)."""
    shutil.copytree(tools,at/'tools',ignore=shutil.ignore_patterns('.venv','__pycache__','fixtures','room_sources'))
    for f in [*glob.glob('cities/**/*.js',root_dir=ROOT,recursive=True),*glob.glob('cities/*/*.json',root_dir=ROOT),*glob.glob('src/**/*.js',root_dir=ROOT,recursive=True),'package.json']:
        (at/f).parent.mkdir(parents=True,exist_ok=True); shutil.copy(ROOT/f,at/f)
    for city,folder in world.items():
        shutil.copytree(folder,at/WORLDS[city])
        blank_map(at/WORLDS[city])

def blank_map(folder):
    """open_roads.py paints on the paper map after the squares. A fixture has no pictures of it, so blank ones stand in."""
    import cv2,numpy as np
    city=json.loads((folder/'city.json').read_text()); paper=city.get('paper')
    for k,(x0,z0,x1,z1) in enumerate(paper['rects'] if paper else []):
        f=folder/f'paper-{k%paper["nx"]}_{k//paper["nx"]}.webp'
        if not f.exists(): cv2.imwrite(str(f),np.zeros((round((z1-z0)/1.6),round((x1-x0)/1.6),3),np.uint8))

def squares(folder):
    for f in sorted(glob.glob(str(folder/'[-0-9]*_[-0-9]*.json'))): yield Path(f),json.loads(Path(f).read_text())

def dump(path,data): path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))

def origin(key): return [int(v)*400 for v in key.split('_')]

def metres(line,key):
    """A line of a square, in decimetres and steps, as points of the city in metres."""
    x,z=origin(key); sx=sz=0; out=[]
    for dx,dz in zip(line[::2],line[1::2]): sx+=dx; sz+=dz; out.append((x+sx/10,z+sz/10))
    return out

def streets(folder):
    """The streets of a world that traffic drives on the ground, longest first in each square: (key, edge, points)."""
    for _,d in squares(folder):
        for key,t in d.items():
            found=[(key,e,metres(e[5],key)) for e in t.get('edges',[]) if not(len(e)>8 and e[8]) and len(e[5])>=4 and e[4]]
            yield from sorted(found,key=lambda s:-math.dist(s[2][0],s[2][-1]))[:3]

def disturb(folder):
    """Puts the squares a little out of order, the same way every time."""
    every=list(squares(folder)); known={key for _,d in every for key in d}   # a tile lies in one square only
    for f,d in every:
        for key,t in d.items():
            for n,u in enumerate(t.get('units',[])):
                if n%7==3: u[4]+=40                                                    # off the ground: restand.py
            for n,r in enumerate(t.get('trees',[])+t.get('lamps',[])):
                if n%4==1: r[0]+=45                                                    # into the lanes: clear_lanes.py
            for l in t.get('things',{}).values():
                for n,r in enumerate(l):
                    if n%3==1: r[1]+=40
            x,z=origin(key)
            streets_=[e for e in t.get('edges',[]) if not(len(e)>8 and e[8]) and len(e[5])>=4 and e[4]]
            for e in sorted(streets_,key=lambda e:-math.hypot(sum(e[5][2::2]),sum(e[5][3::2])))[:2]:   # paving across a street: road_audit.py, open_roads.py
                p=metres(e[5],key); (ax,az),(bx,bz)=p[0],p[1]; l=math.dist(p[0],p[1])
                if l<12: continue
                dx,dz=(bx-ax)/l,(bz-az)/l; mx,mz=(ax+bx)/2,(az+bz)/2
                ring=[(mx+dx*s-dz*w,mz+dz*s+dx*w) for s,w in((-4,-7),(4,-7),(4,7),(-4,7))]
                q=[(round((px-x)*10),round((pz-z)*10)) for px,pz in ring]
                t.setdefault('raised',[]).append([[v for a,b in zip([(0,0)]+q,q) for v in(b[0]-a[0],b[1]-a[1])]])
        # play areas with things in them, for playgrounds.py, which gives another city what Barcelona's 25 areas of nearest size have
        for key,t in list(d.items())[:1]:
            for n in range(30):
                x,z,side=1100+n%6*300,1100+n//6*300,100+n*3
                t.setdefault('green',[]).append(['playground',[[x,z,side,0,0,side,-side,0]]])
                t.setdefault('play',[]).extend([[x+30,z+30,0,n%8,0],[x+70,z+70,0,(n+3)%8,0]])
        # every ninth house of a square stands once more in the square to the west: twins.py
        for key,t in list(d.items()):
            i,j=map(int,key.split('_')); other=f'{i-1}_{j}'
            copies=[]
            for u in t.get('units',[])[::9]:
                v=json.loads(json.dumps(u))
                for r in v[6]: r[0]+=4000
                walls=v[7]
                for n in [0,*[n+1 for n,c in enumerate(walls) if c==9999]]:
                    if n<len(walls): walls[n]+=4000
                copies.append(v)
            if copies and other in d: d[other].setdefault('units',[]).extend(copies)
            elif copies and other not in known: d[other]={'units':copies}
        dump(f,d)

def downloads(work,at,city):
    """The files of WORK, made from the streets of the copy at `at`."""
    from pyproj import Transformer                                  # only the tools' frame says where a point lies
    work.mkdir(exist_ok=True)
    frame=json.loads((ROOT/'cities'/city/'frame.json').read_text())
    to_utm=Transformer.from_crs('EPSG:4326',f'EPSG:{25800+frame["zone"]}',always_xy=True); back=Transformer.from_crs(f'EPSG:{25800+frame["zone"]}','EPSG:4326',always_xy=True)
    e0,n0=to_utm.transform(frame['lon'],frame['lat'])
    ll=lambda x,z:list(back.transform(e0+x,n0-z))                   # near enough: the streets only have to lie by the squares
    found=list(streets(at/WORLDS[city]))
    rows=[{'subtype':'road','class':'residential','names':{'primary':e[4]},'geometry':{'type':'LineString','coordinates':[ll(*p) for p in pts]}} for _,e,pts in found]
    dump(work/'segment.json',{'rows':rows})
    stops=[{'class':'stop' if n%2 else 'give_way','geometry':{'type':'Point','coordinates':ll(*pts[len(pts)//2])},'source_tags':[['direction','forward']]} for n,(_,_,pts) in enumerate(found)]
    # beside every street a bus stop and a few bollards, for bus_stops.py and street_posts.py
    for _,e,pts in found:
        (ax,az),(bx,bz)=pts[0],pts[1]; l=math.dist(pts[0],pts[1]); side=e[3]/20+1
        beside=lambda s: {'type':'Point','coordinates':ll(ax+(bx-ax)*s-(bz-az)/l*side,az+(bz-az)*s+(bx-ax)/l*side)}
        stops.append({'class':'bus_stop','names':{'primary':e[4]},'geometry':beside(.4)}); stops+=[{'class':'bollard','geometry':beside(s/10)} for s in range(10)]
    dump(work/'infrastructure.json',{'rows':stops})
    # a newspaper kiosk by every street, for terraces.py
    dump(work/'place.json',{'rows':[{'names':{'primary':'Edicola'},'taxonomy':{'primary':'kiosk'},'confidence':.9,'geometry':{'type':'Point','coordinates':ll(*pts[len(pts)//2])}} for _,_,pts in found]})
    # woods with a clearing and works with a house in them, for forest.py and industry.py
    def patch(x,z,side,*holes,**row): return {**row,'geometry':{'type':'Polygon','coordinates':[[ll(x+a*s,z+b*s) for a,b in((0,0),(1,0),(1,1),(0,1),(0,0))] for x,z,s in((x,z,side),*holes)]}}
    dump(work/'land.json',{'rows':[patch(10,10,380,(150,150,60),subtype='forest'),patch(-300,20,200,subtype='shrub',**{'class':'scrub'})]})
    dump(work/'land_use.json',{'rows':[patch(20,20,60,**{'class':'pitch'}),patch(-700,100,250,(-620,180,50),**{'class':'industrial'}),patch(30,200,40,**{'class':'dog_park'})]})
    dump(work/'water.json',{'rows':[patch(300,300,50,**{'class':'pond'}),{'geometry':{'type':'LineString','coordinates':[ll(0,390),ll(390,200)]}}]})
    dump(work/'building.json',{'rows':[patch(-690,120,30,subtype='residential'),patch(-500,320,60,**{'class':'warehouse'})]})
    seps=[]
    for _,_,pts in found:
        (ax,az),(bx,bz)=pts[0],pts[1]; l=math.dist(pts[0],pts[1])
        for s in range(2,int(l),3):
            dx,dz=(bx-ax)/l,(bz-az)/l
            seps.append({'x_etrs89':e0+ax+dx*s-dz*2.5,'y_etrs89':n0-(az+dz*s+dx*2.5),'data_baixa':None})
    dump(work/'infraestructures-inventari-separa-carrils-bici.json',seps)

def run(name,at,work):
    """Runs one pass in the tree at `at`. Returns what it said, without clock times, and the files it wrote."""
    city,script,args=PASSES[name]
    read=lambda: {str(f.relative_to(at)):f.read_bytes() for c in WORLDS for f in sorted((at/WORLDS[c]).glob('*.json'))}
    if name=='squares':                                             # the fixture has no plaza: a street becomes one
        for f in (at/WORLDS[city]).glob('*.json'): f.write_text(f.read_text().replace('Carrer de Rocafort','Piazza Rocafort'))
    if name=='bus_stops':                                           # nor a shelter
        for f in (at/WORLDS[city]).glob('*.json'): f.write_text(f.read_text().replace('"things":{','"things":{"bus":[[2000,2000,0,1]],',1))
    before=read()
    tools=at/'tools'; path=os.pathsep.join(str(tools/f) for f in FOLDERS)   # the copy's modules before the repository's
    if not (tools/script).exists(): script=Path(script).name                  # tools from before they were sorted into folders
    done=subprocess.run([sys.executable,str(tools/script),*(a.replace('WORK',str(work)) for a in args)],cwd=at,capture_output=True,text=True,env={**os.environ,'CITY':city,'PYTHONHASHSEED':'0','PYTHONPATH':path})
    if done.returncode: raise RuntimeError(f'{name} failed:\n{done.stdout[-3000:]}{done.stderr[-3000:]}')
    after=read()
    return done.stdout,{f:b for f,b in after.items() if before.get(f)!=b}

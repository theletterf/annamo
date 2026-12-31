"""How busy each street is: traffic.json beside the city's squares, which src/traffic/flow.js reads.

CITY=<city> python tools/world/build_traffic.py DATA     (needs shapely, numpy)

Every city takes an estimate from the roads of Overture Maps: DATA is a folder with segment.json of tools/fetch/fetch_overture.py. A street gets the
vehicles a day that usually go in one direction on a road of its class and lanes (LANE). A city may correct that with figures of its own in
cities/<city>/traffic.json: `gates`, rows of [street, [longitude, latitude] or null, vehicles a day] counted there, and `sampled`, by street name,
any measure of how busy a road is next to the others. A city that counts its streets has a function read(DATA) in
cities/<city>/tools/traffic.py, which returns the arguments of `counted` below but the last: traffic.json then holds its counts instead of the estimate.
Run it again after every rebuild of the squares.

traffic.json holds, by street name, rows of [x, z, vehicles a day], as few as the game needs to find the right one for every stretch. The estimate
also says under * what a street without a row has, by its lanes.
"""
import collections as C,glob,json,math,os,re,sys,unicodedata
import numpy as np
from shapely import STRtree
from shapely.geometry import LineString,Point
from repo import ROOT,own,world
import frame as G
T=G.TILE; REACH=1500   # as in src/traffic/flow.js
LANE=dict(motorway=12000,trunk=12000,primary=11000,secondary=8000,tertiary=4000,unclassified=1500,residential=1000,living_street=300,pedestrian=200,service=300,unknown=600)
REST=[1000,1800,2600]   # one, two, three or more lanes
MAIN=('motorway','trunk','primary','secondary')
def estimate(data,WORLD):
    path=os.path.join(ROOT,'cities',G.CITY,'traffic.json'); known={}
    if os.path.exists(path):
        with open(path) as f: known=json.load(f)
    GATES=known.get('gates',[]); SAMPLED=known.get('sampled',{}); usual=float(np.median(list(SAMPLED.values()))) if SAMPLED else 1
    segs=[]
    for r in json.load(open(data+'/segment.json'))['rows']:
        if r.get('subtype')!='road' or r.get('class') not in LANE: continue
        if any('is_tunnel' in f['values'] and not f.get('between') for f in r.get('road_flags') or []): continue
        segs.append((G.geom(r),r['class'],(r.get('names') or {}).get('primary') or ''))
    tree=STRtree([s[0] for s in segs])
    def way(l,d):
        a,b=l.interpolate(max(0,d-4)),l.interpolate(min(l.length,d+4)); return math.atan2(b.y-a.y,b.x-a.x)
    def road(l,name):
        """The class of most of a stretch, from the mapped roads that run along it."""
        votes=C.Counter()
        for f in(.2,.5,.8):
            p=l.interpolate(f,normalized=True); w=way(l,f*l.length); best=None
            for i in tree.query(p.buffer(16)):
                g,c,n=segs[i]; d=g.distance(p)
                if d>16 or abs(math.sin(way(g,g.project(p))-w))>.4: continue
                d+=(0 if name and n==name else 5)+(4 if c in('service','unknown') else 0)
                if best is None or d<best[0]: best=(d,c)
            if best: votes[best[1]]+=1
        return votes.most_common(1)[0][0] if votes else None

    edges=[]; kinds=C.Counter()
    for f in sorted(glob.glob(os.path.join(WORLD,'[-0-9]*_*.json'))):
        for key,t in json.load(open(f)).items():
            if not isinstance(t,dict): continue
            ox,oz=(int(v)*T for v in key.split('_'))
            for a,b,one,w,name,run,lanes,*_ in t.get('edges',[]):
                p=np.cumsum(np.array(run).reshape(-1,2),0)/10+(ox,oz)
                if len(p)<2 or not lanes: continue
                l=LineString(p); kind=road(l,name); n=len(lanes) if one else max(1,len(lanes)//2); kinds[kind]+=l.length
                c=(p.min(0)+p.max(0))/2; per=LANE.get(kind,LANE['residential'])
                if kind in MAIN and name in SAMPLED: per*=min(1.5,max(.7,math.sqrt(SAMPLED[name]/usual)))
                for street,at,counted in GATES:
                    if name==street and kind in(*MAIN,'tertiary') and (at is None or math.dist(c,G.ll(*at))<500): per=counted
                edges.append((name,c[0],c[1],per,n,l.length,(name or key,kind,one)))
    print('km by class',{k:round(v/1000) for k,v in kinds.most_common()})

    # a street widens at its lights but carries the same cars: its lanes are the mean along it
    room=C.defaultdict(lambda:[0,0])
    for e in edges: room[e[6]][0]+=min(e[4],3)*e[5]; room[e[6]][1]+=e[5]
    edges=[(*e[:3],round(e[3]*room[e[6]][0]/room[e[6]][1],-2),*e[4:]) for e in edges]

    out={'*':REST}; by=C.defaultdict(list); quiet=lambda e:REST[min(e[4],3)-1]; far=lambda a,b:abs(a-b)>.3*max(a,b)
    for e in edges: by[e[0]].append(e)
    for name,l in sorted(by.items()):
        rows=[]
        if any(far(e[3],quiet(e)) for e in l):
            for e in sorted(l,key=lambda e:-e[5]):   # the long stretches first, then whatever they do not explain
                near=min((r for r in rows if math.dist(r[:2],e[1:3])<REACH),key=lambda r:math.dist(r[:2],e[1:3]),default=None)
                if far(near[2] if near else quiet(e),e[3]): rows.append([round(float(e[1])),round(float(e[2])),int(e[3])])
        if rows: out[name]=rows
    print(len(by),'streets,',len(out)-1,'with rows,',sum(map(len,out.values()))-3,'rows')
    return out

def counted(points,skip,small,WORLD):
    """What traffic.json holds from a city's own counts. `points` are rows of (description, longitude, latitude, vehicles a day); a point is given
    to the street of the squares that runs beside it and is named in its description. `skip` are words that tell no street from another, `small`
    those of them that do not count even when a name has nothing else."""
    def words(s):
        s=unicodedata.normalize('NFD',s.upper()).encode('ascii','ignore').decode()
        all_=re.findall(r'[A-Z0-9]+',s); own={w for w in all_ if w not in skip}
        return own or set(all_)-small

    lines,names=[],[]
    for f in sorted(glob.glob(os.path.join(WORLD,'[-0-9]*_*.json'))):
        d=json.load(open(f))
        for key,t in (d.items() if isinstance(d,dict) else []):
            if not isinstance(t,dict) or 'edges' not in t: continue
            ox,oz=(int(v)*T for v in key.split('_'))
            for e in t.get('edges',[]):
                if not e[4]: continue
                x=z=0; p=[]
                for i in range(0,len(e[5]),2): x+=e[5][i]; z+=e[5][i+1]; p.append((x/10+ox,z/10+oz))
                if len(p)>1: lines.append(LineString(p)); names.append(e[4])
    tree=STRtree(lines)

    out=C.defaultdict(list); seen=C.Counter()
    for description,lon,lat,vehicles in points:
        x,z=G.ll(lon,lat); here=Point(x,z)
        near=sorted(tree.query(here.buffer(45)),key=lambda i:lines[i].distance(here))
        if not near: seen['off the map']+=1; continue
        found=None
        for part in re.split(r'\s*-\s*',description):   # the counted street is named first, mostly
            w=words(re.sub(r'\(.*?\)','',part))
            found=next((names[i] for i in near if w&words(names[i].split(' (')[0])),None)
            if found: break
        if not found: seen['no street of that name']+=1; continue
        out[found].append([round(float(x)),round(float(z)),round(vehicles)]); seen['placed']+=1
    print(dict(seen),len(out),'streets')
    return dict(sorted(out.items()))

def write(folder,records):
    with open(os.path.join(folder,'traffic.json'),'w') as f: f.write(json.dumps(records,separators=(',',':'),ensure_ascii=False))

def main(data=None):
    OUT=world(); found=own(G.CITY,'traffic')
    if found: write(OUT,counted(*found.read(data),OUT))
    elif data: write(OUT,estimate(data,OUT))
    else: sys.exit(__doc__)
if __name__=='__main__': main(*sys.argv[1:2])

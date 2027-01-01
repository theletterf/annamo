"""Where the pigeons of each plaza gather. Usage: CITY=<city> python tools/passes/squares.py WORK [--write]
A plaza is known by its street name in the squares: `plazas` in cities/<city>/known.json lists the words such a name begins with. Round the street,
the widest open pavement gets a flock, larger plazas several, the first of them the largest.
Writes one list into the squares and may be run again. src/people/flocks.js reads it.
  flocks  [x, z, spread, birds, x, z, spread, birds, ...] in dm, from the corner of the square; not counted from one another
A city that knows its plazas from elsewhere too says so in cities/<city>/tools/squares.py: records(WORK) gives rows of (name, x, z), places that lie in
a plaza, and key(name) what two ways of writing one plaza have in common. Run it after anything that moves pavement, houses or trees."""
from finished import Squares
from tiles import origin, run, tile_of
from repo import known,own,world
import collections as C,json,math,os,re,sys
import numpy as np,shapely
from scipy.ndimage import distance_transform_edt
from shapely import STRtree
from shapely.geometry import LineString,Polygon
import frame as G
WORK=sys.argv[1]; WRITE='--write' in sys.argv; WORLD=os.path.join(world(),'')
WORDS=known('plazas'); city=own(G.CITY,'squares')
if not WORDS: sys.exit(f'cities/{G.CITY}/known.json has no `plazas`: how the names of its plazas begin')
PLAZA=re.compile(f"({'|'.join(map(re.escape,WORDS))}) ")
squares=Squares(WORLD); W=squares.tiles
def poly(rings,o):
    r=[run(q,o) for q in rings if len(q)>=6]; return Polygon(r[0],r[1:]).buffer(0) if r else Polygon()
key=city.key if city else str.lower
ground=[]; house=[]; wet=[]; spots=C.defaultdict(list); title={}; trees=[]
for k,t in W.items():
    o=origin(k); ground+=[poly(r,o) for r in t.get('raised',[])]; house+=[poly(u[6],o) for u in t.get('units',[])]; wet+=[poly(p,o) for p,_ in t.get('pond',[])]
    trees+=[(x/10+o[0],z/10+o[1]) for x,z,*_ in t.get('trees',[])]
    for n,lines in t.get('names',[]):
        if PLAZA.match(n) and key(n):
            for l in lines:
                p=run(l,o)
                if len(p)>1: s=LineString(p); spots[key(n)]+=[s.interpolate(d).coords[0] for d in np.arange(0,s.length+4,5)]; title[key(n)]=n
mapped=len(spots)
for n,x,z in city.records(WORK) if city else ():
    if key(n): spots[key(n)].append((x,z)); title.setdefault(key(n),n.split(',')[0])
GT,HT,PT=STRtree(ground),STRtree(house),STRtree(wet or [Polygon()]); trees=np.array(trees)
def flocks(at):
    """(x, z, clearance) of the widest open places within 24 m of these points."""
    at=np.array(at); at=at[np.unique(np.round(at/4),axis=0,return_index=True)[1]]; lo=np.floor(at.min(0))-30; nx,nz=(np.ceil(at.max(0))+30-lo).astype(int)
    if nx*nz>1.5e6: return []                                              # a name that turns up all over the city
    X,Z=np.meshgrid(np.arange(nx)+.5+lo[0],np.arange(nz)+.5+lo[1]); p=shapely.points(X.ravel(),Z.ravel()); hit=lambda T:np.isin(np.arange(len(p)),T.query(p,predicate='within')[0]).reshape(X.shape)
    walls=hit(HT); free=hit(GT)&~walls&~hit(PT); near=np.ones(X.shape,bool); a=np.floor(at-lo).astype(int); near[a[:,1],a[:,0]]=False; near=distance_transform_edt(near)<24
    room=distance_transform_edt(np.pad(free,1))[1:-1,1:-1]*near; out=[]
    for x,z in trees[(trees>lo).all(1)&(trees<lo+(nx,nz)).all(1)]: # trunks: none may stand in the middle of a flock
        i,j=int(z-lo[1]),int(x-lo[0]); room[max(0,i-1):i+2,max(0,j-1):j+2]=0
    while len(out)<8:
        i,j=np.unravel_index(room.argmax(),room.shape); r=room[i,j]
        if r<2.7: break
        x,z=X[i,j],Z[i,j]; sight=[LineString([(x,z),q]) for q in at[np.argsort(np.hypot(*(at-(x,z)).T))[:4]]]
        if any(len(HT.query(s,predicate='crosses'))==0 for s in sight): out.append((x,z,r)); room[np.hypot(X-x,Z-z)<max(17,1.7*min(r,14))]=0
        else: room[np.hypot(X-x,Z-z)<4]=0                                  # behind a house: a courtyard
    return out
rows=C.defaultdict(list); taken=[]; stat=C.Counter(); none=[]
for k,at in sorted(spots.items(),key=lambda q:-len(q[1])):
    n=0
    for x,z,r in flocks(at):
        if any(math.hypot(x-a,z-b)<17 for a,b in taken): n+=1; continue
        t=tile_of(x,z)
        if t not in W: continue
        o=origin(t); s=min(9,max(2.6,r*.72)); birds=round(min(80,14+s*s*.95)*(1 if not n else .5)); taken.append((x,z)); rows[t]+=[round((x-o[0])*10),round((z-o[1])*10),round(s*10),birds]; stat['flocks']+=1; stat['birds']+=birds; n+=1
    stat['plazas with pigeons' if n else 'plazas without']+=1
    if not n: none.append(title[k])
print(mapped,'plazas by street name,',len(spots),'with those the city lists'); print(dict(stat)); print('without:',', '.join(none)); print('most in a square',max((len(v)//4 for v in rows.values()),default=0),'; added',sum(len(json.dumps(v)) for v in rows.values())/1e3,'kB')
if WRITE:
    for k,t in W.items():
        t.pop('flocks',None)
        if k in rows: t['flocks']=rows[k]
    squares.save()

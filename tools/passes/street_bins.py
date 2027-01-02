"""Street containers where no map has them, by how many people live around: an estimate, for a city that says in cities/<city>/known.json how it collects its waste.
Usage: CITY=<city> python tools/passes/street_bins.py [--write]
known.json, `bins`:
  floor     square metres of building for each bank of containers, all storeys counted
  mix       what stands in a bank, in order: [kind of waste, how many of ten thousand banks have it], the kinds as in src/nature/nature.js
  without   quarters where waste is collected at the door
A bank stands on the roadway along the kerb, before houses, clear of lanes, junctions, crossings, bus stops, tram tracks, trees and whatever else is there. Parked cars
make room for it, three at most. The denser the houses around, the nearer the next bank. What the map has already stays, and no estimate comes near it.
An estimated container is a row of `things.bins` with a fifth value, 1. May be run again on the finished squares: it lays its own anew, mostly in the same spots. Run it last."""
from finished import Squares
from tramways import rails
from repo import known,world
from things import CAR,LONG,shape
from tiles import ground_edges,origin,outlines,own_side,poly,run,tile_of,way
import collections as C,hashlib,json,math,os,sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np,shapely
from scipy.spatial import cKDTree
from shapely import STRtree

PITCH=1.5; DEEP=1.1; OUT=.65            # from container to container, how deep one is, how far its middle stands off the kerb
STEP=3; AROUND=120; NEAR,FAR=45,160     # metres between the spots looked at, how far the houses count, and how close and how far apart banks may be
HOUSE=14; STREET=6                      # no farther from a house and from a lane than this
CLEAR=dict(bus=12,flag=12,signal=5,metro=5,kiosk=3); AIR=.35; JUNCTION,BEND=10,6; ISLAND=7.5; LANE=CAR+.1; CROSSING=4; CARS=3

def lanes(tiles):
    """The lanes as they are driven: those of a two-way street on their own side, both ways."""
    out=[]
    for k,t in tiles.items():
        for e in ground_edges(t):
            p=way(e,origin(k))
            if len(p)<2: continue
            line=shapely.LineString(p); own=[v/10 for v in e[6]]
            out+=[line.offset_curve(v) if v else line for v in(own if e[2] else [w for v in own_side(own,e[3]/10) for w in(v,-v)])]
    return [l for l in out if not l.is_empty]

def luck(*at):
    """A number from 0 to 1 that hangs on the place alone."""
    return int.from_bytes(hashlib.blake2b(repr(at).encode(),digest_size=6).digest(),'big')/2**48

def drop_estimates(tiles):
    """Takes out what an earlier run has set."""
    for t in tiles.values():
        if rows:=t.get('things',{}).get('bins'): t['things']['bins']=[r for r in rows if len(r)<5]

def houses(tiles,without):
    """The middle of each house and its square metres on all storeys, none where waste is collected at the door, and the outlines."""
    at,floor,walls=[],[],[]
    for k,t in tiles.items():
        hoods=dict(enumerate(t.get('hoods',[])))
        for u in t.get('units',[]):
            p=poly(u[6],origin(k))
            if p.is_empty: continue
            walls.append(p); at.append(p.centroid.coords[0]); floor.append(0 if hoods.get(u[5]) in without else p.area*max(1,u[0]/33))
    return np.array(at).reshape(-1,2),np.array(floor),walls

def junctions(tiles):
    """The ground round the ends of streets, in decimetres of the city: wide where three or more meet, less where one goes on as another."""
    ends=C.Counter(tuple(p) for t in tiles.values() for e in ground_edges(t) for p in e[:2])
    return [shapely.Point(np.array(p)/10).buffer(JUNCTION if n>2 else BEND) for p,n in ends.items() if n>1]

def things(t,o):
    """What stands on a tile whose corner is o, each with the air it needs."""
    spot=lambda r:np.array(r[:2])/10+o
    out=[shapely.Point(spot(r)).buffer(CLEAR[kind]) if kind in CLEAR else shape(kind,r,*spot(r)).buffer(AIR) for kind,rows in t.get('things',{}).items() for r in rows]
    signs=[r for r in t.get('signs',[]) if r[2] in(1,5)]
    return out+[shape(kind,r,*spot(r)).buffer(AIR) for kind,rows in(('tree',t.get('trees',[])),('lamp',t.get('lamps',[])),('sign',signs)) for r in rows]

def paint(t,o):
    """The crossings, stop lines and bike lanes of a tile, with the room that they keep."""
    out=[shapely.LineString(run(line,o)).buffer(air) for name,air in(('bars',CROSSING),('cycle',1)) for line in t.get(name,[]) if len(line)>3]
    return out+[shapely.LineString(np.array(z[:4]).reshape(2,2)/10+o).buffer(CROSSING) for z in t.get('zebra',[])]

def standing(tiles,folder):
    """All that a bank has to keep clear of."""
    out=junctions(tiles)
    for k,t in tiles.items(): out+=things(t,origin(k))+paint(t,origin(k))
    return out+[shapely.LineString(p).buffer(1.7+AIR) for p in rails(folder)]+[shapely.Point(r[:2]).buffer(CLEAR['metro']) for r in json.load(open(os.path.join(folder,'metro.json')))]

def kerbs(pavements):
    """Places every STEP metres along the kerbs: the place, and which way the pavement lies."""
    at,into=[],[]
    for p in pavements:
        for q in shapely.get_parts(p):
            if q.geom_type!='Polygon': continue
            q=shapely.geometry.polygon.orient(q)                      # its inside now lies to the left of every ring
            for ring in(q.exterior,*q.interiors):
                s=np.arange(STEP/2,ring.length,STEP)
                if not len(s): continue
                a,b,m=(shapely.get_coordinates(shapely.line_interpolate_point(ring,(s+d)%ring.length)) for d in(-.5,.5,0)); d=b-a; l=np.hypot(*d.T); ok=l>.97   # not round a corner
                at.append(m[ok]); into.append((np.c_[-d[:,1],d[:,0]]/l[:,None])[ok])
    return np.concatenate(at),np.concatenate(into)

def rects(at,into,long):
    """The ground that a bank `long` metres long takes before each place on the kerb, as polygons."""
    t=np.c_[into[:,1],-into[:,0]]; c=at-into*OUT
    return shapely.polygons(np.stack([c+t*a*long/2+into*b*DEEP/2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))],1))

def untouched(shapes,tree,far=0):
    """Which of the shapes have nothing of the tree within that many metres."""
    shapely.prepare(shapes); parts=np.array_split(np.arange(len(shapes)),max(1,len(shapes)//20000))      # shapely lets go of Python's lock, so threads do
    with ThreadPoolExecutor() as pool: near=list(pool.map(lambda i:i[~np.isin(np.arange(len(i)),tree.query(shapes[i],predicate='dwithin',distance=far)[0])],parts))
    ok=np.zeros(len(shapes),bool); ok[np.concatenate(near)]=True
    return ok

class Town:
    """What the spots for banks are held against."""
    def __init__(self,tiles,folder,without):
        self.pave=STRtree([p for k,t in tiles.items() for p in outlines(t.get('raised',[]),origin(k))])
        self.lanes=STRtree(lanes(tiles))
        self.at,self.floor,walls=houses(tiles,without); self.walls=STRtree(walls); self.full=STRtree(standing(tiles,folder))
        self.cars=[(k,kind,r) for k,t in tiles.items() for kind,rows in t.get('park',{}).items() for r in rows]
        self.parked=STRtree([shape(kind,r,*(np.array(r[:2])/10+origin(k))) for k,kind,r in self.cars])
    def spots(self):
        """Places along the kerb before the houses of a street, with the room for one container at least."""
        at,into=kerbs(self.pave.geometries); g=rects(at,into,PITCH)
        for check in(lambda g:~untouched(g,self.walls,HOUSE),lambda g:~untouched(g,self.lanes,STREET),self.free): ok=check(g); at,into,g=at[ok],into[ok],g[ok]
        # not on an island between two roadways
        ok=untouched(shapely.linestrings(np.stack([at+into*.3,at+into*ISLAND],1)),self.lanes)
        return at[ok],into[ok]
    def free(self,g):
        """Whether the ground lies outside the pavement and clear of lanes and things."""
        ok=untouched(g,self.lanes,LANE); i=np.flatnonzero(ok)
        for tree in(self.full,self.walls): i=i[untouched(g[i],tree)]
        a,b=self.pave.query(g[i],predicate='intersects'); share=np.zeros(len(i)); np.add.at(share,a,shapely.area(shapely.intersection(g[i][a],self.pave.geometries[b]))); ok[:]=False; ok[i]=share<.08*shapely.area(g[i])
        return ok
    def at_kerb(self,at,into,long):
        """Whether both ends of a bank of that length are still by the kerb: not in a bend."""
        t=np.c_[into[:,1],-into[:,0]]*long/2; ends=[shapely.points(at+t*s) for s in(-1,1)]
        return np.logical_and.reduce([~untouched(e,self.pave,.25) for e in ends])
    def apart(self,at,floor):
        """How far the next bank is from each place, by the houses around it, and infinite where nobody needs one."""
        if not len(self.at): return np.full(len(at),np.inf)
        near=cKDTree(self.at); dense=np.array([self.floor[i].sum() for i in near.query_ball_point(at,AROUND,workers=-1)])/(math.pi*AROUND**2)
        home=self.floor[near.query(at,workers=-1)[1]]>0                # the quarter of the nearest house says how its street is served
        with np.errstate(divide='ignore'): r=np.sqrt(.7*floor/dense)   # circles of this width, laid at random until none fits, leave one for each `floor`
        return np.where(home&(r<FAR),np.maximum(r,NEAR),np.inf)

def bank(x,z,mix):
    """The kinds of waste in the bank at a place."""
    return [kind for n,(kind,of) in enumerate(mix) if luck(x,z,n)*10000<of]

def place(town,rules,there):
    """The banks: (middle on the kerb, way into the pavement, kinds). `there` are containers that the map has."""
    at,into=town.spots(); r=town.apart(at,rules['floor']); ok=np.isfinite(r); at,into,r=np.round(at[ok],1),into[ok],r[ok]
    kinds=[bank(x,z,rules['mix']) for x,z in at.tolist()]; long=np.array([len(k)*PITCH for k in kinds]); ok=np.zeros(len(at),bool); cars=np.zeros(len(at),int)
    for l in np.unique(long):
        i=np.flatnonzero(long==l); g=rects(at[i],into[i],l); ok[i]=town.free(g)&town.at_kerb(at[i],into[i],l); np.add.at(cars,i[town.parked.query(shapely.buffer(g,AIR),predicate='intersects')[0]],1)
    i=np.flatnonzero(ok&(cars<=CARS))
    if len(there): i=i[cKDTree(there).query(at[i])[0]>r[i]]
    grid=C.defaultdict(list); out=[]
    for n in sorted(i,key=lambda n:(cars[n]>1,luck(*at[n].tolist()))):              # first where few cars have to go
        x,z=at[n]; cell=(int(x//FAR),int(z//FAR))
        if any(math.dist(at[m],at[n])<min(r[n],r[m]) for a in(-1,0,1) for b in(-1,0,1) for m in grid[cell[0]+a,cell[1]+b]): continue
        grid[cell].append(n); out.append((at[n],into[n],kinds[n]))
    return out

def settle(tiles,town,banks):
    """Writes the banks into their squares and takes the cars away. A container lies in the square it stands on."""
    stat=C.Counter(); gone=set()
    for at,into,kinds in banks:
        t=np.array([into[1],-into[0]]); a=round(math.atan2(*into),2); mid=at-into*OUT
        gone.update(town.parked.query(rects(at[None],into[None],len(kinds)*PITCH)[0].buffer(AIR),predicate='intersects').tolist()); stat['banks']+=1
        for n,kind in enumerate(kinds):
            q=mid+t*(n-(len(kinds)-1)/2)*PITCH; k=tile_of(*q)
            if k in tiles: o=origin(k); tiles[k].setdefault('things',{}).setdefault('bins',[]).append([round((q[0]-o[0])*10),round((q[1]-o[1])*10),a,kind,1]); stat['containers']+=1
    drop={id(town.cars[i][2]) for i in gone}
    for k in {town.cars[i][0] for i in gone}:
        for kind,rows in tiles[k]['park'].items(): tiles[k]['park'][kind]=[r for r in rows if id(r) not in drop]
    stat['parked cars that made room']=len(gone)
    return stat

def main():
    folder=world(); rules=known('bins',None)
    if not rules: sys.exit('no `bins` in known.json: nothing is known of how this city collects its waste')
    squares=Squares(folder); tiles=squares.tiles; drop_estimates(tiles); town=Town(tiles,folder,set(rules['without']))
    there=[np.array(r[:2])/10+origin(k) for k,t in tiles.items() for r in t.get('things',{}).get('bins',[])]
    stat=settle(tiles,town,place(town,rules,there)); stat['from the map']=len(there)
    for n,v in stat.items(): print(f'{v:6} {n}')
    if '--write' in sys.argv: squares.save()

if __name__=='__main__': main()

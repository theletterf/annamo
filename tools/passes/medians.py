"""Fills the gaps between the two carriageways of a Ronda. Usage: CITY=<city> python tools/passes/medians.py [--write]
tools/world/rondas fills a gap of up to 2.7 m between two roads on one level. Where the map draws them further apart, the ground of the
streets above stayed between them, as a ridge three metres tall with a wall on either side. Here such a gap becomes a strip at the height of
the road with a low barrier along both edges. May be run again. Run tools/passes/open_bridges.py first. tests/rondas.test.mjs guards it."""
import collections,math,os,sys
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Polygon,box
from repo import world
from finished import Squares
from open_bridges import below,grid,heights
from tiles import origin,outlines,pack,polygons,run

NAMES=('Ronda Litoral','Ronda de Dalt')
WIDE=6        # metres, the widest gap that is filled
LEVEL=1.3     # metres by which the two roads may differ in height
LOW=90        # centimetres: a wall this low is no ridge

class City:
    def __init__(self):
        self.squares=Squares(os.path.join(world(),'')); self.tiles={k:t for k,t in self.squares.tiles.items() if 'road' in t}
        self.grids={k:grid(t['road']) for k,t in self.tiles.items()}
    def at(self,x,z):
        """The roads at a place of the city, in metres."""
        i,j=math.floor(x/400),math.floor(z/400); return [h/100 for h in heights(self.grids.get(f'{i}_{j}',{}),(x-i*400)*100,(z-j*400)*100)]

def carriageways(city):
    """The one-way halves of the Rondas that run in the open or in a cutting, as lines of the city."""
    return [LineString(p) for k,t in city.tiles.items() for e in t.get('edges',[]) if len(e)>8 and e[8] and e[2] and e[4] in NAMES and len(p:=run(e[5],origin(k)))>1]

def along(line,s):
    """A place on a line and which way it goes there."""
    a,b=(np.array(line.interpolate(np.clip(s+d,0,line.length)).coords[0]) for d in (-1,1)); return (a+b)/2,(b-a)/(math.hypot(*(b-a)) or 1)

def facing(line,lines,tree):
    """Every two metres: a cut across to the nearest carriageway that goes the other way."""
    for s in np.arange(0,line.length,2):
        p,u=along(line,s); best=None
        for i in tree.query(shapely.Point(p).buffer(32)):
            q,v=along(lines[i],lines[i].project(shapely.Point(p))); d=math.hypot(*(q-p))
            if d>4 and u@v<-.85 and abs((q-p)@u)<.3*d and (best is None or d<best[0]): best=(d,q)
        if best: yield p,best[1]

def profile(city,p,q):
    """Places every 20 cm from p to q, and the heights of the roads at each. What passes overhead does not count."""
    n=int(math.hypot(*(q-p))/.2); P=[p+(q-p)*k/n for k in range(n+1)]; y=[city.at(*e) for e in P]; low=min(y[0],default=0)
    return P,[[h for h in l if h<low+3.5] for l in y]

def crossing(city,p,q):
    """The gap on the way from p to q if it lies between two roads on one level: its two ends."""
    P,y=profile(city,p,q); bare=[k for k in range(1,len(P)-1) if not y[k]]
    if not y[0] or not bare or bare[-1]-bare[0]!=len(bare)-1 or len(bare)*.2>WIDE: return None
    i,j=bare[0]-1,bare[-1]+1
    return (P[i],P[j]) if any(abs(h-g)<LEVEL for h in y[i] for g in y[j]) else None

def gaps(city):
    """What lies between the carriageways, one shape for all."""
    lines=carriageways(city); tree=STRtree(lines)
    cuts=[LineString(c).buffer(1.6,cap_style='flat') for l in lines for p,q in facing(l,lines,tree) if (c:=crossing(city,p,q)) is not None]
    return shapely.union_all(cuts)

def surface(road,o,g):
    """The ground that the roads of a tile cover, without those that pass over another."""
    V=np.array(road['v'],float).reshape(-1,3); T=np.array([i for l in road['s'].values() for i in l]).reshape(-1,3)
    T=T[[not below(g,*c) for c in V[T].mean(1)]]; return shapely.union_all(shapely.buffer(shapely.polygons(V[T][:,:,:2]/100+o),.01))

def strip(road,shape,o):
    """Lays a shape over the corners of the roads beside it."""
    v=road['v']; V=np.array(v,float).reshape(-1,3); own={}
    def corner(x,z):
        c=(round((x-o[0])*100),round((z-o[1])*100))
        if c not in own:
            near=np.argmin(np.hypot(V[:,0]-c[0],V[:,1]-c[1])); own[c]=len(v)//3; v.extend([*c,int(V[near,2])])
        return own[c]
    for t in shapely.get_parts(shapely.constrained_delaunay_triangles(shape)):
        a,b,c=list(shapely.geometry.polygon.orient(t,1).exterior.coords)[:3]
        if t.area>.001: road['s'].setdefault('m',[]).extend(corner(*p) for p in (a,b,c))

def barriers(road,shape,o):
    """The walls along a shape become barriers on its edge."""
    n=0
    for w in road['w']:
        kind,x0,z0,x1,z1,l0,l1,h0,h1=w; l=math.hypot(x1-x0,z1-z0)
        if kind!=0 or l<1 or not shape.contains(shapely.Point((x0+x1)/200+o[0]+(z1-z0)/l*.1,(z0+z1)/200+o[1]-(x1-x0)/l*.1)): continue
        dx,dz=round((z1-z0)/l*12),round(-(x1-x0)/l*12); w[:]=[7,x0+dx,z0+dz,x1+dx,z1+dz,l0+30,l1+30,l0+40,l1+40]; n+=1
    return n

def ridge(road,shape,o):
    """Is there a wall along this shape that is more than a kerb?"""
    return any(w[0]==0 and (w[7]+w[8]-w[5]-w[6])/2>LOW and shape.distance(shapely.Point((w[1]+w[3])/200+o[0],(w[2]+w[4])/200+o[1]))<.05 for w in road['w'])

def fill(t,key,whole,g):
    """Fills the gaps of one tile. Returns how many square metres and how many lengths of wall."""
    o=origin(key); near=whole.intersection(box(*o,*(o+400)))
    if near.is_empty: return 0,0
    road=t['road']; parts=[p for p in polygons(near.difference(surface(road,o,g))) if p.area>.5 and ridge(road,p.buffer(.03),o)]
    if not parts: return 0,0
    shape=shapely.union_all(parts); n=barriers(road,shape.buffer(.06),o)
    for p in parts: strip(road,p,o)
    floor=shapely.union_all(outlines(t['cut'][0],o)).difference(shape.buffer(.05))
    t['cut'][0]=[r for p in polygons(floor) if p.area>.2 and (r:=pack(p,o))]
    return shape.area,n

def main(write):
    city=City(); whole=gaps(city); done={k:fill(t,k,whole,city.grids[k]) for k,t in city.tiles.items()}; touched=[k for k,(a,_) in done.items() if a]
    print(round(sum(a for a,_ in done.values())),'m2 of median,',sum(n for _,n in done.values()),'walls lowered in',len(touched),'tiles',' '.join(touched))
    if write: city.squares.save(touched)
if __name__=='__main__': main('--write' in sys.argv)

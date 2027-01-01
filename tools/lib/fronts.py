"""The houses of the finished squares and their street fronts."""
import collections as C,math
import numpy as np,shapely
from shapely.geometry import LineString,Polygon
import frame as G
from finished import each
from tiles import origin,run,walls as along
T=G.TILE
def survey(OUT):   # the houses of the finished squares, their street fronts, and which square each is in
    units=[]; walls=C.defaultdict(list); where={}
    for k,t in each(OUT):
        o=origin(k)
        for u in t.get('units',[]):
            r=run(u[6][0],o)
            if len(r)<3: continue
            units.append((u[2],u[0]/10,shapely.make_valid(Polygon(r)))); where[u[2]]=k
            for x,z,dx,dz,lo,kd in along(u[7]):   # a house without such a front is not in `walls`
                if kd==0 and lo<5 and math.hypot(dx,dz)>25: walls[u[2]].append((x/10+o[0],z/10+o[1],(x+dx)/10+o[0],(z+dz)/10+o[1]))
    return units,walls,where
def fronts(walls,OUT):   # the street fronts as (house, wall), a tree of them in that order, and whether a point lies within the squares
    front=[(b,w) for b,l in walls.items() for w in l]; tree=shapely.STRtree([LineString([w[:2],w[2:]]) for _,w in front])
    L=np.array([origin(k) for k,_ in each(OUT)]); X0,Z0=L.min(0); X1,Z1=L.max(0)+T
    return front,tree,lambda p:X0<p.x<X1 and Z0<p.y<Z1

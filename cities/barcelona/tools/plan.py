"""Decides what the whole-city game covers: everything between the Ronda de Dalt and the Ronda Litoral inside the city limits, and the
old harbour and the beaches below them. Writes plan.json: the outline, the game's own 400 m tiles and the municipal map's tiles they need.
usage: python cities/barcelona/tools/plan.py segment.json division_area.json plan.json"""
import sys,json,math,collections as C
import numpy as np
from shapely.geometry import Polygon,box
import fetch_mtm as M
from overture import name,rows
import frame as G
S,DV,OUT=sys.argv[1:4]
P=C.defaultdict(list)
for r in rows(S):
    for w in('Ronda de Dalt','Ronda Litoral'):
        if name(r).startswith(w): P[w]+=[G.ll(*p[:2]) for p in r['geometry']['coordinates']]
dv=rows(DV); city=next(G.geom(r) for r in dv if name(r)=='Barcelona' and r.get('subtype')=='locality' and r.get('class')=='land')
# the ring, by bearing from its middle, the outer of the two carriageways
c=np.array([p for l in P.values() for p in l]).mean(0); by={}
for l in P.values():
    for p in l:
        d=np.subtract(p,c); a=round(math.degrees(math.atan2(d[1],d[0]))); by[a]=max(by.get(a,(0,0,0)),(math.hypot(*d),*p))
ring=Polygon([by[a][1:] for a in sorted(by)]).buffer(0).buffer(60)
shore=Polygon([G.ll(*p) for p in((2.1755,41.3765),(2.1795,41.3690),(2.1900,41.3660),(2.2050,41.3830),(2.2330,41.4130),(2.2240,41.4180),(2.1990,41.3950),(2.1860,41.3850))])
land=ring.union(shore).intersection(city.buffer(30)); land=max(land.geoms,key=lambda g:g.area) if land.geom_type=='MultiPolygon' else land
T=G.TILE; x0,y0,x1,y1=land.bounds; tiles=[(i,j) for i in range(int(x0//T),int(x1//T)+1) for j in range(int(y0//T),int(y1//T)+1) if land.intersection(box(i*T,j*T,i*T+T,j*T+T)).area>400]
mt=M.sheets(tiles)
hoods=[[name(r),r['subtype'],[[round(v,1) for v in p] for p in max(g.geoms,key=lambda q:q.area).exterior.coords]if g.geom_type=='MultiPolygon' else [[round(v,1) for v in p] for p in g.exterior.coords]] for r in dv if r.get('subtype') in('microhood','macrohood','neighborhood') and not name(r).startswith(('Pla','Jard')) for g in [G.geom(r).simplify(4)] if g.geom_type in('Polygon','MultiPolygon') and g.intersects(land)]
json.dump(dict(land=[[round(v,1) for v in p] for p in land.exterior.coords],tiles=tiles,mtm=sorted(mt),hoods=hoods),open(OUT,'w'),ensure_ascii=False)
print('land km2',round(land.area/1e6,1),'bounds',[round(v) for v in land.bounds],'tiles',len(tiles),'map tiles',len(mt),'neighbourhoods',len(hoods),[h[0] for h in hoods][:80])

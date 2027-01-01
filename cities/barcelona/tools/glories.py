"""The Parc de les Glòries as it was finished in 2025: paths, lawns, beds, fences.

for l in land_use infrastructure; do python tools/fetch/fetch_overture.py WORK 2.1835 41.4000 2.1930 41.4070 $l; done
python cities/barcelona/tools/glories.py WORK [--write]

The municipal map gives the whole park as one lawn. Here its ground is laid anew after OpenStreetMap (through Overture Maps, ODbL): what each
path is paved with, the great lawn, the beds, playgrounds, dog runs and ponds stay where they are. Writes the `green` of the tiles, and
cities/barcelona/drawings/gloriesPlan.js with the outlines that cities/barcelona/drawings/gloriesPark.js plants and fences. What grows in a bed, and the
winding bands on the Rambla dels Encants, are estimates. Safe to run again. Ponds are left out.
Afterwards run tools/world/build_water.py and tools/passes/clear_lanes.py."""
from finished import Squares
from overture import name,rows as fetched,tags
from tiles import area,origin
import json,math,sys
from pathlib import Path
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box,shape
from shapely.ops import unary_union
import frame
WORK=sys.argv[1]; WRITE='--write' in sys.argv; T=400
def rows(l):
    for r in fetched(WORK,l):
        g=r['geometry']; g=shape(g) if isinstance(g,dict) else shapely.from_wkt(g)
        yield r['class'],name(r),tags(r),shapely.make_valid(shapely.transform(shapely.force_2d(g),lambda c:frame.many(c[:,0],c[:,1])))
polys=lambda g:[p for p in getattr(g,'geoms',[g]) for p in getattr(p,'geoms',[p]) if p.geom_type=='Polygon' and p.area>.8]
use=list(rows('land_use')); infra=list(rows('infrastructure'))
PARK=next(g for c,n,_,g in use if n=='Parc de les Glòries' and g.area>5e4)
squares=Squares('public/world'); near={k:t for k,t in squares.tiles.items() if box(*(int(v)*T for v in k.split('_')),*((int(v)+1)*T for v in k.split('_'))).intersects(PARK)}
PAVED=unary_union([area(p,origin(k)) for k,t in near.items() for p in t['raised']]); PAVED=PAVED.buffer(.06).buffer(-.06)
AREA=unary_union([PARK]+[g for c,n,t,g in use if c=='pedestrian' and (PARK.buffer(6).contains(g.centroid) or n=='Rambla dels Encants')]).intersection(PAVED).difference(unary_union([area(p[0],origin(k)) for k,t in near.items() for p in t.get('pond',[])]))

# ---- what lies on the ground, the smallest pieces on top
NODE='Node de Biodiversitat'; AGORA='Àgora Berta Càceres'
def look(c,n,t,g):
    s=t.get('surface')
    if n=='Gran Clariana': return 'grass'
    if n==AGORA: return 'earth' if c=='park' else 'bed'
    if n.startswith('Jardí d'): return 'gravel'
    if c=='pedestrian': return {'paving_stones':'pavers','concrete':'smooth'}.get(s,'earth')
    if c=='garden': return 'bed'
    return {'meadow':'meadow','dog_park':'sand','playground':'playground','pitch':'smooth'}.get(c)
L=[]; beds=[]
for c,n,t,g in use:
    if g.area>5e4 or not AREA.contains(g.centroid) and not(n=='Rambla dels Encants'): continue
    k=look(c,n,t,g)
    if not k: continue
    L.append((g.area,k,g.intersection(AREA)))
    kind='node' if n.startswith(NODE) else 'cactus' if k=='gravel' else 'bamboo' if k=='bed' and Point(2116,-2309).distance(g.centroid)<30 and g.area>300 else 'meadow' if k=='meadow' else 'island' if k=='bed' and Point(2116,-2309).distance(g.centroid)<30 else 'garden' if k=='bed' else None
    if kind and PARK.buffer(1).intersects(g): beds.append([kind,g])
top=Polygon(); out=[]
for _,k,g in sorted(L,key=lambda v:v[0]): out.append([k,g.difference(top)]); top=unary_union([top,g])
out.append(['earth',AREA.difference(top)])   # unnamed ground between the fences and the houses
# the soft ground of the big playground: ochre, with islands of red and green (a street photograph)
P=next(g for c,n,_,g in use if n=='Node Dinàmic'); spots=[('red',2219,-2421,4.2),('green',2227,-2413,3.4),('green',2229,-2422,2.6),('red',2237,-2443,3.8),('green',2243.5,-2438.5,2.8),('green',2236,-2429.5,3.2),('red',2243,-2421,3.2),('green',2226,-2430,2.4)]
for c,x,z,r in spots: out.append(['rubber'+c,Polygon([(x+r*(1.25*math.cos(a)*.77-.85*math.sin(a)*.64),z+r*(1.25*math.cos(a)*.64+.85*math.sin(a)*.77)) for a in np.linspace(0,2*math.pi,20,False)]).intersection(P)])
# the Rambla dels Encants runs along x - z = const; darker bands wind down it
R=unary_union([g for c,n,_,g in use if n=='Rambla dels Encants']).intersection(AREA)
S=np.arange(-40,420,2.); q=math.sqrt(.5); A0=np.array([1890.,-2462.])
for off,amp,wave,w,ph in((-3.2,1.7,31,.55,0),(2.6,2.2,43,.8,1.4),(6.4,1.3,26,.4,3.)):
    v=off+amp*np.sin(S/wave*2*math.pi+ph); band=LineString(np.c_[A0[0]+S*q-v*q,A0[1]+S*q+v*q]).buffer(w,cap_style=2)
    out.append(['band',band.intersection(R)])

n=0
for k,t in near.items():
    o=origin(k); sq=box(*o,*(o+T)); keep=[]
    if not AREA.intersects(sq): continue
    def put(kind,g):
        global n
        for p in polys(shapely.make_valid(g.intersection(sq)).simplify(.08)):
            v=[]
            for r in(p.exterior,*[i for i in p.interiors if Polygon(i).area>.5]):
                a=np.round((np.array(r.coords)[:-1]-o)*10).astype(int); d=np.vstack([a[:1],np.diff(a,axis=0)]); d=d[np.r_[True,np.any(d[1:],axis=1)]]; v.append(d.ravel().tolist())
            keep.append([kind,v]); n+=1
    for kind,p in t.get('green',[]):
        g=area(p,o)
        if kind in('pavers','smooth','band','bed','gravel','earth') or kind.startswith('rubber'): continue   # from an earlier run
        if not g.intersects(AREA): keep.append([kind,p]); continue
        if g.intersection(AREA).area<.02*g.area: keep.append([kind,p]); continue
        put(kind,g.difference(AREA))
    for kind,g in out: put(kind,g)
    t['green']=keep
print(n,'pieces of ground')

# ---- outlines for the drawing
gates=[g for c,n_,t,g in infra if c=='gate']; gap=unary_union([g.buffer(2.2) for g in gates]+[g.buffer(1.7) for c,n_,t,g in infra if c=='bridge'])
fences=[]
for c,n_,t,g in infra:
    if c!='fence' or not PARK.buffer(2).contains(g.centroid): continue
    line=g.exterior if g.geom_type=='Polygon' else g; kind='net' if t.get('height')=='4' or n_=='Node Dinàmic' else 'steel' if t.get('fence_type')=='metal' else 'slats'
    for s in getattr(line.difference(gap),'geoms',[line.difference(gap)]):
        if s.length>1: fences.append([kind,s.simplify(.12)])
for kind,g in beds:   # nobody walks into the woods: a low fence round each
    if kind=='node': fences.append(['low',polys(g)[0].exterior.simplify(.12)])
r1=lambda c:[round(float(v),1) for p in c for v in p[:2]]
meridian=next(g for c,n_,t,g in infra if n_=='Meridià')
js=lambda v:json.dumps(v,separators=(',',':'),ensure_ascii=False)
src='// Written by cities/barcelona/tools/glories.py after OpenStreetMap contributors (ODbL), through Overture Maps. Metres from the start: x, z, x, z ...\n'
src+=f'export const PARK = {js(r1(list(PARK.simplify(.8).exterior.coords)[:-1]))};\n'
src+='/** [what grows there, outline] */\nexport const BEDS = [\n'+''.join(f'  {js([k,r1(list(p.simplify(.15).exterior.coords)[:-1])])},\n' for k,g in beds for p in polys(g))+'];\n'
src+='/** [kind of fence, line], open at the gates */\nexport const FENCES = [\n'+''.join(f'  {js([k,r1(s.coords)])},\n' for k,s in fences)+'];\n'
m=meridian.minimum_rotated_rectangle; src+=f'export const MERIDIAN = {js(r1(list(m.exterior.coords)[:-1]))};\n'
if WRITE:
    Path('cities/barcelona/drawings/gloriesPlan.js').write_text(src)
    squares.save(near)
    print('written',len(src),'bytes of plan')

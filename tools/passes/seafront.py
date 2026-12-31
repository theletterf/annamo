"""The waterfront on two levels, from Carrer de Pepe Rubianes to the Hotel Arts.

python tools/fetch/fetch_overture.py overture 2.180 41.370 2.205 41.392 land_use
python tools/passes/seafront.py overture/land_use.json [--write]

The ground of the game is a grid of 16 m, far too coarse for a wall: the promenade used to slide down to the sand. This writes
public/world/seafront.json: the line of the wall, the heights of the grid as they are above it (`up`) and below it (`low`), what
stands there and where its slabs lie. src/shared/land.js lays the two grounds against each other along the line. No tile is changed, so it
may be rerun at any time, and has to be after a change of heights.json or of the pavements along the sea.

The wall, its stairs, the ramps and the footbridge follow OpenStreetMap (fences, retaining walls, steps), through Overture Maps (ODbL).
The upper heights are those of the street behind (municipal map); the lower ones are read off the beach beyond, where the smoothing of
the grid no longer reaches, and are good to some 30 cm."""
from finished import each,square_files
from overture import rows,tags
from relief import ground
from tiles import area,origin,run
import json,sys
from pathlib import Path
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box
from shapely.ops import unary_union
import frame
W=Path('public/world'); G=16; T=frame.TILE
# along the wall, the beach on the right hand: x, z, height of the promenade, height at the foot, how much of the two counts
LINE=[(2592,412,4.2,4.2,0),(2614,367,5.7,3.9,1),(2671,243.5,6.3,3.7,1),(2722.4,133,6.6,3.6,1),(2774,22,7.1,3.7,1),(2824.6,-86.5,6.9,3.8,1),(2875.4,-197,7,3.9,1),(2903,-256,6.9,4.1,1),(2901,-257,6.9,4.1,1),
      (2924,-288,7,4.2,1),(2934.6,-283.2,7,4.2,1),(2935.8,-295.2,7,4.2,1),(3042,-401,7.9,4.3,1),(3067,-426,8,4.3,1),(3088,-446,7.7,4.3,1),(3101,-433.5,7.4,4.2,1),(3095,-404.5,5.2,3.9,1),(3128,-352,3,3,0)]
# flights beside the wall: the foot of the railing's gap (distance found along the wall), length, width, which way down
STAIRS=[(2621.2,351.3,-1,17),(2672,241.3,-1,9.5),(2723.2,131.3,-1,9.5),(2775.2,19.5,-1,12),(2825.4,-88.3,-1,9.5),(2876.2,-198.8,-1,9.5)]
WIDE=2.4
# free flights and ramps: head, foot, width, steps or not
FLIGHTS=[(2932.8,-284.7,2925.2,-271.4,2.4,1),(2927.8,-286.7,2905,-255.8,6.6,0),(3098,-437.2,3091.6,-404,6.2,1)]
# the footbridge at the Espigó del Gas, which is also the ramp for wheels; its first point is on the promenade
BRIDGE=[(-2,0),(11,0),(11,-21.5),(8,-21.5),(8,-4.4),(4.65,-4.4),(4.65,-25.3)]   # metres from the wall and along it, from the head of the fourth stairs
DECKS=[(2646.5,302.5),(2700.4,191.3),(2753,82)]   # beach platforms with showers, on the municipal map
L=LineString([p[:2] for p in LINE]); S=np.array([L.project(Point(p[:2])) for p in LINE]); S[0]=0; S[-1]=L.length
V,U,K=(np.array([p[i] for p in LINE],float) for i in(2,3,4))
h,Z=ground(W); nz,nx=h.shape
def H(x,z):
    x=x/G-Z['x0']; z=z/G-Z['z0']; i,j=int(x),int(z); a,c=x-i,z-j; p,t=h[j,i],h[j+1,i+1]; q=h[j,i+1] if a>=c else h[j+1,i]; return p+(a*(q-p)+c*(t-q) if a>=c else c*(q-p)+a*(t-q))
def side(l,w): return max(shapely.get_parts(l.buffer(w,single_sided=True,join_style='round')),key=lambda p:p.area)   # positive: towards the sea
low=Polygon(side(L,52).exterior)
assert low.boundary.buffer(.3).contains(L),'the wall must bound the lower ground'
up=[];lo=[]; b=low.buffer(40).bounds; past=lambda p:low.distance(p)==0
for j in range(int(b[1]//G),int(b[3]//G)+2):
    for i in range(int(b[0]//G),int(b[2]//G)+2):
        p=Point(i*G,j*G); far=p.distance(L); s=L.project(p); k=np.interp(s,S,K); v=np.interp(s,S,V); u=np.interp(s,S,U); was=h[j-Z['z0'],i-Z['x0']]; n=(j-Z['z0'])*nx+i-Z['x0']; sea=past(p)
        w=k*(float(far<28) if sea else np.clip((34-far)/16,0,1)); new=was+w*(v-was)
        if round(new,1)!=round(was,1): up.append([n,round(new*10)])
        if sea:
            if far>=26: continue
            e=L.interpolate(s); f=26/max(far,.5); B=H(e.x+(p.x-e.x)*f,e.y+(p.y-e.y)*f) if far>.5 else u; B=min(B,u); new=was+k*(u+(B-u)*far/26-was)
        elif far<26: new=was+k*(u-was)
        else: new=was
        if round(new,1)!=round(was,1): lo.append([n,round(new*10)])
print(len(up),'heights above,',len(lo),'below the wall;',round(L.length),'m of it')
r=lambda c:[round(float(v),2) for q in c for v in q]
# grey slabs instead of the flower tiles of the inner city
walks=[frame.geom(q).buffer(0) for q in rows(sys.argv[1]) if q.get('class') in('pedestrian','plaza') and tags(q).get('surface')=='paving_stones']
near=LineString([(2360,960),(2425,830),(2470,690),*[p[:2] for p in LINE]]).buffer(60)
zone=unary_union([*(g for g in walks if g.intersects(near) and g.area<3e4),side(L,-13),side(L,24),side(shapely.ops.substring(L,L.project(Point(3000,-360)),L.length),52)])
slabs={}; reefs=[]
import re; REEFS=set(json.loads(re.search(r'REEFS = (\[.*?\])',Path('cities/barcelona/landmarks.js').read_text())[1]))   # breakwaters, which the map calls houses
for k,t in each(W): reefs+=[area(u[6][:1],origin(k)) for u in t.get('units',[]) if u[2] in REEFS and u[0]<50]
rocks=unary_union(reefs); reefs=[]
for f in sorted(W.glob('far-*.json')):   # the same ones on the skyline
    for k,l in json.loads(f.read_text()).items():
        for q in l:
            if q[0]<13 and len(q[1])>5:
                a=np.cumsum(np.array(q[1],float).reshape(-1,2),0)/2+origin(k); g=shapely.make_valid(Polygon(a))
                if g.intersects(rocks) and g.intersection(rocks).area>.5*g.area: reefs+=[round(float(v)) for v in a.mean(0)]
for f in map(Path,square_files(W)):
    a,c=map(int,f.stem.split('_'))
    if not box(a*800,c*800,a*800+800,c*800+800).intersects(zone): continue
    for k,t in json.loads(f.read_text()).items():
        o=origin(k); g=zone.intersection(box(*o,*(o+T)))
        if g.is_empty: continue
        P=[area(q,o) for q in t.get('raised',[])]
        if not P: continue
        soft=[area(q,o) for c,q in t.get('green',[])]
        g=unary_union(P).intersection(g).difference(unary_union(soft)).buffer(-.05).simplify(.05)
        l=[[r(np.array(v.coords)[:-1]-o) for v in(q.exterior,*q.interiors)] for q in shapely.get_parts(g) if q.geom_type=='Polygon' and q.area>2]
        if l: slabs[k]=l
        for n,u in enumerate(t.get('units',[])):   # does a house nearby still stand on its ground?
            c0=run(u[6][0],o).mean(0)
            if L.distance(Point(c0))<34 and not past(Point(c0)): print('house near the wall:',u[2],c0.round(),'stands at',u[4]/10,'the wall top there is',round(float(np.interp(L.project(Point(c0)),S,V)),1))
print(sum(len(l) for l in slabs.values()),'pieces of slab paving on',len(slabs),'tiles')
def flight(x,z,way,l):   # along the wall, on its sea side
    s=L.project(Point(x,z)); return [round(s,2),way,l,WIDE]
def at(q,d,s):
    e=L.project(Point(q[:2])); a=L.interpolate(e+s); b=L.interpolate(e-1); c=L.interpolate(e+1); u=np.array([c.x-b.x,c.y-b.y])/2; return [round(a.x-u[1]*d,2),round(a.y+u[0]*d,2)]
out=dict(line=[[x,z] for x,z,*_ in LINE],ring=r(np.array(low.exterior.coords)[:-1]),up=up,low=lo,stairs=[flight(*q) for q in STAIRS],flights=FLIGHTS,bridge=[at(STAIRS[3],*q) for q in BRIDGE],decks=DECKS,slabs=slabs,reefs=reefs)
if '--write' in sys.argv: (W/'seafront.json').write_text(json.dumps(out,separators=(',',':'))); print((W/'seafront.json').stat().st_size,'bytes')
json.dump(out,open('/tmp/seafront.json','w'))

"""Lays sand on the sea beaches and lets them run down into the water.

python tools/fetch/fetch_overture.py overture 2.16 41.34 2.30 41.47 land
CITY=<city> python tools/passes/beaches.py overture/land.json [--write]      with water.json beside it, a pool on the beach is not taken for the sea

The municipal map draws the beaches as pavement that ends in a quay. OpenStreetMap, through Overture Maps (ODbL), has the outline of each one,
and its sea side is the municipal one. They become `beach` among the greens of each tile. The ground along the water is lowered to a beach's
slope, so that the last metres lie under the sea and the quay with them. The slope is an estimate: the survey the heights come from is too
coarse for it. Piers and breakwaters keep their height. Running it again changes nothing. A new build of the city needs it once more, last."""
from finished import Squares,dumps
from overture import name,rows as fetched,tags
from relief import grid,steps
from tiles import area,corners,origin
import json,sys
from pathlib import Path
import cv2,numpy as np,shapely
from shapely.geometry import box
from shapely.ops import unary_union
import frame,pieces
from repo import world
T=frame.TILE; W=Path(world()); G=16
SLOPE=.075; UNDER=7.; SEA=.3; LIFT=.17   # metres of fall per metre; how far out the sand goes on under water; level of the sea; of the sand over the ground
def polys(g): return [p for p in shapely.get_parts(g) if p.geom_type=='Polygon' and p.area>1]
squares=Squares(W); TILES=squares.tiles
rows=[(r,shapely.make_valid(frame.geom(r))) for r in fetched(sys.argv[1]) if r.get('class') in('beach','sand')]
paved=lambda r:tags(r).get('surface') in('asphalt','concrete','paving_stones')
near=lambda g:[k for i in range(int(g.bounds[0]//T),int(g.bounds[2]//T)+1) for j in range(int(g.bounds[1]//T),int(g.bounds[3]//T)+1) if (k:=f'{i}_{j}') in TILES]
floor=lambda k:unary_union([area(p,origin(k)) for p in TILES[k]['floor']]) if 'floor' in TILES[k] else box(*origin(k),*(origin(k)+T))
land=lambda g:unary_union([floor(k).buffer(.06) for k in near(g)])   # the tiles are cut apart; a hair joins them again
beach=[]; names=[]
water=Path(sys.argv[1]).with_name('water.json'); ocean=unary_union([shapely.make_valid(frame.geom(r)) for r in fetched(water) if r.get('subtype')=='ocean']) if water.exists() else None; shore=ocean and ocean.buffer(6)
for r,g in rows:
    if r['class']!='beach' or paved(r): continue
    wide=g.buffer(.8,join_style='mitre')
    if shore and g.distance(ocean)<6: wide=wide.union(g.buffer(6).intersection(shore))   # the two maps may draw the shore some metres apart
    a=wide.intersection(land(g))
    if not a.area or a.area<.5*g.area or a.boundary.intersection(land(g.buffer(30)).boundary.buffer(.3)).length<5: continue   # off the map, or no sea
    beach.append(a); names.append((name(r) or 'without a name',round(a.area)))
resorts=Path(sys.argv[1]).with_name('land_use.json')
if resorts.exists():   # bathing places: what the city's map has for lawn there is sand as well
    lawn=lambda g:unary_union([area(p,origin(k)) for k in near(g) for c,p in TILES[k].get('green',[])])
    beach+=[q for r in fetched(resorts) if r.get('class')=='beach_resort' for g in [shapely.make_valid(frame.geom(r))] for q in polys(g.intersection(lawn(g)).buffer(.3)) if q.area>40]
S=unary_union(beach)
S=unary_union([S,*(g for r,g in rows if r['class']=='sand' and g.area>300 and g.distance(S)<15)])   # what joins them behind
print(len(beach),'beaches,',round(S.area),'m²:',names)
FLOOR=land(S.buffer(60)); COAST=FLOOR.boundary.intersection(S.buffer(1))
if shore and shore.intersects(S): COAST=COAST.intersection(shore)
REST=FLOOR.difference(S.buffer(2)); SOLID=REST.buffer(-1)
for k,t in TILES.items():
    if 'green' in t: t['green']=[g for g in t['green'] if g[0]!='beach']
n=0
for k in near(S):
    o=origin(k); part=unary_union(polys(S.intersection(box(*o,*(o+T)))))   # without the lines and dots where it only touches
    if 'floor' in TILES[k]: part=shapely.intersection(part,unary_union(polys(floor(k))),grid_size=.001)
    new=[['beach',corners(p,o)] for p in polys(part.simplify(.05))]
    if resorts.exists() and new:   # nothing grows under it
        TILES[k]['green']=[[c,q] for c,g in TILES[k].get('green',[]) for a in [area(g,o)] for q in ([g] if not a.intersects(part) else [corners(b,o) for b in polys(a.difference(part))])]
    if new: TILES[k].setdefault('green',[]).extend(new); n+=len(new)
print(n,'pieces')
# the ground, on its grid of 16 m
Z=json.loads((W/'heights.json').read_text()); nx,nz=Z['nx'],Z['nz']
h=grid(Z['d'],nx,nz); was=h.copy(); full=SOLID.buffer(0); shapely.prepare(full); shapely.prepare(S); shapely.prepare(FLOOR)
b=S.buffer(45).bounds
for j in range(int(b[1]//G)-Z['z0'],int(b[3]//G)+2-Z['z0']):
    for i in range(int(b[0]//G)-Z['x0'],int(b[2]//G)+2-Z['x0']):
        if not(0<=i<nx and 0<=j<nz): continue
        p=shapely.Point((i+Z['x0'])*G,(j+Z['z0'])*G); far=p.distance(COAST)
        if far>40 or full.distance(p)<8: continue
        inland=S.contains(p) or FLOOR.contains(p)
        up=far if inland else -min(far,24); want=SEA-LIFT+SLOPE*(up-UNDER)+.1*max(0,up-15); h[j,i]=min(h[j,i],round(want*10))   # steeper behind, up to the promenade
print(int((h!=was).sum()),'points of the ground lowered, by up to',(was-h).max()/10,'m')
def height(x,z):
    x=x/G-Z['x0']; z=z/G-Z['z0']; i,j=int(x),int(z); a,c=x-i,z-j; p,t=h[j,i],h[j+1,i+1]; q=h[j,i+1] if a>=c else h[j+1,i]; return (p+(a*(q-p)+c*(t-q) if a>=c else c*(q-p)+a*(t-q)))/10
edge=[height(*COAST.interpolate(s).coords[0]) for s in np.arange(0,COAST.length,5)] if COAST.length else []
print(f'the sand ends under water along {np.mean(np.array(edge)+LIFT<SEA):.0%} of {COAST.length:.0f} m')
# what now stands in the water
wet=[]
for k in near(S):
    t=TILES[k]; o=origin(k)
    for kind,l in [('trees',t.get('trees',[])),('lamps',t.get('lamps',[])),*(t.get('things') or {}).items(),*(t.get('park') or {}).items()]:
        for a in l:
            x,z=np.array(a[:2])/10+o
            if S.contains(shapely.Point(x,z)): wet.append((kind,round(x),round(z),round(height(x,z)+LIFT-SEA,1)))
print('standing on the sand:',len(wet),'of them in the water:',[w for w in wet if w[3]<.1])
if '--write' in sys.argv:
    squares.save(); Z['d']=steps(h,Z['d']); (W/'heights.json').write_text(dumps(Z))
    # the paper map, a tint of its own as in build_far.py
    c=json.loads((W/'city.json').read_text())['rect']; PX=pieces.PX
    im=pieces.read_map(W); m=np.zeros(im.shape[:2],np.uint8)
    for p in polys(S): cv2.fillPoly(m,[np.rint((np.array(r.coords)-c[:2])/PX*16).astype(np.int32) for r in(p.exterior,*p.interiors)],1,lineType=cv2.LINE_8,shift=4)
    tint=np.array((0xb4,0xdf,0xf0)); on=m>0
    if on.any() and np.abs(im[on].astype(int)-tint).mean()>6: im[on]=tint; print('map pieces',pieces.save_map(W,im,72))

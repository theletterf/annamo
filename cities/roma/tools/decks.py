"""What stands above the streets in the east and the south: the viaducts of the Tangenziale and of Tiburtina, those of Via Cristoforo Colombo and by the Magliana, with the height of every corner, and the lines of the ancient aqueducts.
usage: CITY=roma python cities/roma/tools/decks.py DBT_DIR overture_dir WORK [SQUARES]        after survey.py; writes `decks`, `pillars`, `arcades` and `under` into WORK/river.json, which town.py lists copies next to the city's code, and copies it there itself. With the folder of
the finished squares it also takes out the streets that run along a viaduct: cars drive on the ground, so there they would cross the tracks and yards below"""
import sys,os,json,math,shutil,glob,numpy as np,shapely,pyogrio
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
HERE=os.path.dirname(os.path.abspath(__file__))
import frame as G, heights
from scipy.spatial import cKDTree
D,OV,W=sys.argv[1:4]; T=G.TILE; land=unary_union([box(i*T,j*T,i*T+T,j*T+T) for i,j in json.load(open(W+'/plan.json'))['tiles']]); gr=heights.Ground(W+'/heights.npz')
EAST=land.intersection(unary_union([box(4300,-9600,17200,14000),box(0,-6400,4300,-4000)])); PLACE=unary_union([EAST,land.difference(box(-8000,-9600,17200,16400)),land.intersection(unary_union([box(-8000,-9600,-4800,16400),box(-4800,4000,-1600,16400),box(-19600,11200,-8000,24000),box(-2400,10400,4300,16400),box(-4800,-9600,4300,-4400)])),land.intersection(box(-1600,6400,3200,10400)).difference(box(2200,6380,2360,6520))])   # without the ramps of a car park at the Grotta Perfetta
x0,z0,x1,z1=PLACE.bounds; c=np.array([G.utm(x,z) for x in(x0-100,x1+100) for z in(z0-100,z1+100)]); BB=(*c.min(0),*c.max(0))
polys=lambda g:[g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def layer(n):
    m,_,g,f=pyogrio.raw.read(f'{D}/{n}.shp',bbox=BB); g=shapely.from_wkb(g); return shapely.transform(shapely.force_2d(g),G.loc),g,dict(zip(m['fields'],f))
V,VR,F=layer('AC_VEI'); lv=F['LIVELLO'].astype(str); low=shapely.STRtree([shapely.make_valid(q) for q,l in zip(V,lv) if l=='0']); river=unary_union([shapely.make_valid(q) for q in layer('ASTA_F_ASTA_F_ASU')[0] if q.area>4e5]); decks=[]; pillars=[]
for q,r,l in zip(V,VR,lv):
    if l not in('1','2') or not q.intersects(PLACE) or q.area<150 or q.intersection(river).area>120: continue   # bridges over the river are drawn as such
    q=shapely.make_valid(q); under=[low.geometries[k].intersection(q) for k in low.query(q,predicate='intersects')]; share=sum(u.area for u in under)/q.area; k=shapely.get_coordinates(r,include_z=True); xy,h=G.loc(k[:,:2]),k[:,2]; level=np.ptp(h)<=3
    known=h>3
    if known.any(): h=h[known][cKDTree(xy[known]).query(xy)[1]]
    if len(h)>8: h=np.where(np.abs(h-(m:=np.median(h[cKDTree(xy).query(xy,k=min(9,len(h)))[1]],1)))<5,h,m)   # single corners lie at the height of the sea, or of the street below
    if share<.1 and level: continue   # survey.py makes these roadway
    at=lambda x,z:float(h[np.argmin(np.hypot(xy[:,0]-x,xy[:,1]-z))])
    for p in polys(q.intersection(PLACE)):
        p=p.simplify(.35)
        if p.area<100: continue
        rings=[[round(v,1) for x,z in r.coords[:-1] for v in(x,z,at(x,z))] for r in(p.exterior,*p.interiors)]; decks.append(rings)
        # a pillar about every 24 m along it, on ground no car uses and where a car could pass below
        road=unary_union(under).buffer(1.3) if under else Polygon(); free=p.buffer(-1.4).difference(road); x0,z0,x1,z1=p.bounds
        for x in np.arange(x0//24*24,x1+24,24):
            for z in np.arange(z0//24*24,z1+24,24):
                f=free.intersection(box(x,z,x+24,z+24)); best=None
                for g in polys(f):
                    if g.area>3:
                        o=g.representative_point(); best=max(best or (0,0,0),(g.area,o.x,o.y))
                if best and at(*best[1:])-float(gr(np.array([best[1]]),np.array([best[2]]))[0])>4.5 and all(math.hypot(best[1]-a[0],best[2]-a[1])>13 for a in pillars): pillars.append([round(best[1],1),round(best[2],1),round(at(*best[1:]),1)])
# ---- aqueducts: OpenStreetMap's walls, and the regional map's outlines of monuments that are long and thin
arcades=[]; claudia=[]; rows=json.load(open(OV+'/infrastructure.json'))['rows']; lines=[]; high=[]; tops=[]
for r in rows:
    if dict(tuple(x) for x in r.get('source_tags') or []).get('historic')=='aqueduct':
        g=G.geom(r)
        if 'Line' in g.geom_type: lines.append(g)
        elif 'Claudius' in str((r.get('names') or {}).get('primary')) or g.centroid.x>7200: high.append(g)   # OpenStreetMap outlines the Aqua Claudia, which stands three times as high
for q,tall in[(q,True) for q in high]+[(q,False) for q in layer('MN_MAU_MN_MAU_SUP')[0]]:
    for p in polys(shapely.make_valid(q)):
        if not tall and any(p.dwithin(h,3) for h in high): continue
        a=p.minimum_rotated_rectangle.exterior.coords; e=sorted(math.dist(a[i],a[i+1]) for i in(0,1))
        if not tall and (p.area<20 or 4*math.pi*p.area/p.length**2>.5 or e[1]<9): continue
        o=list(p.simplify(.6).exterior.coords)[:-1]; i,j=max(((i,j) for i in range(len(o)) for j in range(i)),key=lambda t:math.dist(o[t[0]],o[t[1]])); A,B=LineString(o[j:i+1]),LineString((o[i:]+o[:j+1])[::-1]); n=max(1,round(A.length/25))
        (tops if tall else lines).append(LineString([tuple((np.array(A.interpolate(t/n,normalized=True).coords[0])+B.interpolate(t/n,normalized=True).coords[0])/2) for t in range(n+1)]))
hard=unary_union([shapely.make_valid(q).buffer(1.6) for q,l in zip(V,lv) if l=='0' and q.intersects(EAST) and any(q.dwithin(g,4) for g in lines+tops)])
P=W+'/river.json'; o=json.load(open(P)); hard=hard.union(unary_union([LineString(np.reshape(l,(-1,2))).buffer(7) for _,l in o['rampart']]))   # the city's walls are drawn already
for g,out in[(g,arcades) for g in lines]+[(g,claudia) for g in tops]:
    g=g.intersection(EAST).difference(hard)
    out+=[[round(v,1) for q in p.simplify(.7).coords for v in q] for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString' and p.length>7]
# ---- the tracks go on below the station at Tiburtina, which spans them all; survey.py ends them at every house
hall=[shapely.make_valid(q) for q in layer('UN_VOL')[0] if q.area>250 and q.intersects(LineString([(5340,-170),(5520,-420)]).buffer(18))]; hall=unary_union(hall); under=[]
for r in json.load(open(OV+'/segment.json'))['rows']:
    if r.get('subtype')=='rail' and r.get('class')=='standard_gauge' and not any({'is_tunnel'}&set(f['values']) for f in r.get('rail_flags') or []):
        g=G.geom(r).intersection(hall.buffer(1)); under+=[[round(v,1) for q in p.simplify(.25).coords for v in q] for p in getattr(g,'geoms',[g]) if p.geom_type=='LineString' and p.length>6]
o.update(decks=decks,pillars=pillars,arcades=arcades,claudia=claudia,under=under); json.dump(o,open(P,'w'),separators=(',',':')); shutil.copy(P,os.path.join(HERE,'..','river.json')); print('decks',len(decks),'pillars',len(pillars),'tracks under the station',len(under),round(hall.area),'high arches',len(claudia),'aqueducts',len(arcades),round(sum(LineString(np.reshape(a,(-1,2))).length for a in arcades)),'m')
if len(sys.argv)>4:
    up=unary_union([Polygon(np.reshape(d[0],(-1,3))[:,:2]).buffer(1) for d in decks]); shapely.prepare(up); gone=0
    ring=lambda a,o:np.cumsum(np.reshape(a,(-1,2)),0)/10+o; of=lambda q:[int(k)*T for k in q.split('_')]
    files={f:json.load(open(f)) for f in glob.glob(sys.argv[4]+'/[-0-9]*_*.json')}; tiles=[(f,of(q),v) for f,t in files.items() for q,v in t.items() if isinstance(v,dict) and box(*of(q),*np.add(of(q),T)).dwithin(up,T)]
    kerbs=shapely.STRtree([shapely.make_valid(Polygon(ring(p[0],q),[ring(h,q) for h in p[1:]])) for _,q,v in tiles for p in v.get('raised',[])]); paved=lambda l: l.intersection(unary_union(kerbs.geometries[kerbs.query(l,predicate='intersects')])).length   # a street under a viaduct has its roadway and stays
    for f,q,v in tiles:
        keep=[e for e in v.get('edges',[]) for l in [LineString(ring(e[5],q))] if l.intersection(up).length<.6*l.length or paved(l)<.4*l.length]
        if len(keep)<len(v.get('edges',[])): gone+=len(v['edges'])-len(keep); v['edges']=keep; json.dump(files[f],open(f,'w'),ensure_ascii=False,separators=(',',':'))
    ways=unary_union([LineString(ring(e[5],q)) for _,q,v in tiles for e in v.get('edges',[])]).buffer(2.8); shapely.prepare(ways); o['pillars']=[p for p in pillars if not shapely.contains_xy(ways,p[0],p[1])]; json.dump(o,open(P,'w'),separators=(',',':')); shutil.copy(P,os.path.join(HERE,'..','river.json'))
    print('streets taken off the ground',gone,'pillars out of the way of the others',len(pillars)-len(o['pillars']))

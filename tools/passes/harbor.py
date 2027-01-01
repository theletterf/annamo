"""Quays that lie under the streets round them: the canal of el Gorg and the marina of Badalona.

python tools/passes/harbor.py WORK [--write]        WORK keeps the survey, harbor.npz; the first run asks for it, some twenty minutes

The ground of the game is a grid of 16 m, far too coarse for a quay wall 3 m high. This asks the ICGC's survey of the coast (LiDAR, March and
April 2024, bare ground, CC BY 4.0) every 4 m, takes for quay what lies below LEVEL and hangs together with the water, and writes
public/world/harbor.json: for each basin the wall round it (`line`, `ring`) and the heights of the grid above and below it, as in
seafront.json (src/shared/land.js). A house that the wall would cut goes to the side where most of it stands. Where the ground runs down
gently the two sides meet and there is no wall. The survey sees no water: under a quay's edge the ground goes on at the quay's height.
Run it after a change of heights.json, and tools/passes/restand.py after it."""
from finished import each
from tiles import area,origin
import json,re,sys
import relief
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2,numpy as np,shapely
from scipy.spatial import cKDTree
from shapely.geometry import Polygon,box
import frame as F
from catastro import get
W=Path('public/world'); G=16; T=F.TILE; S=4; FINE=4; LEVEL=3.1
SHAM={7012167}   # the register's volumes on the breakwater are no houses
BOX=(6240,-6460,7072,-5440)
# a place on each quay, and the ground to look at: the tracks part the two, the crest of the breakwater closes the marina
BASINS={'canal':((6500,-6240),Polygon([(6240,-6460),(6420,-6460),(6570,-6330),(6690,-6240),(6732,-6160),(6640,-6010),(6560,-6010),(6240,-6260)])),
        'marina':((6790,-6112),Polygon([(6745,-6230),(6880,-6172),(7004,-6134),(6996,-6100),(6900,-5740),(6853,-5548),(6846,-5520),(6610,-5520),(6560,-5570),(6460,-5620),(6460,-5760),(6555,-5860)]))}
work=Path(sys.argv[1])/'harbor.npz'
def ask(p):
    e,n=F.utm(*p); L='model-elevacions-terreny-litoral-lidar-50cm-202403-202404'
    t=get('https://geoserveis.icgc.cat/servei/catalunya/elevacions-litoral/wms',params=dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetFeatureInfo',LAYERS=L,QUERY_LAYERS=L,STYLES='',SRS='EPSG:25831',BBOX=f'{e-.75},{n-.75},{e+.75},{n+.75}',WIDTH=3,HEIGHT=3,X=1,Y=1,INFO_FORMAT='text/plain'))
    m=re.search(r"value_0\s*=\s*'?(-?[\d.]+)",t); v=float(m[1]) if m else -99; return v if v>-50 else np.nan
X,Z=np.arange(BOX[0],BOX[2],S),np.arange(BOX[1],BOX[3],S)
if not work.exists():
    near=shapely.union_all([a.buffer(30) for _,a in BASINS.values()]); shapely.prepare(near); P=[(j,i) for j in range(len(Z)) for i in range(len(X)) if near.contains(shapely.Point(X[i],Z[j]))]; h=np.full((len(Z),len(X)),np.nan)
    with ThreadPoolExecutor(24) as ex:
        for n,((j,i),v) in enumerate(zip(P,ex.map(lambda q:ask((X[q[1]],Z[q[0]])),P))):
            h[j,i]=v
            if n%2000==0: print(n,'of',len(P),flush=True)
    np.savez(work,h=h)
h=np.load(work)['h']; seen=~np.isnan(h)
houses=[]; water=[]
for k,t in each(W):
    o=origin(k)
    if not box(*o,*(o+T)).intersects(box(*BOX)): continue
    houses+=[area(u[6][:1],o) for u in t.get('units',[]) if u[2] not in SHAM]; water+=[area(p[:1],o) for p,_ in t.get('pond',[])]
houses=[g for g in shapely.get_parts(shapely.union_all(houses).buffer(.3).buffer(-.3)) if g.area>30]; water=shapely.union_all(water).buffer(1); shapely.prepare(water)
ground,D=relief.ground(W); nx=D['nx']
XX,ZZ=np.meshgrid(X,Z); on=~shapely.contains_xy(water,XX,ZZ)&seen&(h>.7)      # samples that tell the height of a quay or a street, not of water
out={}
for name,(at,reach) in BASINS.items():
    full=np.where(seen,h,0).astype(np.float32); big=cv2.resize(full,None,fx=FINE,fy=FINE,interpolation=cv2.INTER_LINEAR); H_,W_=big.shape
    fx,fz=(np.arange(W_)+.5)*S/FINE-S/2+BOX[0],(np.arange(H_)+.5)*S/FINE-S/2+BOX[1]; fx,fz=np.meshgrid(fx,fz); m=((big<LEVEL)&shapely.contains_xy(reach,fx,fz)).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); _,lab=cv2.connectedComponents(m); i,j=int((at[0]-BOX[0]+S/2)/S*FINE),int((at[1]-BOX[1]+S/2)/S*FINE); assert lab[j,i],name
    c,_=cv2.findContours((lab==lab[j,i]).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(c,key=cv2.contourArea)[:,0].astype(float); ring=Polygon((c+.5)*S/FINE-S/2+BOX[:2]).buffer(0)
    for g in houses:
        if ring.buffer(1).intersects(g) and not ring.contains(g): ring=ring.union(g.buffer(.4,join_style='mitre')) if ring.intersection(g).area>.5*g.area else ring.difference(g.buffer(.4,join_style='mitre'))
    ring=max(shapely.get_parts(ring.buffer(-1.5).buffer(3).buffer(-1.5)),key=lambda g:g.area); ring=shapely.geometry.polygon.orient(Polygon(ring.exterior).simplify(2));   # the quay to the left of the wall
    shapely.prepare(ring)
    inside=shapely.contains_xy(ring,XX,ZZ); off=shapely.distance(ring.exterior,shapely.points(XX,ZZ)); up=[];low=[]; b=ring.buffer(40).bounds
    trees=[(cKDTree(np.c_[XX[k],ZZ[k]]),h[k]) for k in (on&~inside&(off>2)&(h>LEVEL-.9),on&inside&(off>2)&(h<LEVEL+.4))]
    line=[]; e=shapely.segmentize(ring.exterior,6).coords   # no wall across the water
    for a,c in zip(e[:-1],e[1:]):
        if trees[0][0].query(((a[0]+c[0])/2,(a[1]+c[1])/2))[0]>9:
            if line and line[-1]: line.append(None)
        else: line+=[*([] if line and line[-1] else [a]),c]
    if line[-1] is None: line.pop()
    line=[v and [round(float(v[0]),2),round(float(v[1]),2)] for v in line]
    near=cKDTree(np.c_[XX[on],ZZ[on]]); tall=h[on]
    for J in range(int(b[1]//G),int(b[3]//G)+2):
        for I in range(int(b[0]//G),int(b[2]//G)+2):
            p=(I*G,J*G); q=shapely.Point(p); n=(J-D['z0'])*nx+I-D['x0']; was=ground[J-D['z0'],I-D['x0']]; far=ring.exterior.distance(q); mine=ring.contains(q)
            c=ring.exterior.interpolate(ring.exterior.project(q)); s=near.query_ball_point((c.x,c.y),7); here=near.query_ball_point(p,7)
            if far<26 and s and here and np.ptp(tall[s])<1.5:   # a gentle way down: one ground, no wall
                y=round(float(tall[here].mean())*10); up.append([n,y]); low.append([n,y]); continue
            for side,(t,v) in enumerate(trees):
                a,k=t.query(p,k=12 if side else 5); y=float((v[k]/(a+3)).sum()/(1/(a+3)).sum())
                if side and (mine or far<26) and a[0]<40: low.append([n,round(y*10)])
                elif not side and far<26:
                    w=1 if mine else np.clip((26-far)/10,0,1); y=was+(y-was)*w
                    if round(y,1)!=round(was,1): up.append([n,round(y*10)])
    out[name]=dict(line=line,ring=[round(float(v),2) for c in ring.exterior.coords[:-1] for v in c],up=up,low=low); print(name,round(ring.area),'m2,',len(line),'corners;',len(up),'heights above,',len(low),'below')
if '--write' in sys.argv: (W/'harbor.json').write_text(json.dumps(out,separators=(',',':'))); print((W/'harbor.json').stat().st_size,'bytes')

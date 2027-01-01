"""Streets on two levels: where a retaining wall parts the two roads of one street.

CITY=barcelona PYTHONPATH=tools/lib:tools/passes python cities/barcelona/tools/split_street.py WORK [--write]

WORK keeps the survey, <name>.npz; the first run asks for it, about a minute. The ground of the game is a grid of 16 m, far too coarse for a
wall. This asks the ICGC's survey of Catalonia (LiDAR 2021-2023, bare ground, CC BY 4.0) every 4 m along the wall, lays one grid through what
lies above it and another through what lies below, as near to both as triangles of 16 m allow, and writes them into public/world/harbor.json
beside the quays of tools/passes/harbor.py (src/shared/land.js). `line` is the retaining wall of OpenStreetMap (ODbL), moved a metre to where
the survey has it; the lower street lies to its left. Run it after harbor.py, and tools/passes/restand.py after it."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json,re,sys
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon
import frame,relief
from catastro import get
W=Path('public/world'); G=16; REACH=30
# Carrer de Josep Sangenís below Carrer de Sant Dalmir. It steps back behind the stairs between the two.
STREETS={'sangenis':[(-941.3,-4725),(-1005.2,-4659.3),(-1004,-4658.1),(-1012.6,-4649.3),(-1013.8,-4650.5),(-1035.4,-4628.1),(-1039.3,-4624.6),(-1047.8,-4617.6),(-1057.5,-4610.4),(-1063.9,-4606.7),(-1077.4,-4600.2),(-1085,-4595.9),(-1090,-4594.2),(-1098.3,-4592.9)]}
def ask(p):
    e,n=frame.utm(*p); L='model-elevacions-terreny-catalunya-lidar-1m-2021-2023'
    t=get('https://geoserveis.icgc.cat/servei/catalunya/elevacions-territorial/wms',params=dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetFeatureInfo',LAYERS=L,QUERY_LAYERS=L,STYLES='',SRS='EPSG:25831',BBOX=f'{e-1.5},{n-1.5},{e+1.5},{n+1.5}',WIDTH=3,HEIGHT=3,X=1,Y=1,INFO_FORMAT='text/plain'))
    m=re.search(r"value_0\s*=\s*'?(-?[\d.]+)",t); return float(m[1]) if m else np.nan
def weights(p):
    """The three corners of the ground there and how much each counts, as H() in src/shared/land.js."""
    x,z=p[0]/G,p[1]/G; i,j=int(np.floor(x)),int(np.floor(z)); a,b=x-i,z-j
    return [((i,j),1-a),((i+1,j),a-b),((i+1,j+1),b)] if a>=b else [((i,j),1-b),((i,j+1),b-a),((i+1,j+1),a)]
def survey(store,L):
    """Places within reach of the wall and their heights, asked for once and then kept."""
    if not store.exists():
        b=L.buffer(REACH).bounds; P=[(x,z) for x in np.arange(b[0],b[2],4) for z in np.arange(b[1],b[3],4) if 1.5<L.distance(Point(x,z))<REACH]
        with ThreadPoolExecutor(20) as ex: np.savez(store,p=P,y=list(ex.map(ask,P)))
    s=np.load(store); ok=~np.isnan(s['y']); return s['p'][ok],s['y'][ok]
class Fit:
    """Least squares for the two grounds. Unknown: the height of each corner of the grid, (corner, side)."""
    def __init__(self): self.rows=[]; self.at={}
    def row(self,w,y,*parts): self.rows.append((w,y,[(self.at.setdefault((c,side),len(self.at)),k*f) for p,side,f in parts for c,k in weights(p)]))
    def solve(self):
        A=np.zeros((len(self.rows),len(self.at))); B=np.zeros(len(self.rows))
        for n,(w,y,l) in enumerate(self.rows):
            B[n]=w*y
            for k,f in l: A[n,k]+=w*f
        return np.linalg.lstsq(A,B,rcond=None)[0]
def grounds(L,ring,P,Y,h,D):
    """The fitted heights, {(corner, side): metres}, and how far off they are near the wall."""
    F=Fit()
    for p,y in zip(P,Y): F.row(3 if L.distance(Point(p))<12 else .5,y,(p,int(ring.contains(Point(p))),1))
    for p in shapely.segmentize(ring.exterior,3).coords:   # where the outline is no wall, both grounds are one
        if L.distance(Point(p))>.5: F.row(6,0,(p,0,1),(p,1,-1))
    for (c,side),k in F.at.items():   # far from the wall the ground stays as it was
        far=L.distance(Point(c[0]*G,c[1]*G)); F.rows.append((20 if far>REACH-2 else .3,h[c[1]-D['z0'],c[0]-D['x0']],[(k,1)]))
    v=F.solve(); return {c:float(v[k]) for c,k in F.at.items()},[abs(sum(v[k]*f for k,f in l)-y) for w,y,l in F.rows if w==3]
def split(name,wall,h,D,work):
    L=LineString(wall); ring=max(shapely.get_parts(Polygon(L.buffer(REACH+4,single_sided=True).exterior).buffer(0)),key=lambda g:g.area)
    P,Y=survey(work/f'{name}.npz',L); fit,off=grounds(L,ring,P,Y,h,D); print(name,round(L.length),'m;',len(Y),'heights asked; within 12 m of the wall off by',np.percentile(off,[50,90,100]).round(2))
    up,low=([[(c[1]-D['z0'])*D['nx']+c[0]-D['x0'],round(y*10)] for (c,side),y in fit.items() if side==q] for q in(0,1))
    return dict(line=[list(p) for p in wall],ring=[round(float(q),2) for c in ring.exterior.coords[:-1] for q in c],up=up,low=low,look='brick')
def main(work,*args):
    out=json.loads((W/'harbor.json').read_text()); h,D=relief.ground(W)
    for name,wall in STREETS.items(): out[name]=split(name,wall,h,D,Path(work))
    if '--write' in args: (W/'harbor.json').write_text(json.dumps(out,separators=(',',':')))
if __name__=='__main__': main(*sys.argv[1:])

"""What every part of a square works with: the arguments, the frame, the source files and small helpers for shapes. All is in metres round the
middle of the 800 m square, and handed over from the tiles' corners only in write.py."""
import frame as G0,heights,json,math,numpy as np,os,pickle,shapely,sys,time,zlib
from shapely.geometry import MultiLineString,Polygon,box
from shapely.ops import linemerge as _lm
from overture import name,rows,tags

def linemerge(g): return g if getattr(g,'is_empty',False) or getattr(g,'geom_type','')=='LineString' else _lm(g if not hasattr(g,'geom_type') else MultiLineString([l for l in parts(g,'LineString') if l.length>0]))   # one line needs no joining
CI,CJ=int(sys.argv[1]),int(sys.argv[2]); OV=CITY=f'{sys.argv[3]}/{CI}_{CJ}'; MTM,HTS,PLAN,OUT=sys.argv[4:8]
_s=MTM if MTM.endswith('.pkl') else f'{MTM}/{CI}_{CJ}.pkl'; SV=pickle.load(open(_s,'rb')) if os.path.exists(_s) else None; NAME=G0.CITY; CORE=400; R=CORE+130.; CX,CZ=CI*800+400,CJ*800+400   # the middle of the square; all is worked out round it, and handed over from the tiles' corners
t0=time.time(); log=lambda *a:print(f'{time.time()-t0:5.0f}s',*a,flush=True)
plan=json.load(open(PLAN)); MINE=[(i,j) for i,j in plan['tiles'] if i//2==CI and j//2==CJ]; LAND=shapely.transform(Polygon(plan['land']).buffer(35),lambda c:c-(CX,CZ)); RELIEF=heights.Ground(HTS); ground=lambda x,z:RELIEF(np.asarray(x)+CX,np.asarray(z)+CZ)
loc=lambda a:G0.loc(a)-(CX,CZ)
llp=lambda r:shapely.transform(G0.geom(r),lambda c:c-(CX,CZ))
def nearest(T,p,far):   # nothing near, nothing at all, or a line without length: no answer
    return T.query_nearest(p,max_distance=far) if T is not None and len(T.geometries) and math.isfinite(p.x+p.y) else []
area=box(-R,-R,R,R); wide=box(-R-40,-R-40,R+40,R+40)
rnd=lambda *k:((zlib.crc32(repr(k).encode())*2654435761>>7)%100003)/100003
dm=lambda v:int(round(v*10)); flat=lambda cs:[dm(v) for p in cs for v in p[:2]]
def parts(g,t):
    if g is None or g.is_empty: return []
    if g.geom_type==t: return [g]
    return [p for x in getattr(g,'geoms',[]) for p in parts(x,t)]
def firm(op):   # the odd outline touches itself: mend it and go on
    was=getattr(shapely.geometry.base.BaseGeometry,op)
    def f(a,b,*k,**kw):
        try: return was(a,b,*k,**kw)
        except shapely.errors.GEOSException: return was(shapely.set_precision(shapely.make_valid(a),.002),shapely.set_precision(shapely.make_valid(b),.002),*k,**kw)
    setattr(shapely.geometry.base.BaseGeometry,op,f)
for _n in('intersection','difference','union'): firm(_n)
polys=lambda g:parts(g,'Polygon'); lines=lambda g:parts(g,'LineString')
_c={}
def L(n):
    if n not in _c: _c[n]=rows(OV,n) if os.path.exists(f'{OV}/{n}.json') or not SV else []
    return _c[n]
Q=L
H=lambda n:4.6+(n-1)*3.2

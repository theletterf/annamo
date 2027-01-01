"""What the game needs of the city as a whole, from the built squares: the skyline, the heights, the paper map, names, stations and finds.
usage: python build_far.py plan.json heights.npz relief.npz ortho.webp squares_dir out_dir      (out_dir also gets the squares)"""
from repo import ROOT
import sys,os,json,glob,math,shutil,collections as C,numpy as np,cv2,shapely
from concurrent.futures import ProcessPoolExecutor
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
from shapely.prepared import prep
import frame as G, heights, pieces
from skyline import skyline
from paper_buildings import building_spills, paint_spills
T=G.TILE; PX=1.6; RECT=None
if os.path.basename(sys.argv[0])=='build_far.py': PLAN,HTS,REL,ORT,SQ,OUT=sys.argv[1:7]; plan=json.load(open(PLAN)); RECT=json.load(open(ORT+'.json'))   # enlarge.py borrows tile() and brings its own RECT and BASE
def pts(r): return np.cumsum(np.array(r,float).reshape(-1,2),0)/10
def polys(g): return [g] if g.geom_type=='Polygon' else [p for p in getattr(g,'geoms',[]) if p.geom_type=='Polygon']
def tile(a):
    key,t=a; i,j=map(int,key.split('_')); o=np.array([i*T,j*T]); names=[]; docks=[]
    far=skyline(t)
    for nm,L in t.get('names',[]):
        for r in L:
            q=pts(r)+o; d=np.hypot(*np.diff(q,axis=0).T)
            for k in np.flatnonzero(d>28): a=q[k+1]-q[k]; w=math.atan2(a[1],a[0]); w=w+math.pi if abs(w)>math.pi/2 else w; m=(q[k]+q[k+1])/2; names.append([nm,round(m[0]),round(m[1]),round(w,2),round(float(d[k]))])
    for r in (t.get('things') or {}).get('dock',[]): docks.append([round(r[0]/10+o[0]),round(r[1]/10+o[1]),r[3]])
    # its piece of the paper map
    N=round(T/PX); K=4; im=np.empty((N*K,N*K,3),np.uint8); x0,y0=round((o[0]-RECT[0])/PX),round((o[1]-RECT[1])/PX); im[:]=(0xf1,0xf8,0xfb)
    if t.get('floor') is not None: b=BASE[y0:y0+N,x0:x0+N]; im[:b.shape[0]*K,:b.shape[1]*K]=b.repeat(K,0).repeat(K,1)   # past the edge, land or sea as the photograph has it
    col=lambda s:tuple(int(s[k:k+2],16) for k in(4,2,0)); I=lambda r:np.round(pts(r)/PX*K*16).astype(np.int32); F=lambda rs,c:cv2.fillPoly(im,[I(r) for r in rs],col(c),lineType=cv2.LINE_8,shift=4)
    for p in t.get('floor') or []: F(p,'fbf8f1')
    for p in t.get('raised',[]): F(p,'e9e3d8')
    for c,p in t.get('green',[]): F(p[:1],'e3c7a6' if c in('pitch','court','hard','padel','playground') else 'f0dfb4' if c in('beach','sand','gravel','earth') else 'eae4d9' if c in('pavers','smooth','band') else 'e3c7a6' if c.startswith('rubber') else 'b9cf9b')
    for p,_ in t.get('pond',[]): F(p[:1],'8fc0cf')
    for u in t.get('units',[]): F(u[6][:1],'cdb9a0')
    return key,far,names,docks,cv2.resize(im,(N,N),interpolation=cv2.INTER_AREA),list(building_spills(key,t))
BASE=None
def square(f): return [tile(a) for a in json.load(open(f)).items()]
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); FAR=C.defaultdict(dict); names=C.defaultdict(list); docks=[]; W,HH=round((RECT[2]-RECT[0])/PX),round((RECT[3]-RECT[1])/PX); M=np.empty((HH,W,3),np.uint8); M[:]=(0xda,0xe6,0xea); fs=[f for f in glob.glob(SQ+'/*_*.json')]; have=[]; spills=[]
    o=cv2.imread(ORT); wet=(o.max(2)>250)|((o[...,0].astype(int)-o[...,2]>12)&(o.sum(2)<330)); wet=cv2.morphologyEx(wet.astype(np.uint8),cv2.MORPH_OPEN,np.ones((9,9))); M[cv2.resize(wet,(W,HH),interpolation=cv2.INTER_NEAREST)>0]=(0xcf,0xc0,0x8f)
    BASE=M.copy()
    with ProcessPoolExecutor(4) as ex:
        for res in ex.map(square,fs):
            for key,far,nm,dk,im,overflow in res:
                spills.extend(overflow)
                i,j=map(int,key.split('_')); have.append([i,j]); FAR[i>>2,j>>2][key]=far; docks+=dk; x,y=round((i*T-RECT[0])/PX),round((j*T-RECT[1])/PX); M[y:y+im.shape[0],x:x+im.shape[1]]=im
                for n in nm: names[n[0]].append(n[1:])
    for (a,b),d in FAR.items(): json.dump(d,open(f'{OUT}/far-{a}_{b}.json','w'),separators=(',',':'))
    paint_spills(M,RECT,spills)
    paper=pieces.write_map(M,RECT,OUT); ortho=pieces.write_ortho(cv2.imread(ORT),RECT,OUT,tiles=have)
    st=[]
    for n,l in names.items():   # each name once every few hundred metres, on its longest straight
        l.sort(key=lambda s:-s[3]); kept=[]
        for s in l:
            if all(math.hypot(s[0]-k[0],s[1]-k[1])>330 for k in kept): kept.append(s)
        st+=[[n,*s] for s in kept]
    st.sort(key=lambda s:-s[4]); g=np.load(HTS); h=np.round(g['h']*10).astype(int); d=np.diff(h,axis=1,prepend=np.r_[0,h[:-1,0]][:,None]); json.dump(dict(nx=h.shape[1],nz=h.shape[0],x0=int(g['x0']),z0=int(g['z0']),d=[int(v) for v in d.ravel()]),open(f'{OUT}/heights.json','w'),separators=(',',':'))
    # the country round the city
    gr=heights.Ground(HTS); r=np.load(REL); s=100; X0,X1,Z0,Z1=(min(t[0] for t in have)*T-7200)//400*400,(max(t[0] for t in have)*T+T+7600)//400*400,(min(t[1] for t in have)*T-7200)//400*400,(max(t[1] for t in have)*T+T+7200)//400*400; X,Z=np.meshgrid(np.arange(X0,X1+1,s),np.arange(Z0,Z1+1,s)); n=2**int(r['z']); lon=G.lon0+X/G.kx; lat=G.lat0-Z/G.ky; cx=((lon+180)/360*n-int(r['x0']))*256; cy=((1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-int(r['y0']))*256
    e=cv2.GaussianBlur(r['h'],(0,0),1.6)[np.clip(cy.astype(int),0,r['h'].shape[0]-1),np.clip(cx.astype(int),0,r['h'].shape[1]-1)]; e=np.where(e>8,e-8,e*.5); inn=np.zeros(X.shape,bool); H2=(g['x0']+5)*16,(g['x0']+h.shape[1]-6)*16,(g['z0']+5)*16,(g['z0']+h.shape[0]-6)*16; inn=(X>H2[0])&(X<H2[1])&(Z>H2[2])&(Z<H2[3]); e=np.where(inn,gr(X,Z),e); e=np.where(e<.9,-6,e)
    if plan.get('sea'): out=unary_union([Polygon(p).buffer(0) for p in plan['sea']]); e=np.where(shapely.contains_xy(out,X,Z),-6,np.maximum(e,1.2))   # where the map says so, and not wherever the land is low
    e=np.round(e).astype(int); ed=np.diff(e,axis=1,prepend=np.r_[0,e[:-1,0]][:,None])
    import re; src=open(os.path.join(ROOT,f'cities/{G.CITY}/facts.js')).read(); ts={tuple(t) for t in have}; finds=[] # FINDS there: name, longitude, latitude, how near counts
    for nm,lo,la,rad in re.findall(r"\['([^']+)', ([\d.]+), ([\d.]+), (\d+)\]",src):
        x,z=G.ll(float(lo),float(la)); (finds.append([nm,round(x),round(z),int(rad)]) if (int(x//T),int(z//T)) in ts else print('out of the map:',nm))
    hoods=[]; land=Polygon(plan['land']).buffer(0)
    for nm,k,p in plan['hoods']:
        q=Polygon(p).buffer(0).intersection(land)
        if k!='macrohood' and q.area>9e4 and 'istricte' not in nm: c=q.representative_point(); hoods.append([nm,round(c.x),round(c.y),q.area])
    hoods.sort(key=lambda q:-q[3]); u={}; [u.setdefault((d[0]//4,d[1]//4),d) for d in docks]
    json.dump(dict(rect=RECT,ortho=ortho,paper=paper,tiles=sorted(have),docks=list(u.values()),streets=st,count=len(names),hoods=[q[:3] for q in hoods],finds=finds,beyond=dict(n=X.shape[1],m=X.shape[0],s=s,x0=X0,z0=Z0,d=[int(v) for v in ed.ravel()])),open(f'{OUT}/city.json','w'),separators=(',',':'),ensure_ascii=False)
    [shutil.copy(f,OUT) for f in fs if os.path.abspath(f)!=os.path.abspath(os.path.join(OUT,os.path.basename(f)))]
    sz=lambda p:round(sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/{p}'))/1e6,2); print('tiles',len(have),'houses far',sum(len(l) for d in FAR.values() for l in d.values()),'streets',len(names),'labels',len(st),'stations',len(u),'finds',len(finds),'| MB squares',sz('[-0-9]*_*.json'),'far',sz('far-*'),'map',sz('paper*'),'city',sz('city.json'),'heights',sz('heights.json'),'ortho',sz('ortho-*'),'files',len(os.listdir(OUT)))

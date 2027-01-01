"""Open ground that no map draws: woods, scrub, meadows and bare earth instead of the pavement a build lays there.
Usage: python tools/passes/land_cover.py WORK PLAN [--write]
Land cover of Catalonia by the ICGC (Cobertes del Sòl 2024, CC BY 4.0), read off its map service into WORK/cover.npz the first time. PLAN is the plan.json of tools/world/town.sh:
nothing outside its squares changes. What OpenStreetMap has drawn stays; a pavement's width along kerbs and a step round houses stay paved. The new woods go into forest.json too.
In parks, on works and sports grounds and between scattered houses the land cover does not tell lawns from
squares: there the ICGC's infrared photograph (CC BY 4.0) does, for only what grows is bright in it.
What is bare in a park that is mostly green is sand; a bare square stays paved. Runs on the finished squares; run it once, for it takes its own meadows for drawn ones."""
from repo import world
from tiles import origin, pack, poly
import base64,collections as C,glob,io,json,math,os,sys,urllib.request
import numpy as np,shapely
from PIL import Image
from scipy.ndimage import uniform_filter
import frame as G
WMS='https://geoserveis.icgc.cat/servei/catalunya/{}/wms?SERVICE=WMS&VERSION=1.3.0&FORMAT=image/png&'; LAYER='cobertes_2024'; STEP=2; N=400//STEP; MIXED=(25,26,27,28); LAWN,PARK,SAND=99,26,98
# the legend's rows, in its order from 1
KIND={**dict.fromkeys((7,8,9,11,12,13,15),'forest'),**dict.fromkeys((3,4,5,10,17),'scrub'),**dict.fromkeys((1,2,14),'meadow'),**dict.fromkeys((6,16,18,29,30,32,SAND),'earth'),LAWN:'grass'}; WOOD={'forest':1,'scrub':2}
def picture(q,service='cobertes-sol'):
    a=np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(WMS.format(service)+q,headers={'User-Agent':'map-tool/1.0'}),timeout=90).read())).convert('RGBA')).astype(int); return np.where(a[...,3:]>0,a[...,:3],255)

def legend(img):
    """The colours of the boxes down the left side of the legend, from top to bottom."""
    col=[tuple(c) for c in img[:,15].tolist()]; at=[i for i in range(1,len(col)) if col[i]!=col[i-1]]
    return [col[a] for a,b in zip(at,at[1:]) if b-a>5 and col[a]!=(255,255,255)]

def fetch(tiles,file):
    if not os.path.exists(file):
        colours=np.array(legend(picture(f'REQUEST=GetLegendGraphic&SLD_VERSION=1.1.0&LAYER={LAYER}'))); assert len(colours)==41,len(colours); out={}
        for i,j in tiles:
            c=[G.utm(x,z) for x in(i*400,i*400+400) for z in(j*400,j*400+400)]; e0,n0=np.floor(np.min(c,0)); e1,n1=np.ceil(np.max(c,0)); w,h=int(e1-e0),int(n1-n0)
            q=f'REQUEST=GetMap&CRS=EPSG:25831&BBOX={e0},{n0},{e1},{n1}&WIDTH={w}&HEIGHT={h}&STYLES=&LAYERS='; img=picture(q+LAYER); red=picture(q+'ortofoto_infraroig_vigent','orto-territorial')
            x,z=np.meshgrid(i*400+(np.arange(N)+.5)*STEP,j*400+(np.arange(N)+.5)*STEP); p=G.F@np.stack([x.ravel(),z.ravel()])+np.array([[G.e0],[G.n0]])
            at=np.clip((n1-p[1]).astype(int),0,h-1),np.clip((p[0]-e0).astype(int),0,w-1); v=img[at]; near,seen=red[at][:,0],red[at][:,1]; d=np.abs(v[:,None]-colours[None]).sum(2)
            c=np.where(d.min(1)<12,d.argmin(1)+1,0).reshape(N,N)
            grows=uniform_filter(((near-seen)/(near+seen+1)>.12).reshape(N,N).astype(float),5)>.5; bare=(c==PARK)&~grows&(uniform_filter(grows.astype(float),41)>.35)
            out[f'{i}_{j}']=np.where(grows&np.isin(c,MIXED),LAWN,np.where(bare,SAND,c)).astype(np.uint8)
        np.savez_compressed(file,**out)
    return np.load(file)

def shapes(cells,o):
    """The cells that are true, as one outline: rows are joined into bars first."""
    bars=[]
    for r,row in enumerate(cells):
        e=np.flatnonzero(np.diff(np.r_[0,row.astype(int),0])); bars+=[(a,r,b,r+1) for a,b in e.reshape(-1,2)]
    if not bars: return shapely.Polygon()
    b=np.array(bars)*STEP+np.tile(o,2); return shapely.union_all(shapely.box(*b.T)).buffer(2.5).buffer(-2.5).simplify(1.6)

def main(work,plan,write):
    WORLD=os.path.join(world(),''); tiles=json.load(open(plan))['tiles']; cover=fetch(tiles,os.path.join(work,'cover.npz')); stat=C.Counter()
    FILES={f:json.load(open(f)) for f in sorted(glob.glob(WORLD+'[-0-9]*_*.json'))}; W={k:t for d in FILES.values() for k,t in d.items()}; F=json.load(open(WORLD+'forest.json'))
    for i,j in tiles:
        k=f'{i}_{j}'; t=W.get(k)
        if t is None: continue
        o=origin(k); near=[(n,origin(n)) for a in(-1,0,1) for b in(-1,0,1) if (n:=f'{i+a}_{j+b}') in W]; wide=shapely.box(*(o-10),*(o+410))
        get=lambda f:shapely.union_all([g for n,q in near for g in f(W[n],q) if g.intersects(wide)])
        pave=get(lambda t,q:[poly(p,q).buffer(.05) for p in t.get('raised',[])]); keep=get(lambda t,q:[poly(p,q).buffer(.3) for _,p in t.get('green',[])]+[poly(p,q) for p,*_ in t.get('pond',[])]+[poly(u[6],q).buffer(1.3) for u in t.get('units',[])])
        bare=pave.intersection(wide).buffer(-2.4).difference(keep).intersection(shapely.box(*o,*(o+400))); cells=np.zeros((50,50),np.uint8)
        if k in F['tiles']: b=np.frombuffer(base64.b64decode(F['tiles'][k]),np.uint8); cells=np.stack([b>>s&3 for s in(0,2,4,6)],1).reshape(50,50).copy()
        for kind in dict.fromkeys(KIND.values()):
            g=bare.intersection(shapes(np.isin(cover[k],[n for n,v in KIND.items() if v==kind]),o)).buffer(-1.5).buffer(1.5,join_style=2).intersection(bare)
            for p in shapely.get_parts(shapely.make_valid(g)):
                if p.geom_type!='Polygon' or p.area<(150 if kind=='grass' else 80) or not (rings:=pack(p.simplify(.5),o)): continue
                t.setdefault('green',[]).append([kind,rings]); stat[kind]+=p.area/1e4
                if kind in WOOD:
                    a,b=np.meshgrid(np.arange(50),np.arange(50)); inside=shapely.contains_xy(p.buffer(-1.5),a*8+4+o[0],b*8+4+o[1]); cells[inside&(cells==0)]=WOOD[kind]
        if np.count_nonzero(cells)>=4: c=cells.ravel(); F['tiles'][k]=base64.b64encode((c[0::4]|c[1::4]<<2|c[2::4]<<4|c[3::4]<<6).tobytes()).decode()
    for n,v in stat.items(): print(f'{v:7.1f} ha {n}')
    if write:
        mine={f'{i}_{j}' for i,j in tiles}; json.dump(F,open(WORLD+'forest.json','w'),separators=(',',':'))
        for f,d in FILES.items():
            if mine&set(d): json.dump(d,open(f,'w'),ensure_ascii=False,separators=(',',':'))

if __name__=='__main__': main(*[a for a in sys.argv[1:] if a!='--write'],'--write' in sys.argv)

"""The city limit, and what lies past it, seen from afar.

usage: python tools/world/horizon.py edge                  after every change of the ground in the squares (a test fails until then)
  public/world/edge.json: the line round all built ground, without the shore, and of the houses in data/beyond-CITY.json those outside it.

       python tools/world/horizon.py houses building.json  the houses of the whole region, boiled down to a few blocks: data/beyond-CITY.json
  building.json is Overture's layer `building` (fetch_overture.py) over the far country of city.json.

       python tools/world/horizon.py photo                 Barcelona only: the aerial photograph of the far country (Ajuntament / ICGC,
  CC BY 4.0), about 20 metres a pixel: public/world/beyond.webp
CITY=<city> picks another city."""
from finished import each
from tiles import points
import relief
from repo import ROOT,world
import sys,os,json,re,math,hashlib,urllib.request,urllib.parse
import numpy as np,shapely
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
import frame as G
T=G.TILE; SQUARE=re.compile(r'^-?\d+_-?\d+\.json$')
WORLD=world()
HOUSES=os.path.join(ROOT,'data',f'beyond-{G.CITY}.json')
CELL=90
def dump(d,f): open(f,'w').write(json.dumps(d,separators=(',',':')))
def ground():
    """All built ground, and a mark of it that tests/edge.test.mjs works out too."""
    full=[];part=[];marks=[]
    for key,t in each(WORLD):
        i,j=map(int,key.split('_')); floor=t.get('floor'); marks.append((key,json.dumps(floor,separators=(',',':'))))
        if floor is None: full.append(box(i*T,j*T,i*T+T,j*T+T))
        else: part+=[Polygon(points(p[0],i*T,j*T),[points(h,i*T,j*T) for h in p[1:] if len(h)>5]).buffer(0) for p in floor if len(p[0])>5]
    mark=hashlib.sha1(''.join(k+f for k,f in sorted(marks)).encode()).hexdigest()[:16]
    return unary_union(full+part).buffer(2).buffer(-2),mark
def land():
    """Is there dry land at a place? By the heights of the game, and past them by those of the far country."""
    h,H=relief.ground(WORLD)
    b=json.load(open(WORLD+'/city.json'))['beyond']; far=relief.grid(b['d'],b['n'],b['m'])
    seen=None
    if os.path.exists(WORLD+'/beyond.webp'):
        import cv2
        seen=cv2.imread(WORLD+'/beyond.webp').astype(int)
    def blue(x,z):   # harbour water stands as high as its quays in the heights; the photograph tells them apart
        i,j=int((x-b['x0'])/20),int((z-b['z0'])/20)
        if seen is None or not(0<=i<seen.shape[1] and 0<=j<seen.shape[0]): return False
        B,G_,R=seen[j,i]; return B>R*1.15 and G_<130
    def dry(x,z):
        if blue(x,z): return False
        i,j=round(x/16)-H['x0'],round(z/16)-H['z0']
        if 0<=i<H['nx'] and 0<=j<H['nz']: return h[j,i]>.6
        i,j=round((x-b['x0'])/b['s']),round((z-b['z0'])/b['s'])
        return 0<=i<b['n'] and 0<=j<b['m'] and far[j,i]>.6
    return dry
def limit(area):
    """The outlines of the built ground, as lines that run with the city on their left, cut where the sea is outside."""
    dry=land(); out=[]
    for p in getattr(area,'geoms',[area]):
        if p.area<5e4: continue
        ring=shapely.geometry.polygon.orient(Polygon(p.exterior.simplify(2.5)),1.0).exterior
        c=list(ring.coords); line=[]
        def close():
            nonlocal line
            if sum(math.dist(a,b) for a,b in zip(line,line[1:]))>250: out.append(line)
            line=[]
        for a,b in zip(c,c[1:]):
            l=math.dist(a,b); n=max(1,math.ceil(l/40))
            for k in range(n):
                u,v=[(a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n) for s in(k,k+1)]
                d=(v[0]-u[0],v[1]-u[1]); q=math.hypot(*d) or 1; nx,nz=d[1]/q,-d[0]/q   # outward, for a ring that runs anticlockwise in (x, z)
                m=((u[0]+v[0])/2,(u[1]+v[1])/2)
                if all(dry(m[0]+nx*s,m[1]+nz*s) for s in(20,60)):
                    if not line: line=[u]
                    line.append(v)
                else: close()
        close()
    return out
def edge():
    area,mark=ground(); lines=limit(area)
    flat=lambda l:[int(round(v)) for p in shapely.LineString(l).simplify(1).coords for v in p]
    blocks=[]
    if os.path.exists(HOUSES):
        B=np.array(json.load(open(HOUSES))['blocks'],float).reshape(-1,4); near=area.buffer(25); shapely.prepare(near)
        blocks=B[~shapely.contains_xy(near,B[:,0],B[:,1])].astype(int).ravel().tolist()
    dump(dict(ground=mark,photo=os.path.exists(WORLD+'/beyond.webp'),line=[flat(l) for l in lines],blocks=blocks),WORLD+'/edge.json')
    print('lines',len(lines),'km',round(sum(shapely.LineString(l).length for l in lines)/1000,1),'blocks',len(blocks)//4)
def rect():
    b=json.load(open(WORLD+'/city.json'))['beyond']; return b['x0'],b['z0'],b['x0']+(b['n']-1)*b['s'],b['z0']+(b['m']-1)*b['s']
def houses(source):
    """One block for each square of CELL metres with houses in it, as large and high as they are on the whole; big and tall ones stand alone."""
    x0,z0,x1,z1=rect(); cells={}; alone=[]
    for r in json.load(open(source))['rows']:
        q=r['bbox']; lon,lat=(q['xmin']+q['xmax'])/2,(q['ymin']+q['ymax'])/2
        w=(q['xmax']-q['xmin'])*111320*math.cos(math.radians(lat)); d=(q['ymax']-q['ymin'])*111130; a=w*d*.6   # the outline fills part of its box
        if a<40: continue
        h=r.get('height') or (r.get('num_floors') or 0)*3.2 or (8 if a>2000 else 10)
        cells.setdefault(None,[]).append((lon,lat,a,h))
    E=np.array(cells.get(None,[]),float).reshape(-1,4); P=G.many(E[:,0],E[:,1]); cells={}
    for (x,z),a,h in zip(P,E[:,2],E[:,3]):
        if not(x0<x<x1 and z0<z<z1): continue
        if h>45 or a>6000: alone.append((x,z,min(math.sqrt(a),55),max(h,9) if h<45 else h)); continue
        cells.setdefault((int(x//CELL),int(z//CELL)),[]).append((x,z,a,h))
    out=[]
    for k in sorted(cells):
        v=np.array(cells[k]); a=v[:,2].sum()
        if a<600: continue
        x,z,h=(np.average(v[:,i],weights=v[:,2]) for i in(0,1,3)); out.append((x,z,min(math.sqrt(a),CELL*.72),h))
    out+=alone
    dump(dict(source='Overture Maps buildings, ODbL',blocks=[int(round(v)) for b in out for v in b]),HOUSES); print('blocks',len(out),'alone',len(alone))
def photo():
    import cv2
    x0,z0,x1,z1=rect(); m=20
    c=[G.utm(x,z) for x in(x0,x1) for z in(z0,z1)]; e0,e1=min(p[0] for p in c)-40,max(p[0] for p in c)+40; n0,n1=min(p[1] for p in c)-40,max(p[1] for p in c)+40
    K=(int((e1-e0)/16),int((n1-n0)/16))
    q=dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetMap',LAYERS='ORTO',STYLES='',SRS='EPSG:25831',BBOX=f'{e0},{n0},{e1},{n1}',WIDTH=K[0],HEIGHT=K[1],FORMAT='image/jpeg')
    A=cv2.imdecode(np.frombuffer(urllib.request.urlopen('https://geo.bcn.cat/mapproxy/service?'+urllib.parse.urlencode(q),timeout=180).read(),np.uint8),1)
    white=(A>246).all(2).astype(np.uint8); n,L,S,_=cv2.connectedComponentsWithStats(white); void=np.isin(L,[k for k in range(1,n) if S[k,4]>20000])
    A[cv2.dilate(void.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)]=(60,40,24)   # no photograph far out at sea
    W,H=round((x1-x0)/m),round((z1-z0)/m); u=np.array(G.utm(x0,z0)); sx,sy=(e1-e0)/K[0],(n1-n0)/K[1]; F=G.F*m
    P=np.array([[F[0,0]/sx,F[0,1]/sx,(u[0]-e0)/sx],[-F[1,0]/sy,-F[1,1]/sy,(n1-u[1])/sy]])
    R=cv2.warpAffine(A,P,(W,H),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(WORLD+'/beyond.webp',R,[cv2.IMWRITE_WEBP_QUALITY,62]); print(R.shape,os.path.getsize(WORLD+'/beyond.webp')//1024,'KB')
if __name__=='__main__':
    if sys.argv[1:]==['edge']: edge()
    elif sys.argv[1:]==['photo']: photo()
    elif len(sys.argv)==3 and sys.argv[1]=='houses': houses(sys.argv[2])
    else: sys.exit(__doc__)

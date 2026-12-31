"""The sea on a city's map: which ponds are the harbor, the lawns that lie across a pond, and shore.png, which the game reads to draw the coast.
For tools/world/build_water.py. `rows` are those of Overture's water.json, `tiles` the squares by their key, `ponds` rows of (key, index, polygon, height).
"""
import json,math,re
import cv2,numpy as np,shapely
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
import frame

T=frame.TILE; SEA=.3; LIFT=.17
pts=lambda r,o:np.cumsum(np.array(r,float).reshape(-1,2),0)/10+o
org=lambda k:np.array([int(v)*T for v in k.split('_')],float)
poly=lambda p,o:shapely.make_valid(Polygon(pts(p[0],o),[pts(r,o) for r in p[1:] if len(r)>5])) if p and len(p[0])>5 else Polygon()
def sea_of(rows): return [frame.geom(r) for r in rows if r.get('subtype') in('ocean','physical') and 'Polygon' in r['geometry']['type']]

def harbor(rows,ponds,kind):
    """Marks in `kind`, as 3, the harbor and the mouths of the rivers: what hangs together with the open sea, under bridges too."""
    open_sea=unary_union([g.buffer(0) for g in sea_of(rows)])
    left=[(k,i,g) for k,i,g,y in ponds if y<10 and g.area>400 and kind[k,i]!=2]; found=[open_sea]
    while found:
        edge=unary_union(found).buffer(45); shapely.prepare(edge); found=[g for k,i,g in left if edge.intersects(g)]
        for k,i,g in left:
            if edge.intersects(g): kind[k,i]=3
        left=[q for q in left if kind[q[0],q[1]]!=3]

def cut_lawns(folder,tiles,ponds,kind):
    """Cuts out of the squares the lawns that the map lays right across a pond. Running it again changes nothing."""
    def rings(p,o):
        out=[]
        for r in(p.exterior,*p.interiors):
            a=np.rint((np.array(r.coords)[:-1]-o)*10).astype(int); a=a[np.any(a!=np.roll(a,1,0),1)]
            if len(a)>2: out.append(np.diff(a,axis=0,prepend=[[0,0]]).ravel().tolist())
        return out
    n=0
    for f in folder.glob('*_*.json'):
        if not re.fullmatch(r'-?\d+_-?\d+',f.stem): continue
        d=json.loads(f.read_text()); was=n
        for k,t in d.items():
            wet=unary_union([g for q,i,g,y in ponds if q==k and kind[k,i]!=3]); o=org(k); new=[]
            for c,p in t.get('green',[]):
                g=poly(p,o)
                if wet.is_empty or g.intersection(wet).area<1.5: new.append([c,p]); continue
                n+=1; new+=[[c,r] for q in shapely.get_parts(g.difference(wet)) if q.geom_type=='Polygon' and q.area>1 and (r:=rings(q,o))]
            if 'green' in t: t['green']=new
        if n>was: f.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))); tiles.update(d)
    print(n,'lawns cut')

def shore(folder,tiles,rows,ponds,kind):
    """Writes shore.png and returns its rectangle. 8 m a dot: red the way to the shore, green where waves break on sand, blue how open the sea is."""
    # from the north end of the coast to all the sea that reaches the built tiles, in steps of 16 m; the game reads the rectangle from water.json
    keys=np.array([org(k) for k in tiles]); ground=box(*keys.min(0),*(keys.max(0)+T))
    wet=unary_union([g.buffer(0).intersection(ground) for g in sea_of(rows)])
    x0,z0,x1,z1=(0,-5600,7168,4640) if wet.is_empty else (min(0,wet.bounds[0]-200),-5600,max(7168,wet.bounds[2]+200),max(4640,wet.bounds[3]+200))
    X0,Z0,X1,Z1,S=math.floor(x0/16)*16,z0,math.ceil(x1/16)*16,math.ceil((z1+5600)/16)*16-5600,4
    w,h=(X1-X0)//S,(Z1-Z0)//S; land=np.ones((h,w),np.uint8); px=lambda g:[np.rint((np.array(r.coords)-(X0,Z0))/S-.5).astype(np.int32) for r in(g.exterior,*g.interiors)]
    def fill(im,g,v):
        for p in shapely.get_parts(g):
            if p.geom_type=='Polygon' and p.area>1: m=np.zeros_like(im); cv2.fillPoly(m,px(p),1); im[m>0]=v
    for g in sea_of(rows): fill(land,g,0)
    sand=np.zeros_like(land)
    for k,t in tiles.items():
        o=org(k); i,j=(o-(X0,Z0))/S; n=T//S; i,j=int(i),int(j)
        if i<0 or j<0 or i+n>w or j+n>h: continue
        if t.get('floor') is not None:
            m=np.zeros_like(land)
            for p in t['floor']: cv2.fillPoly(m,px(g) if (g:=poly(p,o)).geom_type=='Polygon' else [q for s in shapely.get_parts(g) if s.geom_type=='Polygon' for q in px(s)],1)
            land[j:j+n,i:i+n]=m[j:j+n,i:i+n]
        else: land[j:j+n,i:i+n]=1
    for k,i,g,y in ponds:   # a pond in a park is no sea
        if kind[k,i]!=3: fill(land,g,1)
    D=json.loads((folder/'heights.json').read_text()); G=np.cumsum(np.array(D['d'],float).reshape(D['nz'],D['nx']),1); first=np.cumsum(G[:,0]); G=(G-G[:,:1]+first[:,None])/10
    xs=((np.arange(w)+.5)*S+X0)/16-D['x0']; zs=((np.arange(h)+.5)*S+Z0)/16-D['z0']; mx,mz=np.meshgrid(xs,zs); H=cv2.remap(G.astype(np.float32),mx.astype(np.float32),mz.astype(np.float32),cv2.INTER_LINEAR)
    for k,t in tiles.items():
        for c,p in t.get('green',[]):
            if c=='beach': fill(sand,poly(p,org(k)).buffer(3),1)
    land[(sand>0)&(H+LIFT<SEA)]=0   # sand that lies under the sea
    for d in D.get('dry',[]): fill(land,Polygon(np.array(d,float).reshape(-1,2)),1)
    sea=cv2.distanceTransform(1-land,cv2.DIST_L2,5)*S-S/2; inland=cv2.distanceTransform(land,cv2.DIST_L2,5)*S-S/2; way=np.where(land>0,-inland,sea)
    beach=cv2.distanceTransform(1-((sand>0)&(land>0)).astype(np.uint8),cv2.DIST_L2,5)*S-S/2
    surf=np.clip(1-(beach-np.maximum(sea,0)-4)/22,0,1)
    # how open: the share of the directions from east to south-west that reach 900 m without land
    q=cv2.resize(land,(w//4,h//4),interpolation=cv2.INTER_AREA).astype(bool); free=np.zeros(q.shape,np.float32); A=np.linspace(-.35,2.2,9)
    for a in A:
        ok=~q
        for r in range(1,57): M=np.float32([[1,0,-math.cos(a)*r],[0,1,-math.sin(a)*r]]); ok&=cv2.warpAffine(q.astype(np.uint8),M,(q.shape[1],q.shape[0]),flags=cv2.INTER_NEAREST)==0
        free+=ok
    wide=cv2.GaussianBlur(cv2.resize(np.clip(free/len(A)*1.5-.1,0,1),(w,h)),(0,0),12); wide=np.maximum(wide,.1); surf*=np.clip(wide*1.6,0,1)
    im=np.stack([np.clip(wide*255,0,255),np.clip(surf*255,0,255),np.clip(30+way*2,0,255)],2); im=cv2.resize(im,(w//2,h//2),interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(folder/'shore.png'),np.rint(im).astype(np.uint8),[cv2.IMWRITE_PNG_COMPRESSION,9]); print('shore',im.shape,(folder/'shore.png').stat().st_size>>10,'KB; rect',X0,Z0,X1,Z1)
    return [X0,Z0,X1,Z1]

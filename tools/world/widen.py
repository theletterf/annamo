"""Moves the edges of a world, so that a town past them can be built: the aerial photograph and the paper map grow, and city.json's `rect` with them.
usage: python tools/world/widen.py base_dir 8000 land.json [-13600]      base_dir: a copy of public/world, changed in place before town.sh; 8000: the new edge, a
border of tiles; s12000 moves the southern edge instead; west of the old west edge it moves that one: the photograph gets a column of pieces there, the others are renamed one along, and the whole paper
map is cut anew; -13600: the new edge in the north, if that moves too with the eastern one, whole pieces of the paper map (3200 m) from the old one
Pieces of the pictures that stay as they lay keep every byte. The photograph is the city's own service, which reaches past its line
(Ajuntament / ICGC, CC BY 4.0); land.json is Overture's, for what is sea on the paper. Then tools/assets/ktx2.py packs the new pieces of the photograph."""
import sys,os,json,urllib.parse,urllib.request,numpy as np,cv2,shapely
from concurrent.futures import ThreadPoolExecutor
import frame as G, pieces as P
W,LAND=sys.argv[1],sys.argv[3]; city=json.load(open(W+'/city.json')); R=city['rect']; south=sys.argv[2].startswith('s'); X1=R[2] if south else int(sys.argv[2]); S1=int(sys.argv[2][1:]) if south else R[3]; assert S1>=R[3]; west=X1<R[0]; old=R[0] if west else R[2]; Z0=int(sys.argv[4]) if len(sys.argv)>4 else R[1]; was=city['paper']
assert (west and Z0==R[1] or X1>=R[2]) and X1%P.TILE==0 and Z0<=R[1] and (R[1]-Z0)%was['cell']==0
paper=P.read_map(W); now=[X1,R[1],R[2],R[3]] if west else [R[0],Z0,X1,S1]
def photograph(x0,z0,x1,z1,w,h):
    """The ground between those corners, w by h pixels, fetched in squares of a kilometre pixels."""
    m=(x1-x0)/w; c=[G.utm(x,z) for x in(x0,x1) for z in(z0,z1)]; e0=min(p[0] for p in c)-50; e1=max(p[0] for p in c)+50; n0=min(p[1] for p in c)-50; n1=max(p[1] for p in c)+50; K=1000; S=K*m
    nx,ny=int((e1-e0)//S)+1,int((n1-n0)//S)+1; A=np.zeros((ny*K,nx*K,3),np.uint8)
    def one(a):
        i,j=a; q=dict(SERVICE='WMS',VERSION='1.1.1',REQUEST='GetMap',LAYERS='ORTO',STYLES='',SRS='EPSG:25831',BBOX=f'{e0+i*S},{n1-(j+1)*S},{e0+(i+1)*S},{n1-j*S}',WIDTH=K,HEIGHT=K,FORMAT='image/jpeg')
        A[j*K:(j+1)*K,i*K:(i+1)*K]=cv2.imdecode(np.frombuffer(urllib.request.urlopen('https://geo.bcn.cat/mapproxy/service?'+urllib.parse.urlencode(q),timeout=90).read(),np.uint8),1)
    with ThreadPoolExecutor(3) as ex: list(ex.map(one,[(i,j) for i in range(nx) for j in range(ny)]))
    u=G.utm(x0,z0); M=np.array([[G.F[0,0],G.F[0,1]*(z1-z0)/h/m,(u[0]-e0)/m],[-G.F[1,0],-G.F[1,1]*(z1-z0)/h/m,(n1-u[1])/m]]); return cv2.warpAffine(A,M,(w,h),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP)
def down(stem,m,k):
    """k rows of pieces come in the north: the files of the others are counted anew."""
    for b in reversed(range(m['nz'] if k else 0)):
        for a in range(m['nx']): os.replace(f'{W}/{stem}-{a}_{b}.webp',f'{W}/{stem}-{a}_{b+k}.webp')
o=city['ortho']
if west:
    assert old-X1<=o['cell'] and o['x0']==old,'one column of pieces at a time'
    nx=o['nx']+1; rects=[]
    for b in range(o['nz']):
        for a in reversed(range(o['nx'])):
            for e in ('webp','ktx2'):
                if os.path.exists(f'{W}/ortho-{a}_{b}.{e}'): os.replace(f'{W}/ortho-{a}_{b}.{e}',f'{W}/ortho-{a+1}_{b}.{e}')
        row=o['rects'][b*o['nx']:(b+1)*o['nx']]; _,z0,_,z1=row[0]; h=cv2.imread(f'{W}/ortho-1_{b}.webp').shape[0]; x1=old+P.RIM*3.4; w=round((x1-X1)/((z1-z0)/h))
        im=photograph(X1,z0,x1,z1,w,h); P.put(f'{W}/ortho-0_{b}.webp',im,72); rects+=[[X1,z0,x1,z1],*row]; print(b,im.shape)
    city['ortho']={**o,'x0':o['x0']-o['cell'],'nx':nx,'rects':rects}
else:
    rects=[]; nx=-(-(X1-o['x0'])//o['cell']); k=-(-(R[1]-Z0)//o['cell']); z=o['z0']-k*o['cell']; PXL=3.4; down('ortho',o,k)
    nz=max(k+o['nz'],-(-(S1-z)//o['cell']) if south else 0)
    for b in range(nz):
        for a in range(nx):
            have=o['rects'][(b-k)*o['nx']+a] if k<=b<k+o['nz'] and a<o['nx'] else None
            if have and (have[3]<R[3] if south else have[2]<old or X1==old): rects.append(have); continue
            x0=max(R[0],o['x0']+a*o['cell']-P.RIM*PXL); x1=min(X1,o['x0']+(a+1)*o['cell']+P.RIM*PXL)
            if have: x0=have[0]
            z0,z1=(o['rects'][(b-k)*o['nx']][k_] for k_ in(1,3)) if k<=b<k+o['nz'] else (max(Z0,z+b*o['cell']-P.RIM*PXL),z+(b+1)*o['cell']+P.RIM*PXL)
            if south: z1=min(S1,z+(b+1)*o['cell']+P.RIM*PXL)
            h=cv2.imread(f'{W}/ortho-0_{b}.webp').shape[0] if k<=b<k+o['nz'] and not south else round((z1-z0)/PXL); w=round((x1-x0)/((z1-z0)/h)); f=f'{W}/ortho-{a}_{b}.webp'
            im=photograph(x0,z0,x1,z1,w,h); P.put(f,im,72); rects.append([round(v,2) for v in(x0,z0,x1,z1)]); print(f,im.shape,flush=True)
    city['ortho']={**o,'z0':z,'nx':nx,'nz':nz,'rects':rects}
H,V=round((now[3]-now[1])/P.PX),round((now[2]-now[0])/P.PX); M=np.empty((H,V,3),np.uint8); M[:]=(0xcf,0xc0,0x8f); at,top=(round((R[k]-now[k])/P.PX) for k in(0,1)); held=np.s_[top:top+paper.shape[0],at:at+paper.shape[1]]; M[held]=paper
dry=np.zeros((H,V),np.uint8); added=shapely.box(*now)
for r in json.load(open(LAND))['rows']:
    if r.get('subtype')=='land' and 'olygon' in r['geometry']['type']:
        for p in shapely.get_parts(G.geom(r).buffer(0).intersection(added)):
            if p.geom_type=='Polygon' and p.area>1: cv2.fillPoly(dry,[np.round((np.array(p.exterior.coords)[:,:2]-now[:2])/P.PX).astype(np.int32)],1)
dry[held]=0; M[dry>0]=(0xda,0xe6,0xea)
k=(R[1]-Z0)//was['cell']; down('paper',was,k); meta,cuts=P.layout(now,M.shape,2); n=0
if west: P.clear(W,'paper-*.webp')   # the pieces are counted from the west edge
for (a,b,u0,v0,u1,v1),r in zip(cuts,meta['rects']):
    if not west and k<=b<k+was['nz'] and a<was['nx'] and np.allclose(r,was['rects'][(b-k)*was['nx']+a],atol=.02): continue
    P.put(f'{W}/paper-{a}_{b}.webp',M[v0:v1,u0:u1],60); n+=1
s=P.small(M); P.put(W+'/paper.webp',s,60); meta['over']=s.shape[1]; city.update(rect=now,paper=meta); json.dump(city,open(W+'/city.json','w'),separators=(',',':'),ensure_ascii=False); P.thumbs(W,city['ortho'])
print('rect',R,'->',now,'| pieces of the map painted',n)

"""Lays AGEA's aerial photographs over the drawn picture of Rome from above, and measures the color of its roofs.
usage: CITY=roma python cities/roma/tools/photo.py shrink STORE FILE...   each sheet (a GeoTIFF, or a zip with one) to a small picture in STORE; the large file can go then
       CITY=roma python cities/roma/tools/photo.py work STORE WORK        in a rebuild: over WORK/ortho.webp, which town.py picture drew
       CITY=roma python cities/roma/tools/photo.py world STORE WORLD      on the finished pieces of the picture in WORLD; then tools/assets/ktx2.py
       CITY=roma python cities/roma/tools/photo.py tone STORE WORLD       the mean color of sunlit clay roofs, for TONE in surfaces.py
       CITY=roma python cities/roma/tools/photo.py sheets LIST WORLD      which sheets the city needs. LIST is the answer of the layer Lazio of
       https://geoportale.agea.gov.it/server/rest/services/AgEA/Quadro_Unione_2023/FeatureServer, asked for its outlines as EPSG:4326
The photographs (RGB, 20 cm, flown in May and June 2023, CC BY 4.0) have to be asked for by hand at https://geoportale.agea.gov.it: at most 20 sheets
a request, each about 1 GB, and the links come by email. `shrink` needs rasterio: uv run --group photo."""
import sys,os,glob,json,zipfile,numpy as np,cv2,shapely
import frame as G, pieces
from fronts import survey
M=1.5   # metres a pixel in STORE
def shrink(STORE,files):
    import rasterio
    from rasterio.warp import reproject,Resampling
    from rasterio.transform import Affine
    os.makedirs(STORE,exist_ok=True)
    for f in files:
        names=[f'/vsizip/{os.path.abspath(f)}/{n}' for n in zipfile.ZipFile(f).namelist() if n.lower().endswith(('.tif','.tiff'))] if f.lower().endswith('.zip') else [f]
        for n in names:
            with rasterio.open(n) as s:
                crs=s.crs or 'EPSG:25833'; b=rasterio.warp.transform_bounds(crs,'EPSG:25833',*s.bounds); q=G.loc([(x,y) for x in b[::2] for y in b[1::2]])
                x0,z0=np.floor(q.min(0)/M)*M; w,h=np.ceil((q.max(0)-(x0,z0))/M).astype(int); e,t=G.utm(x0,z0); (a,c),(d,g)=G.F*M; to=dict(dst_transform=Affine(a,c,e,d,g,t),dst_crs='EPSG:25833')
                out=np.zeros((4,h,w),np.uint8)   # the fourth says where there is a photograph
                for k in(1,2,3): reproject(rasterio.band(s,k),out[k-1],resampling=Resampling.average,src_crs=crs,**to)
                seen=(s.dataset_mask(out_shape=(s.height//8,s.width//8))>0).astype(np.uint8)*255; reproject(seen,out[3],src_transform=s.transform*Affine.scale(s.width/seen.shape[1],s.height/seen.shape[0]),src_crs=crs,resampling=Resampling.nearest,**to)
            name=os.path.splitext(os.path.basename(n))[0]; cv2.imwrite(f'{STORE}/{name}.png',out[[2,1,0,3]].transpose(1,2,0)); json.dump([float(x0),float(z0)],open(f'{STORE}/{name}.json','w')); print(name,out.shape[1:],'seen',round(float((out[3]>0).mean()),2))
def sheet(path): return cv2.imread(path[:-5]+'.png',cv2.IMREAD_UNCHANGED),json.load(open(path))
def whole(STORE,rect,shape):
    """Every sheet on one picture of `shape` (rows, columns) over `rect`, and how much of each pixel is photographed, 0 to 1."""
    h,w=shape[:2]; mx,mz=(rect[2]-rect[0])/w,(rect[3]-rect[1])/h; im=np.zeros((h,w,3),np.float32); part=np.zeros((h,w),np.float32)
    for f in sorted(glob.glob(f'{STORE}/*.json')):
        s,(x0,z0)=sheet(f); u0,v0=max(0,int((x0-rect[0])/mx)),max(0,int((z0-rect[1])/mz)); u1,v1=min(w,int((x0+s.shape[1]*M-rect[0])/mx)+1),min(h,int((z0+s.shape[0]*M-rect[1])/mz)+1)
        if u1<=u0 or v1<=v0: continue
        k=max(1,round(mx/M)); on=s[...,3:]>0; s=np.concatenate([s[...,:3]*on,on],2).astype(np.float32); s=cv2.blur(s,(k,k)) if k>1 else s
        t=np.float32([[mx/M,0,(rect[0]+(u0+.5)*mx-x0)/M-.5],[0,mz/M,(rect[1]+(v0+.5)*mz-z0)/M-.5]]); p=cv2.warpAffine(s,t,(u1-u0,v1-v0),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP)
        better=p[...,3]>part[v0:v1,u0:u1]+1e-3; im[v0:v1,u0:u1][better]=p[better,:3]/p[better,3:]; part[v0:v1,u0:u1][better]=p[better,3]
    return im,part
FADE=60   # metres over which the photograph gives way to the drawing where it ends
def lay(STORE,im,rect):
    photo,part=whole(STORE,rect,im.shape); m=(rect[2]-rect[0])/im.shape[1]; on=np.pad((part>.5).astype(np.uint8),1,constant_values=1)
    a=np.clip(cv2.distanceTransform(on,cv2.DIST_L2,5)[1:-1,1:-1]*m/FADE,0,1)[...,None]; a[part<=.5]=0; print('photographed',round(float((part>.5).mean()),3)); return np.clip(im*(1-a)+photo*a,0,255).round().astype(np.uint8)
def work(STORE,W):
    im=lay(STORE,cv2.imread(f'{W}/ortho.webp'),json.load(open(f'{W}/ortho.webp.json'))); assert cv2.imwrite(f'{W}/ortho.webp',im,[cv2.IMWRITE_WEBP_QUALITY,90])
def world(STORE,OUT):
    path=f'{OUT}/city.json'; city=json.load(open(path)); R,o=city['rect'],city['ortho']; bare=o.get('bare',()); k=min(n for n in range(len(o['rects'])) if n not in bare); first=cv2.imread(f"{OUT}/ortho-{k%o['nx']}_{k//o['nx']}.webp"); r=o['rects'][k]; m=(r[2]-r[0])/first.shape[1]; im=np.zeros((round((R[3]-R[1])/m),round((R[2]-R[0])/m),3),np.uint8)
    for k,r in enumerate(o['rects']):
        if k in bare: continue
        p=cv2.imread(f"{OUT}/ortho-{k%o['nx']}_{k//o['nx']}.webp"); v,u=round((r[1]-R[1])/m),round((r[0]-R[0])/m); q=im[v:v+p.shape[0],u:u+p.shape[1]]; q[:]=p[:q.shape[0],:q.shape[1]]
    city['ortho']=pieces.write_ortho(lay(STORE,im,R),R,OUT,tiles=city['tiles']); json.dump(city,open(path,'w'),separators=(',',':'),ensure_ascii=False)
def tone(STORE,OUT):
    units=survey(OUT)[0]; tree=shapely.STRtree([g for *_,g in units]); found=[]
    for f in sorted(glob.glob(f'{STORE}/*.json')):
        s,(x0,z0)=sheet(f); h,w=s.shape[:2]; roofs=np.zeros((h,w),np.uint8)
        for n in tree.query(shapely.box(x0,z0,x0+w*M,z0+h*M)):
            for g in shapely.get_parts(units[n][2].buffer(-2)):   # clear of the edge, where the photograph leans
                if g.geom_type=='Polygon' and not g.is_empty: cv2.fillPoly(roofs,[np.round((np.asarray(r.coords)-(x0,z0))/M).astype(np.int32) for r in(g.exterior,*g.interiors)],1)
        found.append(s[(roofs>0)&(s[...,3]>0),2::-1])
    a=np.concatenate(found).astype(np.float32); light=a.sum(1); a=a[light>np.percentile(light,40)]; clay=a[a[:,0]>a[:,2]*1.18]; lin=lambda p:(((p/255)**2.2).mean(0)**(1/2.2)*255).round().astype(int).tolist()
    print('clay roofs',lin(clay),f'{len(clay)/len(a):.0%} of the sunlit ones, the others',lin(a[a[:,0]<=a[:,2]*1.18]))
def sheets(LIST,OUT):
    T=G.TILE; city=shapely.union_all([shapely.box(i*T,j*T,i*T+T,j*T+T) for i,j in json.load(open(f'{OUT}/city.json'))['tiles']]); need=[]
    for f in json.load(open(LIST))['features']:
        q=np.array(f['geometry']['rings'][0]); g=shapely.Polygon(G.many(q[:,0],q[:,1])); a=g.intersection(city).area/1e4
        if a>1: need.append((f['attributes']['elementi'],round(a)))
    print(len(need),'sheets, with hectares of the city:',*[f'{n} ({a})' for n,a in sorted(need)])
if __name__=='__main__':
    what,A,*rest=sys.argv[1:]; dict(shrink=lambda:shrink(A,rest),work=lambda:work(A,*rest),world=lambda:world(A,*rest),tone=lambda:tone(A,*rest),sheets=lambda:sheets(A,*rest))[what]()

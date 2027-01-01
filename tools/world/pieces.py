"""The two pictures of the whole city, cut into pieces that every phone can hold: the aerial photograph (src/buildings/far.js) and the paper map (src/ui/ui.js).
No side of a piece is longer than 2048 pixels, whatever the city's extent; where each lies is written into city.json as `ortho` and `paper`.
usage: python pieces.py world_dir            cuts a world that still has ortho.webp and map-*.webp, and removes those
       python pieces.py world_dir --thumbs   only makes ortho-small.webp again from the pieces of the photograph
The other tools that paint on the paper map open it with read_map and close it with save_map."""
import sys,os,json,glob,math,numpy as np,cv2
TILE=400; SIDE=2048; PX=1.6   # PX: metres a pixel of the paper map
RIM=32        # pixels a piece of the photograph shares with its neighbours, for roofs that hang over a tile's edge and for the smaller copies the graphics chip makes
THUMB=256     # pixels a piece of the photograph gets, across and down, on the sheet that is shown until the pieces are here
OVER=3072     # the longer side of the small map of the whole city, for looking at it from far off
def layout(rect,shape,rim):
    """Pieces whose borders lie on tile borders, for a picture of `shape` (rows, columns) over `rect`. Returns what city.json says of them and their cuts in pixels."""
    h,w=shape[:2]; mx,mz=(rect[2]-rect[0])/w,(rect[3]-rect[1])/h; cell=max(1,int((SIDE-2*rim-2)*min(mx,mz)//TILE))*TILE
    x0,z0=math.floor(rect[0]/TILE)*TILE,math.floor(rect[1]/TILE)*TILE; nx,nz=math.ceil((rect[2]-x0)/cell),math.ceil((rect[3]-z0)/cell); rects=[]; cuts=[]
    for b in range(nz):
        for a in range(nx):
            u0=max(0,math.floor((x0+a*cell-rect[0])/mx)-rim); u1=min(w,math.ceil((x0+(a+1)*cell-rect[0])/mx)+rim); v0=max(0,math.floor((z0+b*cell-rect[1])/mz)-rim); v1=min(h,math.ceil((z0+(b+1)*cell-rect[1])/mz)+rim)
            rects.append([round(rect[0]+u0*mx,2),round(rect[1]+v0*mz,2),round(rect[0]+u1*mx,2),round(rect[1]+v1*mz,2)]); cuts.append((a,b,u0,v0,u1,v1))
    return dict(x0=x0,z0=z0,cell=cell,nx=nx,nz=nz,rects=rects),cuts
def put(path,im,quality): assert cv2.imwrite(path,im,[cv2.IMWRITE_WEBP_QUALITY,quality]),path
def small(im):
    k=min(1,OVER/max(im.shape[:2])); return cv2.resize(im,(round(im.shape[1]*k),round(im.shape[0]*k)),interpolation=cv2.INTER_AREA)
def clear(out,*names):
    for n in names:
        for f in glob.glob(os.path.join(out,n)): os.remove(f)
def write_ortho(im,rect,out,quality=72,tiles=()):
    """`tiles`: the squares there are. A piece none of them lies on, in the corners of a city that is no rectangle, is only on the small sheet: `bare` in city.json."""
    meta,cuts=layout(rect,im.shape,RIM); clear(out,'ortho.webp','ortho-*.webp')
    for a,b,u0,v0,u1,v1 in cuts: put(f'{out}/ortho-{a}_{b}.webp',im[v0:v1,u0:u1],quality)
    thumbs(out,meta)
    k=lambda i,j:(j*TILE-meta['z0'])//meta['cell']*meta['nx']+(i*TILE-meta['x0'])//meta['cell']
    bare=sorted(set(range(meta['nx']*meta['nz']))-{k(i,j) for i,j in tiles}) if tiles else []
    if bare: meta['bare']=bare; clear(out,*(f"ortho-{n%meta['nx']}_{n//meta['nx']}.webp" for n in bare))
    return meta
def thumbs(world,meta):
    """All pieces of the photograph on one small sheet, each stretched to a square: the game starts with it. A piece that is only there stays as it is."""
    s=cv2.imread(f'{world}/ortho-small.webp') if meta.get('bare') else np.zeros((meta['nz']*THUMB,meta['nx']*THUMB,3),np.uint8)
    for b in range(meta['nz']):
        for a in range(meta['nx']):
            if b*meta['nx']+a in meta.get('bare',()): continue
            s[b*THUMB:(b+1)*THUMB,a*THUMB:(a+1)*THUMB]=cv2.resize(cv2.imread(f'{world}/ortho-{a}_{b}.webp'),(THUMB,THUMB),interpolation=cv2.INTER_AREA)
    put(f'{world}/ortho-small.webp',s,60)
def write_map(im,rect,out,quality=60):
    meta,cuts=layout(rect,im.shape,2); clear(out,'map-*.webp','paper.webp','paper-*.webp')
    for a,b,u0,v0,u1,v1 in cuts: put(f'{out}/paper-{a}_{b}.webp',im[v0:v1,u0:u1],quality)
    s=small(im); put(f'{out}/paper.webp',s,quality); meta['over']=s.shape[1]
    return meta
def sheets(world,city):
    """Each file of the paper map and where it lies on the whole picture, in pixels. Also reads a world with the four sheets of before."""
    X0,Z0,X1,Z1=city['rect']; W,H=round((X1-X0)/PX),round((Z1-Z0)/PX)
    if 'paper' not in city: return (H,W),[(f'{world}/map-{a}_{b}.webp',a*W//2,b*H//2,(a+1)*W//2,(b+1)*H//2) for b in(0,1) for a in(0,1)]
    p=city['paper']; n=p['nx']
    return (H,W),[(f'{world}/paper-{k%n}_{k//n}.webp',round((r[0]-X0)/PX),round((r[1]-Z0)/PX),round((r[2]-X0)/PX),round((r[3]-Z0)/PX)) for k,r in enumerate(p['rects'])]
def read_map(world):
    """The whole paper map as one picture, PX metres a pixel, from city.json's rect."""
    city=json.load(open(f'{world}/city.json')); (H,W),parts=sheets(world,city); im=np.zeros((H,W,3),np.uint8)
    for f,u0,v0,u1,v1 in parts: s=cv2.imread(str(f)); im[v0:v0+s.shape[0],u0:u0+s.shape[1]]=s[:H-v0,:W-u0]
    return im
def save_map(world,im,quality=60):
    """Writes only the pieces that were painted on, so that the others are not packed again. Returns how many."""
    city=json.load(open(f'{world}/city.json')); _,parts=sheets(world,city); was=read_map(world); n=0
    for f,u0,v0,u1,v1 in parts:   # against the whole as read_map puts it together: where pieces overlap, each has losses of its own
        if (was[v0:v1,u0:u1]!=im[v0:v1,u0:u1]).any(): put(str(f),im[v0:v1,u0:u1],quality); n+=1
    if n and 'paper' in city: put(f'{world}/paper.webp',small(im),quality)
    return n
def cut(world):
    path=f'{world}/city.json'; city=json.load(open(path)); rect=city['rect']
    ortho=cv2.imread(f'{world}/ortho.webp'); assert ortho is not None,'no ortho.webp: cut already?'
    city.pop('paper',None); paper=read_map(world)
    city['ortho']=write_ortho(ortho,rect,world,82)   # higher than usual: this picture has been packed once already
    city['paper']=write_map(paper,rect,world,70)
    json.dump(city,open(path,'w'),separators=(',',':'),ensure_ascii=False)
    print('photograph',ortho.shape[:2],'->',city['ortho']['nx'],'x',city['ortho']['nz'],'| map',paper.shape[:2],'->',city['paper']['nx'],'x',city['paper']['nz'])
if __name__=='__main__':
    world=sys.argv[1].rstrip('/')
    if '--thumbs' in sys.argv: thumbs(world,json.load(open(f'{world}/city.json'))['ortho'])
    else: cut(world)

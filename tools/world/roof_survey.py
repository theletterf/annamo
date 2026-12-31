"""Conservative roof corrections. Run on a clean world with ICGC grids.
Usage: python tools/world/roof_survey.py /tmp/*.npy [--write]
"""
import json
import sys
from pathlib import Path
import numpy as np
from shapely import Polygon, contains_xy
import frame
from tiles import walls as along

WORLD=Path('public/world')


def measurement(u,offset,origin,grid):
    def ring(r):
        loc=np.array(r).reshape(-1,2).cumsum(axis=0)*.1+offset
        return loc@frame.F.T+(frame.e0,frame.n0)-origin
    p=Polygon(ring(u[6][0]),list(map(ring,u[6][1:])))
    if not p.is_valid or not 45<p.area<2200:
        return
    a,b,c,d=p.bounds
    if min(a,b)<2 or max(c,d)>998:
        return
    core=p.buffer(-1.3)
    y,x=np.mgrid[int(b):int(d)+1,int(a):int(c)+1]
    mask=contains_xy(core,x+.5,y+.5)
    z=grid[0,y[mask],x[mask]]
    valid=z[np.isfinite(z)]
    if len(valid)<24 or len(valid)<.75*len(z):
        return
    low,top,high=np.percentile(valid,[20,50,80])
    if high-low>1.15:
        return
    ground=grid[1,max(0,int(b)-12):int(d)+13,max(0,int(a)-12):int(c)+13]
    ground=ground[np.isfinite(ground)]
    if len(ground)<15 or abs(np.median(ground)-u[4]*.1)>1.5:
        return
    return round(top*10)-u[4]


def extend(unit,height):
    # The source mesh removes buried edges. Close only newly exposed sides
    # on volumes whose emitted walls are complete edges of the original ring.
    walls=unit[7]
    emitted={((x,z),(x+dx,z+dz)) for x,z,dx,dz,*_ in along(walls)}
    extra=[]
    for r in unit[6]:
        pts=list(map(tuple,np.array(r).reshape(-1,2).cumsum(axis=0).tolist()))
        for a,b in zip(pts,pts[1:]+pts[:1]):
            if (b,a) in emitted:
                emitted.remove((b,a))
            elif a!=b:
                extra.extend([9999,*b,a[0]-b[0],a[1]-b[1],unit[0],3])
    if emitted:
        return False
    walls.extend(extra)
    unit[0]=height
    unit[1]=max(1,round((height-14)/32))
    return True


def survey(path,write):
    key=path.stem
    grid=np.load(path)
    origin=np.array([int(key[:3]),4000+int(key[3:])])*1000
    i,j=np.floor(frame.loc([origin+[500,500]])[0]/400).astype(int)
    photos=json.loads((WORLD/'skins.json').read_text())['tiles']
    count=0
    matched=[]
    for ix in range((i-2)//2,(i+2)//2+1):
        for iz in range((j-2)//2,(j+2)//2+1):
            file=WORLD/f'{ix}_{iz}.json'
            if not file.exists():
                continue
            tiles=json.loads(file.read_text())
            changed=False
            for name,tile in tiles.items():
                offset=np.array(list(map(int,name.split('_'))))*400
                if np.max(abs(offset-[400*i,400*j]))>800:
                    continue
                protected={r[0] for r in photos.get(name,[])}
                for u in tile.get('units',[]):
                    h,n,b,pub,_,_,_,walls=u
                    if pub or b in protected or n<2 or not walls or b in (3870224,3386920,7178352):
                        continue
                    target=measurement(u,offset,origin,grid)
                    if target is None:
                        continue
                    matched.append(target-h)
                    if 7<=target-h<=47 and extend(u,target):
                        count+=1
                        changed=True
            if changed and write:
                file.write_text(json.dumps(tiles,ensure_ascii=False,separators=(',',':')))
    print(key,len(matched),count,'median delta dm',np.median(matched) if matched else '-',flush=True)


if __name__=='__main__':
    for arg in sys.argv[1:]:
        if arg.endswith('.npy'):
            survey(Path(arg),'--write' in sys.argv)

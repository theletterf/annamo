"""Resurvey city files once, using memory-mapped ICGC grids."""
import argparse
from collections import Counter
import json
from pathlib import Path
import numpy as np
from finished import square_files
from tiles import walls as walls_of
from shapely import MultiPoint, Polygon, contains_xy
from roof_survey import WORLD, extend, frame, measurement


def exposed(unit):
    # Lower only volumes with all edges visible down to the ground.
    chain=unit[7]
    if any(foot for *_,foot,_ in walls_of(chain)): return False
    copy=unit[:7]+[chain.copy()]
    return extend(copy,unit[0]) and len(copy[7])==len(chain)


def setback(unit,offset,origin,grid):
    # Look for a single flat rectangular upper storey inside a terrace.
    def ring(r):
        loc=np.reshape(r,(-1,2)).cumsum(axis=0)*.1+offset
        return loc@frame.F.T+(frame.e0,frame.n0)-origin
    footprint=Polygon(ring(unit[6][0]),[ring(r) for r in unit[6][1:]])
    if not footprint.is_valid or not 110<footprint.area<1600: return
    a,b,c,d=footprint.bounds
    if min(a,b)<2 or max(c,d)>998:return
    y,x=np.mgrid[int(b):int(d)+1,int(a):int(c)+1]
    ground=grid[1,max(0,int(b)-12):int(d)+13,max(0,int(a)-12):int(c)+13]
    ground=ground[np.isfinite(ground)]
    if ground.size<15 or abs(np.median(ground)-unit[4]*.1)>1.5:return
    core=footprint.buffer(-1.1)
    inside=contains_xy(core,x+.5,y+.5)
    delta=grid[0,y,x]-(unit[4]+unit[0])*.1
    valid=inside & np.isfinite(delta)
    base=valid & (np.abs(delta)<.65)
    high=valid & (delta>2.25) & (delta<4.2)
    if high.sum()<16 or valid.sum()<inside.sum()*.82 or base.sum()<valid.sum()*.42: return
    if (base|high).sum()<valid.sum()*.86 or np.std(delta[high])>.38:return
    # Fit the largest connected patch. Aerials and chimneys can sit well
    # outside the stair enclosure, so don't include them in the bounding box.
    cells=set(zip(*np.nonzero(high)))
    largest=[]
    while cells:
        group=[cells.pop()]
        for row,col in group:
            for n in ((row-1,col),(row+1,col),(row,col-1),(row,col+1)):
                if n in cells:
                    cells.remove(n)
                    group.append(n)
        if len(group)>len(largest): largest=group
    if len(largest)<16 or len(largest)<high.sum()*.55:return
    rows,cols=zip(*largest)
    rect=MultiPoint(np.column_stack((x[rows,cols]+.5,y[rows,cols]+.5))).minimum_rotated_rectangle
    if rect.geom_type!='Polygon' or rect.area<10:return
    # Test the actual cells in the proposed interior, excluding mixed edge returns.
    for inset in (0,.5,1.0,1.5):
        cut=rect.buffer(-inset,join_style='mitre') if inset else rect
        if cut.is_empty or cut.area<10 or cut.minimum_clearance<2.35:return
        if not footprint.buffer(-.55).contains(cut):continue
        sample=contains_xy(cut.buffer(.08),x+.5,y+.5)
        if sample.sum()>=10 and (sample & high).sum()>=sample.sum()*.88:
            rect=cut
            break
    else:return
    points=np.array(rect.exterior.coords)[:-1]
    if rect.exterior.is_ccw: points=points[::-1]
    local=(points+origin-(frame.e0,frame.n0))@frame.J.T-offset
    return [int(round(float(np.median(delta[high]))*10)),*np.rint(local.flatten()*10).astype(int).tolist()]


def process(folder,write,details_only=False):
    photos=json.loads((WORLD/'skins.json').read_text())['tiles']
    grids={int(p.stem):np.load(p,mmap_mode='r') for p in folder.glob('??????.npy')}
    counts=Counter()
    for file in map(Path,square_files(WORLD)):
        data=json.loads(file.read_text())
        changed=False
        for name,tile in data.items():
            offset=np.array(list(map(int,name.split('_'))))*400
            protected={r[0] for r in photos.get(name,[])}
            for i,u in enumerate(tile.get('units',[])):
                h,n,b,pub,_,_,rings,walls=u
                if pub or b in protected or n<2 or not walls or b in (3870224,3386920,7178352):continue
                origin=np.floor(np.array(frame.utm(*(offset+np.array(rings[0][:2])*.1)))/1000).astype(int)
                key=int(origin[0]*1000+origin[1]-4000)
                if key not in grids:continue
                grid=grids[key]
                origin*=1000
                target=None if details_only else measurement(u,offset,origin,grid)
                if target is not None:
                    counts['measured']+=1
                    if 7<=target-h<=47 and extend(u,target):
                        counts['raised']+=1
                        changed=True
                    elif 7<=h-target<=40 and target>=72 and exposed(u):
                        u[0]=target
                        u[1]=max(2,round((target-14)/32))
                        counts['lowered']+=1
                        changed=True
                if (target is None or abs(target-u[0])<=6) and str(i) not in tile.get('setbacks',{}):
                    roof=setback(u,offset,origin,grid)
                    if roof:
                        tile.setdefault('setbacks',{})[str(i)]=roof
                        changed=True
                        counts['setbacks']+=1
        if changed and write:
            file.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
    print(len(grids),'sheets',dict(counts),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('--write',action='store_true')
    parser.add_argument('--details-only',action='store_true')
    args=parser.parse_args()
    process(args.folder,args.write,args.details_only)

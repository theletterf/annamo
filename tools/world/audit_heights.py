"""Flag strong footprint matches that disagree with Catastro building parts.
Run python tools/world/audit_heights.py A.ES.SDGC.BU.08900.zip > candidates.json
Only inspect single-volume buildings with street-facing wall chains. Do not edit the source tiles.
"""
import json
import sys
import zipfile
from collections import Counter
from pathlib import Path

import numpy as np
from shapely import Polygon, STRtree
import frame
from finished import square_files
from tiles import walls as chain


def inventory(world):
    photos = json.loads((world/'skins.json').read_text())['tiles']
    for path in square_files(world):
        for key, tile in json.loads(Path(path).read_text()).items():
            offset = 400 * np.array(list(map(int, key.split('_'))))
            units = tile.get('units', [])
            count = Counter(u[2] for u in units)
            covered = {p[0] for p in photos.get(key, [])}
            for h,n,b,pub,_,_,rings,walls in units:
                if count[b]!=1 or pub or b in covered or not walls or h!=46+32*(n-1):
                    continue
                def ring(r):
                    xy = np.array(r).reshape(-1,2).cumsum(axis=0)*.1 + offset
                    return xy @ frame.F.T + (frame.e0,frame.n0)
                poly = Polygon(ring(rings[0]),list(map(ring,rings[1:])))
                if not poly.is_valid or not 9 < poly.area < 1600:
                    continue
                if not any(foot or kind for *_,foot,kind in chain(walls)): yield poly,(key,b,n)


def parts(archive):
    # The Spanish INSPIRE export has one posList per ring in EPSG:25831.
    with zipfile.ZipFile(archive) as z:
        with z.open(next(k for k in z.namelist() if k.endswith('.buildingpart.gml'))) as f:
            rings=[]
            for line in f:
                if b'<gml:posList ' in line:
                    rings.append(line.split(b'>',1)[1].split(b'<',1)[0])
                elif b'<bu-ext2d:numberOfFloorsAboveGround>' in line:
                    floors=int(line.split(b'>')[1].split(b'<')[0])
                    if floors and rings:
                        yield floors,rings
                elif b'</bu-ext2d:BuildingPart>' in line:
                    rings=[]


def audit(archive):
    polys,meta=zip(*inventory(Path('public/world')))
    tree=STRtree(polys)
    for floors,rings in parts(archive):
        x,y,*_=rings[0].split(None,2)
        candidates=tree.query(Polygon.from_bounds(float(x)-2,float(y)-2,float(x)+2,float(y)+2))
        if not len(candidates):
            continue
        coords=[np.fromstring(r,sep=' ').reshape(-1,2) for r in rings]
        poly=Polygon(coords[0],coords[1:])
        if not poly.is_valid:
            continue
        for i in candidates:
            key,b,n=meta[i]
            if abs(n-floors)<2:
                continue
            overlap=poly.intersection(polys[i]).area
            score=overlap/(poly.area+polys[i].area-overlap)
            if score>=.8:
                yield [key,b,n,floors,round(score,3),round(poly.area)]


if __name__=='__main__':
    json.dump(sorted(audit(sys.argv[1])),sys.stdout)

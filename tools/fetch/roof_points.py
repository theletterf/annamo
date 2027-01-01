"""Fetch the ICGC LiDAR Territorial v3r1 scans covering the Barcelona map.

Run from the repository root with Python 3.11+, numpy, laspy[lazrs] and shapely 2.
python tools/fetch/roof_points.py CACHE
python tools/world/fit_roofs.py CACHE
Keep CACHE outside public/. Only the small derived roof catalogue ships.
"""
import argparse
import json
import re
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import laspy
import numpy as np
import shapely as sh
import frame
from finished import square_files

ROOT = 'https://datacloud.icgc.cat/datacloud/lidar-territorial/laz_unzip/'

def maps():
    return list(map(Path, square_files('public/world')))

def index():
    # One world file covers four 400 m squares.
    squares = []
    for path in maps():
        a, b = map(int, path.stem.split('_'))
        corners = np.array(sh.box(a, b, a+1, b+1).exterior.coords)*800
        squares.append(sh.Polygon(corners @ frame.F.T + (frame.e0, frame.n0)))
    region = sh.union_all(squares)
    left, bottom, right, top = np.floor(np.array(region.bounds)/1000).astype(int)
    tiles = {(x,y-4000) for x in range(left,right+1) for y in range(bottom,top+1)
             if region.intersects(sh.box(x*1000,y*1000,x*1000+1000,y*1000+1000))}
    out = {}
    for group in sorted({f'{x//10}{y//10}' for x,y in tiles}):
        url = ROOT + 'full10km' + group + '/'
        html = subprocess.check_output(['curl','-fsSL','--retry','3',url]).decode()
        for size, x, y in re.findall(r'(\d+) <A HREF="[^"]*/lidar-territorial-v3r1-full1km(\d{3})(\d{3})-2021-2023.laz"',html):
            if (int(x),int(y)) in tiles:
                out[x+y] = [int(size),url+f'lidar-territorial-v3r1-full1km{x}{y}-2021-2023.laz']
    if not out:
        raise ValueError('Empty ICGC index')
    print('No scan listed for:',sorted(tiles-{(int(k[:3]),int(k[3:])) for k in out}))
    return out

def extract(path,key,labels):
    origin = np.array([int(key[:3])*1000,(4000+int(key[3:]))*1000,0])
    chunks = []
    selection = laspy.DecompressionSelection.base().decompress_z().decompress_classification()
    with laspy.open(path,laz_backend=laspy.LazBackend.Lazrs,decompression_selection=selection) as f:
        for p in f.chunk_iterator(600000):
            keep = np.isin(np.asarray(p.classification),labels)
            xyz = np.column_stack([np.asarray(v)[keep] for v in (p.x,p.y,p.z)])-origin
            # 2 cm horizontally, 1 cm vertically. Absolute elevations fit in this city.
            chunks.append(np.rint(xyz*[50,50,100]).clip(0,65535).astype('uint16'))
    return np.concatenate(chunks)

def fetch(args):
    folder, key, size, url = args
    target = folder / (key+'.npy')
    if target.exists():
        return
    path = folder / (key+'.laz')
    if not path.exists() or path.stat().st_size != size:
        subprocess.run(['curl','-fsSL','--retry','3','--max-time','600','-o',str(path),url],check=True)
    if path.stat().st_size != size:
        raise ValueError('Incomplete scan '+key)
    points = extract(path,key,[6])
    if not len(points):
        # Some entire sheets lack the building class. Retain unclassified and
        # overlapping flight returns separately, subject to tighter checks.
        points = extract(path,key,[1,12])
        (folder/(key+'.unclassified')).touch()
    tmp = target.with_suffix('.tmp.npy')
    np.save(tmp,points)
    target.with_suffix(".grid.npy").unlink(missing_ok=True)
    tmp.replace(target)
    path.unlink()
    print(key,len(points),flush=True)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--jobs',type=int,default=3)
    args = parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    urls = index()
    (args.cache/'urls.json').write_text(json.dumps(urls))
    with ProcessPoolExecutor(args.jobs) as pool:
        list(pool.map(fetch,[(args.cache,k,*v) for k,v in urls.items()]))

"""Pull one bounding box out of Overture Maps, with its official client.
python tools/fetch/fetch_overture.py outdir W S E N [layer ...]
Writes outdir/LAYER.json as {"release": ..., "rows": [...]}: every column that has a value, the geometry as GeoJSON. Without
layer names it fetches them all but `address`, which is large and has to be named. OVERTURE_RELEASE=2026-12-16.0 asks for one release, else it is the latest."""
import json,os,sys
import pyarrow.fs
from overturemaps import record_batch_reader
from shapely import wkb
from shapely.geometry import mapping

LAYERS=['segment','building','building_part','land','land_use','water','infrastructure','place','division_area']
NAMED=['address']   # only when asked for

def latest():
    """The newest release in the public bucket. (The client would ask stac.overturemaps.org for this, which some networks do not reach.)"""
    s3=pyarrow.fs.S3FileSystem(anonymous=True,region='us-west-2')
    return max(f.base_name for f in s3.get_file_info(pyarrow.fs.FileSelector('overturemaps-us-west-2/release/')))

def clean(o):
    """Without the empty values, and with times and such as text."""
    if isinstance(o,dict): return {k:clean(v) for k,v in o.items() if v is not None}
    if isinstance(o,(list,tuple)): return [clean(x) for x in o]
    return o if isinstance(o,(str,int,float,bool,type(None))) else str(o)

def rows(layer,box,release):
    out=[]
    for batch in record_batch_reader(layer,box,release=release,stac=False) or []:   # no index: the files of the layer say themselves which part of the world they hold
        for r in batch.to_pylist():
            r['geometry']=mapping(wkb.loads(r['geometry'])); out.append(clean(r))
    return out

def main(out,west,south,east,north,*only):
    unknown=set(only)-set(LAYERS+NAMED)
    if unknown: sys.exit(f'No such layer: {", ".join(sorted(unknown))}. There are: {", ".join(LAYERS+NAMED)}')
    release=os.environ.get('OVERTURE_RELEASE') or latest(); os.makedirs(out,exist_ok=True)
    for layer in only or LAYERS:
        found=rows(layer,(float(west),float(south),float(east),float(north)),release)
        with open(f'{out}/{layer}.json','w') as f: json.dump({'release':release,'rows':found},f)
        print(release,layer,len(found),'rows',flush=True)

if __name__=='__main__':
    if len(sys.argv)<6: sys.exit(__doc__)
    main(*sys.argv[1:])

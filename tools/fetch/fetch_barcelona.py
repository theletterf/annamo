"""What a rebuild of Barcelona reads and no other step fetches. A file that is there is left alone.

python tools/fetch/fetch_barcelona.py WORK [osm footprints catastro certificates facilities]     all of them without names

osm           WORK/Barcelona.osm.pbf: OpenStreetMap (ODbL), the extract of download.bbbike.org
footprints    WORK/footprints/*.csv.gz: Microsoft's GlobalMLBuildingFootprints (ODbL) over the city, for fill_gaps.py
catastro      WORK/catastro.parquet: the land registry's footprints with use and year, from EUBUCCO v0.2 (ODbL), only the city's rows
certificates  WORK/cert.json: energy certificates of the city's buildings, Generalitat de Catalunya
facilities    WORK/eq-*.json: the city's lists of administration, education, health and social services (Open Data BCN, CC BY 4.0)"""
import csv,io,json,shutil,sys,urllib.parse,urllib.request
from pathlib import Path
import pyarrow.parquet as parquet
import ckan

OSM='https://download.bbbike.org/osm/bbbike/Barcelona/Barcelona.osm.pbf'
LINKS='https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv'
QUADKEYS=('120222232','120222233')
EUBUCCO='https://s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ES51/ES51.parquet'
CERTIFICATES='https://analisi.transparenciacatalunya.cat/resource/j6ii-t3w2.json'
FACILITIES=('administracio','educacio','sanitat','serveis-socials')

def url_open(url): return urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'annamo-tools'}),timeout=120)

def whole(path,write):
    """`write` fills an open file, which gets its name only when it is complete."""
    if path.exists(): print(path.name,'is there'); return
    path.parent.mkdir(parents=True,exist_ok=True); part=path.with_name(path.name+'.part')
    with open(part,'wb') as f: write(f)
    part.replace(path); print(path.name,f'{path.stat().st_size/1e6:.1f} MB',flush=True)

def download(url,path):
    def write(f):
        with url_open(url) as r: shutil.copyfileobj(r,f,1<<20)
    whole(path,write)

def osm(work): download(OSM,work/'Barcelona.osm.pbf')

def footprints(work):
    with url_open(LINKS) as r: rows=list(csv.DictReader(io.TextIOWrapper(r,'utf-8')))
    found={(row['QuadKey'],row['Url']) for row in rows if row['QuadKey'] in QUADKEYS and row['Location']=='Spain'}
    missing=set(QUADKEYS)-{k for k,_ in found}
    if missing: sys.exit(f'No footprints listed for {", ".join(sorted(missing))} in {LINKS}')
    for n,(key,url) in enumerate(sorted(found)): download(url,work/'footprints'/f'{key}-{n}.csv.gz')

def catastro(work):
    path=work/'catastro.parquet'
    if path.exists(): print(path.name,'is there'); return
    all_=work/'ES51.parquet'; download(EUBUCCO,all_)   # the whole of Catalonia
    table=parquet.read_table(all_,filters=[('city_id','=','ES08019')])
    if not table.num_rows: sys.exit('No rows of city ES08019 in the file of EUBUCCO')
    whole(path,lambda f:parquet.write_table(table,f)); all_.unlink()

def certificates(work):
    def write(f):
        rows=[]; page=50000
        while True:
            q={'$select':'us_edifici,any_construccio,referencia_cadastral,longitud,latitud,metres_cadastre','$where':"codi_poblacio='08019'",'$order':':id','$limit':page,'$offset':len(rows)}
            with url_open(CERTIFICATES+'?'+urllib.parse.urlencode(q)) as r: got=json.load(r)
            rows+=got
            if len(got)<page: break
        if not rows: sys.exit('No certificates came back')
        f.write(json.dumps(rows,ensure_ascii=False).encode())
    whole(work/'cert.json',write)

def facilities(work):
    for name in FACILITIES:
        whole(work/f'eq-{name}.json',lambda f:f.write(json.dumps({'result':{'records':ckan.records(ckan.newest('equipament-'+name)['id'])}},ensure_ascii=False).encode()))

PARTS=dict(osm=osm,footprints=footprints,catastro=catastro,certificates=certificates,facilities=facilities)

if __name__=='__main__':
    if len(sys.argv)<2 or set(sys.argv[2:])-set(PARTS): sys.exit(__doc__)
    for name in sys.argv[2:] or PARTS: PARTS[name](Path(sys.argv[1]))

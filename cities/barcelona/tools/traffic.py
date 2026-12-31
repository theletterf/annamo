"""Barcelona counts its traffic: it overrides the estimate of tools/world/build_traffic.py, which runs this. How many vehicles a day the city counts on
its streets; this reads the counts. DATA is a folder: counts.json in it is fetched if missing, the measuring points (aforaments-descriptiu) and their daily means
(aforaments-detall) of 2025, both Open Data BCN, CC BY 4.0. build_traffic.py gives each point to a street; traffic.json then holds, by
the street name the squares use, rows of [x, z, vehicles on a working day]."""
import collections as C,json,os,urllib.request
API='https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?limit=30000&resource_id='
POINTS,VALUES='36d41387-a4e5-48fa-801d-698257e3a106','45fc3faa-cdc6-4ac3-83e9-d019c8a629b9'

def fetched(resource):
    out=[]
    while True:
        page=json.load(urllib.request.urlopen(f'{API}{resource}&offset={len(out)}&sort=_id',timeout=120))['result']['records']
        out+=page
        if len(page)<30000: return out

def read(work):
    """(rows of (description, longitude, latitude, vehicles on a working day), words to skip, words to skip even then)"""
    if not work: raise SystemExit(__doc__)
    path=os.path.join(work,'counts.json')
    if not os.path.exists(path):
        os.makedirs(work,exist_ok=True); json.dump(dict(points=fetched(POINTS),values=fetched(VALUES)),open(path,'w'))
    data=json.load(open(path))
    months=C.defaultdict(list)
    for r in data['values']:
        try:
            if r['Desc_tipus_dia']=='laborables': months[r['Id_aforament']].append(float(r['Valor_IMD']))
        except ValueError: pass   # "Mesura no disponible"

    SKIP=set('CARRER C AV AVINGUDA PG PASSEIG PL PLACA RDA RONDA RBLA RAMBLA TRAV TRAVESSERA DE DEL DELS LA LES EL L D I LATERAL MAR MUNTANYA SANT SANTA'.split())
    points=[]
    for r in data['points']:
        v=months.get(r['Id_aforament'])
        if r['Desc_tipus_aforament']=='Bicis' or not v: continue
        points.append((r['Desc_aforament'],float(r['Longitud']),float(r['Latitud']),sum(v)/len(v)))
    return points,SKIP,{'DE','DEL','LA','LES','L','D','CARRER'}

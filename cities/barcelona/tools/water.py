"""Barcelona has the city's own list of fountains: this reads it for tools/world/build_water.py, which does the rest.

python tools/fetch/fetch_overture.py overture 2.10 41.33 2.26 41.48 water
python tools/world/build_water.py overture/water.json fountains.json [--write]

fountains.json is the city's own list, "Fonts ornamentals" of Open Data BCN (CC BY 4.0), as its data API gives it:
https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search?resource_id=e395404f-371f-4908-bea1-a5383f6eebc5&limit=1000
Swimming pools and the sea come from OpenStreetMap through Overture Maps (ODbL). Where a fountain stands is the city's; how many jets it has,
how high they go and the bowls without an outline are estimates. Run it again whenever ponds, beaches or heights change."""
import json,re
import frame
from overture import rows

def read(args):
    """(rows of Overture's water.json, [(name, x, z, still)])"""
    STILL=re.compile(r'estany|llac|bassa|l[àa]mina|piscin|canal|aig[uü]amoll|refugi|refre?sc|refesc|abeurador|pou ',re.I); JUMPS=re.compile(r'eix m|brollador|font sobre|gu[èe]iser|neptú',re.I)
    fountains=[]
    for r in json.load(open(args[1]))['result']['records']:
        if not r['LATITUD']: continue
        name=r['NOM'].strip(); x,z=frame.ll(float(r['LONGITUD']),float(r['LATITUD']))
        fountains.append((name,x,z,bool(STILL.search(name) and not JUMPS.search(name))))
    return rows(args[0]),fountains

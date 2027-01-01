"""The guided tours: stops picked by hand in cities/<city>/tours.json, joined along the streets, one-way streets respected.

CITY=<city> python tools/world/build_tours.py OVERTURE_DIR     writes tours.json beside the city's squares (streets: Overture Maps, ODbL)
OVERTURE_DIR holds segment.json of tools/fetch/fetch_overture.py. tours.json of the city holds `tours`, each with `id`, `name`, `about` and `stops`
of [name, longitude, latitude, what to say there], and may hold `shut`: points [longitude, latitude] no route passes, such as a passage under an
arch that is a wall in the game. Each stop is moved to the nearest street that can be left again. A city without that file has no tours.
"""
import json,os,sys
from pathlib import Path
from repo import ROOT,world
import frame
from routing import Streets,length,thin
SOURCE=Path(ROOT)/'cities'/frame.CITY/'tours.json'
if not SOURCE.exists(): sys.exit(print(f'{frame.CITY} has no tours'))
CITY=json.loads(SOURCE.read_text()); WORLD=world()
streets=Streets(sys.argv[1],WORLD,CITY.get('shut',[]))
res=[]
for tour in CITY['tours']:
    places=[frame.ll(lon,lat) for _,lon,lat,_ in tour['stops']]; S=[streets.snap(x,z) for x,z in places]; legs=[]; L=0; back=None
    for A,B in zip(S,S[1:]):
        r,way=streets.route(A,B,back); back=(B[1],way); L+=length(r); legs.append([round(float(v)) for p in thin(r) for v in p])
    print(f"{tour['name']}: {L/1000:.1f} km; metres from each sight to its stop {[round(A[0]) for A in S]}")
    stops=[[s[0],round(float(A[3][0])),round(float(A[3][1])),s[3],round(float(x)),round(float(z))] for s,A,(x,z) in zip(tour['stops'],S,places)]
    res.append(dict(id=tour['id'],name=tour['name'],about=tour['about'],km=round(L/1000,1),stops=stops,legs=legs))
Path(WORLD,'tours.json').write_text(json.dumps(res,separators=(',',':'),ensure_ascii=False)+'\n')

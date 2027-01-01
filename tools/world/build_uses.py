"""What buildings are for, so that offices, hotels, works and stores get no shop windows: uses.json beside the city's squares.

CITY=<city> python tools/world/build_uses.py DATA...

uses.json holds for each tile rows of [house, kind], with the kinds of src/buildings/places.js; a house that is not listed is a block of flats
with shops below. Every city takes them from the class of Overture's buildings: DATA is a folder with building.json of tools/fetch/fetch_overture.py,
and a house that places.json already calls a school, a church and so on stays that. A city that knows more overrides it in
cities/<city>/tools/uses.py, with a function records(DATA), DATA being the list of arguments, that returns {tile: [[house, kind]]}.
"""
import collections as C,json,os,sys
import shapely
from overture import rows
from repo import own,world
import frame as G
from fronts import survey,fronts
KINDS={'office':14,'hotel':15,'industrial':16,'retail':17}   # by Overture's class of building

def from_buildings(data,units,box):   # {house: kind}: a house more than half of which a building of such a class covers
    size=C.Counter()
    for b,_,g in units: size[b]+=g.area
    tree=shapely.STRtree([g for *_,g in units]); use={}
    for r in rows(data,'building'):
        if r.get('class') not in KINDS: continue
        s=G.geom(r).buffer(0); hit=C.Counter()
        if s.area<60 or not box(s.centroid): continue
        for i in tree.query(s): hit[units[i][0]]+=units[i][2].intersection(s).area
        for b,a in hit.items():
            if a>.5*size[b] and size[b]>40: use[b]=KINDS[r['class']]
    return use

def by_tile(use,where,named):   # without the houses that are something more: `named` are those of places.json
    out=C.defaultdict(list)
    for b,k in sorted(use.items()):
        if b not in named: out[where[b]].append([b,k])
    return out

def write(OUT,tiles):
    with open(os.path.join(OUT,'uses.json'),'w') as f: f.write(json.dumps({k:sorted(v) for k,v in sorted(tiles.items())},separators=(',',':'))+'\n')
    print('uses: houses',len({r[0] for v in tiles.values() for r in v}))

def main(*data):
    OUT=world(); found=own(G.CITY,'uses')
    if found: return write(OUT,found.records(list(data)))
    if not data: sys.exit(__doc__)
    units,walls,where=survey(OUT)
    with open(os.path.join(OUT,'places.json')) as f: named={b for t in json.load(f).values() for b,_ in t[0]}
    write(OUT,by_tile(from_buildings(data[0],units,fronts(walls,OUT)[2]),where,named))
if __name__=='__main__': main(*sys.argv[1:])

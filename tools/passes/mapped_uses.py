"""What the houses of a new stretch of town are for, where the land registry does not say: a shop floor, a school, a hospital.

CITY=<city> python tools/passes/mapped_uses.py WORK PLAN [--write]

WORK holds ov/building.json and ov/land_use.json of tools/fetch/fetch_overture.py; PLAN is the plan of tools/world/enlarge.py, and only its squares change.
A house more than half covered by a mapped building of a known class gets that use, and one inside the grounds of a school or a hospital becomes
part of it. What the registry only calls public takes the narrower word. Homes stay homes. Writes uses.json.
"""
from repo import world
from tiles import origin, poly
import collections as C,glob,json,os,sys
import shapely
import frame as G
PUBLIC=11
# the rows of KINDS in src/buildings/places.js
BUILDING={'office':14,'hotel':15,'industrial':16,'warehouse':16,'retail':17,'commercial':17,'supermarket':17,'school':0,'kindergarten':0,'college':0,'university':4,'hospital':1,'library':6,
    'public':PUBLIC,'civic':PUBLIC,'stadium':PUBLIC,'sports_centre':PUBLIC,'sports_hall':PUBLIC,'grandstand':PUBLIC}
GROUNDS={'school':0,'kindergarten':0,'college':0,'hospital':1}

def uses(houses,buildings,grounds,known):
    """{house: use} that is new. `houses`: {house: shape}; the other two: [(shape, class)]; `known`: {house: use}."""
    B=[(g,BUILDING[c]) for g,c in buildings if c in BUILDING]; L=[(g,GROUNDS[c]) for g,c in grounds if c in GROUNDS]
    homes=[g for g,c in buildings if c in('apartments','residential','house','detached','terrace','semidetached_house')]; tb,tl,th=(shapely.STRtree(v) for v in([g for g,_ in B],[g for g,_ in L],homes)); out={}
    for b,g in houses.items():
        if known.get(b,PUBLIC)!=PUBLIC or g.area<40: continue
        part=C.Counter()
        for i in tb.query(g): part[B[i][1]]+=B[i][0].intersection(g).area
        use=max(part,key=part.get) if part else None
        if use is None or part[use]<.5*g.area:
            use=next((L[i][1] for i in tl.query(g) if L[i][0].intersection(g).area>.8*g.area),None)
            if use is not None and sum(homes[i].intersection(g).area for i in th.query(g))>.5*g.area: use=None
        if use is not None and use!=known.get(b) and not(b in known and use in(14,16,17)): out[b]=use
    return out

def main(work,plan,write):
    WORLD=os.path.join(world(),''); todo={f'{a}_{b}' for a,b in json.load(open(plan))['tiles']}; parts=C.defaultdict(list); where={}
    T={k:t for f in sorted(glob.glob(WORLD+'[-0-9]*_*.json')) for k,t in json.load(open(f)).items() if k in todo}
    for k in sorted(T):
        for u in T[k].get('units',[]): g=poly(u[6],origin(k)); parts[u[2]].append(g); where.setdefault(u[2],k)
    rows=lambda n:[(G.geom(r).buffer(0),r.get('class')) for r in json.load(open(f'{work}/ov/{n}.json'))['rows'] if 'olygon' in r['geometry']['type']]
    U=json.load(open(WORLD+'uses.json')); named={b for t in json.load(open(WORLD+'places.json')).values() for b,_ in t[0]}
    known={b:u for v in U.values() for b,u in v}; new=uses({b:shapely.unary_union(v) for b,v in parts.items() if b not in named},rows('building'),rows('land_use'),known)
    for k,v in U.items(): v[:]=[r for r in v if r[0] not in new]
    for b,u in new.items(): U.setdefault(where[b],[]).append([b,u])
    print('houses',len(parts),'with a new use',len(new),dict(C.Counter(new.values())))
    if write:
        with open(WORLD+'uses.json','w') as f: f.write(json.dumps({k:v for k,v in U.items() if v},separators=(',',':'))+'\n')
if __name__=='__main__': main(*[a for a in sys.argv[1:] if a!='--write'],'--write' in sys.argv)

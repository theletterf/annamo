"""Which houses are schools, hospitals, markets, churches...: places.json beside the city's squares.

CITY=<city> python tools/world/build_places.py DATA...

Every city can take them from Overture (ODbL): DATA is a folder with building.json, land_use.json and place.json of tools/fetch/fetch_overture.py.
What a place is called in the city's language is in cities/<city>/places.json: `named` reads it off a building's name, `points` off a place that the
map marks only as a point ([kind, category, name, how sure the point must be]), and `not` names what only sounds like one. Run it after
build_world.py: a place is tied to a house by the house's number. Row numbers of kinds are those of KINDS in src/buildings/places.js.
A city that does it another way overrides it in cities/<city>/tools/places.py, with a function records(DATA), DATA being the list of arguments,
that returns what places.json holds.
"""
import collections as C,json,math,os,re,sys
import shapely
from shapely.geometry import LineString,Point
import build_trades as trades,build_uses as uses
import overture
from repo import ROOT,own,world
import frame as G
from fronts import survey,fronts
GROUNDS={'school':0,'kindergarten':0,'college':4,'university':4,'hospital':1,'clinic':2}

def words():
    path=os.path.join(ROOT,'cities',G.CITY,'places.json'); found={}
    if os.path.exists(path):
        with open(path,encoding='utf-8') as f: found=json.load(f)
    return found.get('points',[]),re.compile(found.get('not') or r'(?!)',re.I),found.get('named',[])

def from_overture(OV,units,walls,where,streets,use,busy,post):
    """(what places.json holds, {house: kind}). `streets` is what fronts() gives, `use` the houses of build_uses.from_buildings,
    `busy` and `post` the shops at each house and the post offices, of build_trades.from_places."""
    front,FT,box=streets; points,no,named=words()
    name=lambda r:' '.join(overture.name(r).split())
    size=C.Counter()
    for b,_,g in units: size[b]+=g.area
    tree=shapely.STRtree([g for *_,g in units])
    # public buildings, by their kind and name on the map
    KIND={'school':0,'kindergarten':0,'hospital':1,'clinic':2,'market':3,'university':4,'college':4,'church':5,'cathedral':5,'chapel':5,'basilica':5,'library':6,'theatre':7,'museum':8,'police':9,'fire_station':10,'government':11,'civic':11,'public':11,'courthouse':11,'train_station':12,'barracks':11,'palace':11,'castle':8,'post_office':18}
    kind={}; signs={}
    def sign(n,b,w,at,k,own,key=None): L=math.dist(w[:2],w[2:]); signs[key or n.lower()]=[round(at[0],1),round(at[1],1),round(math.atan2((w[3]-w[1])/L,-(w[2]-w[0])/L),3),round(L,1),k,n,b,own]
    for r in overture.rows(OV,'building'):
        c=r.get('class') or ''; 
        if c not in KIND: continue
        s=G.geom(r).buffer(0); hit=C.Counter()
        if s.area<60 or not box(s.centroid): continue
        for i in tree.query(s): hit[units[i][0]]+=units[i][2].intersection(s).area
        for b,a in hit.items():
            if a>.5*size[b] and size[b]>40: kind[b]=KIND[c]
        n=name(r); main=max((b for b in hit if walls.get(b) and hit[b]>.3*size[b]),key=lambda b:hit[b],default=None)
        if n and len(n)<=52 and main is not None:
            w=max(walls[main],key=lambda w:math.dist(w[:2],w[2:])-.25*LineString([w[:2],w[2:]]).distance(s.centroid)); L=math.dist(w[:2],w[2:])
            if L>6: signs[n.lower()]=[round((w[0]+w[2])/2,1),round((w[1]+w[3])/2,1),round(math.atan2((w[3]-w[1])/L,-(w[2]-w[0])/L),3),round(L,1),KIND[c],n,main,int(main in kind)]
    # a house with a telling name is what the name says, unless its class says so already or something more special
    for r in overture.rows(OV,'building'):
        n=name(r); k=next((k for k,e in named if re.search(e,n,re.I)),None)
        if k is None or no.search(n): continue
        s=G.geom(r).buffer(0)
        if s.area<60 or not box(s.centroid): continue
        hit=C.Counter()
        for i in tree.query(s): hit[units[i][0]]+=units[i][2].intersection(s).area
        mine=[b for b,a in hit.items() if a>.5*size[b] and size[b]>40]
        for b in mine:
            if kind.get(b) in(None,11): kind[b]=k
        main=max((b for b in hit if walls.get(b) and hit[b]>.3*size[b]),key=lambda b:hit[b],default=None)
        if main is None or len(n)>52: continue
        if n.lower() in signs: signs[n.lower()][4]=k; continue
        w=max(walls[main],key=lambda w:math.dist(w[:2],w[2:])); sign(n,main,w,((w[0]+w[2])/2,(w[1]+w[3])/2),k,int(main in kind))
    # schools and hospitals often have their grounds on the map, and the houses in them no kind
    for r in overture.rows(OV,'land_use'):
        k=GROUNDS.get(r.get('class')); s=G.geom(r).buffer(0) if k is not None and 'olygon' in r['geometry']['type'] else None
        if s is None or not box(s.centroid): continue
        hit=C.Counter()
        for i in tree.query(s): hit[units[i][0]]+=units[i][2].intersection(s).area
        mine=[b for b,a in hit.items() if a>.7*size[b] and size[b]>80 and b not in kind]
        for b in mine: kind[b]=k
        n=name(r); main=max((b for b in hit if walls.get(b) and kind.get(b)==k),key=lambda b:hit[b],default=None)
        if n and len(n)<=52 and main is not None and n.lower() not in signs: w=max(walls[main],key=lambda w:math.dist(w[:2],w[2:])); sign(n,main,w,((w[0]+w[2])/2,(w[1]+w[3])/2),k,1)
    # the rest is known by a point. The house goes with it if it is big enough and not full of shops; otherwise the place is a guest there.
    told=[(s[0],s[1],s[4]) for s in signs.values()]
    for r in sorted(overture.rows(OV,'place'),key=lambda r:-(r.get('confidence') or 0)):
        n=name(r); c=(r.get('taxonomy') or {}).get('primary') or r.get('basic_category') or ''; p=G.geom(r)
        k=next((k for k,q,e,least in points if re.search(q,c) and re.search(e,n,re.I) and (r.get('confidence') or 0)>=least),None)
        if k is None or no.search(n) or (k in(7,8) and ' ' not in n) or len(n)>52 or not box(p) or r.get('operating_status') in('permanently_closed','temporarily_closed') or n.lower() in signs: continue
        if any(q==k and math.dist((x,z),(p.x,p.y))<45 for x,z,q in told): continue   # the same one again under another name
        i=FT.query_nearest(p,max_distance=14)
        if not len(i): continue
        b,w=front[i[0]]; l=FT.geometries[i[0]]
        if l.length<4: continue
        own=kind.get(b)==k
        if b not in kind and b not in use and size[b]>=(200 if k==9 else 350) and size[b]<9000 and busy[b]<3: kind[b]=k; own=True
        at=l.interpolate(min(max(l.project(p),2),l.length-2)); told.append((p.x,p.y,k)); sign(n,b,w,(at.x,at.y),k,int(own))
    # houses with a use of their own have no shop windows: a post office in one shows by its sign
    for n,i,q in post:
        b,w=front[i]
        if (b in kind and kind[b]!=18 or use.get(b,17)!=17) and FT.geometries[i].length>4 and len(n)<=52: sign(n,b,w,(q.x,q.y),18,0,f'{n} {q}')
    P=C.defaultdict(lambda:[[],[],[],[]])
    for b,k in sorted(kind.items()): P[where[b]][0].append([b,k])
    for s in signs.values(): P[where[s[6]]][1].append(s)
    # a market stands under one roof: its middle, the way it faces, length, width, how much of that it fills, whether a street is there; as in tools/world/build_places.py
    for b in sorted(b for b,k in kind.items() if k==3 and size[b]>150):
        g=shapely.union_all([g for c,_,g in units if c==b]); m=g.minimum_rotated_rectangle; q=list(m.exterior.coords); e=sorted(((math.dist(q[i],q[i+1]),i) for i in(0,1))); wd,ln=e[0][0],e[1][0]; i=e[1][1]; d=((q[i+1][0]-q[i][0])/ln,(q[i+1][1]-q[i][1])/ln); o=m.centroid
        room=lambda s:min((h.distance(Point(o.x+d[0]*s*(ln/2+3),o.y+d[1]*s*(ln/2+3))) for h in (units[j][2] for j in tree.query(m.buffer(20))) if h.distance(g)>.5),default=20); sg=1 if room(1)>=room(-1) else -1
        P[where[b]][2].append([b,3,round(o.x,1),round(o.y,1),round(d[0]*sg,4),round(d[1]*sg,4),round(ln,1),round(wd,1),round(g.area/m.area,2),int(room(sg)>4)])
    return P,kind

def main(*data):
    OUT=world(); found=own(G.CITY,'places')
    if found: P,end=found.records(list(data)),'\n'
    else:
        if not data: sys.exit(__doc__)
        units,walls,where=survey(OUT); streets=fronts(walls,OUT); _,busy,post=trades.from_places(data[0],OUT)
        P,end=from_overture(data[0],units,walls,where,streets,uses.from_buildings(data[0],units,streets[2]),busy,post)[0],''
    with open(os.path.join(OUT,'places.json'),'w') as f: f.write(json.dumps(P,ensure_ascii=False,separators=(',',':'))+end)
if __name__=='__main__': main(*sys.argv[1:])

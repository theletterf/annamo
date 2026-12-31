"""Barcelona takes its public buildings from OpenStreetMap itself, not from Overture: it overrides tools/world/build_places.py, which runs this.

python tools/world/build_places.py [dump.json | extract.osm.pbf]    writes public/world/places.json
Without a file it asks Overpass. A .pbf extract of OpenStreetMap (needs osmium) is read with the same filter.
"""
import collections,json,math,re,urllib.parse,urllib.request
from pathlib import Path
from shapely import make_valid
from shapely.geometry import LineString,Point,Polygon
from shapely.ops import polygonize,unary_union
from shapely.strtree import STRtree
import frame
from finished import each
from tiles import origin,run,walls as along

AREA='(41.315,2.04,41.497,2.262)'   # the city and the towns built beside it
QUERY=f'''[out:json][timeout:80];
(nwr["amenity"~"^(university|college|school|hospital|clinic|marketplace|theatre|library|townhall|courthouse|place_of_worship|police|fire_station|arts_centre)$"]{AREA};
nwr["tourism"~"^(museum|attraction|gallery)$"]{AREA};
nwr["building"~"^(train_station|hospital|school|university|church|cathedral|chapel|market|stadium|palace|civic|government|public)$"]{AREA};
nwr["historic"]["building"]{AREA};nwr["wikidata"]["building"]{AREA};);out geom;'''
KINDS=['school','hospital','clinic','market','university','church','library','theatre','museum','police','fire','hall','station','temple']
K={k:i for i,k in enumerate(KINDS)}
SOLE=(K['market'],K['church'])   # one hall under one roof

def fetch():
    r=urllib.request.Request('https://overpass-api.de/api/interpreter',urllib.parse.urlencode({'data':QUERY}).encode(),{'User-Agent':'city-builder/1.0'})
    return json.load(urllib.request.urlopen(r,timeout=100))

def extract(path):
    """The rows the query would give, read from a .pbf extract."""
    import osmium
    s0,w0,n0,e0=(float(v) for v in AREA.strip('()').split(','))
    inside=lambda g:any(s0<=p['lat']<=n0 and w0<=p['lon']<=e0 for p in g)
    wanted=[(f.split('~')[0].strip('"'),re.compile(f.split('~')[1].strip('"'))) for f in re.findall(r'nwr\[("\w+"~"[^"]+")\]',QUERY)]
    def want(t): return any(k in t and r.search(t[k]) for k,r in wanted) or 'building' in t and ('historic' in t or 'wikidata' in t)
    found=[]; relations=[]; needed=set(); ways={}
    for o in osmium.FileProcessor(path,osmium.osm.RELATION):
        t=dict(o.tags)
        if want(t):
            m=[(x.ref,x.role) for x in o.members if x.type=='w']; relations.append((t,m)); needed|={r for r,_ in m}
    for o in osmium.FileProcessor(path,osmium.osm.NODE|osmium.osm.WAY).with_locations():
        t=dict(o.tags)
        if o.is_node():
            if want(t) and inside([dict(lat=o.lat,lon=o.lon)]): found.append(dict(type='node',tags=t,lat=o.lat,lon=o.lon))
            continue
        if not(want(t) or o.id in needed): continue
        g=[dict(lat=n.lat,lon=n.lon) for n in o.nodes if n.location.valid()]
        if o.id in needed: ways[o.id]=g
        if want(t) and inside(g): found.append(dict(type='way',tags=t,geometry=g))
    for t,m in relations:
        members=[dict(role=role,geometry=ways[r]) for r,role in m if ways.get(r)]
        if any(inside(x['geometry']) for x in members): found.append(dict(type='relation',tags=t,members=members))
    return dict(elements=found)

def kind_of(t):
    a,b,name=t.get('amenity'),t.get('building'),t.get('name','')
    if re.match('Biblioteca ',name) and a not in('university','college'): return K['library']
    if a=='marketplace' or b=='market': return K['market'] if re.search(r"mercat|market",name,re.I) and not re.search('setmanal|mercadillo|martes|Casa Italia',name,re.I) else None
    if a=='hospital' or b=='hospital': return K['hospital']
    if a=='clinic': return K['clinic']
    if a in('university','college') or b=='university': return K['university']
    if a=='place_of_worship' or b in('church','cathedral','chapel'): return K['church'] if t.get('religion','christian')=='christian' and t.get('denomination') not in('jehovahs_witness','evangelical','pentecostal') else K['temple']
    if a=='library': return K['library']
    if a=='theatre': return K['theatre']
    if t.get('tourism')=='museum' or a=='arts_centre': return K['museum']
    if a=='police': return K['police']
    if a=='fire_station': return K['fire']
    if re.match(r"(Escola|Col·legi|CEIP|Institut (Escola|Públic)) ",name) and a!='university': return K['school']
    if a in('townhall','courthouse','community_centre') or b in('civic','government') or b=='public' and name and t.get('office')=='government': return K['hall']
    if b=='train_station': return K['station']
    if a=='school' or b=='school': return K['school']

def title(t):
    n=' '.join((t.get('name:ca') or t.get('name') or '').split()); n=re.split(r' [-–/(] ?|\. ',n)[0].strip(' -–')
    return n if 3<=len(n)<=52 else ''

def xy(g): return [tuple(map(float,q)) for q in frame.many([p['lon'] for p in g],[p['lat'] for p in g])]
def outline(e):
    if e['type']=='node': return Point(xy([e])[0])
    if e['type']=='way': g=xy(e['geometry']); s=make_valid(Polygon(g)) if len(g)>3 else None
    else:
        L=[LineString(xy(m['geometry'])) for m in e.get('members',[]) if m.get('geometry') and m.get('role') in('outer','outline','') and len(m['geometry'])>1]
        s=unary_union(list(polygonize(unary_union(L)))) if L else None
    return s if s is not None and s.area>15 else None

def records(data):
    """data: the arguments of build_places.py. Returns what places.json holds."""
    T=frame.TILE; units=[]; spot=[]; houses=collections.defaultdict(list); walls=collections.defaultdict(list)
    for key,t in each('public/world'):
        o=origin(key); ox,oz=o.tolist()   # plain numbers: numpy rounds halves another way
        for at,u in enumerate(t.get('units',[])):
            ring=run(u[6][0],o)
            if len(ring)<3: continue
            g=make_valid(Polygon(ring)); units.append((u[2],u[0]/10,g)); spot.append((key,at)); houses[u[2]].append((u[0]/10,g))
            for x,z,dx,dz,lo,k in along(u[7]):   # a house without such a front is not in `walls`
                if k==0 and lo<1 and math.hypot(dx,dz)>8: walls[u[2]].append((x/10+ox,z/10+oz,(x+dx)/10+ox,(z+dz)/10+oz))
    size={b:sum(g.area for _,g in l) for b,l in houses.items()}
    tree=STRtree([g for *_,g in units]); fronts=[(b,w) for b,l in walls.items() for w in l]; ftree=STRtree([LineString([w[:2],w[2:]]) for _,w in fronts])

    def facing(w): L=math.dist(w[:2],w[2:]); return (w[3]-w[1])/L,-(w[2]-w[0])/L
    def best(b,p,reach,kind):
        """The wall that carries the name: long, and near the middle of the place."""
        W=[w for w in walls.get(b,()) if LineString([w[:2],w[2:]]).distance(p)<reach]
        return max(W,key=lambda w:min(math.dist(w[:2],w[2:]),26)-.25*LineString([w[:2],w[2:]]).distance(p),default=None)

    SRC=data[0] if data else None
    E=(extract(SRC) if SRC.endswith('.pbf') else json.loads(Path(SRC).read_text()) if SRC else fetch())['elements']
    found=[]
    for e in E:
        k=kind_of(e['tags']); s=outline(e) if k is not None else None
        if s is not None: found.append((s.area,k,title(e['tags']),s,'building' in e['tags'],e['tags']))
    found.sort(key=lambda r:-r[0]); kind={}; signs={}; halls={}; part={}
    GROUND=K['school'],K['hospital'],K['university'],K['clinic']
    for area,k,name,s,built,tags in found:      # the smaller place is the more exact one and comes last
        if area==0: continue
        hit=collections.Counter()
        for i in tree.query(s): hit[units[i][0]]+=units[i][2].intersection(s).area
        own=[b for b,a in hit.items() if a>.55*size[b] and size[b]>40]
        if not built and k not in GROUND and len(own)>3: own=[]
        for b in own: kind[b]=k
        for i in tree.query(s):     # one building of several on a plot: only its own volumes
            if units[i][0] not in own and units[i][2].area>25 and units[i][2].intersection(s).area>.7*units[i][2].area and (built or k in GROUND): part[i]=k
        c=s.representative_point(); main=max((b for b in own if walls.get(b)),key=lambda b:max(math.dist(w[:2],w[2:]) for w in walls[b])*min(1,size[b]/300),default=None)
        if main is None: main=max((b for b,a in hit.items() if walls.get(b) and a>.3*area),key=lambda b:hit[b],default=None)
        if main is not None:
            w=best(main,c,200,k)
            if w and name: signs[(k,name.lower())]=(k,name,main,w,main in own)
        if k in SOLE and own:
            b=max(own,key=lambda b:size[b]); h,g=max(houses[b],key=lambda q:q[1].area); m=g.minimum_rotated_rectangle
            if g.geom_type=='Polygon' and m.geom_type=='Polygon' and g.area>90:
                q=list(m.exterior.coords); a,l=q[0],math.dist(q[0],q[1]); d=((q[1][0]-a[0])/l,(q[1][1]-a[1])/l); w=math.dist(q[1],q[2])
                if w>l: d=((q[2][0]-q[1][0])/w,(q[2][1]-q[1][1])/w); l,w=w,l
                o=m.centroid; ends=[]
                for sg in(1,-1):   # its front is the short end with more street before it
                    p=Point(o.x+sg*d[0]*l/2,o.y+sg*d[1]*l/2)
                    ends.append((sum(min(12,math.dist(v[:2],v[2:])) for v in walls.get(b,()) if facing(v)[0]*d[0]*sg+facing(v)[1]*d[1]*sg>.85 and LineString([v[:2],v[2:]]).distance(p)<w*.6),sg))
                street,sg=max(ends); halls[b]=[k,round(o.x,1),round(o.y,1),round(d[0]*sg,4),round(d[1]*sg,4),round(l,1),round(w,1),round(g.area/m.area,2),int(street>4)]
    for area,k,name,s,built,tags in found:      # a point on the map says only where the door is
        if area or not name or (k,name.lower()) in signs: continue
        near=[fronts[i] for i in ftree.query(s.buffer(16)) if LineString([fronts[i][1][:2],fronts[i][1][2:]]).distance(s)<16]
        if not near: continue
        b,w=min(near,key=lambda q:LineString([q[1][:2],q[1][2:]]).distance(s)); L=LineString([w[:2],w[2:]]); at=L.project(s); at=min(max(at,min(4,L.length/2)),max(L.length-4,L.length/2)); p=L.interpolate(at); n=facing(w)
        signs[(k,name.lower())]=(k,name,b,w,False,(p.x,p.y))
    out=collections.defaultdict(lambda:[[],[],[],[]]); tile=lambda x,z:f'{math.floor(x/T)}_{math.floor(z/T)}'
    where={u[2]:key for key,t in each('public/world') for u in t.get('units',[])}
    for b,k in sorted(kind.items()): out[where[b]][0].append([b,k])
    for k,name,b,w,own,*p in signs.values():
        x,z=p[0] if p else ((w[0]+w[2])/2,(w[1]+w[3])/2); n=facing(w)
        out[where[b]][1].append([round(x,1),round(z,1),round(math.atan2(n[0],n[1]),3),round(math.dist(w[:2],w[2:]),1),k,name,b,int(own)])
    for i,k in sorted(part.items()):
        if kind.get(units[i][0])!=k: out[spot[i][0]][3].append([spot[i][1],k])
    for b,h in halls.items():
        if kind.get(b)==h[0]: out[where[b]][2].append([b]+h)
    c=collections.Counter(KINDS[k] for k in kind.values()); print(len(kind),'houses',dict(c)); print(sum(len(v[3]) for v in out.values()),'volumes of shared plots'); print(len(signs),'names',dict(collections.Counter(KINDS[s[0]] for s in signs.values()))); print(sum(len(v[2]) for v in out.values()),'halls')
    return dict(sorted(out.items()))

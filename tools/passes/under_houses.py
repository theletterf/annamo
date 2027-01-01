"""Streets and paths that run beneath a house. Usage: python tools/passes/under_houses.py WORK PLAN [--write]
WORK holds segment.json from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL), PLAN is the plan.json of tools/world/town.sh: nothing outside its squares changes.
The survey leaves out a street of which any part is in a tunnel, and the land register draws a house that spans a street like one that stands on it. Here
- a street of which only a part is covered gets its lanes back, and the pavement that lies across it goes;
- where it is covered, the house begins above the traffic: 6 in the fourth place of a unit, see underside() in src/buildings/canopy.js. A larger house is cut in two for it, and what stands
  beside the way gets walls down to the ground;
- where a street is covered and the register has no house, a plain deck is laid over it.
How much room there is beneath is an estimate. Run it on the finished squares, before clear_lanes.py. May be run again."""
from finished import Squares
from overture import name,rows
from relief import ground
from repo import world
from tiles import ground_edges,origin,pack,poly,polygons,run,steps,tile_of,walls
import collections as C,glob,json,math,re,sys
from pathlib import Path
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point
from shapely.ops import substring
import frame as G

CARS={'primary','secondary','tertiary','residential','living_street','unclassified'}; FEET={'pedestrian','footway','cycleway','path','service'}
OVER=6; ROOM=dict(car=4.6,foot=3.); HALF=dict(car=6.5,foot=2.); LONGEST=60; NEAR=.12
spans=lambda r,what: [f.get('between') or (0,1) for f in r.get('road_flags') or [] if what in (f.get('values') or [])]

def sides(p):
    """The edges of a polygon, each with the house on its left."""
    for k,ring in enumerate([p.exterior,*p.interiors]):
        q=np.array(ring.coords)[:-1]; q=q if ring.is_ccw==(k==0) else q[::-1]; yield from zip(q,np.roll(q,-1,0))
def along(own,a,b):
    """The stretches of the edge a→b that the walls `own` cover: (from, to, foot, kind), in metres from a."""
    l=math.hypot(*(b-a)); d=(b-a)/l; got=[]
    for A,B,lo,kind in own:
        e=B-A; m=math.hypot(*e)
        if m<.05 or abs(d@e)/m<.99 or max(abs((A-a)[0]*d[1]-(A-a)[1]*d[0]),abs((B-a)[0]*d[1]-(B-a)[1]*d[0]))>NEAR: continue
        s,t=sorted(((A-a)@d,(B-a)@d)); s,t=max(0,s),min(l,t)
        if t-s>.05: got.append((s,t,lo,kind))
    return got
def pieces(p,own,foot=None,blank=3):
    """The walls of p, a part of a house whose walls are `own` (from, to, foot, kind). Where the house was cut, a blank wall stands on the ground, or none if p begins at `foot`."""
    out=[]
    for a,b in sides(p):
        l=math.hypot(*(b-a))
        if l<.05: continue
        d=(b-a)/l; got=along(own,a,b); out+=[(a+d*s,a+d*t,lo if foot is None else max(lo,foot),kind) for s,t,lo,kind in got]
        if foot is None and not got and not on(own,(a+b)/2): out.append((a,b,0.,blank))
    if foot is not None and not out: q=np.array(p.exterior.coords); q=q if p.exterior.is_ccw else q[::-1]; out=[(q[0],q[1],foot,blank)]   # the walls say how high it begins
    return out
def on(own,p): return any(LineString([A,B]).distance(Point(p))<NEAR for A,B,*_ in own if np.any(A!=B))

def lowered(wall,side,foot):
    """One wall brought down to `foot` where it runs along the line `side`: its pieces, and the line where it stands on the ground (None: nowhere along it)."""
    A,B,lo,kind=wall; l=math.hypot(*(B-A)); d=(B-A)/max(l,1e-6); x=LineString([A,B]).intersection(side.buffer(NEAR,cap_style='flat')) if l>.05 and lo>0 else None
    if x is None or x.length<.3: return [wall],LineString([A,B]) if l>.05 and lo<=0 else None
    s,t=(f((np.array(c)-A)@d for c in shapely.get_coordinates(x)) for f in(min,max))
    return [(A+d*u,A+d*v,f,kind) for u,v,f in((0,s,lo),(s,t,foot),(t,l,lo)) if v-u>.05],LineString([A+d*s,A+d*t])
def down(own,side,house,foot=0.,blank=3):
    """The walls `own` of a house, brought down to the ground along the line `side`, where its neighbour no longer does."""
    got=[lowered(w,side,foot) for w in own]; out=[w for l,_ in got for w in l]; have=[h for _,h in got if h is not None]
    rest=side if not have else side.difference(shapely.union_all(have).buffer(2*NEAR,cap_style='flat'))
    for l in shapely.get_parts(rest):
        c=np.array(l.coords)
        for a,b in zip(c,c[1:]):
            if math.dist(a,b)<.3: continue
            n=np.array([-(b-a)[1],(b-a)[0]])/math.dist(a,b); a,b=(a,b) if house.contains(Point((a+b)/2+n*.3)) else (b,a); out.append((a,b,foot,blank))
    return out

def chain(W,o):
    out=[]; last=None
    for A,B,lo,kind in W:
        a,b=(np.rint((np.array(v)-o)*10).astype(int).tolist() for v in(A,B))
        if a==b: continue
        if a!=last: out+=([9999] if out else [])+a
        out+=[b[0]-a[0],b[1]-a[1],round(lo*10),int(kind)]; last=b
    return out

def single(units):
    """The parts of a house that was cut up, each wall in only one of them."""
    seen=set()
    for u in units:
        c=[]; last=None
        for x,z,dx,dz,lo,kind in walls(u[7]):
            if (x,z,dx,dz) in seen: continue
            seen.add((x,z,dx,dz))
            if (x,z)!=last: c+=([9999] if c else [])+[x,z]
            c+=[dx,dz,lo,kind]; last=(x+dx,z+dz)
        u[7]=c or u[7]

def section(p,d,pave,others,far=12):
    """How far it is from the middle of a street to the kerb or to half way to the next street, on its left and on its right."""
    out=[]
    for n in(np.array([d[1],-d[0]]),np.array([-d[1],d[0]])):
        ray=LineString([p,p+n*far]); hit=[ray.intersection(q) for q in pave]; w=min([Point(p).distance(h) for h in hit if not h.is_empty],default=far)
        ray=LineString([p+n*.3,p+n*far]); out.append(min([w]+[Point(p).distance(h)/2 for q in others if not(h:=ray.intersection(q)).is_empty]))
    return out

class Town:
    """The squares to work on (`mine`), and what lies in them and in those around."""
    def __init__(self,plan):
        folder=world(); self.squares=Squares(folder); self.W=W=self.squares.tiles; self.mine=mine={f'{i}_{j}' for i,j in json.load(open(plan))['tiles']}; self.stat=C.Counter(); self.said=[]
        self.H,self.at=ground(folder); self.hand={int(n) for f in glob.glob(f'cities/{G.CITY}/*.js') for n in re.findall(r'\b\d{5,8}\b',Path(f).read_text())}   # drawn by hand
        near={f'{i+a}_{j+b}' for i,j in(map(int,k.split('_')) for k in mine) for a in(-1,0,1) for b in(-1,0,1)}&set(W)
        self.U=U=[]; self.pave=pave=[]; self.road=road=[]; self.owner=[]   # the houses (tile, number, unit, outline), the pavements, the middle lines; whose each pavement is
        for k in sorted(near):
            o=origin(k); U+=[House(k,n,u,shapely.make_valid(poly(u[6],o))) for n,u in enumerate(W[k].get('units',[]))]; road+=[LineString(run(e[5],o)) for e in ground_edges(W[k]) if len(e[5])>3]
            for n,q in enumerate(W[k].get('raised',[])): pave.append(poly(q,o)); self.owner.append((k,n))
        self.UT,self.PT,self.RT=STRtree([h.shape for h in U]),STRtree(pave),STRtree(road)
    def high(self,x,z):
        """The height of the ground."""
        return float(self.H[int(np.clip(round(z/16-self.at['z0']),0,len(self.H)-1)),int(np.clip(round(x/16-self.at['x0']),0,self.H.shape[1]-1))])
    def may_change(self,i): return self.U[i].tile in self.mine and self.U[i].unit[2] not in self.hand

House=C.namedtuple('House','tile n unit shape')
Cover=C.namedtuple('Cover','kind wide line name')   # a covered stretch of a way: for a car or on foot, a little longer than it is, as it is

def own_walls(u,o):
    return [(np.array([x,z])/10+o,np.array([x+dx,z+dz])/10+o,lo/10,kd) for x,z,dx,dz,lo,kd in walls(u[7])]

# ---- what the map says
def levels(r): return [q.get('value') or 0 for q in r.get('level_rules') or []]
def kind_of(r): return 'car' if r.get('class') in CARS else 'foot' if r.get('class') in FEET else None

def covered(r,g,mine):
    """The stretches of a way that run beneath something, as parts of its length. None if the way is of no use here."""
    kind=kind_of(r); T=[(a,b) for a,b in spans(r,'is_tunnel') if (b-a)*g.length<LONGEST]; low=min(levels(r),default=0)
    if not T or kind is None or spans(r,'is_indoor') or low<-1 and kind=='foot': return None
    return T if {tile_of(*g.interpolate(s,normalized=True).coords[0]) for s in(0,.5,1)}&mine else None

def crosses_above(r):
    """Railways, and roads on a bridge: no deck goes where they cross."""
    if r.get('subtype')=='rail': return r.get('class')!='subway'
    return r.get('subtype')=='road' and (max(levels(r),default=0)>0 or bool(spans(r,'is_bridge')))

def read_ways(work,mine):
    """The streets of which a part is covered, the covered stretches, and what crosses on another level."""
    ways=[]; cover=[]; level=[]
    for r in rows(work,'segment'):
        if r['geometry']['type']!='LineString': continue
        g=G.geom(r); L=g.length
        if crosses_above(r): level.append(g)
        T=covered(r,g,mine) if r.get('subtype')=='road' else None
        if T is None: continue
        kind=kind_of(r)
        if kind=='car' and sum(b-a for a,b in spans(r,'is_tunnel'))<=.5: ways.append((r,g))
        if kind=='foot' or sum(b-a for a,b in T)<=.5: cover+=[Cover(kind,substring(g,max(0,a*L-3),min(L,b*L+3)),substring(g,a*L,b*L),name(r)) for a,b in T]
    return ways,cover,level

# ---- the lanes
def has_lanes(town,g):
    """Whether the squares have a street along most of g."""
    missing=sum(len(town.RT.query(g.interpolate(s),predicate='dwithin',distance=5))==0 for s in np.arange(3,g.length-3,4)); return missing*4<=.25*g.length

def junctions(town,r,g):
    """Where a street is cut in pieces, as parts of its length: at both ends, and where it meets a street that is there."""
    meets=lambda p: any(town.road[i].distance(p)<1 for i in town.RT.query(p,predicate='dwithin',distance=1))
    ks=sorted({0.,1.,*(k['at'] for k in r.get('connectors') or [])}); return [ks[0],*(a for a in ks[1:-1] if meets(g.interpolate(a,normalized=True))),ks[-1]]

def closed_way(r):
    """The direction in which a one-way street may not be driven, or None."""
    when=[(x.get('when') or {}) for x in r.get('access_restrictions') or [] if x.get('access_type')=='denied']; return next((w['heading'] for w in when if set(w)=={'heading'}),None)

def room(s,P,others):
    """How wide the street s is between the pavements P, and how far its middle lies to the side of the line: the median of a look every 4 m."""
    S=[]
    for t in np.arange(min(5,s.length/2),max(s.length-5,s.length/2+.1),4):
        p,q=(np.array(s.interpolate(max(0,min(s.length,t+v))).coords[0]) for v in(-1,1)); p0=np.array(s.interpolate(t).coords[0]); d=(q-p)/(math.dist(p,q) or 1)
        if not any(x.contains(Point(p0)) for x in P): S.append(section(p0,d,P,others))
    l,m=np.median(np.array(S),0) if S else (2.,2.); return float(np.clip(l+m,3,14)),float(np.clip((m-l)/2,-2,2))

def lanes(w,off,one):
    """The middles of the lanes of a street w wide. Of a two-way street only those of one direction."""
    n=max(1,min(3,int((w+.25)//2.75))); mid=[off-w/2+w/n*(i+.5) for i in range(n)]
    return mid if one else [c for c in mid if c>0] or [min(2,w/4)]

def lay_piece(town,r,s,others,cut):
    """Gives one piece of a street its lanes back, and notes in `cut` what the pavements across it lose."""
    near=town.PT.query(s,predicate='dwithin',distance=14); P=[town.pave[i] for i in near]; w,off=room(s,P,others); back=closed_way(r)
    if back=='forward': s=s.reverse(); off=-off
    mid=lanes(w,off,bool(back)); c=np.array(s.simplify(.08).coords); k=tile_of(*s.centroid.coords[0])
    if k not in town.W: return
    town.W[k].setdefault('edges',[]).append([np.rint(c[0]*10).astype(int).tolist(),np.rint(c[-1]*10).astype(int).tolist(),int(bool(back)),round(w*10),name(r) or '',steps(c,origin(k)),[round(v*10) for v in mid]]); town.stat['streets with lanes again, pieces']+=1
    for x in shapely.get_parts(s.intersection(shapely.union_all(P))) if P else []:
        if x.length<.5: continue
        band=s.intersection(x.buffer(1.5)).buffer(w/2+.2,cap_style='flat')
        for i in town.PT.query(band,predicate='intersects'): cut[i].append(band)

def lay_lanes(town,ways):
    """Gives the streets their lanes back that the survey left out. Returns which pavement (by number) has to go where."""
    cut=C.defaultdict(list); lost=[(r,g) for r,g in ways if all(tile_of(*c) in town.mine for c in g.coords) and not has_lanes(town,g)]
    for r,g in lost:
        ks=junctions(town,r,g)
        for a,b in zip(ks,ks[1:]):
            s=substring(g,a,b,normalized=True)
            if s.length<2: continue
            lay_piece(town,r,s,[q for _,q in lost if q is not g and q.distance(s)<14]+[town.road[i] for i in town.RT.query(s,predicate='dwithin',distance=14)],cut)
    return cut

def cut_pavements(town,cut,roofed):
    for i in town.PT.query(roofed,predicate='intersects'): cut[i]
    for i in sorted(cut,key=lambda i:-town.owner[i][1]):   # an islet left where the house stood goes too
        k,n=town.owner[i]; q=town.pave[i].difference(shapely.union_all(cut[i])); left=[p for p in polygons(q) if p.area>.8 and not(p.area<40 and p.intersection(roofed).area>.5*p.area)]
        if k in town.mine and (cut[i] or len(left)<1): town.W[k]['raised'][n:n+1]=[r for p in left if(r:=pack(p,origin(k)))]; town.stat['pavements cut']+=1

def clear_roadway(town,roofed):
    """What stood against the wall now stands on the roadway: parked cars and signals go."""
    for k in {tile_of(*c) for c in shapely.get_coordinates(roofed)}&town.mine:
        o=origin(k); t=town.W[k]; at=lambda q: Point(np.array(q[:2])/10+o)
        free=lambda q,far: not roofed.dwithin(at(q),far) or any(town.pave[i].contains(at(q)) for i in town.PT.query(at(q)))
        for kinds,far in((t.get('park',{}),1.5),({n:v for n,v in t.get('things',{}).items() if n=='signal'},8)):
            for v in kinds.values(): keep=[q for q in v if free(q,far)]; town.stat['parked cars and signals gone']+=len(v)-len(keep); v[:]=keep

# ---- the houses above
def spanning(town,cover,level):
    """Which houses stand over which covered stretches: {house: [(kind, band, line)]}; and the stretches for cars with no house over them."""
    band=C.defaultdict(list); bare=[]; U=town.U
    for c in cover:
        z=c.wide.buffer(HALF[c.kind],cap_style='flat'); hit=[i for i in town.UT.query(c.line,predicate='intersects') if U[i].shape.intersection(c.line).length>1 and town.may_change(i)]
        for i in hit: band[i].append((c.kind,z,c.line))
        if c.kind!='car': continue
        for i in town.UT.query(z,predicate='intersects'):   # a narrow part of the same bridge beside it
            if i not in hit and town.may_change(i) and U[i].shape.intersection(z).area>.6*U[i].shape.area: band[i].append((c.kind,z,c.line))
        if not hit and c.line.length<30 and not any(q.crosses(c.line) for q in level): bare.append((c.line,c.name))
    return band,bare

def for_cars(l): return any(t=='car' for t,*_ in l)
def union(l): return shapely.union_all([z for _,z,_ in l])

def bridges(band):
    """Houses over the same stretch of a street are one bridge, at one height: {house: the first house of its bridge}."""
    deck={}
    for i,l in band.items():
        if for_cars(l): deck[i]=next((j for j in deck if union(band[j]).intersects(union(l))),i)
    return deck

def underside(town,i,l,mates):
    """How high above its own floor the house i begins, over the ways l and with the others of its bridge."""
    u=town.U[i].unit; street=max(town.high(*g.interpolate(s,normalized=True).coords[0]) for _,_,g in l for s in(0,.5,1))
    if mates: return round(max(street+ROOM['car'],*(town.U[j].unit[4]/10+2.1 for j in mates))-u[4]/10,1)
    return max(2.1,round(street+ROOM['car' if for_cars(l) else 'foot']-u[4]/10,1))   # a wall that begins lower would stop the traffic: buildWall() in src/buildings/house.js

def over_way(p,z):
    """The part of the house p over the band z, or all of it if that is most of it. The map ends the passage a little short of the front."""
    q=p.intersection(z); thin=p.difference(q); thin=thin.difference(thin.buffer(-.8,join_style=2).buffer(.85,join_style=2)).intersection(z.buffer(2.5)); q=shapely.union_all([q,thin.buffer(.02,join_style=2).intersection(p)])
    return p if q.area>.6*p.area else q

def forget_roof(t,n):
    """The roof that was drawn for the whole house n no longer fits what is left of it."""
    for key in('setbacks','roofs'): (t.get(key) or {}).pop(str(n),None)

def raise_house(town,i,l,mates,label):
    """Cuts the house i in what stands beside the ways l and what begins above them. Returns that part's outline (None: too small) and the units that are new."""
    k,n,u,p=town.U[i]; o=origin(k); own=own_walls(u,o); foot=underside(town,i,l,mates); q=over_way(p,union(l)); whole=q is p; W=town.W
    top=max([u[0]/10,foot+1.2]+[(town.U[j].unit[4]+town.U[j].unit[0]-u[4])/10 for j in mates if town.U[j].shape.area<150])
    town.stat[f'houses over a way for {"cars" if for_cars(l) else "walkers"}']+=1; town.said.append((label,k,n,round(p.area),'whole' if whole else round(q.area),foot))
    rest=[] if whole else [r for r in polygons(p.difference(q)) if r.area>2]; parts=[r for r in polygons(q) if r.area>1]
    if not parts: return None,[]
    make=lambda r,foot,pub,h:[round(h*10),u[1],u[2],pub,u[4],u[5],pack(r,o),chain(pieces(r,own,foot),o)]
    done=[make(r,None,u[3],u[0]/10) for r in rest]+[make(r,foot,OVER,top) for r in parts]; single(done); W[k]['units'][n]=done[0]
    if not whole: forget_roof(W[k],n)
    return shapely.union_all(parts),[(k,v) for v in done[1:]]

def raise_houses(town,band,deck,cover):
    """Lifts every house off the ways beneath it. Returns the outlines of what was lifted, by house, and the new units (tile, unit)."""
    over={}; new=[]
    for i,l in sorted(band.items()):
        if town.U[i].unit[3]==OVER: continue
        part,more=raise_house(town,i,l,[j for j in deck if deck[j]==deck[i]] if i in deck else [],nm_of(l,cover)); new+=more
        if part is not None: over[i]=part
    return over,new

def lower_neighbours(town,over):
    """What stands beside the way gets walls down to the ground."""
    if not over: return
    every=shapely.union_all(list(over.values()))
    for i in town.UT.query(every,predicate='dwithin',distance=NEAR):
        if i in over: continue
        k,n,u,p=town.U[i]; side=p.boundary.intersection(every.buffer(NEAR)); side=shapely.union_all([l for l in shapely.get_parts(shapely.line_merge(side)) if l.geom_type=='LineString' and l.length>.4])
        if side.is_empty or k not in town.mine or u[3] in(3,4,5): continue
        o=origin(k); town.W[k]['units'][n][7]=chain(down(own_walls(u,o),side,p),o); town.stat['neighbours with walls down to the ground']+=1

def slab(ring,foot,o):
    """The walls of a deck with this outline, all from the height `foot`."""
    q=np.array(ring.coords)[:-1]; return chain([(a,b,foot,3) for a,b in zip(q,np.roll(q,-1,0))],o)

def close_gaps(town,band,deck,over):
    """Decks where a bridge of several houses is still open between them. Returns the new units."""
    new=[]; U=town.U
    for a in {j for j in deck.values() if j in over}:
        if U[a].shape.area>=150 or sum(deck[j]==a and j in over for j in deck)<2: continue
        z=shapely.union_all([g.buffer(HALF['car'],cap_style='flat') for j in deck if deck[j]==a for *_,g in band[j]]).convex_hull; k,n,u,_=U[a]; o=origin(k); v=town.W[k]['units'][n]
        z=z.difference(shapely.union_all([U[i].shape for i in town.UT.query(z)])).buffer(-.3,join_style=2).buffer(.35,join_style=2)
        for p in polygons(z):
            if p.area<=6: continue
            p=shapely.geometry.polygon.orient(p.simplify(.2)); foot=min(w[4] for w in walls(v[7]))/10
            new.append((k,[v[0],1,u[2],OVER,u[4],u[5],pack(p,o),slab(p.exterior,foot,o)])); town.stat['gaps in a bridge closed']+=1
    return new

def plain_decks(town,bare):
    """A plain deck where a street is covered and the register has no house. Returns the new units."""
    new=[]; U=town.U
    for line,nm in merged(bare):
        k=tile_of(*line.centroid.coords[0]); o=origin(k); z=line.buffer(HALF['car'],cap_style='flat').convex_hull; j=min((i for i in town.UT.query(line.buffer(40)) if U[i].tile==k),key=lambda i:U[i].shape.distance(line),default=town.UT.nearest(line))   # ages.json counts a square's houses
        z=max(polygons(z.difference(shapely.union_all([U[i].shape for i in town.UT.query(z)]))),key=lambda q:q.area,default=None)
        if z is None or U[j].shape.distance(z)>2 or k not in town.mine: town.stat['covered by nothing the register knows']+=1; continue
        base=town.high(*line.centroid.coords[0]); u=U[j].unit
        new.append((k,[round((ROOM['car']+1.4)*10),1,u[2],OVER,round(base*10),u[5],pack(z,o),slab(shapely.geometry.polygon.orient(z).exterior,ROOM['car'],o)])); town.stat['decks where the register has no house']+=1; town.said.append((nm,k,'deck',round(z.area)))
    return new

def main(work,plan,write):
    town=Town(plan); ways,cover,level=read_ways(work,town.mine); cut=lay_lanes(town,ways)
    roofed=shapely.union_all([c.wide.buffer(HALF['car'],cap_style='flat') for c in cover if c.kind=='car']); cut_pavements(town,cut,roofed); clear_roadway(town,roofed)
    band,bare=spanning(town,cover,level); deck=bridges(band); over,new=raise_houses(town,band,deck,cover); lower_neighbours(town,over)
    new+=close_gaps(town,band,deck,over); new+=plain_decks(town,bare)
    for k,v in new: town.W[k]['units'].append(v)
    for l in town.said: print('  ',*l)
    for n,v in town.stat.items(): print(f'{v:6} {n}')
    if write: town.squares.save({*(k for k,_ in new),*town.mine})

def nm_of(l,cover): return next((n for _,_,g,n in cover for _,_,h in l if g is h and n),'')
def merged(bare):
    """Both ways of a street lie under the same deck."""
    out=[]
    for l,n in bare:
        j=next((j for j,(q,_) in enumerate(out) if q.distance(l)<16),None)
        if j is None: out.append((l,n))
        else: out[j]=(shapely.union_all([out[j][0],l]),n)
    return out

if __name__=='__main__':
    a=[v for v in sys.argv[1:] if v!='--write']; main(a[0],a[1],'--write' in sys.argv)

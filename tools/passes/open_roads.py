"""Takes raised paving out of roads that traffic drives, and lanes out of tram platforms. Usage: CITY=<city> python tools/passes/open_roads.py WORK [--write]
Where the map's kerb lines leave a gap, a stretch of carriageway can come out as pavement: a kerb across the whole street. This finds every
stretch where all the lanes of a proper street lie under paving, and cuts it open along the lanes. Islands and medians stay, since lanes pass
beside them. Where only some lanes are covered, a lane covered for most of its street is moved onto the roadway or dropped, and a short
bulge of paving is cut back along the lane. Streets paved in stone, walkers' streets, tunnels and narrow lanes paved from wall to wall stay too; which is which comes from
Overture: WORK/segment.json (tools/fetch/fetch_overture.py WORK 2.055 41.31 2.265 41.478 segment). A lane that runs into a tram platform moves aside,
or goes, and a street closed to cars that only runs through a stop leaves the traffic. May be run again. Afterwards run tools/passes/clear_lanes.py --write, tools/passes/build_lamps.py and tools/passes/squares.py WORK --write.
tests/openRoads.test.mjs guards it."""
from repo import world
from finished import Squares
from overture import rows
from tiles import ground_edges,origin,outlines,pack,poly,polygons,run,way as middle
import collections as C,json,os,sys
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Polygon,box
from shapely.ops import substring,unary_union
import frame as G
WORK=sys.argv[1]; WRITE='--write' in sys.argv; WORLD=os.path.join(world(),'')
ROADS=('motorway','trunk','primary','secondary','tertiary','unclassified','residential'); STONE=('paving_stones','sett','cobblestone','unhewn_cobblestone')
CAR=.95       # half of what a car takes up
squares=Squares(WORLD); W=squares.tiles
RAISED=[]; HOUSE=[]; KEEP=[]; E=[]
for k,t in W.items():
    o=origin(k)
    RAISED+=outlines(t.get('raised',[]),o); HOUSE+=outlines((u[6] for u in t.get('units',[])),o)
    KEEP+=outlines((g[1] for g in t.get('green',[])),o)+outlines((q for q,_ in t.get('pond',[])),o)
    for e in ground_edges(t):   # the Rondas have a surface of their own
        p=middle(e,o)
        if len(p)>1: E.append((k,e,LineString(p)))
PT,HT,KT=STRtree(RAISED),STRtree(HOUSE),STRtree(KEEP)
# ---- what kind of street each piece is
SEG=[r for r in rows(WORK,'segment') if r.get('subtype')=='road' and r['geometry']['type']=='LineString']
SL=[G.geom(r) for r in SEG]; ST=STRtree(SL)
def way(g,s):
    a,b=g.interpolate(max(0,s-2)),g.interpolate(min(g.length,s+2)); d=np.array([b.x-a.x,b.y-a.y]); return d/(np.linalg.norm(d) or 1)
def match(line):
    vote=C.Counter()
    for f in np.linspace(.1,.9,9):
        p=line.interpolate(f,normalized=True); d=way(line,f*line.length); best=(7,None)
        for i in ST.query(p.buffer(7)):
            q=SL[i].distance(p)
            if q<best[0] and abs(way(SL[i],SL[i].project(p))@d)>.8: best=(q,i)
        vote[best[1]]+=1
    vote.pop(None,None)
    return SEG[vote.most_common(1)[0][0]] if vote else None
def offsets(e): return e[6] if e[2] else sorted(set([*e[6],*(-v for v in e[6])]))
def samples(line):
    n=int(line.length)+1; s=np.linspace(0,line.length,n); P=np.array([line.interpolate(v).coords[0] for v in s]); D=np.gradient(P,axis=0); D/=np.maximum(np.linalg.norm(D,axis=1),1e-9)[:,None]; return s,P,np.c_[-D[:,1],D[:,0]]
def blocked(P,N,off):   # where every lane lies under paving
    col=np.ones(len(P),bool)
    for v in off:
        Q=shapely.points(P+N*v/10); a,_=PT.query(Q,predicate='intersects'); m=np.zeros(len(P),bool); m[a]=True; col&=m
    return col
def stretches(col):
    d=np.diff(np.r_[0,col.astype(int),0]); return list(zip(np.flatnonzero(d==1),np.flatnonzero(d==-1)))
CLOSED={'is_tunnel','is_covered','is_indoor','is_under_construction','is_abandoned'}
def unfit(r):
    """Why a street that the map knows as r is none that cars drive on asphalt, or None if it is one."""
    if not r or r.get('class') not in ROADS: return 'not a road for cars'
    if {x.get('value') for x in r.get('road_surface') or []}&set(STONE): return 'paved in stone'
    if {v for x in r.get('road_flags') or [] for v in x.get('values') or []}&CLOSED: return 'tunnel or closed'
def narrow(P,N):   # houses close on both sides: paved from wall to wall
    near=0
    for p,n in zip(P[::4],N[::4]):
        side=0
        for s in(1,-1):
            ray=LineString([p,p+n*s*5.5]); side+=any(HOUSE[i].intersects(ray) for i in HT.query(ray))
        near+=side==2
    return near>.5*len(P[::4])
# ---- cut the stretches open
cuts=[]; stat=C.Counter()
for k,e,line in E:
    if line.length<2 or not e[6]: continue
    s,P,N=samples(line); col=blocked(P,N,offsets(e))
    found=[(a,b) for a,b in stretches(col) if b-a>=3 or b-a>=2 and (a==0 or b==len(col))]
    if not found: continue
    why=unfit(match(line)) or ('narrow, paved from wall to wall' if col.mean()>.8 and narrow(P,N) else None)
    if why: stat['left: '+why]+=1; continue
    off=[v/10 for v in offsets(e)]; mid=(min(off)+max(off))/2; half=(max(off)-min(off))/2+1.75
    mid_line=line.offset_curve(mid) if abs(mid)>.05 else line
    for a,b in found:
        piece=substring(line,max(0,s[a]-4),min(line.length,s[b-1]+4))
        if piece.length<1: continue
        q=piece.offset_curve(mid) if abs(mid)>.05 else piece
        cuts.append(q.buffer(half,cap_style=2,join_style=1)); stat['stretches opened']+=1; stat['metres opened']+=int(b-a)
print(dict(stat))
def clear_of(cut,keep_off):
    stay=[HOUSE[i].buffer(keep_off,quad_segs=2) for i in HT.query(cut,predicate='dwithin',distance=keep_off)]+[KEEP[i].buffer(.3,quad_segs=2) for i in KT.query(cut,predicate='dwithin',distance=.3)]
    return (cut.difference(unary_union(stay)) if stay else cut).buffer(-.3).buffer(.3)
def minus(a,b):
    """`a` without `b`. Outlines that all but touch can defeat the exact way; then to the millimetre."""
    try: return a.difference(b)
    except shapely.errors.GEOSException: return shapely.difference(shapely.make_valid(a),shapely.make_valid(b),grid_size=.001)
def rest(p,cut):
    """What a cut leaves of a piece of paving."""
    left=polygons(minus(p,cut))
    for q in left:
        # a strip that the cut has parted from the rest is no island: it goes too
        if len(left)>1 and q.buffer(-1).is_empty and q.distance(cut)<.1 and not len(HT.query(q,predicate='dwithin',distance=2)): continue
        # no splinters left along the cut
        yield from (r for r in polygons(minus(q,minus(cut.buffer(.6),q.buffer(-.3).buffer(.35)))) if r.area>2)
def open_up(cuts,keep_off=.6):   # takes the cut out of the paving, keeping clear of houses, grass and water
    CT=STRtree(cuts); area=0; changed=[]
    for k,t in W.items():
        o=origin(k); sq=box(*o,*(o+400)); hit=CT.query(sq,predicate='intersects') if cuts else []
        if not len(hit) or not t.get('raised'): continue
        cut=clear_of(unary_union([cuts[i] for i in hit]).intersection(sq),keep_off)
        if cut.is_empty: continue
        out=[]; n=0
        for r in t['raised']:
            p=poly(r,o)
            if p.is_empty or p.intersection(cut).area<.5: out.append(r); continue
            area+=p.intersection(cut).area; n+=1; changed.append(p.intersection(cut)); out+=[v for q in rest(p,cut) if (v:=pack(q,o))]
        if n: t['raised']=out; dirty.add(k)
    print(f'{area:.0f} m2 of paving opened'); return changed
dirty=set(); changed=open_up(cuts)
# ---- only some lanes covered
def paving():
    l=[p for k,t in W.items() for p in outlines(t.get('raised',[]),origin(k))]; return l,STRtree(l)
now,RT=paving()
def covered(pts):
    m=np.zeros(len(pts),bool); a,_=RT.query(shapely.points(pts),predicate='intersects'); m[a]=True; return m
def proper(line): return not unfit(match(line))
# a lane that lies under paving for most of its street is measured wrong: it moves onto the roadway, or goes
moved=C.Counter()
def aside(v,most,fits):
    """The nearest place to v, at most so many decimetres away, that will do for its lane, or None."""
    return next((v+s*d for d in range(2,most+1,2) for s in(1,-1) if fits(v+s*d)),None)
def uncovered(e,line):
    """The lanes of a street with those under paving moved onto the roadway or taken out, or None if there is nothing to change."""
    s,P,N=samples(line); two=not e[2]
    def share(v): return max(covered(P+N*u/10).mean() for u in((v,-v) if two else (v,)))
    bad=[v for v in e[6] if share(v)>.5]
    if not bad or not (len(bad)<len(e[6]) or two and min(covered(P+N*v/10).mean() for v in offsets(e))<.2) or not proper(line): return None
    lanes=[v for v in e[6] if v not in bad]
    for v in bad:
        others=[*lanes,*(y for y in bad if y!=v)]; u=aside(v,40,lambda u:not(two and (u<10 or u*v<0) or any(abs(u-x)<24 for x in others) or share(u)>.1))
        if u is None: moved['lanes without room, taken out']+=1
        else: lanes.append(u); moved['lanes moved onto the roadway']+=1
    return sorted(lanes)
for k,e,line in E:
    if line.length<8 or not e[6] or (lanes:=uncovered(e,line)) is None: continue
    if not lanes: moved['streets left as they were']+=1; continue
    if lanes!=sorted(e[6]): e[6]=lanes; dirty.add(k)
print(dict(moved))
# a lane that runs into paving for a short way: the paving bulges into the road, unless it is an island or a median
def island(p,n):   # roadway close by on both sides
    return all(not covered(p+n*s_*np.arange(.5,5.1,.5)[:,None]).all() for s_ in(1,-1))
cuts=[]; bulge=C.Counter()
def bulges(Q,N):
    """Where the paving bulges into the lane along the points Q, as (first, last) of them."""
    m=covered(Q)
    if not m.any() or m.all(): return
    for a,b in stretches(m):
        if b-a<3 or b-a>.5*len(m): continue
        mid=(a+b)//2; near=RT.query(shapely.points(Q[mid]),predicate='intersects')
        if not len(near): continue
        if np.median(shapely.distance(now[near[0]].boundary,shapely.points(Q[a:b])))<.4: bulge['left: barely over the kerb']+=1
        elif island(Q[mid],N[mid]): bulge['left: an island or a median']+=1
        else: yield a,b
for k,e,line in E:
    if line.length<8 or not e[6]: continue
    s,P,N=samples(line); fit=None
    for Q,a,b in((Q,a,b) for v in offsets(e) for Q in[P+N*v/10] for a,b in bulges(Q,N)):
        if fit is None: fit=proper(line)
        if fit: cuts.append(LineString(Q[max(0,a-2):min(len(Q),b+2)]).buffer(1.6,cap_style=2,join_style=1)); bulge['bulges cut back']+=1; bulge['metres of lane freed']+=int(b-a)
print(dict(bulge))
changed+=open_up(cuts,1.2)
# ---- tram platforms: lanes move aside, or go
plats=[Polygon(run(r,0)) for _,r,_ in json.load(open(WORLD+'platforms.json')) if len(r)>=6]
XT=STRtree(plats); moved=C.Counter()
shut=[]
now,RT=paving()
def closed(line):   # no private car may drive it: buses follow their own paths
    r=match(line); return bool(r) and any(a.get('access_type')=='denied' and not a.get('when') for a in r.get('access_restrictions') or [])
def clash(line,v,two):
    n=0
    for u in((v,) if not two else (v,-v)):
        q=line.offset_curve(u/10) if u else line
        for i in XT.query(q,predicate='dwithin',distance=CAR): n+=q.intersection(plats[i].buffer(CAR,join_style=2)).length
    return n
def paved(line,v,two):
    qs=[line.offset_curve(u/10) if u else line for u in((v,) if not two else (v,-v))]
    return sum(q.intersection(now[i]).length for q in qs for i in RT.query(q,predicate='intersects'))
def off_platform(line,lanes,two):
    """The lanes that are clear of a platform where they are or a little aside, and those that find no room."""
    new=[]; drop=[]
    for n,v in enumerate(lanes):
        if clash(line,v,two)<=2: new.append(v); continue
        others=lanes[:n]+lanes[n+1:]; u=aside(v,30,lambda u:not(two and u<10 or any(abs(u-x)<22 for x in others) or clash(line,u,two)>2 or paved(line,u,two)>paved(line,v,two)+1))
        if u is None: drop.append(v)
        else: new.append(u); moved['lanes moved off a platform']+=1
    return new,drop
for k,e,line in E:
    if not e[6] or not len(XT.query(line,predicate='dwithin',distance=12)): continue
    two=not e[2]; lanes=list(e[6]); new,drop=off_platform(line,lanes,two)
    if drop and not new:   # none has room beside it: one lane anywhere across the street that is clear
        free=[u for u in range(10 if two else -90,91,2) if clash(line,u,two)<=2 and paved(line,u,two)<=paved(line,drop[0],two)+1]
        if free: new=[min(free,key=lambda u:abs(u-drop[0]))]; moved['streets left with one clear lane']+=1
        elif closed(line): shut.append((k,e)); moved['bus-only streets through a tram stop, taken from the cars']+=1; continue
        else: new=drop[:]; moved['lanes left in a platform, no other way']+=len(drop)
    else: moved['lanes taken out of a platform']+=len(drop)
    if new!=lanes: e[6]=new; dirty.add(k)
for k,e in shut: W[k]['edges'].remove(e); dirty.add(k)
print(dict(moved))
if WRITE and dirty:
    squares.save(dirty)
    if changed:   # the big map shows the same streets
        import cv2,pieces; X0,Z0=json.load(open(WORLD+'city.json'))['rect'][:2]; im=pieces.read_map(WORLD.rstrip('/'))
        px=lambda c:np.round((np.array(c.coords)-(X0,Z0))/pieces.PX*16).astype(np.int32)
        for g in changed:
            for q in polygons(g): cv2.fillPoly(im,[px(r) for r in(q.exterior,*q.interiors)],(241,248,251),lineType=cv2.LINE_8,shift=4)
        pieces.save_map(WORLD.rstrip('/'),im,72)

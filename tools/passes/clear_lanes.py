"""Keeps the roadway free of what does not belong there. Usage: CITY=<city> python tools/passes/clear_lanes.py [--write | --check]
Traffic follows the lanes of `edges` and, from one street into the next, the curves of src/traffic/lane.js. Lanes were measured again after the furniture had been set
(tools/passes/carriageways.py), and pavements were cut, so that some of it ended up in the way. Here every object is held against the lanes as they are driven now:
  signals, lamps, signs, shelters, benches and the like    stand on the pavement and beside every lane, else they take the nearest free spot that does
  Bicing docks                                             lie wholly along the kerb or wholly on the pavement, across no lane line or crossing, else they move, get shorter, or go
  containers, bike racks, parked cars, trees               may stand on the roadway, but not in a lane
  containers                                               keep to the edge of the street besides: on the roadway only along the kerb and outside all the
                                                           lanes, on the pavement only by a kerb or a wall; a bank of them moves as one, or goes
What finds no spot is left out. Signs move with the lamp or signal that holds them. Works on the finished squares, may be run again; run it last, after
tools/passes/street_posts.py. --check changes nothing and fails if anything is in a lane.
tools/world/audit.py looks at squares as they are built and only takes things away; this one finds them a new place."""
from finished import Squares,rewrite
from tiles import ground_edges,origin,outlines,own_side,polygons,run,tile_of,way
from repo import known,world
import collections as C,json,math,os,sys
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon,box
from shapely.ops import unary_union
WRITE='--write' in sys.argv; CHECK='--check' in sys.argv; WORLD=os.path.join(world(),'')
CAR=1.05      # half of what a car takes up, with a little air
SURE=known('by_hand',(0,0,0))   # parked cars set by hand after photographs (cities/barcelona/fixes/sepulveda.json)
squares=Squares(WORLD); W=squares.tiles
def rect(x,z,a,l0,l1,w0,w1): c,s=math.cos(a),math.sin(a); return Polygon([(x+c*l-s*w,z+s*l+c*w) for l,w in((l0,w0),(l1,w0),(l1,w1),(l0,w1))])

# ---- the ground, and the lines that wheels follow
PAVE=[]; SOFT=[]; HOUSE=[]; PAINT=[]; lanes=[]; outs=C.defaultdict(list); ins=[]
for k,t in W.items():
    o=origin(k); PAVE+=outlines(t.get('raised',[]),o); SOFT+=outlines((g[1] for g in t.get('green',[])),o); HOUSE+=outlines((u[6] for u in t.get('units',[])),o)
    PAINT+=[LineString(run(m[1:],o)) for m in t.get('marks',[]) if len(m)>4]+[LineString(run(b,o)) for b in t.get('bars',[]) if len(b)>3]
    for n,e in enumerate(ground_edges(t)):
        p=way(e,o)
        if len(p)<2: continue
        off=[v/10 for v in e[6]]; off=off if e[2] else own_side(off,e[3]/10)
        for q,a,b in((p,e[0],e[1]),)+(() if e[2] else ((p[::-1],e[1],e[0]),)):
            g=LineString(q); s=[l for v in off if not(l:=g.offset_curve(v) if v else g).is_empty]; lanes+=s; ins.append((g,off,tuple(b),(k,n),tuple(a))); outs[tuple(a)].append((g,off,(k,n)))
def on(g,s,o):   # a place on a lane and the way it runs
    a,b=(np.array(g.interpolate(v).coords[0]) for v in(max(0,s-.3),min(g.length,s+.3))); d=(b-a)/max(math.dist(a,b),1e-6); return np.array(g.interpolate(s).coords[0])+np.array([-d[1],d[0]])*o,d
turns=[]; T_=np.linspace(0,1,9)[:,None]
for g,off,node,me,first in ins:
    for h,off2,other in outs[node]:
        if other==me: continue
        for n in range(max(len(off),len(off2))):
            p,d=on(g,g.length-min(9,g.length/2),off[n%len(off)]); q,e=on(h,min(9,h.length/2),off2[n%len(off2)]); r=math.dist(p,q)*.4; turns.append(LineString((1-T_)**3*p+3*(1-T_)**2*T_*(p+d*r)+3*(1-T_)*T_**2*(q-e*r)+T_**3*q))
lanes=np.array(lanes); turns=np.array(turns); PAVE,SOFT,HOUSE,PAINT=(np.array(v) for v in(PAVE,SOFT,HOUSE,PAINT))
LT,UT,PT,GT,HT,MT=(STRtree(v) for v in(lanes,turns,PAVE,SOFT,HOUSE,PAINT))

# ---- the objects
SIZE=dict(bench=(1.8,.6),rack=(3.4,1.8),bus=(3.9,1.3),flag=(.12,.12),fount=(.6,.6),basket=(.4,.4),table=(1.4,1.4),kiosk=(3.5,2.1),signal=(.24,.24)); LONG=dict(hatch=(4.2,1.8),suv=(4.5,1.85),van=(5,1.95),moto=(1.9,.7)); ROUND=dict(tree=.2,lamp=.12,sign=.06)
ROADSIDE={'dock','bins','rack','tree',*LONG}
def shape(kind,r,x,z):
    if kind=='dock': return rect(x,z,r[2],-r[4]*.36-.75,r[4]*.36-.55,-.2,1.65)       # the pillar at one end, the bikes to one side: furnish() in src/nature/nature.js
    if kind=='bins': return rect(x,z,-r[2],-.67,.67,-.55,.55)
    if kind in LONG: l,w=LONG[kind]; return rect(x,z,math.atan2(-math.cos(r[2]),-math.sin(r[2])),-l/2,l/2,-w/2,w/2)
    if kind in ROUND: return Point(x,z).buffer(ROUND[kind],quad_segs=2)
    if kind=='stairs': w,h={'stairs':(2.35,1.3),'lift':(1.02,1.02),'post':(.1,.1)}[r[8]]; return rect(x,z,-r[7],-w,w,-h,h)
    l,w=SIZE[kind]; return rect(x,z,r[2],-l/2,l/2,-w/2,w/2)
# ---- shelters and posts stand square to the street they serve: not along the cut corner of a crossing, nor mirrored by a cross street
EDGE=[]; ways=json.load(open(WORLD+'buses.json'))['paths']
for k,t in W.items():
    o=origin(k)
    for e in ground_edges(t): EDGE+=[(a,b) for q in[run(e[5],o)] for a,b in zip(q,q[1:]) if math.dist(a,b)>.5]
ROUTE=[(a,b) for p in ways for q in[np.array(p,float).reshape(-1,2).cumsum(0)/10] for a,b in zip(q,q[1:]) if math.dist(a,b)>.5]
ET,RT=(STRtree([LineString(a) for a in v]) for v in(EDGE,ROUTE))
def beside(p,a,b): u=b-a; l=math.hypot(*u); f=min(1,max(0,(p-a)@u/l**2)); q=a+f*u; return math.dist(p,q),q,math.atan2(u[1],u[0])
def apart(a,b): d=(a-b)%math.pi; return min(d,math.pi-d)
def street(p):
    """The way of the street a stop at p serves, and the way from p to its middle: the street where a bus passes with the stop on its right, else the nearest."""
    P=Point(*p); edges=[beside(p,*EDGE[i]) for i in ET.query(P,predicate='dwithin',distance=25)]; found=[]
    for i in RT.query(P,predicate='dwithin',distance=18):
        d,q,a=beside(p,*ROUTE[i])
        if math.cos(a)*(p[1]-q[1])-math.sin(a)*(p[0]-q[0])>0: found+=[(e[0],e) for e in edges if apart(e[2],a)<.26 and math.dist(e[1],q)<8]
    d,q,a=min(found or [(e[0],e) for e in edges],key=lambda f:f[0],default=(0,(0,None,None)))[1]
    if a is None: return None
    n=np.array([-math.sin(a),math.cos(a)]); return a,n if (q-p)@n>0 else -n
SKEW=math.radians(8); turned={}
for k,t in W.items():
    for kind in('bus','flag'):
        for r in t.get('things',{}).get(kind,[]):
            v=street(origin(k)+np.array(r[:2])/10)
            if not v: continue
            a,(tx,tz)=v
            if kind=='bus':   # its long side along the street, its back away from it
                if apart(r[2],a)>SKEW: turned[id(r)]=(k,r,r[2:4]); r[2:4]=round(a,2),1 if -tx*math.sin(a)+tz*math.cos(a)>0 else -1
            else:             # a post's -z looks at the road
                yaw=math.atan2(-tx,-tz)
                if apart(r[2],yaw)>SKEW: turned[id(r)]=(k,r,r[2:3]); r[2]=round(yaw,2)

METRO=json.load(open(WORLD+'metro.json')); CITY=json.load(open(WORLD+'city.json')); OB=[]   # kind, square, its row, the list it is in
for k,t in W.items():
    for kind,l in t.get('things',{}).items():
        if kind!='metro': OB+=[(kind,k,r,l) for r in l]          # the entrances are drawn from metro.json
    for kind,l in t.get('park',{}).items(): OB+=[(kind,k,r,l) for r in l]
    OB+=[('tree',k,r,t['trees']) for r in t.get('trees',[])]+[('lamp',k,r,t['lamps']) for r in t.get('lamps',[]) if not r[3]]+[('sign',k,r,t['signs']) for r in t.get('signs',[]) if r[2] in(1,5)]
OB+=[('stairs',tile_of(r[0],r[1]),r,METRO) for r in METRO if len(r)>5]
def spot(kind,k,r): o=origin(k); return (r[5]+o[0],r[6]+o[1]) if kind=='stairs' else (r[0]/10+o[0],r[1]/10+o[1])
G=np.array([shape(kind,r,*spot(kind,k,r)) for kind,k,r,_ in OB]); KIND=np.array([q[0] for q in OB]); AREA=shapely.area(G); BT=STRtree(G); road=~np.isin(KIND,list(ROADSIDE)); flat=np.isin(KIND,['dock'])
def cover(P,tree,base,who): a,b=tree.query(P[who],predicate='intersects'); v=np.zeros(len(P)); np.add.at(v,who[a],shapely.area(shapely.intersection(P[who][a],base[b]))); return v
every=np.arange(len(G)); up=cover(G,PT,PAVE,every)/AREA; soft=np.minimum(1,up+cover(G,GT,SOFT,np.flatnonzero(up<.9))/AREA)
def hit(tree,dist,who): v=np.zeros(len(G),bool); v[who[np.unique(tree.query(G[who],predicate='dwithin',distance=dist)[0])]]=True; return v
inlane=hit(LT,CAR,every); inturn=hit(UT,CAR-.1,np.flatnonzero(soft<.5)); off=road&(soft<.5); d=np.flatnonzero(flat); askew=np.zeros(len(G),bool); askew[d]=(up[d]>.08)&(up[d]<.92)
painted=np.zeros(len(G),bool); a,b=MT.query(shapely.buffer(G[d],-.25),predicate='intersects'); painted[d[a]]=True
sure=np.array([kind in LONG and math.dist(spot(kind,k,r),SURE[:2])<SURE[2] for kind,k,r,_ in OB])
bad=(inlane|inturn|off|askew|painted)&~sure; stat=C.Counter()
for name,v in(('in a lane',inlane),('in a turn',inturn&~inlane),('on the roadway',off&~inlane&~inturn),('half on the kerb',askew&~inlane),('across painted lines',painted&~inlane)):
    for q,n in C.Counter(KIND[v&~sure]).items(): stat[f'found {name}: {q}']+=n

# ---- a new spot for each
gone=np.zeros(len(G),bool); LATE=[]; CELL=C.defaultdict(list)     # what has moved, by 20 m cells
cells=lambda g:[(i,j) for x0,z0,x1,z1 in[g.bounds] for i in range(int(x0//20),int(x1//20)+1) for j in range(int(z0//20),int(z1//20)+1)]
def around(p,tree,base,r): i=tree.query(p.buffer(r,quad_segs=2),predicate='intersects'); return base[i]
def room(p,r,me,air):
    """The ground near a point as (pavement, taken by others, lanes, turns)."""
    z=box(p.x-r,p.y-r,p.x+r,p.y+r); pave=unary_union([shapely.intersection(a,z) for a in around(p,PT,PAVE,r*1.5)]); i=[j for j in BT.query(z) if j!=me and not gone[j]]
    late=[LATE[j] for c in cells(z) for j in CELL[c]]; block=unary_union([*(shapely.buffer(G[i],air,quad_segs=2) if len(i) else []),*(g.buffer(air,quad_segs=2) for g in late),*(h.buffer(.25) for h in around(p,HT,HOUSE,r*1.5))])
    return pave,block,shapely.union_all(around(p,LT,lanes,r*1.5+2)),shapely.union_all(around(p,UT,turns,r*1.5+2))
RINGS=[(0,0)]+[(s*math.cos(a),s*math.sin(a)) for s in(*np.arange(.2,3,.2),*np.arange(3,9,.4)) for a in np.arange(0,2*math.pi,min(.52,.45/s))]; RINGS=np.array(RINGS)
def inside(k,x,z): o=origin(k); return (x>=o[0])&(x<o[0]+400)&(z>=o[1])&(z<o[1]+400)
def nearest(kind,k,g,p,most,me,pavement=True):
    pave,block,lane,turn=room(p,most+4,me,.12 if kind in LONG or kind in('table','bins','rack') else .25); O=RINGS[np.hypot(*RINGS.T)<=most]; ok=inside(k,p.x+O[:,0],p.y+O[:,1]); O=np.round(O[ok],1)
    if not len(O): return None
    c=shapely.get_coordinates(g.exterior); P=shapely.polygons(c[None]+O[:,None]); good=shapely.distance(P,lane)>=CAR if not lane.is_empty else np.ones(len(P),bool)
    if pavement: shapely.prepare(pave); good&=shapely.contains(pave,P)
    else:
        share=shapely.area(shapely.intersection(P,pave))/g.area; good&=(share<.1) if kind in LONG else (share<.08)|(share>.92)
        if not turn.is_empty: good&=(shapely.distance(P,turn)>=CAR-.1)|(share>.5)
    if good.any() and not block.is_empty: shapely.prepare(block); i=np.flatnonzero(good); good[i]=~shapely.intersects(block,P[i])
    i=np.flatnonzero(good); return O[i[0]] if len(i) else None
def edges(shape,step,half,least):
    """Places every `step` metres along the edges of a shape: (its polygon, the place, the way of the edge, measured over `half` metres to either side). Corners sharper than `least` are left out."""
    for q in polygons(shape):
        for ring in(q.exterior,*q.interiors):
            for s in np.arange(0,ring.length,step):
                a,b,m=(np.array(ring.interpolate(v%ring.length).coords[0]) for v in(s-half,s+half,s)); l=math.dist(a,b)
                if l>=least: yield q,m,(b-a)/l
def dock_spots(pave,p,way,far):
    """Where a row of docks could stand near a point: (x, z, turn, whether it is by the kerb)."""
    found=[]
    for _,m,t in edges(pave,1.5,4,7.7):
        if math.dist(m,(p.x,p.y))>far: continue
        n=np.array([-t[1],t[0]])
        if shapely.contains_xy(pave,*(m+n*.6)): t,n=-t,-n                           # the bikes point to the road
        found+=[(*(m+n*depth),math.atan2(t[1],t[0]),depth>0) for depth in(.35,-2.1,-2.9)]
    return found+[(p.x+x,p.y+z,way,False) for x in np.arange(-24,25,2) for z in np.arange(-24,25,2)]
def along_kerb(x,z,a,n,g,pave,turn):
    """Whether n docks, of the shape g, lie wholly along the kerb."""
    ends=[Point(x+math.cos(a)*s,z+math.sin(a)*s) for s in(-n*.36-.5,-n*.18,0,n*.18,n*.36-.7)]
    return not(pave.intersection(g).area>.05*g.area or any(pave.distance(e)>1.1 for e in ends) or turn.distance(g)<CAR-.1)   # the distance to nothing is no number
def rank(p,me,r0,k):
    """A row of docks: the nearest stretch of kerb, or open pavement, that holds it."""
    far=45; pave,block,lane,turn=room(p,far+14,me,.3); paint=shapely.union_all(around(p,MT,PAINT,far+14)); stop=unary_union([G[i].buffer(2.5) for i in BT.query(p.buffer(far)) if KIND[i]=='bus' and not gone[i]]); shapely.prepare(pave)
    spots=dock_spots(pave,p,r0[2],far); best=None
    for n in sorted({r0[4],*(v for v in(18,14,10) if v<r0[4])},reverse=True):
        cost=np.array([math.dist(c[:2],(p.x,p.y)) for c in spots])+(r0[4]-n)*1.2
        for i in np.argsort(cost):
            if best and cost[i]>=best[0]: break
            if not inside(k,*spots[i][:2]): continue
            *at,kerb=spots[i]; x,z,a=round(at[0],1),round(at[1],1),round(at[2],2); g=shape('dock',[0,0,a,0,n],x,z)
            if lane.distance(g)<CAR or g.intersects(block) or g.intersects(stop) or paint.intersects(g): continue
            if along_kerb(x,z,a,n,g,pave,turn) if kerb else pave.contains(g): best=(cost[i],x,z,a,n); break
    return best

# ---- containers: banks that keep to the edge of the street
BIN=np.flatnonzero(KIND=='bins'); BINAT=np.array([spot('bins',OB[i][1],OB[i][2]) for i in BIN]).reshape(-1,2); HB=STRtree(shapely.boundary(HOUSE)); PB=STRtree(shapely.boundary(PAVE))
def between(p):   # a lane on either side: the middle of a street, or a narrow strip within it
    v=[]
    for l in around(p,LT,lanes,8):
        q=l.interpolate(l.project(p)); d=p.distance(q)
        if .2<d<=8: v.append(((q.x-p.x)/d,(q.y-p.y)/d))
    return any(a[0]*b[0]+a[1]*b[1]<-.9 for n,a in enumerate(v) for b in v[n+1:])
def astray(j):
    i=BIN[j]; p=Point(*BINAT[j])
    if inlane[i] or inturn[i]: return True
    kerb=min((b.distance(p) for b in around(p,PB,shapely.boundary(PAVE),3)),default=9)
    if up[i]<.5 and soft[i]<.5: return kerb>1.05 or between(p)
    return up[i]>.9 and soft[i]-up[i]<.1 and kerb>2.2 and min((h.distance(p) for h in around(p,HT,HOUSE,3)),default=9)>2.5
banks=[]; seen=set(); near=shapely.STRtree(shapely.points(BINAT)) if len(BIN) else None
for j in range(len(BIN)):
    if j in seen: continue
    bank=[j]; seen.add(j)
    for m in bank:
        for n in near.query(Point(*BINAT[m]),predicate='dwithin',distance=2.0):
            if n not in seen: seen.add(n); bank.append(n)
    if any(astray(m) for m in bank): banks.append(bank)
def edge_spots(p,far):
    """Places along kerbs and walls as (cost, x, z, way of the edge, way into the pavement or out of the house, on the roadway)."""
    out=[]
    for tree,base,house in((PT,PAVE,False),(HT,HOUSE,True)):
        for q,m,t in edges(unary_union(list(around(p,tree,base,far))),1.0,.6,.9):
            d=math.dist(m,(p.x,p.y))
            if d>far: continue
            n=np.array([-t[1],t[0]])
            if shapely.contains_xy(q,*(m+n*.3))==house: t,n=-t,-n
            if house: out.append((d+6,*(m+n*.75),t,n,False))
            else: out+=[(d,*(m-n*.65),t,n,True),(d+3,*(m+n*.75),t,n,False)]
    return sorted(out,key=lambda c:c[0])
def by_edge(c,g,road,pave,turn):
    """Whether a container g with its middle at c keeps to the edge: outside the kerb and out of the way, or wholly on the pavement."""
    share=pave.intersection(g).area/g.area
    return not(share>.08 or pave.distance(g)>.35 or turn.distance(g)<CAR-.1 or between(c)) if road else share>=.99
def row_of(ids,spot,ground):
    """The containers `ids` side by side at a spot, as (place, turn, shape), or None if one of them has no room there."""
    _,x,z,t,n,road=spot; pave,block,lane,turn,paint,stops=ground; a=round(math.atan2(n[0],n[1]),2); new=[]
    for i,me in enumerate(ids):
        q=np.round(np.array([x,z])+t*(i-(len(ids)-1)/2)*1.5,1); g=shape('bins',[0,0,a],*q)
        if not inside(OB[me][1],*q) or g.intersects(block) or g.intersects(stops) or g.intersects(paint) or lane.distance(g)<CAR or not by_edge(Point(*q),g,road,pave,turn): return None
        new.append((q,a,g))
    return new
def stand_bank(bank):
    ids=[BIN[j] for j in bank]; p=Point(*BINAT[bank].mean(0)); gone[ids]=True
    ground=(*room(p,48,-1,.12),shapely.union_all(around(p,MT,PAINT,60)),unary_union([G[i].buffer(2) for i in BT.query(p.buffer(45)) if KIND[i]=='bus' and not gone[i]]))
    for g in ground: shapely.prepare(g)
    spots=edge_spots(p,40)
    for count in range(len(ids),0,-1):
        for spot in spots:
            if new:=row_of(ids[:count],spot,ground): return new
    return []
swung=np.array([kind=='bus' and id(r) in turned for kind,_,r,_ in OB]); stat['turned to the street: shelters']=int(swung.sum()); stat['turned to the street: posts']=len(turned)-int(swung.sum())
moved={}; drop=set(); far=C.defaultdict(list); dirty={k for k,_,_ in turned.values()}; docks={}; todo=np.flatnonzero((bad|swung)&(KIND!='bins'))
if CHECK: todo=[]
ORDER=dict(dock=0,bus=1,stairs=1,signal=2,lamp=3,tree=4); botany=json.load(open(WORLD+'botany.json'))
for i in sorted(todo,key=lambda i:ORDER.get(OB[i][0],5)):
    kind,k,r,l=OB[i]; x,z=spot(kind,k,r); p=Point(x,z); lane=inlane[i] or inturn[i]; gone[i]=True
    if kind=='dock':
        q=rank(p,i,r,k); was=(round(x),round(z),r[3])
        if q: new=[round((q[1]-origin(k)[0])*10),round((q[2]-origin(k)[1])*10),q[3],r[3],q[4]]; stat['shorter: dock']+=q[4]<r[4]; docks[was]=(round(q[1]),round(q[2]),r[3])
        else: docks[was]=None
        q=q and (q[1]-x,q[2]-z)
    else:
        tough=kind not in LONG; most=dict(bus=9,tree=2.6,lamp=6,signal=8,sign=6,stairs=9,bins=6,rack=6).get(kind,4) if tough else 1.2
        if not lane and not swung[i]: most=min(most,3)
        q=nearest(kind,k,G[i],p,most,i,kind not in ROADSIDE)
        if q is not None: new=[*r]; j=5 if kind=='stairs' else 0; u=1 if kind=='stairs' else 10; new[j]=round(r[j]+q[0]*u,2) if u==1 else round(r[j]+q[0]*10); new[j+1]=round(r[j+1]+q[1]*u,2) if u==1 else round(r[j+1]+q[1]*10)
    if q is None:
        if not lane and kind!='dock': gone[i]=False; stat['left, no pavement near: '+kind]+=1; continue     # an island that the map does not draw
        drop.add(id(r)); stat['left out: '+kind]+=1
    else:
        g=shape(kind,new,*spot(kind,k,new)); [CELL[c].append(len(LATE)) for c in cells(g)]; LATE.append(g); stat['moved: '+kind]+=1; far[kind].append(math.hypot(*q))
    if kind in('lamp','signal'):    # its signs come along
        for s in W[k].get('signs',[]):
            if s[2]==(2 if kind=='lamp' else 3) and s[:2]==r[:2] and id(s) not in moved: moved[id(s)]=(s,None if q is None else [*new[:2],*s[2:]]); stat['signs that went along']+=1
    moved[id(r)]=(r,None if q is None else new); dirty.add(k)
# each box keeps to its own square, so a bank stays within the one most of it is in
for bank in([] if CHECK else banks):
    ids=[BIN[j] for j in bank]; new=stand_bank(bank); stat['banks of containers moved']+=bool(new)
    for n,i in enumerate(ids):
        kind,k,r,l=OB[i]; dirty.add(k)
        if n<len(new):
            q,a,g=new[n]; moved[id(r)]=(r,[round((q[0]-origin(k)[0])*10),round((q[1]-origin(k)[1])*10),a,*r[3:]]); stat['moved: bins']+=1; far['bins'].append(math.dist(q,spot(kind,k,r)))
            [CELL[c].append(len(LATE)) for c in cells(g)]; LATE.append(g)
        else: moved[id(r)]=(r,None); stat['left out: bins']+=1
if CHECK: stat['found: banks of containers off the edge of the street']+=len(banks)
for r,new in moved.values():
    if new is None: drop.add(id(r))
for k in dirty:
    t=W[k]; code=botany.get(k); trees=t.get('trees',[])
    if code and len(code)==len(trees): botany[k]=''.join(c for c,r in zip(code,trees) if id(r) not in drop)
    for box_,name in[(t,n) for n in('trees','lamps','signs')]+[(b,n) for b in(t.get('things',{}),t.get('park',{})) for n in list(b)]:
        if name in box_: box_[name]=[r for r in box_[name] if id(r) not in drop]
for i,r in enumerate(METRO):
    if id(r) in drop: METRO[i]=r[:5]        # stays on the map
for r,new in moved.values():
    if new is not None: r[:]=new
# bollards and separators: tools/passes/street_posts.py kept them out of the lanes as they are written, not as they are driven
for k,t in W.items():
    o=origin(k)
    for name,n,most in(('posts',2,.12),('seps',3,.1)):
        rows=[]
        for row in t.get(name,[]):
            v=np.array(row[1:]).reshape(-1,n); xy=v[:,:2].cumsum(0); P=shapely.points(xy/10+o); keep=np.ones(len(v),bool); keep[LT.query(P,predicate='dwithin',distance=.93+most)[0]]=False; stat[('found in a lane: ' if CHECK else 'left out: ')+name]+=int((~keep).sum())
            if keep.all(): rows.append(row); continue
            dirty.add(k); v=v[keep]; v[:,:2]=np.diff(xy[keep],axis=0,prepend=[[0,0]])
            if len(v): rows.append([row[0],*v.ravel().tolist()])
        if name in t: t[name]=rows
        if name in t and not rows: del t[name]
CITY['docks']=[list(q) for d in CITY['docks'] if (q:=docks.get(tuple(d),d)) is not None]
for a,n in sorted(stat.items()):
    if n: print(f'{n:6} {a}')
for a,v in far.items(): print(f'{a:8} moved {np.median(v):.1f} m in the middle, {max(v):.1f} at most')
n=sum(v for a,v in stat.items() if a.startswith('found in a lane'))
if CHECK: sys.exit(n>0)
if WRITE:
    squares.save(dirty)
    for name,d in(('botany',botany),('metro',METRO),('city',CITY)): rewrite(WORLD+name+'.json',d)
    print('now run tools/passes/build_lamps.py')

"""Stop and give way signs, and the drinking fountains a build left out, for a city without inventories of its own.
Usage: CITY=<city> python tools/passes/mapped_signs.py WORK [PLAN] [--write]
WORK holds infrastructure.json and segment.json from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL). Runs on the finished squares and may be
run again; last of all, after tools/passes/street_posts.py and tools/passes/playgrounds.py. Barcelona has its own inventory: tools/passes/signs.py.
The towns round it have none. With PLAN, the plan.json of tools/world/town.sh, only its squares change. A sign without a direction then looks at who comes to the nearest
junction, and `noentry` stands where a street that is one-way comes out.
  signs   OpenStreetMap marks the point of the street where the rule holds and for which direction, not where the post stands. Here it stands on the
          pavement to the right of that traffic, up to 6 m before or 2 m after the point where something is in the way, and looks at that traffic.
          In a street without pavement it hangs from an arm on the house to the right
          The format is that of tools/passes/signs.py
  fount   fountains of the map with none within 9 m of them in the square, each at the nearest free spot up to 5 m away. Taps, those indoors and
          those for customers are left out"""
from repo import world
from finished import Squares
from overture import rows,tags
from tiles import ground_edges,lane_lines,origin,poly,run,tile_of
import collections as C,json,math,os,sys
import numpy as np,shapely
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString,Point
HERE=os.path.dirname(os.path.abspath(__file__)); import frame as G
ARGS=[a for a in sys.argv[1:] if a!='--write']; WORK=ARGS[0]; PLAN={f'{i}_{j}' for i,j in json.load(open(ARGS[1]))['tiles']} if ARGS[1:] else None
assert PLAN or G.CITY!='barcelona','tools/passes/signs.py knows where the signs of Barcelona really stand'
WRITE='--write' in sys.argv; WORLD=os.path.join(world(),'')
FACE={n:i for i,(n,*_) in enumerate(json.load(open(HERE+'/signs/faces.json')))}; RULE={'stop':FACE['stop'],'give_way':FACE['yield']}
squares=Squares(WORLD); W=squares.tiles; stat=C.Counter(); MINE=PLAN or set(W)

# ---- what is there: pavement to stand on, and what a post or a fountain must stay clear of
RADIUS=dict(bench=.9,bus=2,flag=.3,rack=1.7,fount=.5,basket=.4,table=1,kiosk=2,signal=.4,bins=.9,dock=1,metro=2.6)
pave,soft,house,lane,land,spot,size=[],[],[],[],[],[],[]
def full(p,r): spot.append(p); size.append(r)
for k,t in W.items():
    o=origin(k); pave+=[poly(p,o) for p in t.get('raised',[])]; soft+=[poly(p,o) for c,p in t.get('green',[]) if not c.startswith('setts')]; land+=[poly(p,o) for p in t['floor']] if t.get('floor') else [shapely.box(*o,*(o+400))]; house+=[poly(u[6],o) for u in t.get('units',[])]+[poly(p[0],o) for p in t.get('pond',[])]
    for e in ground_edges(t):
        if len(e[5])>3 and LineString(run(e[5],o)).length>.5: lane+=lane_lines(e,o)
    for n,r in(('trees',.5),('lamps',.4)): [full(q[:2]/10+o,r) for q in map(lambda v:np.array(v[:2],float),t.get(n,[]))]
    for n,l in t.get('things',{}).items(): [full(np.array(q[:2],float)/10+o,RADIUS.get(n,1)) for q in l]
    for q in t.get('play',[]): full(np.array(q[:2],float)/10+o,2.5)
    for q in t.get('posts',[]): [full(p,.15) for p in run(q[1:],o)]
class Near:
    def __init__(s,l): s.l=np.array([g for g in l if not g.is_empty],object); s.t=STRtree(s.l)
    def on(s,p): return len(s.t.query(p,predicate='within'))>0
    def by(s,p,d): return len(s.t.query(p,predicate='dwithin',distance=d))>0
    def line(s,l): return shapely.union_all(s.l[s.t.query(l,predicate='intersects')]).intersection(l)
pave,soft,house,lane,land=map(Near,(pave,soft,house,lane,land)); T=cKDTree(spot); size=np.array(size); new=[]
def free(x,z,r,road):
    p=Point(x,z); return not lane.by(p,road) and not house.by(p,r+.05) and all(math.dist(spot[i],(x,z))>size[i]+r for i in T.query_ball_point((x,z),3.2)) and all(math.dist(q,(x,z))>s+r for *q,s in new)

def ground(x,z):
    """Pavement, a lawn, or the level ground of streets and squares without a kerb where nobody drives."""
    p=Point(x,z); return pave.on(p) or soft.on(p) or land.on(p) and not lane.by(p,3.4)

# ---- signs
def stand(p,h,face):
    """Sets a sign for who rides along h and must know it at p: on the pavement to the right, else on the house there."""
    right=np.array([-h[1],h[0]]); at=None                                     # x east, z south: this is the right hand of who rides along h
    for back in(0,.5,-.5,1,-1,1.5,-1.5,2,-2,2.5,3,3.5,4,5,6):
        q=np.array([p.x,p.y])-h*back; ray=LineString([q+right*.8,q+right*11]); hit=pave.line(ray)
        if hit.is_empty: continue
        d=Point(q).distance(hit)
        for more in(.35,.55,.8):
            x,z=q+right*(d+more)
            if pave.on(Point(x,z)) and free(x,z,.12,1.15): at=x,z; break
        if at: break
    hold=1
    if not at:
        for back in(0,1,-1,2,3,4,5,6):
            q=np.array([p.x,p.y])-h*back; hit=house.line(LineString([q,q+right*7])); d=Point(q).distance(hit) if not hit.is_empty else 0
            x,z=q+right*(d-.36)
            if d>1.8 and free(x,z,-.05,1.5): at=x,z; hold=6; break
    if not at: stat['  no room for it']+=1; return
    k=tile_of(*at)
    if k not in MINE: return
    o=origin(k); new.append((*at,.12)); signs[k].append([round((at[0]-o[0])*10),round((at[1]-o[1])*10),hold,277,246,round(math.atan2(-h[0],-h[1])*100),face]); stat['  on a post' if hold==1 else '  on a house']+=1

def ahead(g,s):
    """Which way along the street g its nearest junction lies from s metres: 1, -1, or 0 if none is within 25 m."""
    at=[g.project(Point(q)) for i in RT.query(g,predicate='intersects') if ROADS[i] is not g for m in[ROADS[i].intersection(g)] for l in getattr(m,'geoms',[m]) for q in l.coords[:1]]
    d=min((v-s for v in at),key=abs,default=99); return 0 if abs(d)>25 else 1 if d>=0 else -1

def no_entry():
    """Where a one-way street comes out at another, its far side is closed to who would turn in."""
    E=[(k,e,run(e[5],origin(k))) for k,t in W.items() if PLAN&{k} for e in t.get('edges',[]) if len(e[5])>3 and not(len(e)>8 and e[8])]; meet=C.defaultdict(list)
    for q in E: [meet[tuple(np.round(q[2][i]).astype(int))].append((q[1][4],q[1][2],i)) for i in(0,-1)]
    for k,e,p in E:
        l=LineString(p)
        if not e[2] or not e[4] or l.length<30: continue
        # someone can get to its end by another street: along one that is two-way, or that is one-way and ends or begins there
        if not any(n and n!=e[4] for n,*_ in meet[tuple(np.round(p[-1]).astype(int))]): continue
        a,b=(np.array(l.interpolate(l.length-d).coords[0]) for d in(7,10)); stat['one-way ends']+=1; stand(Point(a),(b-a)/np.hypot(*(b-a)),FACE['noentry'])

DRIVEN={'motorway','trunk','primary','secondary','tertiary','residential','living_street','unclassified','service','unknown'}
ROADS=[g for r in rows(WORK,'segment') if r.get('subtype')=='road' and r.get('class') in DRIVEN and (g:=G.geom(r)).length>1]; RT=STRtree(ROADS); INF=rows(WORK,'infrastructure'); signs=C.defaultdict(list)
for r in INF:
    if (c:=r.get('class')) not in RULE or r['geometry']['type']!='Point': continue
    p=G.geom(r); way=tags(r).get('direction')
    if tile_of(p.x,p.y) not in MINE: continue
    stat[c]+=1; near=RT.query(p,predicate='dwithin',distance=.6)
    if PLAN and way not in('forward','backward') and len(near):
        g=ROADS[min(near,key=lambda i:ROADS[i].distance(p))]; way={1:'forward',-1:'backward'}.get(ahead(g,g.project(p)))
    if way not in('forward','backward') or not len(near): stat['  no direction or no street']+=1; continue
    g=ROADS[min(near,key=lambda i:ROADS[i].distance(p))]; s=g.project(p); a,b=(np.array(g.interpolate(max(0,min(g.length,s+d))).coords[0]) for d in(-2,2)); h=(b-a)/(np.hypot(*(b-a)) or 1)*(1 if way=='forward' else -1)
    stand(p,h,RULE[c])
if PLAN: no_entry()

# ---- fountains
have=[np.array(q[:2],float)/10+origin(k) for k,t in W.items() for q in t.get('things',{}).get('fount',[])]; HT=cKDTree(have); fount=C.defaultdict(list)
for r in INF:
    if r.get('class')!='drinking_water' or r['geometry']['type']!='Point': continue
    p=G.geom(r); t=tags(r)
    if tile_of(p.x,p.y) not in MINE: continue
    stat['fountains']+=1
    if HT.query((p.x,p.y))[0]<9: stat['  there already']+=1; continue
    if t.get('fountain','nasone') not in('nasone','drinking') or t.get('man_made')=='water_tap' and t.get('fountain')!='nasone' or t.get('indoor')=='yes' or t.get('access') in('customers','private','no'): stat['  of another kind']+=1; continue
    at=next(((x,z) for d in(0,.6,1.2,1.8,2.5,3.2,4,5) for a in np.arange(0,math.tau,math.tau/max(1,int(d*7))) for x,z in[(p.x+d*math.cos(a),p.y+d*math.sin(a))] if ground(x,z) and free(x,z,.35,1.7)),None)
    if not at or (k:=tile_of(*at)) not in MINE: stat['  no room']+=1; continue
    # its back to the nearest kerb or wall, as tools/world/build_world.py turns them
    L=[e for e in(lane.t.nearest(Point(at)),) if e is not None]; q=np.array(lane.l[L[0]].interpolate(lane.l[L[0]].project(Point(at))).coords[0])-at if L else np.array([0,1.]); o=origin(k)
    new.append((*at,.35)); fount[k].append([round((at[0]-o[0])*10),round((at[1]-o[1])*10),round(math.atan2(-q[0],q[1]),2),1]); stat['  set, that were missing']+=1
for n,v in stat.items(): print(f'{v:6} {n}')
if WRITE:
    for k,t in W.items():
        if k not in MINE: continue
        t.pop('signs',None)
        if signs[k]: t['signs']=sorted(signs[k])
        if fount[k]: t.setdefault('things',{}).setdefault('fount',[]).extend(sorted(fount[k]))
    squares.save(MINE)

"""Bus stops as they really are: a shelter where there is one, elsewhere only a post with its sign. Usage: python tools/passes/bus_stops.py infrastructure.json [--write]
infrastructure.json comes from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL) and says of most stops whether they have a shelter. Of the
others, those without a bench are posts, and the room decides on the rest: no shelter in the old town, in a street under 20 m from house to house or on a pavement under 4.6 m.
Takes the shelters that do not exist out of things.bus in the city's squares and writes things.flag, which src/transit/busPosts.js draws:
  [x, z, yaw, "code#name#lines"]   dm and radians; the post's -z looks at the road
A stop that has a shelter in reality but found no room for one gets a post too. May be run again."""
from finished import Squares
from overture import name,rows,tags
from tiles import ground_edges,lane_lines,origin,run,tile_of
from repo import known,world
import collections as C,math,os,sys
import numpy as np
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon
import frame as G
WORLD=os.path.join(world(),''); NEAR=14; KERB=.55
squares=Squares(WORLD); W=squares.tiles
def ring(p,o): return Polygon(run(p[0],o),[run(h,o) for h in p[1:] if len(h)>5]).buffer(0)
S=[]
for r in rows(sys.argv[1]):
    if r.get('class')!='bus_stop': continue
    p=G.geom(r).centroid; 
    if tile_of(p.x,p.y) in W: S.append((p.x,p.y,tags(r),name(r)))
XY=np.array([s[:2] for s in S]); by=C.defaultdict(set)   # only the squares round a stop are read in full
for k in W:
    o=origin(k)
    if np.any(np.all((XY>o-60)&(XY<o+460),1)): by['use'].add(k)
house=[]; raised=[]; streets=[]; width=[]; lanes=[]; things=[]
for k in by['use']:
    t=W[k]; o=origin(k); house+=[ring(u[6],o) for u in t.get('units',[]) if len(u[6][0])>5]; raised+=[ring(p,o) for p in t.get('raised',[]) if len(p[0])>5]
    for e in ground_edges(t):
        if len(e[5])<4 or (l:=LineString(run(e[5],o))).length<.5: continue
        streets.append(l); width.append(e[3]/10); lanes+=lane_lines(e,o)
    things+=[o+np.array(a[:2])/10 for l in(t.get('trees',[]),t.get('lamps',[]),t.get('signs',[]),*(v for n,v in t.get('things',{}).items() if n not in('bus','flag'))) for a in l]
    for r in t.get('posts',[]): things+=list(run(r[1:],o))
lanes=[l for l in lanes if not l.is_empty]; HT,RT,ST,LT=map(STRtree,(house,raised,streets,lanes)); OT=cKDTree(np.array(things))
paved=lambda x,z:len(RT.query(Point(x,z),predicate='intersects'))>0
def toward(x,z):   # the way to the street, how far its middle is, and which street
    p=Point(x,z); i=ST.nearest(p); q=streets[i].interpolate(streets[i].project(p)); d=math.hypot(q.x-x,q.y-z)
    if d<.05: a=streets[i].interpolate(max(0,streets[i].project(p)-1)); return -(q.y-a.y),q.x-a.x,d,i
    return (q.x-x)/d,(q.y-z)/d,d,i
def wall(x,z,dx,dz,far=40):
    ray=LineString([(x,z),(x+dx*far,z+dz*far)]); p=Point(x,z); return min((ray.intersection(house[i]).distance(p) for i in HT.query(ray,predicate='intersects')),default=far)
old=known('old_town'); OLD=Polygon(G.many(*map(np.array,zip(*old)))) if old else Polygon()   # a centre too narrow for shelters, roughly
stat=C.Counter()
def kind(x,z,t):
    s,b=t.get('shelter'),t.get('bench')
    if s in('yes','no'): return s=='yes','mapped'
    if b=='no': return False,'by its bench'
    dx,dz,d,i=toward(x,z); back=wall(x,z,-dx,-dz); return not(OLD.contains(Point(x,z)) or back+wall(x,z,dx,dz)<20 or back+d-width[i]/2<4.6),'by the room'
K=[]
for x,z,t,n in S: k,why=kind(x,z,t); K.append(k); stat[('shelter ' if k else 'post ')+why]+=1
T=cKDTree(XY); keep=C.defaultdict(list); left=[]
for k,t in W.items():
    for a in t.get('things',{}).get('bus',[]):
        p=origin(k)+np.array(a[:2])/10; near=T.query_ball_point(p,NEAR)
        if near and not any(K[i] for i in near): stat['shelters taken away']+=1; continue
        keep[k].append(a); left.append(p)
stat['shelters that stay']=len(left); LEFT=cKDTree(np.array(left)); done=[]; flags=C.defaultdict(list)
def spot(x,z):
    """The nearest free place by the kerb, or as mapped where the street has none."""
    p=Point(x,z); near=raised[RT.nearest(p)]; off=near.distance(p)
    if off>12 or toward(x,z)[2]>40: stat['stops beyond the streets of the game']+=1; return None
    if 0<off<6: q=near.boundary.interpolate(near.boundary.project(p)); x+=(q.x-x)*(1+.3/off); z+=(q.y-z)*(1+.3/off)   # onto the pavement
    for s in sorted(np.arange(-8,8.1,.5),key=abs):
        dx,dz,d,i=toward(x,z); X,Z=x-dz*s,z+dx*s; dx,dz,d,i=toward(X,Z)
        if paved(X,Z): c=next((c for c in np.arange(0,9,.1) if not paved(X+dx*c,Z+dz*c)),None)
        else: c=next((-c for c in np.arange(.1,5,.1) if paved(X-dx*c,Z-dz*c)),None)
        shift=[c-KERB,c-KERB-.5] if c is not None else [0,-.6,-1.2,-1.8]
        for m in shift:
            a,b=X+dx*m,Z+dz*m; p=Point(a,b); q=Point(a-dx*.35,b-dz*.35)   # the sign hangs away from the road
            if tile_of(a,b) not in W or len(LT.query(p,predicate='dwithin',distance=1.45)) or len(HT.query(q,predicate='dwithin',distance=.4)) or OT.query((a,b))[0]<.55: continue
            if any(math.dist((a,b),f)<1 for f in done): continue
            return a,b,math.atan2(-dx,-dz)
for n,(x,z,t,title) in enumerate(S):
    near=LEFT.query((x,z))[0]
    if K[n] and near<NEAR or not K[n] and near<(3.5 if t.get('shelter')=='no' else NEAR): continue
    at=spot(x,z)
    if not at: stat['stops without a post']+=1; continue
    a,b,yaw=at; done.append((a,b)); k=tile_of(a,b); o=origin(k); lines=' '.join((t.get('route_ref') or '').replace(';',' ').replace(',',' ').split()[:9])
    flags[k].append([round((a-o[0])*10),round((b-o[1])*10),round(yaw,2),'#'.join((v or '').replace('#',' ') for v in(t.get('ref'),title,lines))]); stat['posts']+=1
    if K[n]: stat['posts where a shelter found no room']+=1
    if OLD.contains(Point(x,z)): stat['posts in the old town']+=1
for k,v in sorted(stat.items()): print(f'{v:6} {k}')
print('shelters in the old town',sum(OLD.contains(Point(p)) for p in left)); [print('  ',*np.round(p,1),S[T.query(p)[1]][2].get('shelter'),S[T.query(p)[1]][3]) for p in left if OLD.contains(Point(p))]
if '--write' in sys.argv:
    for k,t in W.items():
        if 'things' not in t:
            if k in flags: t['things']={}
            else: continue
        t['things']['bus']=keep[k]; t['things'].pop('flag',None)
        if k in flags: t['things']['flag']=sorted(flags[k])
        if not t['things']['bus']: t['things'].pop('bus')
    squares.save()

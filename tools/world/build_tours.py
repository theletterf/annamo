"""The guided tours: stops picked by hand in cities/<city>/tours.json, joined along the streets, one-way streets respected.

CITY=<city> python tools/world/build_tours.py OVERTURE_DIR     writes tours.json beside the city's squares (streets: Overture Maps, ODbL)
OVERTURE_DIR holds segment.json of tools/fetch/fetch_overture.py. tours.json of the city holds `tours`, each with `id`, `name`, `about` and `stops`
of [name, longitude, latitude, what to say there], and may hold `shut`: points [longitude, latitude] no route passes, such as a passage under an
arch that is a wall in the game. Each stop is moved to the nearest street that can be left again. A city without that file has no tours.
"""
import collections,heapq,json,math,sys
from pathlib import Path
import numpy as np
from overture import name as label,rows
from repo import ROOT,world
import frame
SOURCE=Path(ROOT)/'cities'/frame.CITY/'tours.json'
if not SOURCE.exists(): sys.exit(print(f'{frame.CITY} has no tours'))
CITY=json.loads(SOURCE.read_text()); WORLD=world()
def off(s,p,q):
    l=math.dist(p,q)**2 or 1; t=max(0,min(1,((s[0]-p[0])*(q[0]-p[0])+(s[1]-p[1])*(q[1]-p[1]))/l)); return math.dist(s,(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))
SIDE=dict(primary=2.2,secondary=2.2,tertiary=2,residential=1.1,unclassified=1.1)   # keep right where traffic comes the other way
COST=dict(primary=1,secondary=1,tertiary=1,residential=1,unclassified=1,living_street=1.1,pedestrian=1.25,service=2.5)   # no expressways, steps or footpaths
SHUT=[frame.ll(*p) for p in CITY.get('shut',[])]
OPEN={tuple(t) for t in json.loads(Path(WORLD,'city.json').read_text())['tiles']}
def way_of(r):
    """1 one way as drawn, -1 one way against it, 0 both, None closed."""
    one=0
    for a in r.get('access_restrictions') or []:
        if a['access_type']!='denied': continue
        when=a.get('when')
        if not when: return None
        if set(when)=={'heading'}: one=1 if when['heading']=='backward' else -1
    return one
def along(P,a,b):   # the stretch from a to b metres along
    o=[]; s=0
    for p,q in zip(P,P[1:]):
        l=math.dist(p,q)
        if l>0 and s+l>a and s<b:
            u=max(0,(a-s)/l); v=min(1,(b-s)/l)
            if not o: o.append((p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u))
            o.append((p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v))
        s+=l
    return o
out=collections.defaultdict(list); lines=[]
for r in rows(sys.argv[1],'segment'):
    k=r.get('class'); one=way_of(r)
    if r.get('subtype')!='road' or k not in COST or one is None or r.get('subclass') in('parking_aisle','driveway'): continue
    if any({'is_tunnel','is_under_construction','is_indoor'}&set(f['values']) and not f.get('between') for f in r.get('road_flags') or []): continue
    c=np.array(r['geometry']['coordinates'],float)[:,:2]; xy=[tuple(map(float,p)) for p in frame.many(c[:,0],c[:,1])]
    if len(xy)<2 or not all((int(x//frame.TILE),int(z//frame.TILE)) in OPEN for x,z in xy): continue
    name=label(r) or k; keep=0 if one else SIDE.get(k,0)
    if one<0: xy=xy[::-1]
    whole=sum(math.dist(p,q) for p,q in zip(xy,xy[1:]))
    joins=sorted((1-j['at'] if one<0 else j['at'],j['connector_id']) for j in r.get('connectors') or [])
    for (a,u),(b,v) in zip(joins,joins[1:]):   # split where streets meet
        P=along(xy,a*whole,b*whole)
        if len(P)<2 or any(off(s,p,q)<4 for s in SHUT for p,q in zip(P,P[1:])): continue
        L=sum(math.dist(*q) for q in zip(P,P[1:])); n=len(lines); lines.append((u,v,bool(one),P,L,k,keep)); out[u].append((v,L*COST[k],n,1))
        if not one: out[v].append((u,L*COST[k],n,-1))
back=collections.defaultdict(list)
for a,l in out.items():
    for b,*_ in l: back[b].append(a)
def reach(s,g):
    seen={s}; q=[s]
    while q:
        for n in g(q.pop()):
            if n not in seen: seen.add(n); q.append(n)
    return seen
ahead=lambda n:[e[0] for e in out.get(n,[])]; behind=lambda n:back.get(n,[])
core=max((reach(k,ahead)&reach(k,behind) for k in list(out)[::40]),key=len)   # from everywhere to everywhere
print(len(lines),'stretches,',len(core),'of',len(out),'corners joined both ways')
def snap(x,z):
    best=(1e9,)
    for n,(a,b,_,P,L,kind,_) in enumerate(lines):
        if a not in core or b not in core or L<8 or kind=='service': continue
        s=0
        for p,q in zip(P,P[1:]):
            l=math.dist(p,q)
            if l<.1: continue
            t=max(0,min(1,((x-p[0])*(q[0]-p[0])+(z-p[1])*(q[1]-p[1]))/l/l)); c=(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t); d=math.dist(c,(x,z))
            if d<best[0]: best=(d,n,s+l*t,c)
            s+=l
    return best
def right(P,d):   # the line moved d metres to the right of its direction
    if not d or len(P)<2: return P
    N=[]
    for i in range(len(P)):
        a=P[max(0,i-1)]; b=P[min(len(P)-1,i+1)]; l=math.dist(a,b) or 1; N.append((P[i][0]-(b[1]-a[1])/l*d,P[i][1]+(b[0]-a[0])/l*d))
    return N
def route(A,B,back=None):   # back: the way we came, which costs a turn to take again
    (_,na,sa,ca),(_,nb,sb,cb)=A,B; a,b,one,P,L,_,keep=lines[na]; a2,b2,one2,P2,L2,_,keep2=lines[nb]
    if na==nb and (sb>=sa or not one): r=along(P,min(sa,sb),max(sa,sb)); return right(r if sb>=sa else r[::-1],keep),1 if sb>=sa else -1
    turn=lambda w: 160 if back==(na,-w) else 0
    start=[(L-sa+turn(1),b,right(along(P,sa,L),keep))]+([] if one else [(sa+turn(-1),a,right(along(P,0,sa)[::-1],keep))]); end={a2:(sb,right(along(P2,0,sb),keep2),1)}
    if not one2: end[b2]=(L2-sb,right(along(P2,sb,L2)[::-1],keep2),-1)
    q=[]; far={}; came={}
    for d,n,r in start:
        if d<far.get(n,1e9): far[n]=d; came[n]=(None,r); heapq.heappush(q,(d,n))
    goal=(1e9,None)
    while q:
        d,n=heapq.heappop(q)
        if d>goal[0]: break
        if d>far[n]: continue
        if n in end and d+end[n][0]<goal[0]: goal=(d+end[n][0],n)
        for m,c,k,way in out.get(n,[]):
            if d+c<far.get(m,1e9): far[m]=d+c; came[m]=(n,(k,way)); heapq.heappush(q,(d+c,m))
    n=goal[1]; way=end[n][2]; parts=[end[n][1]]
    while True:
        prev,r=came[n]
        if prev is None: parts.append(r); break
        P=lines[r[0]][3]; parts.append(right(P if r[1]>0 else P[::-1],lines[r[0]][6])); n=prev
    o=[]
    for p in reversed(parts): o+=[c for c in p if not o or math.dist(c,o[-1])>.5]
    return o,way
def thin(P,e=1):
    if len(P)<3: return P
    (ax,az),(bx,bz)=P[0],P[-1]; l=math.hypot(bx-ax,bz-az) or 1
    d=[abs((x-ax)*(bz-az)-(z-az)*(bx-ax))/l if l>1 else math.dist((x,z),(ax,az)) for x,z in P[1:-1]]; m=max(range(len(d)),key=d.__getitem__)
    return [P[0],P[-1]] if d[m]<e else thin(P[:m+2],e)[:-1]+thin(P[m+1:],e)
res=[]
for tour in CITY['tours']:
    places=[frame.ll(lon,lat) for _,lon,lat,_ in tour['stops']]; S=[snap(x,z) for x,z in places]; legs=[]; L=0; back=None
    for A,B in zip(S,S[1:]):
        r,way=route(A,B,back); back=(B[1],way); L+=sum(math.dist(*q) for q in zip(r,r[1:])); legs.append([round(float(v)) for p in thin(r) for v in p])
    print(f"{tour['name']}: {L/1000:.1f} km; metres from each sight to its stop {[round(A[0]) for A in S]}")
    stops=[[s[0],round(float(A[3][0])),round(float(A[3][1])),s[3],round(float(x)),round(float(z))] for s,A,(x,z) in zip(tour['stops'],S,places)]
    res.append(dict(id=tour['id'],name=tour['name'],about=tour['about'],km=round(L/1000,1),stops=stops,legs=legs))
Path(WORLD,'tours.json').write_text(json.dumps(res,separators=(',',':'),ensure_ascii=False)+'\n')

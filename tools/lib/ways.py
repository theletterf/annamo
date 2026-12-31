"""Ways along the streets of a city, for the guided tours and the marathon: Overture's streets, and the shortest way from place to place."""
import collections,heapq,json,math
from pathlib import Path
import numpy as np
import frame

SIDE=dict(primary=2.2,secondary=2.2,tertiary=2,residential=1.1,unclassified=1.1)   # keep right where traffic comes the other way
COST=dict(primary=1,secondary=1,tertiary=1,residential=1,unclassified=1,living_street=1.1,pedestrian=1.25,service=2.5)   # no expressways, steps or footpaths
def off(s,p,q):
    l=math.dist(p,q)**2 or 1; t=max(0,min(1,((s[0]-p[0])*(q[0]-p[0])+(s[1]-p[1])*(q[1]-p[1]))/l)); return math.dist(s,(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))
def length(P): return sum(math.dist(*q) for q in zip(P,P[1:]))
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
def right(P,d):   # the line moved d metres to the right of its direction
    if not d or len(P)<2: return P
    N=[]
    for i in range(len(P)):
        a=P[max(0,i-1)]; b=P[min(len(P)-1,i+1)]; l=math.dist(a,b) or 1; N.append((P[i][0]-(b[1]-a[1])/l*d,P[i][1]+(b[0]-a[0])/l*d))
    return N
def thin(P,e=1):
    if len(P)<3: return P
    (ax,az),(bx,bz)=P[0],P[-1]; l=math.hypot(bx-ax,bz-az) or 1
    d=[abs((x-ax)*(bz-az)-(z-az)*(bx-ax))/l if l>1 else math.dist((x,z),(ax,az)) for x,z in P[1:-1]]; m=max(range(len(d)),key=d.__getitem__)
    return [P[0],P[-1]] if d[m]<e else thin(P[:m+2],e)[:-1]+thin(P[m+1:],e)
def reach(s,g):
    seen={s}; q=[s]
    while q:
        for n in g(q.pop()):
            if n not in seen: seen.add(n); q.append(n)
    return seen

class Streets:
    """The streets on the open squares of `world`. `shut`: places [longitude, latitude] no way passes. `closed`: they are closed to
    traffic, so that one may run either way, in the middle of the road. `cost`: how much a metre of each kind counts."""
    def __init__(self,overture,world,shut=(),closed=False,cost=COST):
        SHUT=[frame.ll(*p) for p in shut]; OPEN={tuple(t) for t in json.loads(Path(world,'city.json').read_text())['tiles']}
        self.closed=closed; out=self.out=collections.defaultdict(list); lines=self.lines=[]
        for r in json.loads(Path(overture,'segment.json').read_text())['rows']:
            k=r.get('class'); one=way_of(r)
            if r.get('subtype')!='road' or k not in cost or one is None or r.get('subclass') in('parking_aisle','driveway','sidewalk'): continue
            if any({'is_tunnel','is_under_construction','is_indoor'}&set(f['values']) and not f.get('between') for f in r.get('road_flags') or []): continue
            c=np.array(r['geometry']['coordinates'],float)[:,:2]; xy=[tuple(map(float,p)) for p in frame.many(c[:,0],c[:,1])]
            if len(xy)<2 or not all((int(x//frame.TILE),int(z//frame.TILE)) in OPEN for x,z in xy): continue
            if closed: one=0
            keep=0 if one or closed else SIDE.get(k,0)
            if one<0: xy=xy[::-1]
            whole=length(xy)
            joins=sorted((1-j['at'] if one<0 else j['at'],j['connector_id']) for j in r.get('connectors') or [])
            for (a,u),(b,v) in zip(joins,joins[1:]):   # split where streets meet
                P=along(xy,a*whole,b*whole)
                if len(P)<2 or any(off(s,p,q)<4 for s in SHUT for p,q in zip(P,P[1:])): continue
                L=length(P); n=len(lines); lines.append((u,v,bool(one),P,L,k,keep)); out[u].append((v,L*cost[k],n,1))
                if not one: out[v].append((u,L*cost[k],n,-1))
        self.boxes=[(*map(min,zip(*l[3])),*map(max,zip(*l[3]))) for l in lines]
        back=collections.defaultdict(list)
        for a,l in out.items():
            for b,*_ in l: back[b].append(a)
        ahead=lambda n:[e[0] for e in out.get(n,[])]; behind=lambda n:back.get(n,[])
        self.core=set(); known=set()   # from everywhere to everywhere: the largest set of corners that all reach each other
        for k in list(out)[::40]:
            if k in known: continue
            one=reach(k,ahead)&reach(k,behind); known|=one
            if len(one)>len(self.core): self.core=one
        print(len(lines),'stretches,',len(self.core),'of',len(out),'corners joined both ways')
    def snap(self,x,z):
        """The nearest street that can be left again: metres to it, which, how far along, and the place."""
        best=(1e9,)
        for n,(a,b,_,P,L,kind,_) in enumerate(self.lines):
            w,no,e,so=self.boxes[n]
            if max(w-x,x-e,no-z,z-so)>=best[0]: continue
            if a not in self.core or b not in self.core or L<8 or kind=='service' and not self.closed: continue
            s=0
            for p,q in zip(P,P[1:]):
                l=math.dist(p,q)
                if l<.1: continue
                t=max(0,min(1,((x-p[0])*(q[0]-p[0])+(z-p[1])*(q[1]-p[1]))/l/l)); c=(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t); d=math.dist(c,(x,z))
                if d<best[0]: best=(d,n,s+l*t,c)
                s+=l
        return best
    def route(self,A,B,back=None):   # back: the way we came, which costs a turn to take again
        lines,out=self.lines,self.out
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

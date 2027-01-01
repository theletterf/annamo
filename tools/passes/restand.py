"""Sets each separate building on its own ground, in the shipped tiles.

CITY=<city> python tools/passes/restand.py            rewrites the city's squares (run it after build_world.py)
python tools/passes/restand.py --since old_heights.json    after the ground changed: every group goes up or down by as much as the
                                    ground along its walls did, and only what moved and its neighbours are measured again;
                                    --quays old_harbor.json as well if that file was there before

The municipal map gives one number to a whole plot, and build_world.py stands all of a plot at one height. On a slope a hospital
of forty pavilions then ends up under the street at one end and in the air at the other. Here the volumes of a plot that touch each
other keep one height, and each such group gets the ground along its own walls. Walls beside a group that moved are measured again,
and so are the walls of a volume that has a gap or shows its back to the street.
"""
import collections,json,math,sys
from pathlib import Path
import numpy as np,shapely
from finished import Squares
from volumes import joined
from relief import grid
from repo import world
from tiles import origin,run,walls
from shapely.geometry import Polygon
from shapely.strtree import STRtree

WORLD=Path(world()); SLACK=1.2   # metres a group may be off before it is moved
SHIFT=.8    # with --since: metres the ground has to have gone up or down before a group follows
L=json.loads((WORLD/'heights.json').read_text()); nx,nz=L['nx'],L['nz']
G=grid(L['d'],nx,nz)/10
option=lambda name:json.loads(Path(sys.argv[sys.argv.index(name)+1]).read_text()) if name in sys.argv else None
SINCE=option('--since'); SINCE=SINCE and grid(SINCE['d'],nx,nz)/10
def laid(G,quays):
    """The ground with its quays under the streets round them, tools/passes/harbor.py: one of their own inside each ring."""
    G,low=G.copy(),G.copy()
    for b in quays:
        for n,v in b['low']: low[n//nx,n%nx]=v/10
        for n,v in b['up']: G[n//nx,n%nx]=v/10
    rings=shapely.union_all([Polygon(np.reshape(b['ring'],(-1,2))) for b in quays]); shapely.prepare(rings)
    return lambda x,z:np.where(shapely.contains_xy(rings,x,z),lie(low,x,z),lie(G,x,z))
quays=WORLD/'harbor.json'; ground=laid(G,json.loads(quays.read_text()).values() if quays.exists() else [])
before=None if SINCE is None else laid(SINCE,(option('--quays') or {}).values())
def lie(G,x,z):
    """As H() in src/shared/land.js: a 16 m grid of flat triangles."""
    u=x/16-L['x0']; v=z/16-L['z0']; i=np.clip(u.astype(int),0,nx-2); j=np.clip(v.astype(int),0,nz-2); a=np.clip(u-i,0,1); b=np.clip(v-j,0,1); p,q,r,t=G[j,i],G[j,i+1],G[j+1,i],G[j+1,i+1]
    return np.where(a>=b,p+a*(q-p)+b*(t-q),p+b*(r-p)+a*(t-r))
squares=Squares(WORLD)
U=[]
for key,t in squares.tiles.items():
    o=origin(key); U+=[(u,*o.tolist(),[run(r,o) for r in u[6]]) for u in t.get('units',[])]
polys=[shapely.make_valid(Polygon(R[0],[h for h in R[1:] if len(h)>2])) if len(R[0])>2 else Polygon() for *_,R in U]
tree=STRtree(polys); base=np.array([u[0][4]/10 for u in U]); h=np.array([u[0][0]/10 for u in U]); house=np.array([u[0][2] for u in U])
# volumes of a house that touch are one group
A,B=tree.query(polys,predicate='dwithin',distance=.25); m=(house[A]==house[B])&(A<B)
groups=joined(len(U),zip(A[m].tolist(),B[m].tolist()))
def sides(i):
    """The walls of a volume with the outside on the known side, a point every 1.6 m."""
    for k,R in enumerate(U[i][3]):
        if len(R)<3: continue
        c=np.vstack([R,R[:1]]); ccw=((c[1:,0]-c[:-1,0])*(c[1:,1]+c[:-1,1])).sum()<0
        if ccw!=(k==0): c=c[::-1]
        for a,e in zip(c[:-1],c[1:]):
            l=math.dist(a,e)
            if l<.05: continue
            d=(e-a)/l; n=max(1,round(l/1.6)); t=(np.arange(n)+.5)/n*l; yield a,d,l,n,a+d*t[:,None]+np.array([d[1],-d[0]])*.45
def old(i):
    """The walls as shipped: start, end, foot, kind."""
    ox,oz=U[i][1:3]; return [(x/10+ox,z/10+oz,(x+dx)/10+ox,(z+dz)/10+oz,lo/10,k) for x,z,dx,dz,lo,k in walls(U[i][0][7])]
new=base.copy(); moved=set(); n=0
for g in groups:
    P=[]; Q=[]
    for i in g:
        for x0,z0,x1,z1,lo,k in old(i):
            if k<2: w=max(1,round(math.hypot(x1-x0,z1-z0)/3)); (P if k==0 else Q).extend([(x0+(x1-x0)*(j+.5)/w,z0+(z1-z0)*(j+.5)/w) for j in range(w)])
    P=P or Q or [p for i in g for p in U[i][3][0]]
    P=np.array(P)
    if SINCE is None:
        y=round(float(np.median(ground(P[:,0],P[:,1]))),1)
        if abs(y-base[g[0]])>SLACK: new[g]=y; moved.update(g); n+=1
    else:
        by=round(float(np.median(ground(P[:,0],P[:,1])-before(P[:,0],P[:,1]))),1)
        if abs(by)>=SHIFT: new[g]=np.round(base[g]+by,1); moved.update(g); n+=1
print(len(U),'volumes in',len(groups),'groups;',n,'groups moved,',len(moved),'volumes in',len({int(house[i]) for i in moved}),'houses')
near=tree.query([polys[i] for i in sorted(moved)],predicate='dwithin',distance=.6)[1].tolist() if moved else []
def faulty():
    """Volumes with more than a metre of open side that no wall closes. A wall seen from behind is not drawn, so it closes nothing."""
    S=[(i,)+s for i in range(len(U)) for s in sides(i)]; P=np.concatenate([s[5] for s in S]); m=[s[4] for s in S]
    own=np.repeat([s[0] for s in S],m); D=np.repeat([s[2] for s in S],m,axis=0); share=np.repeat([s[3]/s[4] for s in S],m)
    a,b=tree.query(shapely.points(P),predicate='within'); k=own[a]!=b; a,b=a[k],b[k]
    y=np.zeros(len(P)); np.maximum.at(y,a,h[b]+new[b]-new[own[a]])
    L=[(i,w) for i in range(len(U)) for w in old(i)]; li=np.array([i for i,_ in L]); E=np.array([w[:4] for _,w in L]).reshape(-1,2,2); d=E[:,1]-E[:,0]; d/=np.maximum(np.hypot(*d.T),.01)[:,None]
    a,b=STRtree(shapely.linestrings(E)).query(shapely.points(P-np.c_[D[:,1],-D[:,0]]*.45),predicate='dwithin',distance=.2)
    k=(own[a]==li[b])&((D[a]*d[b]).sum(1)>.5); shut=np.zeros(len(P),bool); shut[a[k]]=True
    return np.flatnonzero(np.bincount(own,share*(~shut&(y<h[own]-.6)),len(U))>1).tolist()
bad=faulty() if SINCE is None else []; print(len(bad),'volumes with a gap in their walls')
todo=sorted(set(near)|moved|set(bad))
dm=lambda v:int(round(v*10)); lost=0
W=[(i,)+s for i in todo for s in sides(i)]; P=np.concatenate([w[5] for w in W]); own=np.repeat([w[0] for w in W],[w[4] for w in W])
pi,ui=tree.query(shapely.points(P),predicate='within'); y=np.zeros(len(P)); same=np.zeros(len(P),bool)
for a,b in zip(pi,ui):
    o=own[a]
    if b==o: continue
    t=h[b]+new[b]-new[o]
    if t>max(.4,y[a]): y[a]=t; same[a]=house[b]==house[o]
out=collections.defaultdict(list); j=0; was={}
for i,a,d,l,m_,_ in W:
    if i not in was: was[i]=[w for w in old(i) if w[5]<2]
    runs=[]
    for s in range(m_):
        yy=y[j]; p=a+d*((s+.5)/m_*l); j+=1
        if yy>=h[i]-.3: k=None
        elif yy>0: k=2 if same[j-1] else 3
        else: k=next((w[5] for w in was[i] if abs((p[0]-w[0])*(w[3]-w[1])-(p[1]-w[1])*(w[2]-w[0]))<.25*math.hypot(w[2]-w[0],w[3]-w[1]) and min(w[0],w[2])-.3<p[0]<max(w[0],w[2])+.3 and min(w[1],w[3])-.3<p[1]<max(w[1],w[3])+.3),1)
        key=(k,dm(yy))
        if runs and runs[-1][0]==key: runs[-1][2]=(s+1)/m_*l
        else: runs.append([key,s/m_*l,(s+1)/m_*l])
    for (k,yy),s,e in runs:
        if k is not None: out[i].append((a+d*s,a+d*e,yy,k))
for i in todo:
    u,ox,oz,_=U[i]; c=[]; last=None
    for a,e,yy,k in out[i]:
        p=(dm(a[0]-ox),dm(a[1]-oz)); q=(dm(e[0]-ox),dm(e[1]-oz))
        if p==q: continue
        if p!=last: c+=([9999] if c else [])+list(p)
        c+=[q[0]-p[0],q[1]-p[1],yy,k]; last=q
    u[7]=c; u[4]=dm(new[i])
print(len(todo),'volumes measured again')
if '--dry' not in sys.argv:
    squares.save()

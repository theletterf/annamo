"""Takes out buildings and walls that stand twice, in the shipped tiles.

CITY=<city> python tools/passes/twins.py [--write]     then tools/passes/restand.py, this again, and tools/world/skyline.py with a file of the tiles it names

A complex that reaches over the edge of a tile can end up in both tiles, each time as a house of its own with its own windows.
The two copies stand in exactly the same place, so the graphics card shows now one, now the other: walls and windows flicker.
Here a volume goes if at least nine tenths of it is covered by volumes of other tiles that stand on the same ground. Of two
copies, the one that belongs to a landmark stays, then the one of the house with a name, then the one of the larger house.
A volume of the same tile goes if it is hidden in others that are at least as tall.

Then the walls: where two walls that face the same way still lie within a hand's breadth of each other, the lower one gives way.
restand.py measures walls anew and may bring some of these back, so this comes last. Running it twice changes nothing.
"""
import collections,glob,json,os,re,sys
from pathlib import Path
import numpy as np,shapely
from finished import Squares,rewrite
from volumes import take_out
from repo import world
from tiles import area,origin,walls as along
from shapely.strtree import STRtree

W=Path(world()); COVERED,GROUND=.9,3
squares=Squares(W); at=squares.tiles
U=[(k,n,u) for k,t in at.items() for n,u in enumerate(t.get('units',[]))]; P=np.array([area(u[6],origin(k)) for k,_,u in U],object); size_of=shapely.area(P)
places,uses,ages=(json.loads((W/f'{n}.json').read_text()) for n in('places','uses','ages'))
CITY=Path('cities')/(os.environ.get('CITY') or 'barcelona')   # houses that its drawings and halls name stay
DRAWN={int(n) for f in [*glob.glob('src/landmarks/*.js'),*glob.glob(f'{CITY}/halls.js'),*glob.glob(f'{CITY}/drawings/*.js')] for n in re.findall(r'\b\d{5,8}\b',Path(f).read_text())}
NAMED={(k,h[0]) for k,v in places.items() for h in v[0]+v[2]}
size=collections.Counter()
for (k,_,u),a in zip(U,size_of): size[k,u[2]]+=a
rank=[(u[2] in DRAWN,(k,u[2]) in NAMED,size[k,u[2]],k) for k,_,u in U]

top=np.array([(u[4]+u[0])/10 for *_,u in U])
a,b=STRtree(P).query(P,predicate='intersects'); tile=np.array([k for k,*_ in U]); base=np.array([u[4]/10 for *_,u in U])
m=(a!=b)&(abs(base[a]-base[b])<GROUND); over=collections.defaultdict(list)
for i,j in zip(a[m].tolist(),b[m].tolist()):
    if tile[i]!=tile[j]:
        if rank[j]>rank[i]: over[i].append(j)
    elif not rank[i][0] and (top[j],size_of[j],j)>(top[i],size_of[i],i): over[i].append(j)
gone=set()
for i in sorted(over,key=lambda i:(rank[i],top[i],size_of[i],i)):
    if size_of[i] and shapely.area(shapely.intersection(P[i],shapely.union_all([P[j] for j in over[i] if j not in gone])))>=COVERED*size_of[i]: gone.add(i)

drop=collections.defaultdict(set)
for i in gone: drop[U[i][0]].add(U[i][1])
lost=0
for k,out in drop.items():
    n=take_out(k,at[k],out,places,uses,ages)[1]; lost+=n; have={u[2] for u in at[k]['units']}
    if k in places:
        for n in(0,2): places[k][n]=[h for h in places[k][n] if h[0] in have]
print(len(gone),'of',len(U),'volumes stood twice,',round(sum(size_of[i] for i in gone)),'m2;',lost,'whole houses')

# ---- walls: [volume, start, end, foot, kind], in decimetres of the whole city
walls=[]; keep=[i for i in range(len(U)) if i not in gone]
for i in keep:
    k,_,u=U[i]; ox,oz=origin(k)*10; ox,oz=int(ox),int(oz)
    for x,z,dx,dz,lo,kind in along(u[7]): walls.append((i,x+ox,z+oz,x+dx+ox,z+dz+oz,lo,kind))
E=np.array([w[1:5] for w in walls],float); V=E[:,2:]-E[:,:2]; L=np.hypot(*V.T); V/=np.maximum(L,.01)[:,None]; own=np.array([w[0] for w in walls]); foot=base[own]*10+np.array([w[5] for w in walls]); head=top[own]*10
a,b=STRtree(shapely.linestrings(E.reshape(-1,2,2))).query(shapely.linestrings(E.reshape(-1,2,2)),predicate='dwithin',distance=1.1)
m=(own[a]!=own[b])&(L[a]>5)&(L[b]>5)&((V[a]*V[b]).sum(1)>.9995); a,b=a[m],b[m]
off=lambda p:abs((p-E[a,:2])[:,0]*V[a,1]-(p-E[a,:2])[:,1]*V[a,0]); along=lambda p:((p-E[a,:2])*V[a]).sum(1)
m=(off(E[b,:2])<=1.1)&(off(E[b,2:])<=1.1)&(np.minimum(head[a],head[b])-np.maximum(foot[a],foot[b])>3)
s0,s1=np.maximum(0,along(E[b,:2])),np.minimum(L[a],along(E[b,2:])); m&=s1-s0>5
def span(w,v):
    """The stretch of wall w that lies along wall v."""
    p=((E[v].reshape(2,2)-E[w,:2])*V[w]).sum(1); return max(0,p.min()),min(L[w],p.max())
cut=collections.defaultdict(list)
for w,v,s,e in zip(a[m].tolist(),b[m].tolist(),s0[m].tolist(),s1[m].tolist()):
    i,j=own[w],own[v]
    if (head[w],size_of[i],i)>=(head[v],size_of[j],j): continue
    if foot[v]<=foot[w]+3:
        if not rank[i][0]: cut[w].append((s,e,None))
    elif not rank[j][0]: cut[v].append((*span(v,w),round(head[w]-base[j]*10))) # it stands on higher ground: it begins where the other ends
torn=collections.defaultdict(set)
for w in cut: torn[own[w]].add(w)
of=collections.defaultdict(list)
for w,(i,*_) in enumerate(walls):
    if i in torn: of[i].append(w)
for i,L_ in of.items():
    k,_,u=U[i]; ox,oz=(int(v)*400*10 for v in k.split('_')); c=[]; last=None
    for w in L_:
        _,x0,z0,x1,z1,lo,kind=walls[w]; left=[]; s=0
        for p,q,up in sorted(cut.get(w,[]),key=lambda c:c[:2])+[(L[w],L[w],None)]:
            if p-s>5 or w not in cut: left.append((s,p,lo))
            if up is not None and q-max(s,p)>5: left.append((max(s,p),q,max(lo,up)))
            s=max(s,q)
        for s,e,lo in left:
            p=(round(x0+V[w,0]*s),round(z0+V[w,1]*s)) if s else (x0,z0); q=(round(x0+V[w,0]*e),round(z0+V[w,1]*e)) if e<L[w] else (x1,z1)
            if p==q: continue
            if p!=last: c+=([9999] if c else [])+[p[0]-ox,p[1]-oz]
            c+=[q[0]-p[0],q[1]-p[1],lo,kind]; last=q
    u[7]=c
print(len(cut),'of',len(walls),'walls gave way to one in the same place')
print(*sorted(drop),sep='\n')
if '--write' in sys.argv:
    squares.save(drop.keys()|{U[i][0] for i in torn})
    for n,d in(('places',places),('uses',uses),('ages',ages)): rewrite(W/f'{n}.json',d)

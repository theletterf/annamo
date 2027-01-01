"""Takes walls off the roads that leave the ground. Usage: CITY=<city> python tools/passes/open_bridges.py [--write]
tools/world/rondas leaves two kinds of wall where cars go. Where the map did not say how long a bridge is, its ends became embankments: the
side of the bridge came down to the road beneath and stood across it. Wherever a road goes on beneath, on both sides of such an edge, the edge
becomes the side of a bridge again, and the surface over the road gets an underside. And where a road is cut at the border between two tiles,
now and then the cut got a wall, though the road goes on in the next tile; those go. May be run again. tests/rondas.test.mjs guards it."""
import math,os,sys
from finished import Squares
from repo import world

ROOM=3.5      # metres between two roads, one above the other
SIDE=125      # how far the side of a bridge hangs down, in centimetres
STEP=60       # how far beside an edge to look, in centimetres
TILE=40000
CELL=1600

def grid(road):
    """The triangles of a tile by cells: (corners, which surface)."""
    v,g=road['v'],{}
    for kind,l in road['s'].items():
        for i in range(0,len(l),3):
            T=[v[a*3:a*3+3] for a in l[i:i+3]]; X,Z=[p[0] for p in T],[p[1] for p in T]
            for a in range(min(X)//CELL,max(X)//CELL+1):
                for b in range(min(Z)//CELL,max(Z)//CELL+1): g.setdefault((a,b),[]).append(T)
    return g

def heights(g,x,z):
    """Every road at a point, in centimetres."""
    out=[]
    for A,B,C in g.get((int(x//CELL),int(z//CELL)),[]):
        ux,uz,wx,wz=B[0]-A[0],B[1]-A[1],C[0]-A[0],C[1]-A[1]; d=ux*wz-uz*wx
        if not d: continue
        s=((x-A[0])*wz-(z-A[1])*wx)/d; t=(ux*(z-A[1])-uz*(x-A[0]))/d
        if s>=-.004 and t>=-.004 and s+t<=1.004: out.append(A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]))
    return out

def below(g,x,z,y): return any(h<y-ROOM*100 for h in heights(g,x,z))

def spans(g,w):
    """Does a road run through beneath this edge?"""
    kind,x0,z0,x1,z1,_,_,h0,h1=w; l=math.hypot(x1-x0,z1-z0)
    if kind not in (2,10) or l<1: return False
    x,z,nx,nz=(x0+x1)/2,(z0+z1)/2,(z1-z0)/l*STEP,-(x1-x0)/l*STEP
    return all(below(g,x+s*nx,z+s*nz,(h0+h1)/2) for s in (1,-1))

def undersides(road,g):
    """Moves the triangles over another road to the surfaces that have an underside."""
    v,s=road['v'],road['s']; keep,lid=[],[]
    for i in range(0,len(s.get('o',[])),3):
        t=s['o'][i:i+3]; P=[v[a*3:a*3+3] for a in t]; x,z,y=(sum(p[k] for p in P)/3 for k in range(3))
        (lid if below(g,x,z,y) else keep).extend(t)
    if lid: s['o']=keep; s['b']=s.get('b',[])+lid
    return len(lid)//3

def beyond(grids,key,w):
    """Does the road go on behind this edge, in the next tile and at the same height?"""
    kind,x0,z0,x1,z1,l0,l1,h0,h1=w; l=math.hypot(x1-x0,z1-z0)
    if kind not in (0,1,2,3) or l<1 or not (x0==x1 and x0%TILE==0 or z0==z1 and z0%TILE==0): return False
    x,z=(x0+x1)/2+(z1-z0)/l*20,(z0+z1)/2-(x1-x0)/l*20; y=(l0+l1)/2+35 if kind in (0,3) else (h0+h1)/2   # those two stand on the road, the others hang from it
    i,j=map(int,key.split('_')); g=grids.get(f'{int(i+x//TILE)}_{int(j+z//TILE)}',{})
    return any(abs(h-y)<90 for h in heights(g,x%TILE,z%TILE))

def unwall(grids,key,road):
    w=road.get('w',[]); keep=[e for e in w if not beyond(grids,key,e)]; n=len(w)-len(keep)
    if n: road['w']=keep
    return n

def mend(road,g):
    """How many edges and triangles of a tile were opened."""
    n=0
    for w in road.get('w',[]):
        if min(w[7]-w[5],w[8]-w[6])>SIDE and spans(g,w): w[5],w[6]=w[7]-SIDE,w[8]-SIDE; n+=1
    return n,undersides(road,g)

def main(write):
    squares=Squares(os.path.join(world(),'')); roads={k:t['road'] for k,t in squares.tiles.items() if 'road' in t}; grids={k:grid(r) for k,r in roads.items()}
    done={k:(unwall(grids,k,r),*mend(r,grids[k])) for k,r in roads.items()}; touched=[k for k,n in done.items() if any(n)]
    print(*(f'{sum(n)} {what},' for n,what in zip(zip(*done.values()),('walls between tiles gone','edges opened','triangles with an underside'))),'in',len(touched),'tiles')
    if write: squares.save(touched)
if __name__=='__main__': main('--write' in sys.argv)

"""Levels the streets on the hills: the ground grid (public/world/heights.json) is bent until a street no longer leans sideways and
climbs without bumps. Everything in the game lies on that grid, so streets, pavements, kerbs and paint follow by themselves.

usage: python tools/passes/level_roads.py [--write]     without --write it only says what it would do

The municipal spot heights give the slope of the hill, not the cut and fill a road is built on. Each node of the 16 m grid may therefore
move, up to what these pull at: both sides of a street at one height, an even climb along it, small changes and no new bumps.
Left as they are: the sea and the shore, ponds, the Rondas with their decks, the flat city, where there is nothing to level, and
the places listed in cities/<city>/level.json, whose drawings stand at heights of their own ([x, z, radius] in metres).
The houses then go up or down with their ground (tools/passes/restand.py --since). If the tiles conflict in a merge, take the other
version of them and run: python tools/passes/restand.py --since <heights.json from before the levelling>, then tools/passes/twins.py --write.
Each of these two shifts the houses once: never run restand.py --since twice over the same tiles.
The grid is marked once levelled and is not levelled twice. tools/passes/measure_roads.py says how far the streets lean."""
from repo import ROOT
import json,os,subprocess,sys,tempfile
from pathlib import Path
import numpy as np
from scipy import sparse
from scipy.sparse.linalg import spsolve
from finished import each
from measure_roads import Grid,streets,report
from tiles import origin,run

CROSS,ALONG,KEEP,SMOOTH=1.0,2.0,.25,.6   # how hard each wish pulls
LIMIT=3.5                                # no node moves further than this, in metres
STEP=16

def frozen(G,world):
    """Nodes that stay where they are."""
    f=G.h<2.5                                                        # sea, beaches, quays
    def near(x,z,r):
        for i in range(int((x-r)//STEP),int((x+r)//STEP)+2):
            for j in range(int((z-r)//STEP),int((z+r)//STEP)+2):
                a,b=i-G.x0,j-G.z0
                if 0<=b<f.shape[0] and 0<=a<f.shape[1]: f[b,a]=True
    for key,t in each(world):
        o=origin(key)
        def pts(r): return run(r,o)
        for e in t.get('edges',[]):
            if len(e)>8 and e[8]:                                    # a deck carries its own heights
                for p,q in zip(pts(e[5])[:-1],pts(e[5])[1:]):
                    for s in np.linspace(0,1,int(np.linalg.norm(q-p)//8)+2): near(*(p+(q-p)*s),24)
        for rings,_ in t.get('pond',[]):
            for p in pts(rings[0]): near(*p,8)
    sea=json.loads((world/'seafront.json').read_text())
    for p in sea['ring']and np.array(sea['ring']).reshape(-1,2): near(*p,32)
    kept=Path(ROOT)/'cities'/(os.environ.get('CITY') or 'barcelona')/'level.json'
    for x,z,r in json.loads(kept.read_text())['keep'] if kept.exists() else (): near(x,z,r)
    return f

def solve(G,world):
    h0=G.h.copy(); nz,nx=h0.shape; N=nx*nz
    fixed=frozen(G,world).ravel()
    S=streets(world); x,z,ux,uz,half=S[:,:5].T
    half=half+1.5                                                     # the pavements belong to the street's level
    rows=[]; rhs=[]
    def wish(points,weight):
        """One line of wishes: the sum of coefficient times height at these places shall be nothing."""
        cols=[]; vals=[]
        for c,px,pz in points:
            for k,v in G.weights(px,pz): cols.append(k); vals.append(v*c*weight)
        n=len(points[0][1]); A=sparse.csr_matrix((np.concatenate(vals),(np.tile(np.arange(n),len(cols)),np.concatenate(cols))),shape=(n,N))
        rows.append(A); rhs.append(-A@h0.ravel())
    # only where the ground is not flat already
    tilt=np.abs(G(x-uz*half,z+ux*half)-G(x+uz*half,z-ux*half))/(2*half)
    grade=np.abs(G(x+ux*8,z+uz*8)-G(x-ux*8,z-uz*8))/16
    m=tilt+grade>.04
    x,z,ux,uz,half=(a[m] for a in (x,z,ux,uz,half))
    wish([(1,x-uz*half,z+ux*half),(-1,x+uz*half,z-ux*half)],CROSS)
    wish([(1,x-uz*half/2,z+ux*half/2),(-1,x+uz*half/2,z-ux*half/2)],CROSS)
    wish([(1,x-ux*10,z-uz*10),(-2,x,z),(1,x+ux*10,z+uz*10)],ALONG)
    A=sparse.vstack(rows).tocsr(); b=np.concatenate(rhs)
    # the changes themselves: small, and even between neighbours
    I=sparse.identity(N,format='csr')
    def diff(n): return sparse.diags([-np.ones(n-1),np.ones(n-1)],[0,1],shape=(n-1,n))
    Dx=sparse.kron(sparse.identity(nz),diff(nx)); Dz=sparse.kron(diff(nz),sparse.identity(nx))
    free=np.flatnonzero(~fixed)
    M=sparse.vstack([A,I*KEEP,Dx*SMOOTH,Dz*SMOOTH]).tocsc()[:,free]
    t=np.concatenate([b,np.zeros(N+Dx.shape[0]+Dz.shape[0])])
    d=np.zeros(N); d[free]=spsolve((M.T@M).tocsc(),M.T@t)
    d=np.clip(d,-LIMIT,LIMIT); d[np.abs(d)<.15]=0
    return np.round(h0+d.reshape(nz,nx),1)

def write(path,data,h):
    v=np.round(h*10).astype(int); e=np.diff(v,axis=1,prepend=0); e[1:,0]=np.diff(v[:,0])
    data['d']=e.ravel().tolist(); data['levelled']=1
    path.write_text(json.dumps(data,separators=(',',':')))

if __name__=='__main__':
    world=Path(ROOT)/'public'/'world'
    path=world/'heights.json'; data=json.loads(path.read_text())
    if data.get('levelled'): sys.exit('heights.json is levelled already')
    G=Grid(world)
    print('before'); report(G,world)
    new=solve(G,world); d=np.abs(new-G.h)
    print('nodes moved',int((d>0).sum()),'by more than 1 m',int((d>1).sum()),'2 m',int((d>2).sum()),'most',round(float(d.max()),1))
    G.h=new
    print('after'); report(G,world)
    if '--write' in sys.argv:
        with tempfile.NamedTemporaryFile('w',suffix='.json') as old:
            old.write(path.read_text()); old.flush()
            write(path,data,new)
            subprocess.run([sys.executable,'tools/passes/restand.py','--since',old.name],cwd=world.parent.parent,check=True)

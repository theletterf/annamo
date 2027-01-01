# lays a point cloud on the street walls of the map: what fit2.py, fit3.py and bend.py share
from cloud import *
from multiprocessing import Pool
from scipy.spatial import cKDTree
import time
F,S=fronts(); PP={(p['sequence'],p['captured_at']):p for p in panos()}; SEG=[(f['p'],f['q']) for f in F]; NB=12
import glob
# footprints, to know where nobody walks
def foot():
    out=[]
    for f in SQ:
        for key,t in json.load(open(f'{walls.R}/public/world/{f}.json')).items():
            o=np.array([int(v)*400 for v in key.split('_')],float)
            for u in t.get('units',[]): 
                if u[0]>35: out.append(np.cumsum(np.array(u[6][0],float).reshape(-1,2),0)/10+o)
    return out
FT=foot(); FB=np.array([[*r.min(0),*r.max(0)] for r in FT])
def rasters(lo,hi,s):
    sh=(int((hi[1]-lo[1])*s)+1,int((hi[0]-lo[0])*s)+1); L=[np.full(sh,255,np.uint8) for _ in range(NB)]
    for a,b in SEG:
        if max(a[0],b[0])<lo[0] or min(a[0],b[0])>hi[0] or max(a[1],b[1])<lo[1] or min(a[1],b[1])>hi[1]: continue
        th=math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))%180
        for n in range(NB):
            if abs((th-n*180/NB+90)%180-90)<=17: cv2.line(L[n],tuple(int(v) for v in (a-lo)*s),tuple(int(v) for v in (b-lo)*s),0,1)
    ins=np.zeros(sh,np.uint8)
    for i in np.flatnonzero((FB[:,2]>lo[0])&(FB[:,0]<hi[0])&(FB[:,3]>lo[1])&(FB[:,1]<hi[1])): cv2.fillPoly(ins,[((FT[i]-lo)*s).astype(np.int32)],1)
    return np.stack([np.minimum(cv2.distanceTransform(q,cv2.DIST_L2,5)/s,9) for q in L]).astype(np.float32),np.minimum(cv2.distanceTransform(ins,cv2.DIST_L2,3)/s,3)
def pts(X,O):
    t=cKDTree(O[:,:2]); d,j=t.query(X[:,:2]); h=X[:,2]-O[j,2]; m=(h>.6)&(h<14)&(d<34); p=X[m][:,:2]
    p=p[np.unique(np.round(p/.25).astype(int),axis=0,return_index=True)[1]]
    if len(p)<80: return None
    T=cKDTree(p); th=np.zeros(len(p)); w=np.zeros(len(p))
    for i,nb in enumerate(T.query_ball_point(p,1.6)):
        if len(nb)<6: continue
        q=p[nb]-p[nb].mean(0); a,b,c=(q[:,0]**2).sum(),(q[:,1]**2).sum(),(q[:,0]*q[:,1]).sum(); D_=math.hypot(a-b,2*c); lin=D_/(a+b+1e-9); th[i]=.5*math.atan2(2*c,a-b); w[i]=max(0,lin-.55)/.45*min(1,len(nb)/14)
    k=w>.12; return p[k],w[k],th[k]
def fit(a):
    """The pose of a cloud on the walls. a: the cloud, or the cloud and where some of its shots should be, as chain() in fit3.py gives them; it may then lie farther off."""
    k,anch=a if isinstance(a,tuple) else (a,[])
    ids,R,O,X,_=cluster(k); r=pts(X,O)
    if r is None or len(r[0])<60: return k,None
    p,w,th=r; c=O[:,:2].mean(0); lo=np.minimum(p.min(0),O[:,:2].min(0))-50; hi=np.maximum(p.max(0),O[:,:2].max(0))+50; s=4; DT,IN=rasters(lo,hi,s); p=p-c; Oc=O[:,:2]-c; g0=np.random.default_rng(0); sub=g0.choice(len(p),min(1100,len(p)),replace=False,p=w/w.sum()); P0=p[sub]; T0=th[sub]
    AN=[(O[n,:2]-c,np.array(q)-lo,slack) for n,q,slack in anch]
    def look(a,g,T,sig,n=1):
        P=P0[::n]; cs,sn=math.cos(a)*g,math.sin(a)*g; rot=lambda P:np.stack([P[:,0]*cs-P[:,1]*sn,P[:,0]*sn+P[:,1]*cs],1)+c-lo; b=np.round(((T0[::n]+a)%math.pi)/(math.pi/NB)).astype(int)%NB
        U=((rot(P)[None]+T[:,None])*s).astype(int); v=DT[b[None],np.clip(U[...,1],0,DT.shape[1]-1),np.clip(U[...,0],0,DT.shape[2]-1)]; V=((rot(Oc)[None]+T[:,None])*s).astype(int); q=IN[np.clip(V[...,1],0,IN.shape[0]-1),np.clip(V[...,0],0,IN.shape[1]-1)]
        pen=0
        for o_,q_,sl in AN: e=rot(o_[None])[0]+T-q_; pen=pen+np.minimum(np.maximum(np.hypot(*e.T)-sl,0)*.06,1.2)
        return -pen+np.exp(-(v/sig)**2).mean(1)-.9*np.minimum(q,2).mean(1)-(.001 if AN else .004)*np.hypot(*T.T)-.35*abs(math.log(g))-.25*abs(a)
    W_=30 if AN else 20; gx=np.stack(np.meshgrid(np.arange(-W_,W_+.1,1.),np.arange(-W_,W_+.1,1.)),-1).reshape(-1,2); gx=gx[np.hypot(*gx.T)<W_+1]; C1=[]
    for a in np.radians(np.arange(-9,9.1,1.5)):
        for g in((.72,.78) if AN else ())+(.84,.88,.92,.96,1.,1.04,1.09,1.15)+((1.22,) if AN else ()): v=look(a,g,gx,1.2,3); i=np.argsort(-v)[:2]; C1+=[(v[z],a,g,*gx[z]) for z in i]
    C1.sort(reverse=True); fine=[]
    for v,a,g,x,z in C1[:26]:
        st=[math.radians(.8),.025,.5]; b=(look(a,g,np.array([[x,z]]),.6)[0],a,g,x,z)
        for it in range(7):
            T=np.stack(np.meshgrid(*[np.arange(-2,3)*st[2]]*2),-1).reshape(-1,2)
            _,A0,G0,x0,z0=b
            for da in(-1,0,1):
                for dg in(-1,0,1): A,Gg=A0+da*st[0],G0*(1+dg*st[1]); v2=look(A,Gg,T+[x0,z0],.6); z2=v2.argmax(); b=max(b,(v2[z2],A,Gg,T[z2][0]+x0,T[z2][1]+z0))
            st=[q*.62 for q in st]
        fine.append(b)
    fine.sort(reverse=True); b=fine[0]; alt=next((f for f in fine if math.hypot(f[3]-b[3],f[4]-b[4])>2 or abs(f[1]-b[1])>.04),None)
    return k,dict(score=float(b[0]),alt=float(alt[0]) if alt else -1,a=float(b[1]),g=float(b[2]),t=[float(b[3]),float(b[4])],c=c.tolist(),n=len(ids),m=int(len(p)),u=next((PP[i]['u'] for i in ids if i in PP),'?'))
def place(f,X): cs,sn=math.cos(f['a'])*f['g'],math.sin(f['a'])*f['g']; q=X[:,:2]-f['c']; return np.stack([q[:,0]*cs-q[:,1]*sn,q[:,0]*sn+q[:,1]*cs],1)+f['c']+np.array(f['t'])

# stage A: which roads are expressway or tunnel, the ground without their cuttings, and a height for every few metres of each
from paths import *
import sys,json,glob,collections,time,numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon
from shapely.strtree import STRtree
from shapely.ops import unary_union
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,distance_transform_edt
import scipy.sparse as sp, scipy.sparse.linalg as sl
import frame as G
S=WORK; R=BEFORE; t0=time.time()
W=json.load(open(S+'ways.json'))
for w in W: w['g']=LineString(w['p']) if len(w['p'])>1 else None
W=[w for w in W if w['g'] is not None and w['g'].length>.3]
BIG=('motorway','trunk','motorway_link','trunk_link')
T_={tuple(map(int,k.split('_'))) for f in glob.glob(R+'[-0-9]*_*.json') for k in json.load(open(f))}
def inside_(p,m=90): return any((int((x+a)//400),int((z+b)//400)) in T_ for x,z in p for a in(-m,m) for b in(-m,m))
W=[w for w in W if inside_(w['p'])]
import os
KNOWN=json.load(open(S+'known.json')) if os.path.exists(S+'known.json') else None   # ways_map.py: the city's map says how high each level lies
FLAT=set(json.load(open(S+'flat.json'))) if KNOWN and os.path.exists(S+'flat.json') else set()   # what the first round found to lie on the ground all the same (see the end)
for w in W:
    if w['id'] in FLAT: [w.pop(k,0) for k in('own','over','high','room')]; w['t'].pop('bridge',0); w['t'].pop('tunnel',0); w['t']['layer']='0'; w['t']['highway']=w['t']['highway'].replace('motorway','primary').replace('trunk','primary')
LASER=KNOWN is not None or os.path.exists(S+'ground_stays')   # ways_overture.py
OVER={28822311, 29379316, 37457945, 82321817, 96807516, 96807534, 96807540, 114729916, 463852822, 464736746, 1021882216}   # bridges of ordinary streets over a road that is not sunk: they need a surface of their own
def under(t): return t.get('tunnel') in('yes','covered') 
def num(v,d):
    try: return float(str(v).split(';')[0].replace(',','.'))
    except ValueError: return d
lay=lambda t:num(t.get('layer','0') or 0,0)
def city(t): return t['highway'] in('trunk','motorway') and num(t.get('maxspeed'),80)<=50 and not under(t) and not t.get('bridge') and lay(t)==0 and t.get('motorroad')!='yes'
CARS=BIG+('primary','secondary','tertiary','residential','unclassified','primary_link','secondary_link','tertiary_link','living_street','busway')
main=[]; 
for w in W:
    t=w['t']; h=t['highway']
    if h not in CARS or t.get('tunnel')=='building_passage': continue
    if h in BIG and not city(t): w['k']='way'; main.append(w)
    elif under(t) and h!='living_street': w['k']='way'; main.append(w)
    elif w['id'] in OVER or w.get('over'): w['k']='way'; w['over']=True; main.append(w)
    elif lay(t)<0 and w['g'].length>25: w['k']='way'; main.append(w)
# short pieces of ordinary tunnel that are only a street under a house or a square stay as they are, unless they join something longer
at=collections.defaultdict(list)
for w in W:
    if w['t']['highway'] in CARS: at[w['n'][0]].append(w); at[w['n'][-1]].append(w)
def group(w,seen):
    st=[w]; seen.add(w['id'])
    while st:
        a=st.pop()
        for n in(a['n'][0],a['n'][-1]):
            for b in at[n]:
                if b.get('k')=='way' and b['id'] not in seen: seen.add(b['id']); st.append(b); yield b
done=set(); drop=set()
for w in main:
    if w['id'] in done: continue
    g=[w,*group(w,done)]
    if not any(x['t']['highway'] in BIG or x.get('over') or x.get('own') for x in g) and (sum(x['g'].length for x in g)<55 or all(x['t']['highway'] in ('residential','unclassified') for x in g)): drop|={x['id'] for x in g}; [x.pop('k') for x in g]
main=[w for w in main if w['id'] not in drop]
# the streets that lead down to a tunnel's mouth
reach={}
for w in main:
    if w['t']['highway'] in BIG and not under(w['t']) and not (LASER and 'link' in w['t']['highway'] and lay(w['t'])<0): continue   # where a sunk slip road ends the street is still on its way up
    for n in(w['n'][0],w['n'][-1]): reach[n]=0
q=sorted(reach)
while q:
    n=q.pop(0)
    for b in at[n]:
        if b.get('k') or b['t'].get('bridge') : continue
        o=b['n'][-1] if b['n'][0]==n else b['n'][0]; d=reach[n]+b['g'].length
        if reach[n]<110: b['k']='lead'; b['lead']=min(b.get('lead',1e9),d); 
        if d<110 and d<reach.get(o,1e9): reach[o]=d; q.append(o)
lead=[w for w in W if w.get('k')=='lead']; X=main+lead
def lanes(t):
    n=num(t.get('lanes'),0)
    if not n: n={'motorway':3,'trunk':3}.get(t['highway'],1 if 'link' in t['highway'] or t.get('oneway')=='yes' else 2)
    return int(max(1,n))
for w in X:
    t=w['t']; n=lanes(t); fast=t['highway'] in('motorway','trunk'); link='link' in t['highway']
    w['lanes']=n; lw=3.5 if fast else 3.4 if link else 3.2; w['lw']=lw; w['one']=t.get('oneway') in('yes','-1','1') or t['highway'] in('motorway','trunk') and t.get('oneway')!='no' or link and t.get('oneway')!='no'
    if t.get('oneway')=='-1': w['n'].reverse(); w['p'].reverse(); w['g']=LineString(w['p'])
    l,r=(.9,1.6) if fast else (.7,1.3) if link and n==1 else (.6,.8) if link else (.4,.4); 
    if not w['one']: l=r=.8
    w['sl'],w['sr']=l,r; w['hw']=n*lw/2+(l+r)/2
if LASER:   # the map lets the street along a cutting overlap the roads down in it: it moves over until it lies beside the wall, or beside a slip road until the two come together
    cuts=[w for w in X if w['k']=='way' and lay(w['t'])<0 and not under(w['t'])]; CT=STRtree([w['g'] for w in cuts]); by={}; ends=collections.defaultdict(set); [ends[n].add(w['id']) for w in X for n in w['n']]
    for w in lead:
        if lay(w['t'])<0 or w['t'].get('bridge') not in(None,'no') or not len(CT.query(w['g'].buffer(20),predicate='intersects')): continue
        n_,p_=[w['n'][0]],[w['p'][0]]
        for i,(a,b) in enumerate(zip(w['p'],w['p'][1:])):   # a corner every six metres
            a,b=np.array(a,float),np.array(b,float); c=max(1,int(np.ceil(np.hypot(*(b-a))/6))); p_+=[(a+(b-a)*k/c).tolist() for k in range(1,c)]+[b.tolist()]; n_+=[('by',w['id'],i,k) for k in range(1,c)]+[w['n'][i+1]]
        w['n'],w['p']=n_,p_; p=np.array(p_)
        for i,n in enumerate(n_):
            u=p[min(i+1,len(p)-1)]-p[max(i-1,0)]; u/=np.hypot(*u)+1e-9; z=p[i].copy(); away=None
            for c in sorted(CT.query(Point(z).buffer(20),predicate='intersects'),key=lambda c:-cuts[c]['hw']):
                c=cuts[c]; m=c['g'].project(Point(z)); L_=c['g'].length
                k=min(L_-1,max(1,m)); e,f,o=(np.array(c['g'].interpolate(k+t).coords[0]) for t in(-1,1,0)); v=(f-e)/2; past=max(0,abs(float((z-o)@v))-1)   # it begins to move a little before the mouth
                if past>16: continue
                r=np.array([-v[1],v[0]]); d=float((z-o)@r); go=w['hw']+c['hw']+.3-abs(d); fade=min(1,(16-past)/8)
                for q,far in((c['n'][0],m),(c['n'][-1],L_-m)):
                    if q in(n_[0],n_[-1]): fade=min(fade,max(0,(far-25)/35))
                if abs(u@v)<.95: continue
                if away is None: away=r*np.sign(d)   # outside the widest of them, and so outside the others
                go=max(0,go+abs(d)-d*np.sign(away@r)) if go>0 or d*np.sign(away@r)<0 else 0; z=z+away*go*fade
            if np.hypot(*(z-p[i]))>np.hypot(*by.get(n,(0,0))): by[n]=z-p[i]
    for w in X:
        if by.keys()&set(w['n']): w['p']=[(np.array(q,float)+by.get(n,0)).tolist() for n,q in zip(w['n'],w['p'])]; w['g']=LineString(w['p'])
    print('moved off a cutting',len(by),'corners, most',round(max((np.hypot(*v) for v in by.values()),default=0),1))
print('ways',len(main),len(lead),round(sum(w['g'].length for w in main)),round(sum(w['g'].length for w in lead)),round(time.time()-t0,1))
# spot heights
P=[]
for f in glob.glob(S+'mtm/*.json'):
    for e,n,t in json.load(open(f))['level']:
        try: v=float(t.replace(',','.'))
        except ValueError: continue
        if -8<v<530: P.append((e,n,v))
if KNOWN: P=np.unique(np.array(KNOWN['spots']),axis=0); xy=P[:,:2]; v=P[:,2]
else: P=np.unique(np.array(P),axis=0); xy=G.loc(P[:,:2]); v=P[:,2]
SP=shapely.points(xy)
foot=[w['g'].buffer(w['hw']+.6,cap_style=2) for w in X]; inn=[w['g'].buffer(max(1,w['hw']-.7),cap_style=2) for w in X]
top=lambda w:-9 if under(w['t']) else (5+lay(w['t']) if w['t'].get('bridge') else lay(w['t']))
FT=STRtree(foot); IT=STRtree(inn)
OB=[w for w in W if w['t'].get('bridge') not in(None,'no') and w.get('k')!='way']   # ordinary streets and footways on bridges
obuf=[w['g'].buffer({'footway':2.4,'path':2.4,'cycleway':2.4,'steps':2}.get(w['t']['highway'],num(w['t'].get('lanes'),2)*1.7+2.5),cap_style=2) for w in OB]; OT=STRtree(obuf)
onb=np.zeros(len(xy),bool); a,b=OT.query(SP,predicate='within'); onb[a]=True
owner=np.full(len(xy),-1); best=np.full(len(xy),-99.)
a,b=FT.query(SP,predicate='within'); 
for i,j in zip(a,b):
    if X[j]['k']=='lead': continue
    k=top(X[j]); 
    if k>best[i] and k>-9: best[i]=k; owner[i]=j
inside=owner>=0
if KNOWN:   # those spots all lie on the ground, but a ramp is none, nor is the wall beside it: they count only where they agree with what lies around
    ramp=[w['g'].buffer(w['hw']+3,cap_style=2) for w in X if w['k']=='lead' or not under(w['t'])]; inside=np.zeros(len(xy),bool); inside[np.unique(STRtree(ramp).query(SP,predicate='within')[0])]=True; best[:]=0
# ground without the expressways, then with those of their heights that agree with it
L=json.loads(open(R+'heights.json').read()); nx,nz,x0,z0=L['nx'],L['nz'],L['x0'],L['z0']; D=np.array(L['d'][:nx*nz],float).reshape(nz,nx); D[:,0]=np.cumsum(D[:,0]); OLD=np.cumsum(D,1)/10
free=~inside&~onb
ix=xy[free]; iv=v[free]
for k in range(2):
    d,i=cKDTree(ix).query(ix,k=13); m=np.median(iv[i],1); r=np.median(np.abs(iv[i]-m[:,None]),1); ok=np.abs(iv-m)<np.maximum(2.2,4*r); ix,iv=ix[ok],iv[ok]
f0=LinearNDInterpolator(ix,iv); d=v-f0(xy); again=inside&(np.abs(d)<1.3)&(best<1); ix=np.r_[ix,xy[again]]; iv=np.r_[iv,v[again]]
XX,ZZ=np.meshgrid((np.arange(nx)+x0)*16,(np.arange(nz)+z0)*16); near=np.full(XX.shape,1e9)
print("grid",round(time.time()-t0,1));FU=[f for f,w in zip(foot,X)]; PT=shapely.points(XX,ZZ); near=np.full(PT.size,1e9); wf=STRtree([f for f,w in zip(foot,X) if w['k']=='way']); (qi,_),qd=wf.query_nearest(PT.ravel(),max_distance=140,return_distance=True,all_matches=False); near[qi]=qd; near=near.reshape(XX.shape)
m=near<130; N=np.full(XX.shape,np.nan); N[m]=LinearNDInterpolator(ix,iv)(XX[m],ZZ[m]); dn=np.full(XX.shape,1e9); dn[m]=cKDTree(ix).query(np.stack([XX[m],ZZ[m]],1))[0]
N=np.where(np.isnan(N)|(dn>45),OLD,N); smooth=gaussian_filter(N,.75); k=np.clip((90-near)/50,0,1); NEW=OLD*(1-k)+smooth*k; NEW=np.where(OLD<=1.2,np.where(NEW<1.2,OLD,NEW),np.maximum(NEW,1.2)); NEW=np.where(OLD<-1,OLD,NEW)
if os.path.exists(S+'ground_stays'): NEW=OLD.copy()   # ways_overture.py: that ground was measured without the bridges
if KNOWN:   # across a river the ground is the bridge (the city's levels.py)
    from repo import own as city_own
    stay=city_own(G.CITY,'levels').on_the_ground(); shapely.prepare(stay); keep=np.zeros(XX.shape); keep[m]=np.clip(1-(shapely.distance(PT.reshape(XX.shape)[m],stay)-20)/20,0,1); NEW=NEW*(1-keep)+OLD*keep
d=NEW-OLD; print('ground moved at',int((np.abs(d)>.5).sum()),'of',int(m.sum()),'grid points; most',d.min().round(1),d.max().round(1))
def H(x,z,A=NEW):
    x=np.asarray(x,float)/16-x0; z=np.asarray(z,float)/16-z0; i=np.clip(np.floor(x).astype(int),0,nx-2); j=np.clip(np.floor(z).astype(int),0,nz-2); a,b=x-i,z-j; p,q,r,t=A[j,i],A[j,i+1],A[j+1,i],A[j+1,i+1]
    return np.where(a>=b,p+a*(q-p)+b*(t-q),p+b*(r-p)+a*(t-r))
# samples along the ways; ways share the samples at their common nodes
ids={}; px=[]; rows=[]
def node(key,p):
    if key not in ids: ids[key]=len(px); px.append(p)
    return ids[key]
for w in X:
    p=np.array(w['p'],float); s=[node(w['n'][0],p[0])]
    for i in range(1,len(p)):
        l=np.hypot(*(p[i]-p[i-1])); n=max(1,int(np.ceil(l/6)))
        for k in range(1,n): s.append(node((w['id'],i,k),p[i-1]+(p[i]-p[i-1])*k/n))
        s.append(node(w['n'][i],p[i]))
    w['s']=s
px=np.array(px); M=len(px); g=H(px[:,0],px[:,1]); g=np.where(g<1.5,np.maximum(g,2.6),g)
# observations
I_,V_=[],[]; cnt=collections.Counter()
for j,w in enumerate(X):
    if under(w['t']) : continue
    c=IT.geometries[j]; q=[i for i in np.array(STRtree(SP).query(c,predicate='contains')) ] if False else None
SPT=STRtree(SP); a,b=SPT.query(inn,predicate='contains')
over_tunnel=set(SPT.query(np.array([f for f,w in zip(foot,X) if under(w['t'])],dtype=object),predicate='contains')[1].tolist()) if LASER else set()   # the heights of a tunnel are not those of the street on top
for j,i in zip(a,b):
    w=X[j]
    if under(w['t']) and not os.path.exists(S+'ground_stays') or w['k']=='way' and owner[i]!=j and best[i]>top(w) or onb[i] and not w['t'].get('bridge'): continue
    if w['k']=='lead' and i in over_tunnel: continue
    s=np.array(w['s']); dd=np.hypot(*(px[s]-xy[i]).T); k=dd.argmin(); I_.append(s[k]); V_.append(v[i]); cnt[j]+=1
if KNOWN:   # each bridge and tunnel has the heights the map gives it, and a ramp those that differ from the ground
    I_,V_=[],[]; cnt=collections.Counter(); told=np.zeros(M,bool)
    def tell(j,w,q):
        s=np.array(w['s']); d,k=cKDTree(px[s]).query(np.asarray(q)[:,:2]); I_.extend(s[k]); V_.extend(np.asarray(q)[:,2]); cnt[j]+=len(q); told[s]=True
    lines=np.array(KNOWN['street']); LT_=STRtree(shapely.points(lines[:,:2])); lg=H(lines[:,0],lines[:,1])
    for j,w in enumerate(X):
        if w['k']=='way' and w.get('high'):
            q=np.array(w['high'])
            if under(w['t']): q=q[H(q[:,0],q[:,1])-q[:,2]>3]   # some tunnels the map has as high as what is above them
            if len(q): tell(j,w,q)
        elif w['k']=='way' and w.get('room'): q=np.array(w['room']); q[:,2]+=H(q[:,0],q[:,1]); tell(j,w,np.repeat(q,20,axis=0))
        elif w['k']=='lead':
            q=[]
            for i in LT_.query(w['g'].buffer(w['hw']+2,cap_style=2),predicate='intersects'):
                x,z,y,a,b=lines[i]; s=w['g'].project(Point(x,z)); e,f=(w['g'].interpolate(max(0,min(w['g'].length,s+t))) for t in(-1,1)); l=np.hypot(f.x-e.x,f.y-e.y) or 1
                if abs(y-lg[i])>.8 and abs((f.x-e.x)*a+(f.y-e.y)*b)/l>.9: q.append((x,z,y))
            if q: tell(j,w,q)
I_=np.array(I_); V_=np.array(V_); print('samples',M,'levels on them',len(I_),round(time.time()-t0,1))
E3=[]; E2=[]
for w in X:
    s=w['s']
    for i in range(len(s)-1): E2.append((s[i],s[i+1],max(.5,np.hypot(*(px[s[i+1]]-px[s[i]])))))
# straight on through a node from way to way
nxt=collections.defaultdict(list)
for w in X: nxt[w['s'][0]].append((w['s'][1],w)); nxt[w['s'][-1]].append((w['s'][-2],w))
for w in X:
    s=w['s']
    for i in range(1,len(s)-1): E3.append((s[i-1],s[i],s[i+1]))
for n,l in nxt.items():
    for i in range(len(l)):
        for j in range(i):
            a,b=l[i][0],l[j][0]; u=px[a]-px[n]; w_=px[b]-px[n]; c=(u@w_)/(np.hypot(*u)*np.hypot(*w_)+1e-9)
            if c<-.8: E3.append((a,n,b))
E2=np.array(E2); E3=np.array(E3)
tn=np.zeros(M,bool); op=np.zeros(M,bool); ld=np.zeros(M,bool); br=np.zeros(M,bool)
for w in X:
    (tn if under(w['t']) else br if w['t'].get('bridge') and w['k']=='way' else ld if w['k']=='lead' else op)[w['s'][1:-1]]=True
for w in X:
    if under(w['t']):
        for e in(w['s'][0],w['s'][-1]): 
            if len(nxt[e])>1 and all(under(x['t']) for _,x in nxt[e]): tn[e]=True
# a lead's far end stands on the street
pin=[]
for w in lead:
    for e in(w['s'][0],w['s'][-1]):
        if all(x['k']=='lead' for _,x in nxt[e]) or reach.get(X[0]['n'][0],None) is None and False: pin.append(e)
ends=[n for n,l in nxt.items() if len(l)==1]
other=collections.Counter()
for w in W:
    if w.get('k') is None and w['t']['highway'] in CARS:
        for n in w['n']: other[n]+=1
street=[ids[n] for n in ids if n in other and not isinstance(n,tuple)]   # where an ordinary street joins
L2=lambda r,c,d,n:sp.csr_matrix((d,(r,c)),shape=(n,M))
w1=np.ones(len(I_)); CLEAR=6.4; gr=np.zeros(len(E2)); tw=tn.astype(float); h=g.copy()
l1=np.hypot(*(px[E3[:,1]]-px[E3[:,0]]).T).clip(.5); l2=np.hypot(*(px[E3[:,2]]-px[E3[:,1]]).T).clip(.5)
r=np.arange(len(E3)); C3=L2(np.r_[r,r,r],E3.T.ravel(),np.r_[1/l1,-1/l1-1/l2,1/l2],len(E3)); a2=E2[:,0].astype(int); b2=E2[:,1].astype(int); r=np.arange(len(E2)); C2=L2(np.r_[r,r],np.r_[a2,b2],np.r_[-1/E2[:,2],1/E2[:,2]],len(E2))
O=L2(np.arange(len(I_)),I_,np.ones(len(I_)),len(I_)); Id=sp.identity(M,format='csr'); pins=np.zeros(M); pins[street]=3; pins[np.array(pin,int)]=3
weak=np.full(M,2e-4); deepw=np.zeros(M); deep=np.zeros(M,bool)
for w in X:
    if 'Rovira' in str(w['t']) or 'Vallvidrera' in str(w['t']) or under(w['t']) and lay(w['t'])<-1: deep[w['s']]=True
pull=np.where(tn&~deep,4e-3,np.where(tn,2e-6,0)); sunk=tn if not KNOWN else tn&~told; pull=np.where(sunk,pull,0)
bridgeg=np.zeros(M)
sg=[(j,w['s'][i],w['s'][i+1]) for j,w in enumerate(X) for i in range(len(w['s'])-1)]; SG=np.array(sg); sgT=STRtree([LineString([px[a],px[b]]) for _,a,b in sg]); HW=np.array([w['hw'] for w in X]); own=collections.defaultdict(set)
for j,w in enumerate(X):
    for n in w['s']: own[n].add(j)
smp=np.array([(j,n) for j,w in enumerate(X) for n in w['s'][1:-1]]); qa,qb=sgT.query(shapely.points(px[smp[:,1]]),predicate='dwithin',distance=22)
sa,sb=px[SG[qb,1]],px[SG[qb,2]]; P_=px[smp[qa,1]]; ab=sb-sa; tt=((P_-sa)*ab).sum(1)/((ab**2).sum(1)+1e-9); tc=tt.clip(0,1); dd=np.hypot(*(P_-sa-ab*tc[:,None]).T); ok=(dd<HW[smp[qa,0]]+HW[SG[qb,0]]-2.2)&(smp[qa,0]!=SG[qb,0])
BRI=lambda w:w['t'].get('bridge') not in(None,'no')
if LASER:   # a road does not hold on to the one that crosses over it
    # the carriageways, the tram and the pavements of one bridge lie on one level, with some metres between their middles that ribbons.py closes
    LV=np.array([lay(w['t']) for w in X]); QU=np.array([bool(w['t'].get('quiet')) for w in X]); BR=np.array([BRI(w) for w in X]); W_=np.array([px[w['s'][-1]]-px[w['s'][0]] for w in X]); W_=W_/(np.hypot(*W_.T)+1e-9)[:,None]; i_,j_=smp[qa,0],SG[qb,0]
    MV=np.array([np.median(V_[np.isin(I_,w['s'])]) if cnt[j]>2 else np.nan for j,w in enumerate(X)]); apart=np.abs(MV[i_]-MV[j_])>.8   # unless the survey has one of them on a height of its own, as a walkway that rises over the cars
    for j in {*i_[apart&BR[i_]&BR[j_]&QU[i_]&(LV[i_]==LV[j_])&(np.abs((W_[i_]*W_[j_]).sum(1))>.985)&(dd<HW[i_]+HW[j_]+6)&~QU[j_]].tolist()}: X[j]['apart']=True
    AP={n for w in X if w.get('apart') for n in(w['n'][0],w['n'][-1])}
    for w in X:
        if w['k']=='lead' and w['t'].get('foot') and {w['n'][0],w['n'][-1]}&AP: w['apart']=True   # and so are its ends on land
    LD=np.array([w['k']=='lead' for w in X]); AX=np.array([bool(w.get('apart')) for w in X]); ok|=~apart&~AX[i_]&~AX[j_]&(BR[i_]&BR[j_]|LD[i_]&LD[j_])&(QU[i_]|QU[j_])&(LV[i_]==LV[j_])&(i_!=j_)&(np.abs((W_[i_]*W_[j_]).sum(1))>.985)&(dd<HW[i_]+HW[j_]+5)
    def foot_of(i,j):   # a street that passes the very foot of a bridge crosses it on the level
        if (X[j] if BR[i] else X[i])['k']!='lead': return False
        g_=X[i if BR[i] else j]['g']; p=X[i]['g'].intersection(X[j]['g']).representative_point(); return min(p.distance(Point(g_.coords[k])) for k in(0,-1))<12
    far={(i,j) for i,j in {*zip(smp[qa[ok],0].tolist(),SG[qb[ok],0].tolist())} if not set(X[i]['n'])&set(X[j]['n']) and lay(X[i]['t'])!=lay(X[j]['t']) and X[i]['g'].crosses(X[j]['g']) and not foot_of(i,j)}
    ok&=np.array([(i,j) not in far for i,j in zip(smp[qa,0].tolist(),SG[qb,0].tolist())])
    # nor does the street along the edge of a cutting go down with the road in it, though the map lets the two overlap
    CUT=np.array([w['k']=='way' and lay(w['t'])<0 for w in X]); EDGE=np.array([w['k']=='lead' and lay(w['t'])>=0 and not BRI(w) for w in X]); ok&=~(EDGE[i_]&CUT[j_]|CUT[i_]&EDGE[j_])

o=np.lexsort((dd,SG[qb,0],qa)); o=o[ok[o]]; key=qa[o]*10000+SG[qb[o],0]; _,f_=np.unique(key,return_index=True); o=o[f_]; PN,PA,PB,PTT=smp[qa[o],1],SG[qb[o],1],SG[qb[o],2],tc[o]; print('samples beside another road',len(PN))
TW=np.where(LASER&(dd[o]<HW[smp[qa[o],0]]+HW[SG[qb[o],0]]-3),30.,4.)   # two that lie on top of one another are one
CP=L2(np.r_[(np.arange(len(PN)),)*3].ravel(),np.r_[PN,PA,PB],np.r_[np.ones(len(PN)),PTT-1,-PTT],len(PN)); wp=np.zeros(len(PN))
# where one road crosses over another there is room for a lorry between them
K_=[]; KW=[]
if LASER:
    for a,b in zip(*sgT.query(sgT.geometries,predicate='crosses')):
        i,j=SG[a,0],SG[b,0]
        if lay(X[i]['t'])<=lay(X[j]['t']) or not BRI(X[i]) or X[j]['k']=='lead' or set(X[i]['n'])&set(X[j]['n']): continue
        p=sgT.geometries[a].intersection(sgT.geometries[b]); f=[sgT.geometries[k].project(p,normalized=True) for k in(a,b)]; K_.append((SG[a,1],SG[a,2],SG[b,1],SG[b,2],*f)); KW.append((i,j))
    print('crossings',len(K_))
KN=np.array(K_).reshape(-1,6); r_=np.arange(len(KN)); CK=L2(np.r_[r_,r_,r_,r_],KN[:,:4].T.ravel().astype(int),np.r_[1-KN[:,4],KN[:,4],KN[:,5]-1,-KN[:,5]],len(KN)); wk=np.zeros(len(KN)); ROOM=5.8; fair=np.ones(len(KN))
on_foot=np.array([bool(w['t'].get('foot')) for w in X for _ in w['s'][1:]])   # in the order of E2
for it in range(20):
    if it>=4: wp=np.where(np.abs(CP@h)<3.2,TW,0.)
    A=(O.T@sp.diags(w1)@O)+C3.T@C3*60+Id*0; A=A+sp.diags(weak*(~tn)+pins+deepw+pull); rhs=O.T@(w1*V_)+(weak*(~tn)+pins)*g+deepw*(g-CLEAR)+pull*(g-CLEAR-.3)
    A=A+C2.T@sp.diags(gr)@C2; cap=np.where(on_foot,.16,np.where(ld[a2]|ld[b2]|tn[a2],.08,.065)); rhs=rhs+C2.T@(gr*np.sign(C2@h)*cap)
    A=A+C2.T@C2*1e-3+CP.T@sp.diags(wp)@CP; A=A+CK.T@sp.diags(wk)@CK; rhs=rhs+CK.T@(wk*ROOM); h=sl.spsolve(A.tocsc(),rhs); wk=np.where(CK@h<ROOM+.02,20.,wk*.5)*fair
    if it==9 and len(KN):   # but not at the price of a ramp that nobody could drive up
        steep={j for j,w in enumerate(X) if (np.abs(np.diff(h[w['s']]))/np.maximum(2,np.hypot(*np.diff(px[w['s']],axis=0).T))).max()>.13}; near_={j for i in steep for n in(X[i]['s'][0],X[i]['s'][-1]) for j in own[n]}|steep
        fair=np.array([not {i,j}&near_ for i,j in KW],float); wk*=fair; print('crossings without room for a ramp',int((fair==0).sum()))
    e=V_-h[I_]; w1=1/np.maximum(1,np.abs(e)/.35)**1.5; s2=C2@h; gr=np.where(np.abs(s2)>cap,300.,0)+np.where(gr>0,30,0); deepw=np.where(sunk&(h>g-CLEAR+.05),2.,deepw*.6)
print('room over crossings: least',(CK@h).min().round(1) if len(KN) else '-'); e_=np.abs(CP@h)[np.abs(CP@h)<3.2]; print('roads side by side differ by',np.quantile(e_,[.5,.9,.99]).round(2)); print('levels missed: median',np.median(np.abs(e)).round(2),'p90',np.quantile(np.abs(e),.9).round(2),'steepest',np.quantile(np.abs(s2),[.5,.9,.99,1]).round(3),round(time.time()-t0,1))
for nm,k in(('tunnel',tn),('open',op),('lead',ld),('bridge',br)):
    if k.any(): print(nm,int(k.sum()),'deck minus ground',np.quantile((h-g)[k],[0,.05,.25,.5,.75,.95,1]).round(1))
if KNOWN and not os.path.exists(S+'flat.json'):   # a bridge hardly higher than the ground, or a tunnel that is no tunnel, stays a street: once more without those
    flat=[]; by=collections.defaultdict(list); [by[n,under(w['t'])].append(w) for w in main for n in(w['n'][0],w['n'][-1])]; seen=set()
    for w in main:
        if w['id'] in seen: continue
        k=[w]; seen.add(w['id'])
        for a in k:
            for n in(a['n'][0],a['n'][-1]):
                for b in by[n,under(w['t'])]:
                    if b['id'] not in seen: seen.add(b['id']); k.append(b)
        r_=np.concatenate([(h-g)[a['s']] for a in k])
        if r_.min()>-3.4 if under(w['t']) else r_.max()<1.7: flat+=[a['id'] for a in k]
    json.dump(flat,open(S+'flat.json','w')); print('left on the ground after all',len(flat),flush=True); os.execv(sys.executable,[sys.executable,*sys.argv])
import pickle; pickle.dump(dict(X=[{k:w.get(k) for k in('id','n','t','k','apart','lanes','lw','sl','sr','hw','one','over','s','p')} for w in X],px=px,h=h,g=g,NEW=NEW,OLD=OLD,street=street,E3=E3,tn=tn,ld=ld,br=br,T=T_,reach=reach,nx=nx,nz=nz,x0=x0,z0=z0,OB=[dict(p=w['p'],t=w['t'],id=w['id'],hw=float(o.area/w['g'].length/2)) for w,o in zip(OB,obuf)]),open(S+'a.pkl','wb')); print(round(time.time()-t0,1))

# ordinary bridges: over a cutting they lie on the ground's own level; over a road that is not sunk they need a deck of their own
ST_=STRtree([Point(p) for p in px]); lid=[];up=[]
for w,o in zip(OB,obuf):
    q=[i for i in ST_.query(o,predicate='contains')]
    if not q: continue
    q=np.array(q); k=(h-g)[q]; (lid if k.min()<-3.0 else up).append((w['id'],w['t']['highway'],w['t'].get('name'),round(w['g'].length),float(k.min().round(1))))
import collections as C; print('lids',C.Counter(a[1] for a in lid),'raised',C.Counter(a[1] for a in up)); print([a for a in up if a[1] in CARS])
json.dump(up,open(S+'up.json','w'))

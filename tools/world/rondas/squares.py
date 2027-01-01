# stage D: everything written into the game's squares
from paths import *
from shapes import *
import os,glob,re
V,E=pickle.load(open(S+'c.pkl','rb')); B0=BEFORE; OUT=AFTER; T1=time.time()
X=b['X']; near_street=b['near_street']; h=b['h']; R=collections.defaultdict(lambda:dict(v=[],k={},s=collections.defaultdict(list),c=[],h=[],w=[],p=[],lamps=[],pillars=[],lights=[],signs=[],edges=[]))
tk=lambda x,z:(math.floor(x/400),math.floor(z/400)); cm=lambda v:int(round(v*100))
for cov in(True,False):
    for i,v,y,c,sh,t in V:
        if parts[i][3]!=cov: continue
        q=parts[i][0]; k=(q[0]*C//400,q[1]*C//400); r=R[k]; o=(k[0]*400,k[1]*400); ix=[]
        for n,(p,yy) in enumerate(zip(v,y)):
            key=(cm(p[0]-o[0]),cm(p[1]-o[1]),cm(yy),cov)
            if key not in r['k']:
                r['k'][key]=len(r['k']); r['v']+=key[:3]
                if cov: r['c'].append(cm(c[n])); r['h'].append(int(sh[n]))
            ix.append(r['k'][key])
        r['s']['t' if cov else 'b' if parts[i][4] else 'm' if parts[i][5]==2 else 'o']+=[ix[a] for a in t.ravel()]
PA=np.vstack([w['q'][:-1] for w in X]); PB=np.vstack([w['q'][1:] for w in X]); CT=STRtree([LineString([a,b_]) for a,b_ in zip(PA,PB)])
def tang(m):
    q=CT.query(Point(*m).buffer(9)); q=q[live[q]]; best=None
    for i in q:
        d_=shapely.distance(CT.geometries[i],Point(*m))
        if best is None or d_-SH[i]<best[0]: best=(d_-SH[i],i)
    return best and best[1]
WHITE=[(np.array([5224.,-4685]),np.array([.837,.546]),17.5,112)]   # bridges with parapets of white concrete: middle, square to its length, half its width, half its length. Pont de Cristòfol de Moura
cnt=collections.Counter()
for kind,A,B_,n,y,go,z in E:
    m=(A+B_)/2-n*.05; k=tk(*m)
    if (B_-A)@np.array([-n[1],n[0]])<0: A,B_,y,go=B_,A,y[::-1],go[::-1]; z=z if kind==9 else z[::-1]   # outward is always to the same hand of a to b
    if k not in TS: continue
    o=np.array([k[0]*400,k[1]*400]); lo=hi=None
    if kind==9:
        br,low=z; dd=float((go-y).mean()); q=tang(m); ns=99; par=0; ldq=False
        if q is not None: u=px[SB[q]]-px[SA[q]]; u/=np.hypot(*u)+1e-9; par=abs(u@n); ns=min(near_street[SA[q]],near_street[SB[q]]); ldq=lead[SJ[q]]
        cap=par>.75 and (ns<9 or ldq) and abs(dd)<.8
        if cap or ((ldq or ns<16) and abs(dd)<.5): kk=5; lo=np.minimum(y,go)-.6; hi=y
        elif dd>.35: kk=0; lo=y-.4; hi=go
        elif br or y.mean()-go.mean()>1.2: kk=2; lo=go-.4 if low or not br else y-1.25; hi=y
        else: kk=1; lo=np.minimum(y,go)-.6; hi=y
    elif kind==3: kk=3; lo=y-.3; hi=go+.05
    elif kind==4: kk=4; lo=y; hi=np.maximum(go,y+.3)
    else: kk=6; lo=y; hi=go
    if kk in(1,2,5) and any(np.hypot(*(m-c))<r and abs((m-c)@u)<v for c,u,v,r in WHITE): kk=10 if kk<5 or y.mean()-go.mean()>.15 else 5; lo=np.minimum(lo,go-.4) if kk==10 and y.mean()-go.mean()<2 else lo   # white from end to end, and no crash barrier
    cnt[kk]+=1; R[k]['w'].append([kk,*[cm(v) for v in (*(A-o),*(B_-o),*lo,*hi)]])
print('edges',cnt,round(time.time()-T1,1))
# ---- what is painted, and the barrier down the middle
allc=STRtree(GEO)
def level(P,ref):   # the road surface under each point, nearest in height to ref, and whether it is roofed
    out=np.full(len(P),np.nan); cv=np.zeros(len(P),bool); a,b_=allc.query(shapely.points(P),predicate='intersects'); 
    g_=collections.defaultdict(list); [g_[j].append(i) for i,j in zip(a,b_)]
    for j,ii in g_.items():
        z=ev(j,np.asarray(P)[ii])
        for i,zz in zip(ii,z):
            if abs(zz-ref[i])<1.6 and (np.isnan(out[i]) or abs(zz-ref[i])<abs(out[i]-ref[i])): out[i]=zz; cv[i]=parts[j][3]
    return out,cv
rank=lambda w:(w['t']['highway'] in('trunk','motorway'),w['lanes'],-w['id'])
RK=[rank(w) for w in X]; 
def others(j,P,ref,marg):   # roads of the same level that also cover these points: 1 a lesser one, 2 a greater one
    r_=np.zeros(len(P),int); a,b_=QT.query(shapely.points(P),predicate='intersects')
    for i,q in zip(a,b_):
        if SJ[q]==j or abs(hm[q]-ref[i])>1.3: continue
        if shapely.distance(CT.geometries[q],Point(*P[i]))>SH[q]-marg: continue
        r_[i]=max(r_[i],2 if RK[SJ[q]]>RK[j] else 1)
    return r_
def runs(kind,P,y,keep,s0):
    i=0
    while i<len(P)-1:
        if not(keep[i] and keep[i+1]): i+=1; continue
        k=tk(*((P[i]+P[i+1])/2)); e=i+1
        while e<len(P)-1 and keep[e+1] and tk(*((P[e]+P[e+1])/2))==k: e+=1
        if k in TS: o=(k[0]*400,k[1]*400); R[k]['p'].append([kind,cm(s0[i])%1600 if kind else 0,*[cm(v) for a in range(i,e+1) for v in(P[a][0]-o[0],P[a][1]-o[1],y[a])]])
        i=e
for j,w in enumerate(X):
    s=np.array(w['s']); p=w['q']; N=w['N']; hw=w['hws']; ref=h[s]; L=w['L']
    if w['k']=='lead' and not (np.abs(b['rel'][s])>.02).any() or w['t'].get('quiet'): continue
    ok0=np.ones(len(s),bool)
    if w['k']=='lead': ok0=np.abs(b['rel'][s])>.02
    def lane_line(off,kind,hide,thick=None):
        P=p+N*off[:,None]; y,cv=level(P,ref); r_=others(j,P,ref,.25); a=ok0&~np.isnan(y); runs(kind,P,y,a&(r_==0 if hide==1 else r_<2),L)
        if thick: runs(2,P,y,a&(r_==1),L)
    if w['one']:
        lane_line(-hw+w['sl'],0,1,True); lane_line(hw-w['sr'],0,1,True)
        for k_ in range(1,w['lanes']): 
            off=-hw+w['sl']+k_*w['lw']; lane_line(np.minimum(off,hw-w['sr']-1),1,2)
    else:
        lane_line(-hw+w['sl'],0,1,True); lane_line(hw-w['sr'],0,1,True); lane_line(hw*0-.12,0,2); lane_line(hw*0+.12,0,2)
    # barrier on the left where the other carriageway is on the same level
    F=w['t']['highway'] in('trunk','motorway'); 
    if w['one'] and F:
        P=p-N*(hw+.45)[:,None]; y,cv=level(P,ref); r_=np.zeros(len(P),bool); a,b_=QT.query(shapely.points(P),predicate='intersects')
        for i,q in zip(a,b_):
            u=px[SB[q]]-px[SA[q]]; u/=np.hypot(*u)+1e-9
            if SJ[q]!=j and abs(hm[q]-ref[i])<1.3 and u@np.array([N[i][1],-N[i][0]])>0: r_[i]=True
        a=~np.isnan(y)&~r_; P=p-N*(hw+.05)[:,None]
        for i in range(len(s)-1):
            if a[i] and a[i+1]:
                k=tk(*((P[i]+P[i+1])/2)); o=np.array([k[0]*400,k[1]*400])
                if k in TS: R[k]['w'].append([7,*[cm(v) for v in(*(P[i]-o),*(P[i+1]-o),y[i]-.1,y[i+1]-.1,y[i],y[i+1])]])
    # lamps, lights under the roofs, legs of bridges
    big_='trunk' in w['t']['highway'] or 'motorway' in w['t']['highway']; T_=[]
    def at(d_): i=min(len(L)-2,max(0,int(np.searchsorted(L,d_)-1))); f=(d_-L[i])/max(1e-6,L[i+1]-L[i]); q=p[i]+(p[i+1]-p[i])*f; n=N[i]; return q,n,hw[i],ref[i]+(ref[i+1]-ref[i])*f,i
    if big_ and not tunnel[j]:
        step=40 if F else 34
        for d_ in np.arange(step/2,L[-1],step):
            q,n,hh,rr,i=at(d_); sg=-1 if F else 1; q=q+n*(hh+.35)*sg; inn=level(np.array([q-n*sg*1.0]),[rr]); k=tk(*q)
            if np.isnan(inn[0][0]) or inn[1][0] or k not in TS or others(j,np.array([q-n*sg*.9]),[rr],0)[0]: continue
            R[k]['lamps'].append([cm(q[0]-k[0]*400),cm(q[1]-k[1]*400),cm(inn[0][0]),round(math.atan2(n[0]*-sg,n[1]*-sg),2)])
    for d_ in np.arange(4,L[-1],9):
        q,n,hh,rr,i=at(d_)
        if rr>H(*q)-3: continue
        for sg in((-1,1) if hh>3.5 else (1,)):
            Q_=q+n*sg*(hh-1.3); y,cv=level(np.array([Q_]),[rr]); k=tk(*Q_)
            if cv[0] and k in TS: R[k]['lights'].append([cm(Q_[0]-k[0]*400),cm(Q_[1]-k[1]*400),cm(ceil([Q_],y)[0]),round(math.atan2(n[0],-n[1]),2)])
    if brid[j]:
        for d_ in np.arange(min(12,L[-1]/2),L[-1],26):
            q,n,hh,rr,i=at(d_); k=tk(*q)
            if rr-H(*q)<3.6 or k not in TS: continue
            if any(abs(ev(z,[q])[0]-rr)>2 for z in allc.query(Point(*q).buffer(1.5),predicate='intersects') if not parts[z][3]): continue
            R[k]['pillars'].append([cm(q[0]-k[0]*400),cm(q[1]-k[1]*400),cm(float(H(*q))-.5),cm(rr-1),round(math.atan2(n[1],n[0]),2),cm(min(hh*1.1,9))])
print('paint and lamps',round(time.time()-T1,1))
# ---- signs before and at each exit
end_at=collections.defaultdict(list); start_at=collections.defaultdict(list)
for j,w in enumerate(X): end_at[w['s'][-1]].append(j); start_at[w['s'][0]].append(j)
through=collections.defaultdict(list)
for j,w in enumerate(X):
    for i,n in enumerate(w['s'][1:-1]): pass
ns_=0
def put(j,d_,ref_,lines,dist):
    global ns_
    w=X[j]; s=np.array(w['s']); p=w['q']; L=w['L']; d_=max(1,min(L[-1]-1,d_))
    for back in(0,-8,-16,-24,8,-36):
        e=d_+back
        if not 1<e<L[-1]: continue
        i=int(np.searchsorted(L,e)-1); f=(e-L[i])/max(1e-6,L[i+1]-L[i]); q=p[i]+(p[i+1]-p[i])*f; n=w['N'][i]; hh=w['hws'][i]; rr=h[s[i]]
        q=q+n*(hh+.3); y,cv=level(np.array([q-n*1.2,q-n*4]),[rr,rr]); k=tk(*q); t_=np.array([n[1],-n[0]])
        if np.isnan(y[0]) or cv.any() or k not in TS: continue
        ah=level(np.array([q-n*3+t_*6,q-n*3-t_*6]),[rr,rr])[1]
        if ah.any(): continue
        R[k]['signs'].append([cm(q[0]-k[0]*400),cm(q[1]-k[1]*400),cm(y[0]),round(math.atan2(n[1],n[0]),3),ref_,lines,dist]); ns_+=1; return True
for j,w in enumerate(X):
    t=w['t']; ds=t.get('destination'); 
    if not ds or 'link' not in t['highway']: continue
    n=w['s'][0]; up_=[a for a in end_at[n] if 'link' not in X[a]['t']['highway'] and RK[a][0]]
    if not up_: continue
    a=up_[0]; ex=(t.get('junction:ref') or '')[:4]; lines=[q.strip().replace('Sant ','St. ') if len(q)>18 else q.strip() for q in re.split('[;|]',ds.replace(chr(0x200b),'')) if q.strip()][:3]
    if t.get('destination:ref'): lines=[t['destination:ref'].split(';')[0]+' '+lines[0]]+lines[1:] if len(lines[0])<14 else lines
    put(a,X[a]['L'][-1]-14,ex,lines,0); d_=400; j2=a; seen=0
    while d_>X[j2]['L'][-1] and seen<12:
        d_-=X[j2]['L'][-1]; m_=[q for q in end_at[X[j2]['s'][0]] if RK[q][0]]
        if not m_: d_=None; break
        j2=m_[0]; seen+=1
    if d_ is not None and seen<12: put(j2,X[j2]['L'][-1]-d_,ex,lines,400)
print('signs',ns_,round(time.time()-T1,1))
# ---- the way for traffic
files={f:json.load(open(f)) for f in sorted(glob.glob(B0+'[-0-9]*_*.json'))}; TILE={tuple(map(int,k.split('_'))):t for d_ in files.values() for k,t in d_.items()}
def pts(r,o,k=.1): return np.cumsum(np.array(r,float).reshape(-1,2),0)*k+o
CL=[LineString(w['q']) for w in X]; surf=[j for j in range(len(X)) if not tunnel[j] and not X[j]['t'].get('quiet')]; ST2=STRtree([CL[j] for j in surf]); gone=0; ends_=[]
for k,t in TILE.items():
    o=np.array(k)*400.; keep=[]
    for e in t.get('edges',[]):
        P=pts(e[5],o); l=LineString(P) if len(P)>1 else None; hit=0; q=[l.interpolate(f,normalized=True) for f in(.1,.3,.5,.7,.9)] if l else []; u=P[-1]-P[0]; u=u/(np.hypot(*u)+1e-9)
        for z in q:
            for m_ in ST2.query(z.buffer(4.5),predicate='intersects'):
                c_=ST2.geometries[m_]; d_=c_.project(z); a=c_.interpolate(max(0,d_-2)); b_=c_.interpolate(d_+2); v_=np.array([b_.x-a.x,b_.y-a.y]); v_/=np.hypot(*v_)+1e-9
                if v_@u>.85 or (not e[2] or not X[surf[m_]]['one']) and v_@u<-.85: hit+=1; break
        if hit>=3: gone+=1
        else: keep.append(e); ends_+=[e[0],e[1]]
    if 'edges' in t: t['edges']=keep
EN=np.array(ends_,float)*.1; ET=STRtree(shapely.points(EN)); used={}
def key(n):
    if n not in used:
        i=ET.query_nearest(Point(*px[n]),max_distance=3); used[n]=[int(v) for v in ends_[i[0]]] if len(i) else [round(px[n][0]*10),round(px[n][1]*10)]
    return used[n]
join=collections.Counter(); 
for w in X: join.update({w['s'][0],w['s'][-1]})
street_=set(d['street']); new=0
for j,w in enumerate(X):
    if w['t'].get('quiet'): continue   # a deck for trams or walkers: no cars
    s=w['s']; cut=[0]+[i for i in range(1,len(s)-1) if s[i] in join or s[i] in street_]+[len(s)-1]; q=[]
    for a,b_ in zip(cut,cut[1:]):
        l=w['L'][b_]-w['L'][a]; n=max(1,int(np.ceil(l/170))); c_=[a+round((b_-a)*f/n) for f in range(n+1)]; q+=list(zip(c_,c_[1:]))
    sp_=num=0
    try: sp_=int(float(w['t'].get('maxspeed','0')))
    except ValueError: sp_=0
    sp_=sp_ or (80 if RK[j][0] else 50)
    for a,b_ in q:
        if a==b_: continue
        i=np.arange(a,b_+1); P=w['q'][i]; k=tk(*P[len(P)//2])
        if k not in TS: continue
        D=np.round((P-np.array(k)*400)*10).astype(int); D=np.vstack([D[:1],np.diff(D,axis=0)])
        if not D[1:].any(): continue   # shorter than the map can tell
        D=D.ravel().tolist(); m_=(a+b_)//2; hh=w['hws'][m_]; n=w['lanes']
        off=[round((-hh+w['sl']+(z+.5)*w['lw'])*10) for z in range(n)] if w['one'] else [round((z-(n-1)/2)*w['lw']*10) for z in range(n)]
        TILE[k].setdefault('edges',[]).append([key(s[a]),key(s[b_]),int(w['one']),round(hh*20),w['t'].get('name') or w['t'].get('tunnel:name') or '',D,off,-1,[cm(v) for v in h[np.array(s)[i]]],sp_]); new+=1
# nothing may stand across a lane, or so close beside it that a car would scrape along it
AGE=json.load(open(B0+'ages.json')); BOTANY=json.load(open(B0+'botany.json')) if os.path.exists(B0+'botany.json') else {}
LP=[];LY=[]
for w in X:
    hh=w['hws']; s=np.array(w['s']); n=w['lanes']
    for z in range(n):
        off=(-hh+w['sl']+(z+.5)*w['lw']) if w['one'] else np.full(len(s),(z-(n-1)/2)*w['lw']); Q_=w['q']+w['N']*off[:,None]
        for a,b_,y0,y1 in zip(Q_,Q_[1:],h[s],h[s][1:]): LP.append(LineString([a,b_])); LY.append((y0+y1)/2)
for k,t in TILE.items():   # and the lanes as the traffic gets them
    for e in t.get('edges',[]):
        if len(e)>8 and e[8]:
            q=np.cumsum(np.array(e[5],float).reshape(-1,2),0)/10+np.array(k)*400.; d=np.diff(q,axis=0); l=np.hypot(*d.T); g_=l>.1
            for off in e[6]:
                o_=off/10; nn=np.stack([-d[:,1],d[:,0]],1)/np.maximum(l,1e-6)[:,None]*o_; y_=np.array(e[8])/100
                for i in np.flatnonzero(g_): LP.append(LineString([q[i]+nn[i],q[i+1]+nn[i]])); LY.append((y_[i]+y_[i+1])/2)
LT=STRtree(LP); LY=np.array(LY); off_=collections.Counter()
for k,r in R.items():
    o=np.array(k)*400.; keep=[]
    if not r['w']: continue
    G_=[LineString([(q[1]/100+o[0],q[2]/100+o[1]),(q[3]/100+o[0],q[4]/100+o[1])]) for q in r['w']]; hit=collections.defaultdict(list); a_,b2=LT.query(G_,predicate='dwithin',distance=1.2)
    for a,b_ in zip(a_,b2): hit[a].append(b_)
    for n,q in enumerate(r['w']):
        lo,hi=min(q[5:7])/100,max(q[7:9])/100; foot={0:lo+.4,3:lo+.3,7:lo+.1,1:hi,2:hi}.get(q[0])
        if foot is not None:
            x=[i for i in hit[n] if (abs(LY[i]-foot)<1.5 or lo-.3<LY[i]<hi-.5 and q[0] in(0,3))]
            if any(LP[i].distance(G_[n])<.35 or q[0] in(1,7,2) for i in x): off_[q[0]]+=1; continue
        keep.append(q)
    r['w']=keep
print('edges taken off the lanes',dict(off_))
print('streets for traffic: gone',gone,'new',new,round(time.time()-T1,1))
# ---- the hole in the ground, and what stood there
holes=collections.defaultdict(list); solidc=collections.defaultdict(list)
for i,p in enumerate(parts):
    k=(p[0][0]*C//400,p[0][1]*C//400)
    if p[3]: continue
    c_=np.array(p[6].exterior.coords)[:-1]; c_=np.vstack([c_,(c_+np.roll(c_,-1,0))/2,[[*p[6].centroid.coords[0]]]]); r_=ev(i,c_)-H(*c_.T); top_=1.0 if p[4] else 3
    if r_.max()<top_: holes[k].append(p[6])
    elif r_.min()<top_:   # a road along a slope: open only where the hill comes up to it
        u,v=p[0]; q=np.array([(u*C+(a+.5)*2,v*C+(b_+.5)*2) for a in range(C//2) for b_ in range(C//2)]); z=ev(i,q)-H(*q.T); g_=unary_union([box(x-1,y-1,x+1,y+1) for (x,y),e in zip(q,z) if e<top_])
        holes[k]+=[w for w in polys(p[6].intersection(g_)) if w.area>.3]
    solidc[k].append(p[6])
def rings(p,o): return [np.vstack([a[:1],np.diff(a,axis=0)]).ravel().tolist() for r in [p.exterior,*p.interiors] for a in [np.round((np.array(r.coords)[:-1]-o)*10).astype(int)] if len(a)>2]
def cutp(R_,hole,o,tol=.3):
    P=[pts(r,o) for r in R_]; g_=shapely.make_valid(Polygon(P[0],[q for q in P[1:] if len(q)>2])) if len(P[0])>2 else Polygon()
    if g_.is_empty or not g_.intersects(hole): return None
    return [rings(q,o) for q in polys(g_.difference(hole)) if q.area>tol and q.buffer(-.08).area>.05]
lost=collections.Counter()
for k in sorted(set(R)|set(holes)):
    t=TILE.get(k); r=R[k]; o=np.array(k)*400.
    if t is None: continue
    road={a:(dict(r[a]) if a=='s' else r[a]) for a in('v','s','c','h','w','p','lamps','pillars','lights','signs') if r[a]}
    t['road']=road
    # a hedge of lead: drop doubles of the ground's own list
    U=unary_union([p.buffer(.02,join_style=2) for p in holes[k]]) if holes[k] else Polygon(); U=shapely.set_precision(U.simplify(.04),.02); W3=unary_union([U]+[p.buffer(.3) for p in solidc[k]]) if solidc[k] else U
    sq=box(*o,*(o+400)); U=U.intersection(sq)
    if W3.is_empty: continue
    shapely.prepare(W3)
    if not U.is_empty:
        base=[pts(q[0],o) for q in t['floor']] if t.get('floor') else None
        fl=unary_union([shapely.make_valid(Polygon(pts(q[0],o),[pts(z,o) for z in q[1:]])) for q in t['floor']]) if t.get('floor') else sq
        t['cut']=[[rings(p,o) for p in polys(fl.difference(U)) if p.area>.2],[rings(p,o) for p in polys(sq.difference(U)) if p.area>.2] if t.get('floor') else 0]
        for nm in('raised','green','pond'):
            out=[]
            for q in t.get(nm,[]):
                z=cutp(q if nm=='raised' else q[1] if nm=='green' else q[0],U,o)
                if z is None: out.append(q)
                else: lost[nm]+=1; out+= z if nm=='raised' else [[q[0],p] for p in z] if nm=='green' else [[p,q[1]] for p in z]
            if nm in t: t[nm]=out
        # a crossing that loses a good part to the road goes whole, and so does a splinter of pavement left at its side
        band=[(LineString(np.array(q[:4]).reshape(2,2)/10+o).buffer(q[4]/20+.3,cap_style=2),q) for q in t.get('zebra',[])]
        gone=unary_union([b for b,_ in band if b.intersection(U).area>.25*b.area]); lost['zebra']+=len(band)
        if 'zebra' in t: t['zebra']=[q for b,q in band if b.intersection(U).area<=.25*b.area]; lost['zebra']-=len(t['zebra'])
        slim=lambda r:(g:=shapely.make_valid(Polygon(pts(r[0],o)))).area<3 and g.buffer(-.35).is_empty and g.distance(U)<6
        if 'raised' in t: n=len(t['raised']); t['raised']=[r for r in t['raised'] if len(r[0])<6 or not slim(r)]; lost['splinters']+=n-len(t['raised'])
    else: gone=Polygon()
    for nm in('marks','stop','bars','cycle'):
        out=[]; mp={}
        for n,q in enumerate(t.get(nm,[])):
            P=pts(q[1:] if nm=='marks' else q,o); l=LineString(P) if len(P)>1 else None
            if nm=='bars' and l is not None and gone.contains(l.centroid): lost[nm]+=1; continue
            if l is None or not l.intersects(U): mp[n]=len(out); out.append(q); continue
            lost[nm]+=1; g_=l.difference(U)
            for z in ([g_] if g_.geom_type=='LineString' else list(getattr(g_,'geoms',[]))):
                if z.geom_type!='LineString' or z.length<(1.5 if nm!='bars' else 1.2): continue
                a=np.round((np.array(z.coords)-o)*10).astype(int); a=np.vstack([a[:1],np.diff(a,axis=0)]).ravel().tolist(); mp.setdefault(n,len(out)); out.append([q[0]]+a if nm=='marks' else a)
        if nm in t: t[nm]=out
        if nm=='bars' and t.get('dotted'): t['dotted']=[mp[n] for n in t['dotted'] if n in mp]
    ins=lambda x,z,s=.1,m_=0: W3.contains(Point(x*s+o[0],z*s+o[1])) or (m_ and W3.distance(Point(x*s+o[0],z*s+o[1]))<m_)
    for nm in('trees','lamps'):
        if nm not in t: continue
        stays=[not ins(q[0],q[1],.1,.5) for q in t[nm]]; kinds=BOTANY.get('%d_%d'%k,'') if nm=='trees' else ''
        if kinds and len(kinds)==len(stays): BOTANY['%d_%d'%k]=''.join(c for c,s_ in zip(kinds,stays) if s_)   # one letter a tree
        t[nm]=[q for q,s_ in zip(t[nm],stays) if s_]; lost[nm]+=len(stays)-len(t[nm])
    for nm in('things','park'):
        for a in t.get(nm) or {}: n=len(t[nm][a]); t[nm][a]=[q for q in t[nm][a] if not ins(q[0],q[1],.1,.6 if nm=='things' else 1.4)]; lost[a]+=n-len(t[nm][a])
    if 'blocks' in t:
        n=len(t['blocks']); t['blocks']=[q for q in t['blocks'] if not LineString(np.vstack([pts(q,o),pts(q,o)[:1]])).intersection(U).length>1.5]; lost['blocks']+=n-len(t['blocks'])
    keep=[]; sb=t.get('setbacks'); ks=[]
    for n,u in enumerate(t.get('units',[])):
        P=[pts(q,o) for q in u[6]]; g_=shapely.make_valid(Polygon(P[0])) if len(P[0])>2 else Polygon(); a=g_.intersection(W3).area if g_.area>0 else 0
        if a>.22*g_.area or a>60: lost['units']+=1; continue
        keep.append(u); ks.append(n)
    if 'units' in t:
        was=list(dict.fromkeys(u[2] for u in t['units'])); left={u[2] for u in keep}; ka='%d_%d'%k
        if ka in AGE and len(left)<len(was): AGE[ka]=''.join(c for c,b_ in zip(AGE[ka],was) if b_ in left)   # one letter a house
        t['units']=keep
        if sb: t['setbacks']={str(i):sb[str(n)] for i,n in enumerate(ks) if str(n) in sb}
CJ=json.load(open(B0+'city.json')); known={n for t in TILE.values() for n,_ in t.get('names',[])}; listed={q[0] for q in CJ['streets']}; fresh_={e[4] for t in TILE.values() for e in t.get('edges',[]) if len(e)>8 and e[8] and e[4]}
for w in sorted((w for w,u_ in zip(X,tunnel) if u_),key=lambda w:-w['L'][-1]):   # the tunnels get a name on the map and in the search: just inside the way in
    nm=w['t'].get('tunnel:name') or w['t'].get('name') or ''
    if not re.match('T[uú]nel',nm) or nm in listed or nm not in fresh_ or w['L'][-1]<60: continue
    f=min(12/w['L'][-1],.2); q=[float(np.interp(f*w['L'][-1],w['L'],w['q'][:,k])) for k in(0,1)]
    if tk(*q) not in TILE: continue
    a=w['q'][-1]-w['q'][0]; CJ['streets'].append([nm,round(q[0]),round(q[1]),round((math.atan2(a[1],a[0])+(math.pi if a[0]<0 else 0))%(2*math.pi),2),round(w['L'][-1])]); listed.add(nm); print('on the map',CJ['streets'][-1])
CJ['count']=len(listed|fresh_); print('names',CJ['count']); json.dump(CJ,open(OUT+'city.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(AGE,open(OUT+'ages.json','w'),separators=(',',':'),ensure_ascii=False)
if BOTANY: json.dump(BOTANY,open(OUT+'botany.json','w'),separators=(',',':'))
print('taken out of the way',dict(lost),round(time.time()-T1,1))
os.makedirs(OUT,exist_ok=True)
for f,d_ in files.items(): open(OUT+os.path.basename(f),'w').write(json.dumps(d_,separators=(',',':'),ensure_ascii=False))
HJ=json.load(open(B0+'heights.json')); A=np.round(GR*10).astype(int); q=A.copy(); q[:,1:]=np.diff(A,axis=1); q[1:,0]=np.diff(A[:,0]); HJ['d']=q.ravel().tolist(); wet=[GEO[i].buffer(2.5,join_style=2) for i,v,y,c_,sh,t_ in V if y.min()<.6]; wet=polys(unary_union(wet).buffer(6,join_style=2).buffer(-6,join_style=2).simplify(.5)); HJ['dry']=[np.round(np.array(p.exterior.coords)[:-1],1).ravel().tolist() for p in wet if p.area>20]; print('below the sea',len(HJ['dry']),sum(map(len,HJ['dry']))); open(OUT+'heights.json','w').write(json.dumps(HJ,separators=(',',':')))
n0=sum(os.path.getsize(f) for f in files); n1=sum(os.path.getsize(OUT+os.path.basename(f)) for f in files); print('MB',round(n0/1e6,1),'->',round(n1/1e6,1),'largest',sorted((os.path.getsize(OUT+os.path.basename(f)),os.path.basename(f)) for f in files)[-3:],round(time.time()-T1,1))

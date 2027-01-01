"""A river between walls: the Besòs from the Pont del Molinet to the sea.

python tools/passes/river.py WORK [--write]
WORK/river_ways.json are the footpaths by the river from OpenStreetMap (ODbL): [[id, tags, [[x, z], ...]], ...]

The ground of the game is a grid of 16 m, far too coarse for a wall 4 m high, and the map knows only the outline of the water. This asks the
ICGC's bare ground (LiDAR 2021-2023, 1 m, CC BY 4.0) for a section right across every 12 m; WORK keeps the answers. Out of those come
the two walls, the meadows between wall and water, and how high the water stands; bridges are left out and their gap is bridged.
Writes public/world/river.json: `line`, `ring`, `up` and `low` as in seafront.json (src/shared/land.js), `axis` [x, z, level of the water], `water`
its surface tile by tile, somewhat wider than it shows, `bank` the gravel along it, `bed` the water as mapped, and `ponds`, which ponds of the map it replaces. Of the ways down only those named "Entrada" are taken, `ramps`; `paths` and `walks` are the concrete ways of the park, as areas and as
lines with half their width, which the map does not give and is a guess. The footbridge at
Passeig d'Antonio Machado is still being built, so the survey found no deck there and tools/world/rondas/ways_overture.py laid it on the ground: here it gets
its height back, level from one wall to the other. How it will look is a guess, and how deep the river is, is an estimate:
no survey looks under water. Run it again after a change of heights.json."""
from finished import each
from relief import ground
from tiles import area,origin
import json,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box
from shapely.ops import unary_union
import frame as F,catastro as K
W=Path('public/world'); G=16; T=F.TILE; STEP=12; REACH=np.arange(-114,114.1,3); DEEP=.95
# the middle of the river, roughly; the outline of the water puts it right
AXIS=[(4010,-6390),(4040,-6120),(4080,-5870),(4360,-5450),(4560,-5190),(4780,-5010),(4960,-4850),(5110,-4720),(5216,-4682),(5330,-4610),(5447,-4548),(5560,-4470),(5670,-4395),(5760,-4340),(5850,-4270)]
seen=Path(sys.argv[1])/'river.json'; have=json.loads(seen.read_text()) if seen.exists() else {}
P=[(k,n,area(p,origin(k))) for k,t in each(W) for n,(p,_) in enumerate(t.get('pond',[]))]
A=LineString(AXIS); whole=unary_union([g.buffer(.3) for _,_,g in P if g.distance(A)<30]); RIV=max(shapely.get_parts(whole),key=lambda g:g.area)
ponds={}
for k,n,g in P:
    if g.intersection(RIV).area>.5*g.area: ponds.setdefault(k,[]).append(n)
def smooth(v,n):   # a running median, then a running mean; ends keep what they have
    v=np.asarray(v,float); h=n//2; q=np.pad(v,h,mode='edge'); v=np.array([np.nanmedian(q[i:i+n]) for i in range(len(v))]); q=np.pad(v,h,mode='edge'); return np.convolve(q,np.ones(n)/n,'valid')
def frames(L,S):
    a=np.array([L.interpolate(max(0,s-30)).coords[0] for s in S]); b=np.array([L.interpolate(min(L.length,s+30)).coords[0] for s in S]); u=b-a; u/=np.hypot(*u.T)[:,None]; return np.array([L.interpolate(s).coords[0] for s in S]),u,np.c_[-u[:,1],u[:,0]]   # n: to the right of who goes down to the sea
for _ in range(3):   # to the middle between the banks
    S=np.arange(0,A.length+1,20); C,U,N=frames(A,S); m=[]
    for c,n in zip(C,N):
        x=LineString([c-n*90,c+n*90]).intersection(RIV); x=max(shapely.get_parts(x),key=lambda q:q.length,default=None); m.append(np.nan if x is None or x.length<8 else np.dot(np.array(x.centroid.coords[0])-c,n))
    m=np.array(m); i=np.arange(len(m)); ok=~np.isnan(m); A=LineString(C+N*smooth(np.interp(i,i[ok],m[ok]),7)[:,None])
S=np.arange(0,A.length,STEP); C,U,N=frames(A,S); ask=[tuple(c+n*d) for c,n in zip(C,N) for d in REACH]; key=lambda q:'%.1f,%.1f'%q; todo=[q for q in ask if key(q) not in have]
print(round(A.length),'m,',len(S),'sections,',len(todo),'heights to ask for',flush=True)
with ThreadPoolExecutor(24) as ex:
    for q,v in zip(todo,ex.map(lambda q:K.ask(K.BARE,*F.utm(*q)),todo)): have[key(q)]=v
seen.write_text(json.dumps(have)); V=np.array([np.nan if have[key(q)] is None else have[key(q)] for q in ask],float).reshape(len(S),-1)
wet=np.array([[RIV.contains(Point(c+n*d)) for d in REACH] for c,n in zip(C,N)])
# under a bridge the survey guesses: the river seems to rise in the middle
level=np.array([np.nanpercentile(v[w],25) if (w&~np.isnan(v)).sum()>3 else np.nan for v,w in zip(V,wet)]); hump=np.array([np.nanmax(v[w])-l if not np.isnan(l) else 0 for v,w,l in zip(V,wet,level)]); bridge=hump>2.2
def fill(v,bad):
    v=np.where(bad,np.nan,v); i=np.arange(len(v)); ok=~np.isnan(v); return np.interp(i,i[ok],v[ok])
sea=np.isnan(level); level=np.where(sea&(S>A.length-500),.3,level); level=smooth(fill(level,bridge),9); level=np.maximum(np.minimum.accumulate(level),.34)
def bank(side):
    """How far from the middle the wall stands, its top and its foot, and where the water ends."""
    r=REACH[REACH*side>=0]*side; q=np.argsort(r); r=r[q]; o=[]
    for v,w in zip(V,wet):
        v,w=v[REACH*side>=0][q],w[REACH*side>=0][q]; e=r[w].max() if w.any() else np.nan; best=None
        for i in range(len(r)-4):
            if not(r[i]>(e if e==e else 0)+3 and r[i]>28): continue
            if np.nanmax(v[i+1:i+4])-v[i]>1.7: best=i; break
        if best is None: o.append((np.nan,)*3+(e,)); continue
        j=best; k=j+1+int(np.argmax([v[j+1+t]-v[j+t] for t in range(3)])); o.append(((r[k-1]+r[k])/2,np.nanmax(v[k:k+4]),np.nanmin(v[max(0,j-2):j+1]),e))
    d,top,foot,e=np.array(o).T; near=np.abs(d-smooth(fill(d,bridge),15))<9; print('side',side,'found',round(100*np.mean(~np.isnan(d))),'% of the sections, off the line',int((~near&~np.isnan(d)).sum())); bad=bridge|~near
    return [smooth(fill(x,bad),n) for x,n in((d,7),(top,11),(foot,11))]+[smooth(fill(e,bridge),5)]
B={s:bank(s) for s in(-1,1)}
END=np.clip(np.minimum(S,S[-1]-S)/70,0,1)   # at both ends the two grounds run together
for i in range(0,len(S),24): print(round(S[i]),C[i].round().tolist(),'water',round(level[i],1),*(('L' if s<0 else 'R')+' wall at %.0f, top %.1f, foot %.1f, water to %.0f'%tuple(x[i] for x in B[s]) for s in(-1,1)))
wall={s:C+N*(s*B[s][0])[:,None] for s in(-1,1)}; ring=Polygon(np.r_[wall[-1],wall[1][::-1]]); assert ring.is_valid
WL={s:LineString(wall[s]) for s in(-1,1)}; mid=LineString(C); river=RIV.intersection(ring).buffer(.1)
h,Z=ground(W); nz,nx=h.shape
up=[];low=[]; b=ring.buffer(36).bounds
for j in range(int(b[1]//G),int(b[3]//G)+2):
    for i in range(int(b[0]//G),int(b[2]//G)+2):
        p=Point(i*G,j*G); inn=ring.contains(p); far=ring.exterior.distance(p); side=min((-1,1),key=lambda s:WL[s].distance(p)); far=WL[side].distance(p)
        if not inn and far>34: continue
        at=lambda v:float(np.interp(mid.project(p),S,v)); w,top,foot,e=(at(v) for v in B[side]); k=at(END); y=at(level); was=h[j-Z['z0'],i-Z['x0']]; n=(j-Z['z0'])*nx+i-Z['x0']; o=mid.distance(p)
        if not inn and mid.project(p) in(0,mid.length): continue
        a=was+(k*(top-was) if inn else k*np.clip((34-far)/16,0,1)*(top-was)) if not inn or far<28 else was
        if inn: v=min(foot,max(y+.7,foot-.7)); v=y-DEEP if o<max(e-3,11) else v+(foot-v)*np.clip((o-e)/max(1,w-e),0,1)
        else: v=foot
        l=was+k*(v-was) if inn or far<28 else was
        if round(a,1)!=round(was,1): up.append([n,round(a*10)])
        if round(l,1)!=round(a if not inn else was,1) or round(a,1)!=round(was,1): low.append([n,round(l*10)])
def tiles(g):
    o={}
    for i in range(int(g.bounds[0]//T),int(g.bounds[2]//T)+1):
        for j in range(int(g.bounds[1]//T),int(g.bounds[3]//T)+1):
            q=[p for p in shapely.get_parts(g.intersection(box(i*T,j*T,i*T+T,j*T+T))) if p.geom_type=='Polygon' and p.area>1]
            if q: o[f'{i}_{j}']=[[[round(float(v),1) for c in np.array(r.coords)[:-1]-(i*T,j*T) for v in c] for r in(p.exterior,*p.interiors)] for p in q]
    return o
ramps=[]
for n,t,g in json.loads((Path(sys.argv[1])/'river_ways.json').read_text()):
    if not t.get('name','').startswith('Entrada'): continue
    l=LineString(g); q=l.intersection(ring)
    if q.length<12: continue
    q=shapely.line_merge(q) if q.geom_type!='LineString' else q; q=max(shapely.get_parts(q),key=lambda p:p.length); c=np.array(q.coords)
    if ring.exterior.distance(Point(c[0]))>.5: c=c[::-1]
    s=min((-1,1),key=lambda s:WL[s].distance(Point(c[0]))); q=LineString(c); out=WL[s].distance(Point(c[0]))
    if out>2.5: print('not at the wall:',t['name'],round(out,1)); continue
    if out>.6: q=LineString([WL[s].interpolate(WL[s].project(Point(c[0]))).coords[0],*c])
    q=[np.array(q.interpolate(v).coords[0]) for v in np.linspace(0,q.length,max(3,round(q.length/8)+1))]
    for i in range(1,len(q)):   # the map draws them on the wall itself: they go beside it
        w=np.array(WL[s].interpolate(WL[s].project(Point(q[i]))).coords[0]); u=N[int(np.argmin(np.hypot(*(C-q[i]).T)))]*-s; q[i]=w+u*max(2.7,float((q[i]-w)@u))
    ramps.append(q)
paths=[(1.5 if t['highway']=='footway' else 1.25,q) for n,t,g in json.loads((Path(sys.argv[1])/'river_ways.json').read_text()) if t.get('surface')=='concrete' and 'Parc' in t.get('name','') and not t.get('bridge') for q in shapely.get_parts(LineString(g).intersection(ring)) if q.length>3]
lay=unary_union([q.buffer(h,cap_style='flat',quad_segs=2) for h,q in paths]).difference(unary_union([LineString(r).buffer(2) for r in ramps])).difference(river.buffer(3))
walks={}
for h,q in paths:
    for i in range(int(q.bounds[0]//T),int(q.bounds[2]//T)+1):
        for j in range(int(q.bounds[1]//T),int(q.bounds[3]//T)+1):
            for p in shapely.get_parts(q.intersection(box(i*T,j*T,i*T+T,j*T+T))):
                if p.length>1: walks.setdefault(f'{i}_{j}',[]).append([h,[round(float(v),1) for c in np.array(p.coords)-(i*T,j*T) for v in c]])
r2=lambda c:[[round(float(x),2),round(float(z),2)] for x,z in c]
out=dict(paths=tiles(lay),walks=walks,ramps=[r2(r) for r in ramps],line=[*r2(wall[-1]),None,*r2(wall[1])],ring=[v for c in r2(np.array(ring.exterior.coords)[:-1]) for v in c],up=up,low=low,axis=[[round(float(x),1),round(float(z),1),round(float(y),2)] for(x,z),y in zip(C,level)][::2],
    water=tiles(river.buffer(11).intersection(ring).simplify(.2)),bank=tiles(river.buffer(5).intersection(ring).simplify(.2)),bed=tiles(river.simplify(.1)),ponds={k:l for k,v in ponds.items() if(l:=[n for n in v if next(g for a,m,g in P if a==k and m==n).intersection(ring).area>.7*next(g for a,m,g in P if a==k and m==n).area])})
print(len(up),'heights above,',len(low),'below;',len(out['water']),'tiles of water; ponds',out['ponds'])
if '--write' in sys.argv:
    a,b=np.array([5407,-4495.]),np.array([5488,-4617.]); L=np.hypot(*(b-a)); u=(b-a)/L; ends=[float(np.interp(mid.project(Point(p)),S,B[s][1])) for p,s in((a,1),(b,-1))]; f=W/'6_-6.json'; t=json.loads(f.read_text()); n=0
    for k,q in t.items():
        v=q.get('road',{}).get('v',[]); o=np.array([int(c)*T for c in k.split('_')],float)
        for i in range(0,len(v),3):
            d=np.array(v[i:i+2])/100+o-a; s=float(d@u)
            if -1<s<L+1 and abs(d[1]*u[0]-d[0]*u[1])<3: v[i+2]=round(100*(np.interp(s,[0,L],ends)+.2)); n+=1
        for w in q.get('road',{}).get('w',[]):   # its edges: [kind, x, z, x, z, foot, foot, top, top]
            d=np.array(w[1:5]).reshape(2,2)/100+o-a; s=d@u
            if ((-1<s)&(s<L+1)).all() and (abs(d[:,1]*u[0]-d[:,0]*u[1])<3).all(): y=[round(100*(np.interp(v,[0,L],ends)+.2)) for v in s]; w[0]=2; w[5:9]=[y[0]-70,y[1]-70,*y]
    f.write_text(json.dumps(t,ensure_ascii=False,separators=(',',':'))); print(n,'corners of the footbridge raised to',[round(e,1) for e in ends])
    (W/'river.json').write_text(json.dumps(out,separators=(',',':'))); print((W/'river.json').stat().st_size,'bytes')

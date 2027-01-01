"""Sets the café terraces where a city says where they are allowed, the street kiosks, and the walks down the ramblas.
Usage: CITY=<city> python tools/passes/terraces.py WORK [--write]
Terraces  A city that publishes its permits reads them in cities/<city>/tools/terraces.py: permits(WORK) gives rows of (x, z, tables), one for each door.
          The tables take the nearest free pavement, in rows along the house, clear of doors, lanes, bike lanes, crossings, trees and what
          else stands there. In a narrow street without a kerb they keep to the side, so that the middle stays open, and no terrace lies across a
          roadway from its door, except on a rambla or
          another strip of pavement wide enough for one. No table stands on a narrow strip with a roadway on both sides. A row of `things.table` is [x, z, turn, which terrace, parasol].
          Tables farther than 400 m from any permit stay as they are, and so do all of them where a city has no permits; there only those go that stand in a walk.
Kiosks    cities/<city>/kiosks.json, rows of [x, z, kind, how far it may be moved]. Without it they come from Overture Maps: WORK holds place.json and
          building.json of tools/fetch/fetch_overture.py, and `kiosks` in the city's known.json has the words that tell a press kiosk and a flower stall by its name.
          A row of `things.kiosk` is [x, z, turn, kind], turned like a bench; kind 0 press, 1 flowers.
Walks     The long islands of pavement between two roadways, the ramblas: `walks` holds loops down their middle, [half the width, ring], for those
          who stroll there. Tables and kiosks keep to the sides. An island counts if a street runs along both its sides and it is hardly lawn; with
          `every_island` in the city's known.json any long island does, for a map that draws its ramblas as parks.
May be run again: it lays everything anew. Afterwards run tools/passes/clear_lanes.py --write and tools/passes/build_lamps.py."""
from repo import ROOT,known,own,world
from finished import Squares
from overture import name,rows
from tiles import ground_edges,origin,outlines,own_side,run,steps,tile_of,way
import collections as C,json,math,os,re,subprocess,sys
from concurrent.futures import ProcessPoolExecutor
import cv2,numpy as np,shapely
from PIL import Image,ImageDraw
from scipy.spatial import cKDTree
import frame
WORK=sys.argv[1]; WRITE='--write' in sys.argv; WORLD=os.path.join(world(),''); city=own(frame.CITY,'terraces')
T=400; M=40; R=4; N=(T+2*M)*R          # a tile, what is looked at round it, points a metre
STEP=(2.15,2.05); MOST=36; REACH=26    # from table to table, tables of one terrace at most, how far from the door
WALL,KERB,THING,LANE,BIKE=3.35,1.15,1.0,2.1,1.9
NARROW,SIDE_OF,SIDEWAY,BROAD=7,(1.0,2.4),3.0,4   # half the width of a narrow street, how far off the wall its tables stand, no kerb this near
squares=Squares(WORLD); W=squares.tiles

AROUND=np.array([np.outer(f(np.arange(16)*math.pi/8),np.arange(1,7.5,.25)) for f in(np.cos,np.sin)])   # rays of 7 m, 16 ways

def kiosks():
    """[(x, z, kind, how far it may be moved)]"""
    listed=os.path.join(ROOT,'cities',frame.CITY,'kiosks.json')
    if os.path.exists(listed): return json.load(open(listed))['kiosks']
    words=[re.compile(w,re.I) for w in known('kiosks')]; out=[]
    if not words: return out
    kind=lambda n:next((k for k,w in enumerate(words) if w.search(n)),None)
    boxes=[(name(r),frame.geom(r).centroid) for r in rows(WORK,'building') if r.get('class')=='kiosk']; near=shapely.STRtree([p for _,p in boxes])
    found=[(p.x,p.y,kind(n),6) for n,p in boxes if kind(n) is not None]            # drawn on the map with its name
    for r in sorted(rows(WORK,'place'),key=lambda r:-(r.get('confidence') or 0)):
        k=kind(name(r)); what=(r.get('taxonomy') or {}).get('primary') or r.get('basic_category') or ''
        if k is None or what not in SOLD[k] or (r.get('confidence') or 0)<.5 or r.get('operating_status') in('permanently_closed','temporarily_closed'): continue
        p=frame.geom(r); i=near.query_nearest(p,max_distance=15)
        if len(i): q=boxes[i[0]][1]; found.append((q.x,q.y,k,6))
        elif k==0: found.append((p.x,p.y,k,25))                                    # flowers are sold in shops as well: only where a kiosk is drawn
    for x,z,k,most in found:
        if not any(math.hypot(x-a,z-b)<20 for a,b,*_ in out): out.append((round(x,1),round(z,1),k,most))
    return out
SOLD=[('newspaper_and_magazines_store','kiosk'),('florist','flowers_and_gifts_store','floral_designer','kiosk')]   # Overture's categories, by kind
def rails():
    if not os.path.exists(WORLD+'tram.json'): return []
    js="import {readFileSync} from 'node:fs';import {tramNetwork} from './src/transit/tramNetwork.js';const {timetable}=tramNetwork(JSON.parse(readFileSync(process.argv[1])));console.log(JSON.stringify(timetable.paths.map(p=>p.flatMap(q=>[q[0],q[1]]))))"
    return [np.array(p).reshape(-1,2) for p in json.loads(subprocess.check_output(['node','--input-type=module','-e',js,WORLD+'tram.json'],cwd=ROOT))]
METRO=json.load(open(WORLD+'metro.json')); PLATFORMS=json.load(open(WORLD+'platforms.json'))
RAILS=rails(); SIZE=dict(bench=.9,rack=1.8,bus=2.6,flag=1.6,fount=.7,basket=.3,signal=.3,bins=.9)

ISLES=[]; SIDE=4.3     # the middles of the ramblas, and how much of either side is for trees, tables and kiosks
def isles():
    pave=[]; house=[]
    for k,t in W.items():
        o=origin(k)
        pave+=[shapely.make_valid(shapely.Polygon(run(r[0],o),[run(h,o) for h in r[1:] if len(h)>5])) for r in t.get('raised',[]) if len(r[0])>5]
        house+=[shapely.make_valid(shapely.Polygon(run(u[6][0],o))) for u in t.get('units',[]) if u[6] and len(u[6][0])>5]
    H=shapely.STRtree(house); out=[]
    alone=lambda p:450<p.area<40000 and not any(house[i].intersection(p).area>60 for i in H.query(p,predicate='intersects'))
    whole=shapely.get_parts(shapely.union_all(shapely.buffer(pave,.06))); fine=[p for p in whole if alone(p)]; F=shapely.STRtree(fine)
    # one that runs into a square at its end counts from the edge of a tile on
    for p in fine+[q for p in pave for r in shapely.get_parts(p) for q in shapely.get_parts(r) if q.geom_type=='Polygon' and q.area>1500 and alone(q) and not len(F.query(q.representative_point(),predicate='intersects'))]:
        for m in shapely.get_parts(shapely.Polygon(p.exterior).buffer(-SIDE,join_style=2).buffer(-.45).buffer(.45)):
            r=m.minimum_rotated_rectangle
            if m.is_empty or r.geom_type!='Polygon': continue
            c=np.array(r.exterior.coords); a,b=sorted((math.dist(c[0],c[1]),math.dist(c[1],c[2])))
            if b<45 or m.area/b>22: continue
            # in lengths that one can see the end of
            e=(c[1]-c[0]) if math.dist(c[0],c[1])>a+1e-6 else (c[2]-c[1]); e=e/np.hypot(*e); n=math.ceil(b/150); mid=c[:4].mean(0); nrm=np.array([-e[1],e[0]])
            for i in range(n):
                u,v=-b/2+b*i/n,-b/2+b*(i+1)/n; cut=shapely.Polygon([mid+e*u-nrm*99,mid+e*v-nrm*99,mid+e*v+nrm*99,mid+e*u+nrm*99])
                for q in shapely.get_parts(m.intersection(cut)):
                    q=q.simplify(.4) if q.geom_type=='Polygon' else q
                    if q.geom_type=='Polygon' and q.length>70 and len(q.exterior.coords)<40: out.append((q,2*q.area/q.length))
    return out

def ramblas(isles):
    """Those with a street along both sides, and little lawn."""
    lawn=[]; ways=[]
    for k,t in W.items():
        o=origin(k); lawn+=outlines((p for n,p in t.get('green',[]) if not n.startswith('setts')),o)
        ways+=[shapely.LineString(run(e[5],o)) for e in ground_edges(t) if e[6] and len(e[5])>3]
    LT,ET=shapely.STRtree(lawn),shapely.STRtree(ways); out=[]
    for q,half in isles:
        if sum(lawn[i].intersection(q).area for i in LT.query(q,predicate='intersects'))>.3*q.area: continue
        c=np.array(q.minimum_rotated_rectangle.exterior.coords); a,b=c[1]-c[0],c[2]-c[1]; along,across=(a,b) if np.hypot(*a)>np.hypot(*b) else (b,a)
        n=max(4,round(np.hypot(*along)/8)); wide=np.hypot(*across); u=across/wide; mid=c[:4].mean(0); seen=[0,0,0]
        for f in (np.arange(n)+.5)/n-.5:
            m=mid+along*f; cut=shapely.LineString([m-u*wide,m+u*wide]).intersection(q)
            if cut.is_empty: continue
            x,z=cut.centroid.coords[0]; seen[2]+=1
            for side in(0,1): ray=shapely.LineString([(x,z),np.array([x,z])+u*(1-2*side)*(cut.length/2+SIDE+9)]); seen[side]+=len(ET.query(ray,predicate='intersects'))>0
        if seen[2] and min(seen[:2])>=.7*seen[2]: out.append((q,half))
    return out

class Ground:
    """What lies on a tile and round it, drawn as a picture for each kind of thing, R points a metre. Shapes come in metres from the corner of a tile that itself lies at s."""
    KINDS=('house','pave','soft','thing','lane','bike','isle','way')
    def __init__(self): self.img={n:Image.new('1',(N,N)) for n in self.KINDS}; self.draw={n:ImageDraw.Draw(i) for n,i in self.img.items()}
    def px(self,q,s): return [tuple(v) for v in (np.asarray(q)+s+M)*R]
    def area(self,n,rings,s):
        for h,r in enumerate(run(r,0) for r in rings if len(r)>5): self.draw[n].polygon(self.px(r,s),fill=0 if h else 1)
    def disc(self,p,r,s): (x,z),=self.px([p],s); self.draw['thing'].ellipse((x-r*R,z-r*R,x+r*R,z+r*R),fill=1)
    def line(self,n,q,w,s): self.draw[n].line(self.px(q,s),fill=1,width=max(1,round(w*R)))
    def things(self,t,s):
        """Whatever stands on a tile and takes up room."""
        spots=[(r,.25) for r in t.get('trees',[])]+[(r,.2) for r in t.get('lamps',[])]+[(r,.1) for r in t.get('signs',[]) if r[2] in(1,5)]
        spots+=[(r,SIZE[n]) for n,l in t.get('things',{}).items() if n in SIZE for r in l]
        for r,size in spots: self.disc((r[0]/10,r[1]/10),size,s)
        for r in t.get('things',{}).get('dock',[]):
            for v in np.arange(-r[4]*.36-.6,r[4]*.36+.1,.6): self.disc((r[0]/10+math.cos(r[2])*v-math.sin(r[2])*.8,r[1]/10+math.sin(r[2])*v+math.cos(r[2])*.8),1.1,s)
        for n,w in(('posts',2),('seps',3)):
            for p in(p for row in t.get(n,[]) for p in np.array(row[1:]).reshape(-1,w)[:,:2].cumsum(0)/10): self.disc(p,.1,s)
    def streets(self,t,s):
        for e in ground_edges(t):
            q=way(e,0)
            if len(q)<2: continue
            g=shapely.LineString(q); off=[v/10 for v in e[6]]
            for v in off if e[2] else [w for v in own_side(off,e[3]/10) for w in(v,-v)]:
                for h in shapely.get_parts(g.offset_curve(v) if v else g):
                    if not h.is_empty: self.line('lane',shapely.get_coordinates(h),.3,s); self.line('way',shapely.get_coordinates(h),.6,s)
    def tile(self,t,s):
        for n,shapes in(('house',(u[6] for u in t.get('units',[]))),('soft',(g[1] for g in t.get('green',[]))),('soft',(g[0] for g in t.get('pond',[]))),('soft',([r] for r in t.get('dogs',[])))):
            for r in shapes: self.area(n,r,s)
        self.things(t,s)
        for b in t.get('bars',[]): self.line('thing',run(b,0),4.5,s)
        for c in t.get('cycle',[]): self.line('bike',run(c,0),.3,s)
        self.streets(t,s)
    def network(self,o):
        """The metro's stairs, the tram's rails and platforms, and the ramblas, which the city's files hold in metres of the city."""
        here=np.zeros(2); low,high=o-M,o+T+M
        near=lambda x0,z0,x1,z1:x1>=low[0] and x0<=high[0] and z1>=low[1] and z0<=high[1]
        for a in(a for r in METRO for a in((r[0],r[1]),*(((r[5],r[6]),) if len(r)>5 else ()))):
            if near(*a,*a): self.disc(np.array(a)-o,2.9,here)
        for p in RAILS:
            if near(*p.min(0),*p.max(0)): self.line('lane',p-o,2.4,here)
        for q in(run(ring,0) for _,ring,_ in PLATFORMS if len(ring)>5):
            if any(near(*p,*p) for p in q): self.draw['soft'].polygon(self.px(q-o,here),fill=1)
        for q,_ in ISLES:
            if near(*q.bounds): self.draw['isle'].polygon(self.px(np.array(q.exterior.coords)-o,here),fill=1)

def far(a):
    """How far it is from each point to the nearest marked one, 40 m at most."""
    return np.minimum(cv2.distanceTransform((~a).astype(np.uint8),cv2.DIST_L2,5)/R,40) if a.any() else np.full(a.shape,40,np.float32)
def holds(a,radius):
    """The ground that a disk of that many metres fits into."""
    return cv2.morphologyEx(a.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*radius*R+1,)*2)).astype(bool)
def fields(k):
    """How far it is from each point to a wall, to where the pavement ends, to the nearest thing, lane and bike lane."""
    ground=Ground(); i,j=map(int,k.split('_')); near=[(f'{i+a}_{j+b}',np.array([a*T,b*T],float)) for a in(-1,0,1) for b in(-1,0,1) if f'{i+a}_{j+b}' in W]
    for m,s in near:
        for r in W[m].get('raised',[]): ground.area('pave',r,s)
    for m,s in near: ground.tile(W[m],s)
    ground.network(origin(k)); A={n:np.array(v,bool) for n,v in ground.img.items()}
    # open ground that no disk of NARROW metres fits into, between the houses
    return dict(house=A['house'],wall=far(A['house']),edge=far(~(A['pave']|A['house'])|A['soft']),thing=far(A['thing']),lane=far(A['lane']),bike=far(A['bike']),isle=far(A['isle']),narrow=~A['house']&~holds(~A['house'],NARROW),way=A['way'],broad=holds(A['pave']&~A['house'],BROAD))

class Tile:
    """A tile that is being furnished: its fields, and what stands there by now."""
    def __init__(self,k): self.o=origin(k); self.f=fields(k); self.stands=[]; self.taken=[]; self.tables=[]; self.stat=C.Counter()
    def at(self,x,z):
        """Places of the city as indices of the fields."""
        return tuple(np.clip(((np.asarray(v)-c+M)*R).astype(int),0,N-1) for v,c in((z,self.o[1]),(x,self.o[0])))
    def inside(self,x,z): o=self.o; return (x>=o[0]+1)&(x<o[0]+T-1)&(z>=o[1]+1)&(z<o[1]+T-1)
    def clear(self,q,**least):
        """Whether each of the places q is at least so far from what the fields tell of."""
        return np.logical_and.reduce([self.f[n][q]>=v for n,v in least.items()])
    def kiosk(self,x,z,kind,most):
        """Near the kerb, with its back to it."""
        g=np.arange(-most,most+.1,.5); X,Z=(v.ravel()+c for v,c in zip(np.meshgrid(g,g),(x,z))); X,Z=np.round(X,1),np.round(Z,1); q=self.at(X,Z); edge=self.f['edge']
        ok=self.inside(X,Z)&self.clear(q,edge=1.75,wall=4,thing=1.75,lane=2.9,bike=2.6,isle=1.9)&(edge[q]<14)
        if self.stands: ok&=cKDTree([s[:2] for s in self.stands]).query(np.c_[X,Z])[0]>6
        d=np.hypot(X-x,Z-z); ok&=d<=most; cost=np.where(ok,d+1.6*np.maximum(0,edge[q]-2.2),1e9); i=int(cost.argmin())
        if cost[i]>1e8: self.stat['kiosks without room']+=1; return
        x,z=float(X[i]),float(Z[i]); h=np.arange(-3,3.1,.5); a,b=(v.ravel() for v in np.meshgrid(h,h)); e=edge[self.at(x+a,z+b)]; gx,gz=float((a*e).sum()),float((b*e).sum())   # away from the kerb
        yaw=math.atan2(gx,gz) if math.hypot(gx,gz)>1e-3 else 0.; self.stands.append((x,z,-yaw,kind)); self.stat['kiosks']+=1
    def along_wall(self,x,z):
        """The way of the nearest wall: rows of tables run along it."""
        ys,xs=np.mgrid[-24:25,-24:25]; r,c=(int(v[0]) for v in self.at([x],[z])); r=np.clip(ys.ravel()+r,1,N-2); c=np.clip(xs.ravel()+c,1,N-2); H=self.f['house'].astype(np.int8); gx=H[r,c+1]-H[r,c-1]; gz=H[r+1,c]-H[r-1,c]
        if not np.any(gx|gz): return 0.
        t4=np.arctan2(gz,gx)*4; return math.atan2(np.sin(t4).sum(),np.cos(t4).sum())/4
    def served(self,x,z,X,Z,d,s):
        """Whether a waiter gets from the door at (x, z) to the table at (X, Z), d metres off and s in the fields, without passing a house or a roadway."""
        f=np.linspace(0,1,int(d*2)+2); q=self.at(X+(x-X)*f,Z+(z-Z)*f); w=self.f['house'][q]
        if w.any() and d*(1-f[np.argmax(w)])>4: return False      # the permit itself may lie a little inside
        return self.f['isle'][s]<=SIDE+1 or self.f['broad'][s] and self.f['wall'][s]>=6 or not self.f['way'][q][d*(1-f)>4].any()
    def between(self,X,Z):
        """Whether a place has a roadway on either side."""
        hit=self.f['way'][self.at(X+AROUND[0],Z+AROUND[1])].any(1); return (hit&np.roll(hit,len(hit)//2)).any()
    def free(self,x,z,X,Z,d):
        """Which of the places a table may take, for a door at (x, z)."""
        f=self.f; s=self.at(X,Z); side=f['narrow'][s]&(f['edge'][s]>SIDEWAY)
        ok=(d<=REACH)&self.inside(X,Z)&np.where(side,(f['wall'][s]>=SIDE_OF[0])&(f['wall'][s]<=SIDE_OF[1]),f['wall'][s]>=WALL)&self.clear(s,edge=KERB,thing=THING,lane=LANE,bike=BIKE,isle=.9)
        if self.stands: ok&=cKDTree([s_[:2] for s_ in self.stands]).query(np.c_[X,Z])[0]>3.6
        if self.taken: ok&=cKDTree(self.taken).query(np.c_[X,Z])[0]>2.0
        for e in np.flatnonzero(ok):
            at=(s[0][e],s[1][e]); ok[e]=self.served(x,z,X[e],Z[e],d[e],at) and (f['broad'][at] or not self.between(X[e],Z[e]))
        return ok
    def terrace(self,x,z,n,door):
        self.stat['tables allowed']+=n; n=min(n,MOST); turn=self.along_wall(x,z)
        ca,sa=math.cos(turn),math.sin(turn); I=np.arange(-13,14); u,v=(w.ravel() for w in np.meshgrid(I,I)); best=None
        for du,dv in((0,0),(.5,0),(0,.5),(.5,.5),(.25,.25),(.75,.25),(.25,.75),(.75,.75)):
            a,b=(u+du)*STEP[0],(v+dv)*STEP[1]; X,Z=np.round(x+a*ca-b*sa,1),np.round(z+a*sa+b*ca,1); d=np.hypot(X-x,Z-z); e=np.flatnonzero(self.free(x,z,X,Z,d))
            if not len(e) or n<1: continue
            # close to the first table rather than round about the door
            f=e[np.argmin(d[e])]; e=e[np.argsort(np.hypot(X[e]-X[f],Z[e]-Z[f])+.35*d[e],kind='stable')][:n]; cost=(len(e),-float(d[e].mean()))
            if best is None or cost>best[0]: best=(cost,[(float(X[i]),float(Z[i]),int(u[i]+v[i])%2) for i in e])
        if not best: self.stat['terraces without room']+=1; return
        rnd=np.random.default_rng(door); shade=rnd.random()<.72; self.stat['terraces']+=1
        for X,Z,odd in best[1]: self.taken.append((X,Z)); self.tables.append([*self.dm(X,Z),round(float(turn+rnd.integers(4)*math.pi/2+rnd.normal()*.12)%6.283,2),door%997,int(shade and not odd)]); self.stat['tables']+=1
    def dm(self,x,z): return [round((x-self.o[0])*10),round((z-self.o[1])*10)]
def lay(job):
    k,cafes,kiosks=job; tile=Tile(k)
    for q in kiosks: tile.kiosk(*q)
    for q in cafes: tile.terrace(*q)
    return k,tile.tables,[[*tile.dm(x,z),round(a,2),kind] for x,z,a,kind in tile.stands],tile.stat

if __name__=='__main__':
    ISLES[:]=isles() if known('every_island',False) else ramblas(isles()); P=city.permits(WORK) if city else []; near=cKDTree([p[:2] for p in P]) if P else None; jobs=C.defaultdict(lambda:([],[]))
    if not P: SIZE['table']=1.9     # the tables stay, so kiosks keep clear of them
    for n,(x,z,m) in enumerate(sorted(P,key=lambda p:(p[2],p[0],p[1]))):
        if tile_of(x,z) in W: jobs[tile_of(x,z)][0].append((x,z,m,n+1))
    for x,z,kind,most in kiosks():
        if tile_of(x,z) in W: jobs[tile_of(x,z)][1].append((x,z,kind,most))
    stat=C.Counter(); dirty=set()
    # what stood there by chance goes, wherever the city's list reaches
    for k,t in W.items():
        th=t.get('things',{}); l=th.get('table',[]); o=origin(k); stat['tables before']+=len(l)
        if l and P: keep=[r for r,d in zip(l,near.query(np.array([r[:2] for r in l])/10+o)[0]) if d>400]; th['table']=keep; stat['tables of other towns']+=len(keep); len(keep)<len(l) and dirty.add(k)
        if [v for v in (th.pop('kiosk',None),t.pop('walks',None)) if v]: dirty.add(k)
    with ProcessPoolExecutor(os.cpu_count()) as ex:
        for k,tables,stands,s in ex.map(lay,[(k,*v) for k,v in sorted(jobs.items())],chunksize=2):
            th=W[k].setdefault('things',{}); th['table']=th.get('table',[])+tables; stat+=s; dirty.add(k)
            if stands: th['kiosk']=stands
    for q,half in ISLES:
        c=q.representative_point(); k=tile_of(c.x,c.y)
        if k in W and not P and (l:=W[k].get('things',{}).get('table')):    # nobody strolls through invented tables
            shapely.prepare(q); keep=[r for r,hit in zip(l,shapely.contains_xy(q,np.array([r[:2] for r in l])/10+origin(k))) if not hit]; stat['tables taken off a walk']+=len(l)-len(keep); W[k]['things']['table']=keep
        if k in W: W[k].setdefault('walks',[]).append([round(half*10),*steps(np.array(q.exterior.coords)[:-1],origin(k))]); dirty.add(k); stat['walks along ramblas']+=1
    for k in dirty:
        if (th:=W[k].get('things')) and not th.get('table'): th.pop('table',None)
    for a,n in stat.items(): print(f'{n:6} {a}')
    if WRITE:
        squares.save(dirty)
        print('now run tools/passes/clear_lanes.py --write and tools/passes/build_lamps.py')

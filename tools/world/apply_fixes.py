"""What a person has set by hand on the finished squares, after photographs or a register: read from the city's fixes and written into the squares.

CITY=<city> python tools/world/apply_fixes.py NAME... [--write]

cities/<city>/fixes/NAME.json holds what was set and why: `about`, and under `steps` what to do, in order. Each step names what it does in `do`
(the functions below) and may run again. Without --write nothing is saved. Run it after whatever builds those squares anew.

Places are metres in the game's frame. A shape is a list of corners (a ring), or {"way": points, "width": metres}, {"line": points, "reach": metres},
{"circle": [x, z, radius]}, {"ring": corners, "margin": metres} or {"union": shapes}, see shape()."""
import collections as C,json,math,os,sys
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box
from repo import ROOT,world as folder
from open_bridges import grid,heights as levels
from tiles import ground_edges,run,tile_of,walls as along

T=400
class World:
    """The files of the city's world, read once and written back as they were written."""
    def __init__(self,path): self.path=path; self.files={}; self.ends={}; self.changed=set()
    def __call__(self,name):
        if name not in self.files:
            with open(os.path.join(self.path,name),encoding='utf-8') as f: text=f.read()
            self.files[name]=json.loads(text); self.ends[name]='\n' if text.endswith('\n') else ''
        return self.files[name]
    def square(self,key,write=True):
        """The square of 400 m `key`, or None where there is none."""
        i,j=map(int,key.split('_')); name=f'{i//2}_{j//2}.json'
        if not os.path.exists(os.path.join(self.path,name)): return None
        if write: self.changed.add(name)
        return self(name).get(key)
    def save(self):
        for name in self.changed:
            with open(os.path.join(self.path,name),'w',encoding='utf-8') as f: f.write(json.dumps(self.files[name],ensure_ascii=False,separators=(',',':'))+self.ends[name])

def origin(key): return np.array([int(v)*float(T) for v in key.split('_')])
def line(packed,o=0): return np.array(packed,float).reshape(-1,2).cumsum(0)/10+o   # decimetres, each corner counted from the one before
def polygon(packed,o): r=[line(r,o) for r in packed]; return Polygon(r[0],r[1:]).buffer(0)
def delta(ring,o,tidy):
    q=np.round((np.array(ring.coords)[:-1]-o)*10).astype(int)
    if tidy: q=q[np.r_[True,np.any(np.diff(q,axis=0),axis=1)]]   # without the corners that fall on the one before
    return np.diff(q,axis=0,prepend=0).ravel().tolist()
def rings(g,o,tidy=True): return [[delta(p.exterior,o,tidy),*(delta(h,o,tidy) for h in p.interiors)] for p in shapely.get_parts(g) if p.geom_type=='Polygon' and p.area>1]
def decimetres(p,o): return [round((p[0]-o[0])*10),round((p[1]-o[1])*10)]
def near(p,spots,reach): return any((a-p[0])**2+(b-p[1])**2<reach*reach for a,b in spots)

def patches(count,seed,x,z,radius):
    """Dry patches of uneven outline. How many there are is by eye, where they lie is chance."""
    r=np.random.default_rng(seed)
    return [Polygon([(a+q*k*math.cos(i*math.pi/6)*1.5,b+q*k*math.sin(i*math.pi/6)*.8) for i,k in enumerate(r.uniform(.35,1.25,12))]).buffer(0)
            for a,b,q in zip(r.uniform(*x,count),r.uniform(*z,count),r.uniform(*radius,count))]
def shape(s):
    if isinstance(s,list): return Polygon(s)
    if 'way' in s: g=LineString(s['way']).buffer(s['width']/2,cap_style='flat')
    elif 'line' in s: g=LineString(s['line']).buffer(s['reach'],cap_style=s.get('ends','round'))
    elif 'circle' in s: x,z,r=s['circle']; g=Point(x,z).buffer(r)
    elif 'ring' in s: g=Polygon(s['ring']).buffer(s['margin']) if s.get('margin') else Polygon(s['ring'])
    else: g=shapely.union_all([q for p in s['union'] for q in (patches(**p['patches']) if 'patches' in p else [shape(p)])])
    if 'round' in s: g=g.buffer(s['round']).buffer(-s['round']).simplify(s['simplify'])   # corners rounded off
    if 'minus' in s: m=shape(s['minus']); g=g.difference(m.buffer(s['by']) if s.get('by') else m)
    return g

# ---- trees

def tree_kinds(W,squares,rules,otherwise,least=None):
    """The kinds of the trees in botany.json, a letter a tree. The first rule that holds for a tree says its kind: `in` shapes it must all
    lie in, `not_in` one it must not, `was` the letter it has, and `kind` or `mix`, a list of [share in a hundred, kind] handed out by where
    the tree stands. Others keep what they have (`otherwise` "keep", new ones "-"; "species": by the tree's own kind) or get "-" ("none"). `least`: {square: {letter: how many at least}}."""
    B=W('botany.json'); W.changed.add('botany.json')
    for rule in rules: rule['shapes']=[shape(s) for s in rule.get('in',[])]; rule['out']=shape(rule['not_in']) if 'not_in' in rule else None
    for key in squares:
        t=W.square(key,write=False)
        if not t or not t.get('trees'): continue
        trees=t['trees']; o=origin(key); old=B.get(key,'')
        if len(old)!=len(trees): old=''.join('padn'[r[2]] for r in trees) if otherwise=='species' else '-'*len(trees)
        code=list('-'*len(trees) if otherwise=='none' else old)
        for n,(x,z,*_) in enumerate(trees):
            p=Point(o[0]+x/10,o[1]+z/10); h=(int(x)*73+int(z)*151)%100
            for rule in rules:
                if rule.get('was',old[n])!=old[n] or not all(s.contains(p) for s in rule['shapes']) or rule['out'] is not None and rule['out'].contains(p): continue
                code[n]=rule['kind'] if 'kind' in rule else next(k for most,k in rule['mix'] if h<most); break
        B[key]=''.join(code); print(key,{k:B[key].count(k) for k in sorted({r['kind'] for r in rules if 'kind' in r})})
        for k,n in (least or {}).get(key,{}).items(): assert B[key].count(k)>=n,f'{key}: fewer than {n} trees of kind {k}'

def add_trees(W,square,trees):
    """A tree at each of `trees`, [x, z, its kind in botany.json], where the square has none within a metre of it."""
    t=W.square(square); B=W('botany.json'); W.changed.add('botany.json'); o=origin(square)
    for x,z,kind in trees:
        if any(abs(o[0]+a/10-x)<1 and abs(o[1]+b/10-z)<1 for a,b,_ in t['trees']): continue
        t['trees'].append([*decimetres((x,z),o),0]); B[square]+=kind

# ---- the median of a Ronda

class Median:
    """What stands along the middle of a cutting. `line` is its middle, in metres of the city."""
    def __init__(self,W,line):
        self.W=W; self.line=LineString(line); self.keys=sorted({tile_of(*p) for p in self.every(20)}); self.tiles={k:W.square(k) for k in self.keys}
        self.grids={k:grid(t['road']) for k,t in self.tiles.items()}; self.soil={k:self.strip(k) for k in self.keys}
        self.streets=shapely.union_all([LineString(run(e[5],origin(k))).buffer(e[3]/20+.5) for k,t in self.tiles.items() for e in ground_edges(t)])   # those on the ground, which cross it
        self.roofs={k:grid({'v':t['road']['v'],'s':{'t':t['road']['s'].get('t',[])}}) for k,t in self.tiles.items()}
    def every(self,step,start=0):
        return [self.line.interpolate(s).coords[0] for s in np.arange(start,self.line.length,step)]
    def strip(self,key):
        """The earth between the carriageways in a tile."""
        r=self.tiles[key]['road']; V=np.array(r['v'],float).reshape(-1,3)[:,:2]/100+origin(key); return shapely.union_all(shapely.buffer(shapely.polygons(V[np.array(r['s'].get('m',[]),int).reshape(-1,3)]),.02))
    def side(self,x,z):
        """The unit step to one side of the line there."""
        s=self.line.project(Point(x,z)); a,b=(np.array(self.line.interpolate(np.clip(s+d,0,self.line.length)).coords[0]) for d in (-1,1)); u=(b-a)/np.hypot(*(b-a)); return np.array([-u[1],u[0]])
    def level(self,x,z):
        """The tile of a place, and the heights of the roads there in centimetres, from below."""
        k=tile_of(x,z); o=origin(k); return k,sorted(levels(self.grids.get(k,{}),(x-o[0])*100,(z-o[1])*100))
    def planted(self,x,z,half=.2):
        """Is there earth of that width either side, or a gap with the ground in it, and sky above?"""
        k,h=self.level(x,z); n=self.side(x,z)*half; spots=[Point(x+s*n[0],z+s*n[1]) for s in (-1,0,1)]
        return k in self.soil and not self.roofed(k,x,z) and not self.streets.contains(Point(x,z)) and (not h or h[-1]-h[0]<100 and all(self.soil[k].contains(p) for p in spots))
    def roofed(self,key,x,z):
        o=origin(key); return bool(levels(self.roofs[key],(x-o[0])*100,(z-o[1])*100))
    def beside(self,x,z):
        """The heights of the roads at a place and 3 m to either side."""
        n=self.side(x,z)*3; return [v for s in (0,-1,1) for v in self.level(x+s*n[0],z+s*n[1])[1]]
    def covered(self,x,z):
        """Does a roof or a road lie over it?"""
        k,_=self.level(x,z); h=self.beside(x,z); return k in self.roofs and self.roofed(k,x,z) or bool(h) and max(h)-min(h)>350

def close_gap(m,step=4):
    """Where two carriageways touch and nothing stands between them, a barrier."""
    P=m.every(step); walls={k:[np.array(w[1:5])/100+np.tile(origin(k),2) for w in t['road']['w'] if w[0] in (2,7)] for k,t in m.tiles.items()}
    for a,b in zip(P,P[1:]):
        x,z=(a[0]+b[0])/2,(a[1]+b[1])/2; k=tile_of(x,z); ends=[m.beside(*p) for p in (a,(x,z),b)]
        if k not in m.tiles or any(len(h)<3 or max(h)-min(h)>150 for h in ends) or any(LineString([w[:2],w[2:]]).distance(Point(x,z))<1.2 for w in walls[k]): continue
        o=origin(k); y0,y1=round(max(ends[0])),round(max(ends[2])); m.tiles[k]['road']['w'].append([7,*(round((v-c)*100) for v,c in zip((*a,*b),(*o,*o))),y0,y1,y0+10,y1+10])

def split_barrier(m,key,half=1.05):
    """A barrier down the middle of the earth becomes two, one along either side."""
    o=origin(key); out=[]
    for w in m.tiles[key]['road']['w']:
        x,z=(w[1]+w[3])/200+o[0],(w[2]+w[4])/200+o[1]
        ends=[half if m.planted(w[i]/100+o[0],w[i+1]/100+o[1],half+.1) else 0 for i in (1,3)]   # the two meet where the earth ends
        if w[0]!=7 or max(m.line.distance(Point(w[i]/100+o[0],w[i+1]/100+o[1])) for i in (1,3))>.7 or not any(ends): out.append(w); continue
        n=m.side(x,z)*100; d=[round(float(v*e)) for e in ends for v in n]
        out+=[[7,*(a+s*b for a,b in zip(w[1:5],d)),*w[5:]] for s in (-1,1)]
    m.tiles[key]['road']['w']=out

def close_ends(m,key):
    """Where a barrier begins beside another, a short one across joins the two."""
    o=origin(key); road=m.tiles[key]['road']; near=[w for w in road['w'] if w[0]==7 and m.line.distance(Point((w[1]+w[3])/200+o[0],(w[2]+w[4])/200+o[1]))<4]
    for w in near:
        for x,z,y in ((w[1],w[2],w[5]),(w[3],w[4],w[6])):
            gaps=sorted((LineString([v[1:3],v[3:5]]).distance(Point(x,z)),v) for v in near if v is not w)
            if not gaps or gaps[0][0]<=30 or gaps[0][0]>260: continue
            q=LineString([gaps[0][1][1:3],gaps[0][1][3:5]]); a=q.interpolate(q.project(Point(x,z))); road['w'].append([7,x,z,round(a.x),round(a.y),y,y,y+10,y+10])

def wall_lights(m,key,step):
    """A yellow light at the top of the tall walls beside the line, every `step` metres."""
    o=origin(key); road=m.tiles[key]['road']; lights=[]
    for kind,x0,z0,x1,z1,l0,l1,h0,h1 in road['w']:
        x,z=(x0+x1)/200+o[0],(z0+z1)/200+o[1]
        if kind not in (0,2) or min(h0-l0,h1-l1)<220 or m.line.distance(Point(x,z))>36 or any(k==kind and math.hypot(x-a,z-b)<step for a,b,k in lights): continue
        lights.append((x,z,kind)); l=math.hypot(x1-x0,z1-z0); nx,nz=-(z1-z0)/l,(x1-x0)/l
        if m.line.distance(Point(x+nx,z+nz))>m.line.distance(Point(x-nx,z-nz)): nx,nz=-nx,-nz   # towards the line
        road.setdefault('bars',[]).append([round((x0+x1)/2+nx*10),round((z0+z1)/2+nz*10),round((h0+h1)/2)-70,round(math.atan2(nx,nz),2)])

def palm_row(W,m,step):
    """Palms along the line, a little off it in turn where there is room. Nearly all fan palms to the north, half of them date palms further on."""
    trees=C.defaultdict(list)
    for i,(x,z) in enumerate(m.every(step,2)):
        if not m.planted(x,z): continue
        d=m.side(x,z)*((.35 if i%2 else -.35) if m.planted(x,z,.9) else 0); trees[tile_of(x,z)].append([x+d[0],z+d[1],'w' if z<-6820 or i*7%5<2 else 'd'])
    for k,t in trees.items(): add_trees(W,k,t)

def barriers(m):
    """The barriers along the earth, once: a square with a smooth wall has them already."""
    fresh=[k for k in m.keys if not m.tiles[k]['road'].get('plain')]
    for k in fresh: split_barrier(m,k)
    if fresh: close_gap(m)
    for k in fresh: close_ends(m,k); m.tiles[k]['road']['plain']=1

def median(W,line,palms,masts,columns,glow):
    """A median as it is: `palms`, `masts` with two arms and, under a roof, round `columns`, each every so many metres, and a light on the wall
    every `glow` metres. The wall is smooth. The single lamps along the carriageways go."""
    m=Median(W,line); barriers(m)
    for k in m.keys:
        r=m.tiles[k]['road']; o=origin(k); r['bars']=[]; r['columns']=[]; wall_lights(m,k,glow)
        r['lamps']=[p for p in r.get('lamps',[]) if m.line.distance(Point(p[0]/100+o[0],p[1]/100+o[1]))>20]
    for x,z in m.every(masts,palms/2+2):
        if m.planted(x,z): put_on(m,x,z,'lamps',math.atan2(*m.side(x,z)),2)
    for x,z in m.every(columns):
        if m.covered(x,z): put_on(m,x,z,'columns')
    palm_row(W,m,palms)

def put_on(m,x,z,what,*rest):
    k,h=m.level(x,z); low=min(m.beside(x,z)); h=h[:1] if h and h[0]-low<350 else [low]   # in a gap or under a bridge, as high as the road beside it
    if h and k in m.tiles: o=origin(k); m.tiles[k]['road'][what].append([round((x-o[0])*100),round((z-o[1])*100),round(h[0]),*[round(v,2) for v in rest]])

# ---- the ground

def ground(W,squares,patches):
    """Lays `patches`, [class of ground, shape], over what is there. Playgrounds stay."""
    laid=[(c,shape(s)) for c,s in patches]
    for key in squares:
        t=W.square(key); o=origin(key); tile=box(*o,*(o+T)); own=[(c,g) for c,p in laid if not (g:=p.intersection(tile)).is_empty]
        fresh=shapely.union_all([g for _,g in own]); play=shapely.union_all([polygon(p,o) for c,p in t['green'] if c=='playground']); green=[]
        if fresh.is_empty: continue
        for c,p in t['green']:
            if c=='playground' or not polygon(p,o).intersects(fresh): green.append([c,p]); continue
            green+=[[c,r] for r in rings(polygon(p,o).difference(fresh),o)]
        green+=[[c,r] for c,g in own for r in rings(g.difference(play),o)]; t['green']=green

def promenade(W,squares,paved,walk,under):
    """A promenade: `paved` in pale earth from the houses to the sand with a walk of boards, `walk`, along its edge. `under`: a spot under a
    pier where the map has nothing, which is sand."""
    paved=shape(paved).buffer(0); walk=shape(walk); under=shape(under)
    for key in squares:
        t=W.square(key); o=origin(key); tile=box(*o,*(o+T))
        t['green']=[[c,p] for c,p in t['green'] if c not in('earth','boards') or not paved.buffer(8).contains(polygon(p,o).representative_point())]
        land=shapely.union_all([polygon(p,o) for p in t['raised']]); hole=under.intersection(tile).difference(land)
        t['green']=[[c,p] for c,p in t['green'] if c!='beach' or not hole.contains(polygon(p,o).representative_point())]
        free=land.intersection(tile).difference(shapely.union_all([polygon(p,o) for _,p in t['green']]).buffer(.05))
        t['green']+=[['beach',r] for r in rings(hole,o,False)]+[['boards',r] for r in rings(free.intersection(walk),o,False)]+[['earth',r] for r in rings(free.intersection(paved).difference(walk),o,False)]

def cut_paving(W,rows):
    """Paving that lies across the lanes of a street goes: [square, street, x, z, how far from there]."""
    for key,name,x,z,reach in rows:
        t=W.square(key); o=origin(key)
        lanes=[LineString(line(e[5],o)).offset_curve(s*v/10).buffer(1.7) for e in t['edges'] if e[4]==name for v in e[6] for s in((-1,) if e[2] else (1,-1))]
        gap=shapely.union_all(lanes).intersection(Point(x,z).buffer(reach))
        t['raised']=[q for p in t['raised'] for q in(rings(polygon(p,o).difference(gap),o) if polygon(p,o).intersection(gap).area>.5 else [p])]

def move_lane(W,square,street,offset,room,move):
    """Shifts the traffic and the asphalt of a street of one lane to `offset` (decimetres) from its line, cuts the paving back for it, and
    moves what of `move`, [kind of thing, its radius in decimetres], then stands in the way to the paved verge beside it."""
    from road_audit import encode,origin as corner,polygon as outline,ring
    t=W.square(square); o=corner(square); edge,=[e for e in t['edges'] if e[4]==street]
    assert edge[2] and edge[6] in([0],[offset])
    if edge[6]==[offset]: return print(f'{street} is corrected already')
    edge[6]=[offset]; lane=LineString(ring(edge[5],o)).offset_curve(offset)
    cut=lane.buffer(room,quad_segs=4)   # leaves the edges of the corridor to those on foot
    walls=[outline(u[6],o).buffer(6) for u in t['units']]; cut=cut.difference(shapely.union_all([g for g in walls if g.intersects(cut)])); out=[]
    for raw in t['raised']:
        p=outline(raw,o)
        if not p.intersects(cut): out.append(raw); continue
        out+=[list(encode(g,o)) for g in shapely.get_parts(shapely.set_precision(p.difference(cut),1)) if g.geom_type=='Polygon' and g.area>=4]
    t['raised']=out; mask=shapely.union_all([outline(p,o).buffer(0) for p in out]); assert lane.intersection(mask).length<1
    houses=shapely.union_all([g for g in walls if g.distance(lane)<100]); shapely.prepare(mask); shapely.prepare(houses)
    at=lambda row:Point(row[:2]+o); fixed=[at(r) for r in t['trees']+t['lamps']]+[at(r) for rows in t['things'].values() for r in rows]
    def spot(start,radius):
        along=lane.project(start)
        for step in(0,10,-10,20,-20,35,-35,50,-50,70,-70):
            d=along+step; a,b=lane.interpolate(d-1),lane.interpolate(d+1); dx,dz=(b.x-a.x)/2,(b.y-a.y)/2; mid=lane.interpolate(d)
            for side in(1,-1):
                reach=(radius+21)*side; q=Point(round(mid.x-dz*reach),round(mid.y+dx*reach)); area=q.buffer(radius)
                if mask.contains(area) and not houses.intersects(area) and not any(q.distance(v)<radius+4 for v in fixed): return q
        raise ValueError(f'no room beside {street}')
    for kind,radius in move:
        for row in t['things'].get(kind,[]):
            if lane.distance(at(row))>=room+radius: continue
            q=spot(at(row),radius); row[:2]=[int(q.x-o[0]),int(q.y-o[1])]; fixed.append(q)

def lift_roads(W,area):
    """Lifts the roads within `area` [x0, z0, x1, z1] that lie under the ground that tools/passes/harbor.py measured."""
    L=W('heights.json'); nx,nz=L['nx'],L['nz']
    G=np.array(L['d'][:nx*nz]).reshape(nz,nx); G[:,0]=np.cumsum(G[:,0]); G=np.cumsum(G,1)/10
    for b in W('harbor.json').values():
        for n,v in b['up']: G[n//nx,n%nx]=v/10
    def height(x,z):
        u=x/16-L['x0']; v=z/16-L['z0']; i,j=int(u),int(v); a,b=u-i,v-j; p,q,r,t=G[j,i],G[j,i+1],G[j+1,i],G[j+1,i+1]
        return p+a*(q-p)+b*(t-q) if a>=b else p+b*(r-p)+a*(t-r)
    x0,z0,x1,z1=area; inside=lambda x,z:x0<x<x1 and z0<z<z1
    for i in range(math.floor(x0/T),math.floor(x1/T)+1):
        for j in range(math.floor(z0/T),math.floor(z1/T)+1):
            key=f'{i}_{j}'; t=W.square(key,write=False)
            if not t or not t.get('road'): continue
            r=t['road']; ox,oz=i*T,j*T; lifted=0
            def up(l,x,z,y):
                nonlocal lifted
                X,Z=ox+l[x]/100,oz+l[z]/100
                if inside(X,Z) and l[y]<(h:=round(height(X,Z)*100)): l[y]=h; lifted+=1
            for n in range(0,len(r['v']),3): up(r['v'],n,n+1,n+2)
            for e in t.get('edges',[]):   # the traffic keeps its own heights beside the surface: they go up with it
                if len(e)<9 or not e[8]: continue
                x=z=0
                for n in range(len(e[8])):
                    x+=e[5][2*n]; z+=e[5][2*n+1]; X,Z=ox+x/10,oz+z/10
                    if inside(X,Z) and e[8][n]<(h:=round(height(X,Z)*100)): e[8][n]=h; lifted+=1
            for e in r.get('w',[]): up(e,1,2,7); up(e,3,4,8)
            for e in r.get('p',[]):
                for n in range(2,len(e)-2,3): up(e,n,n+1,n+2)
            for e in r.get('lamps',[]): up(e,0,1,2)
            if lifted: W.square(key); print(key,lifted,'heights lifted')

# ---- what stands in the streets

def off_water(W,squares,water):
    """Streets and parked cars that the map puts on a quay go: those on the water of `water` in harbor.json."""
    wet=Polygon(np.reshape(W('harbor.json')[water]['ring'],(-1,2))); shapely.prepare(wet); gone=0
    for key in squares:
        t=W.square(key); o=origin(key)
        def quay(e): return len(e)<9 and shapely.contains_xy(wet,*line(e[5],o).T).mean()>.6
        def parked(c): return wet.contains(Point(o[0]+c[0]/10,o[1]+c[1]/10))
        for l,out in[(t.get('edges',[]),quay)]+[(l,parked) for l in t.get('park',{}).values()]:
            keep=[r for r in l if not out(r)]; gone+=len(l)-len(keep); l[:]=keep
    print(gone,'streets and cars off the quays')

def clear_road(W,squares,area):
    """The road surface the map has within `area` goes."""
    area=shape(area)
    for key in squares:
        t=W.square(key); o=origin(key); road=t.get('road')
        if not road: continue
        v=np.reshape(road['v'],(-1,3))[:,:2]/100+o; on=lambda x,z:area.contains(Point(x,z))
        road['s']={c:l for c,q in road['s'].items() if(l:=[a for n in range(0,len(q),3) if not on(*v[q[n:n+3]].mean(0)) for a in q[n:n+3]])}
        road['w']=[r for r in road.get('w',[]) if not on((r[1]+r[3])/200+o[0],(r[2]+r[4])/200+o[1])]
        if not road['s']: del t['road']

def stand(W,squares,trees=(),lamps=(),benches=(),cars=()):
    """Sets saplings, tall lamps, benches and parked cars at their spots, in place of what stands within 30 cm."""
    for key in squares:
        t=W.square(key); o=origin(key); tile=box(*o,*(o+T)); inside=lambda l:[p for p in l if tile.contains(Point(p))]
        dm=lambda p:decimetres(p,o)
        def put(rows,new,row): rows[:]=[r for r in rows if not near((r[0]/10+o[0],r[1]/10+o[1]),new,.3)]+[[*dm(p),*row(i)] for i,p in enumerate(new)]
        if new:=inside(trees): put(t['trees'],new,lambda i:[0])
        if new:=inside(lamps): put(t['lamps'],new,lambda i:[-.79,0])
        if new:=inside(benches): put(t.setdefault('things',{}).setdefault('bench',[]),new,lambda i:[.79,-1,1])
        if new:=inside(cars): put(t.setdefault('park',{}).setdefault('hatch',[]),new,lambda i:[round(2.6+math.pi*(i%3==0),2)])

def looks(W,squares,houses):
    """How house fronts look from afar, read off photographs: {number of the house: [look, width of a bay, color]} into facades.json."""
    seen=W('facades.json'); ages=W('ages.json'); W.changed|={'facades.json','ages.json'}; years=dict(zip(sorted(map(int,seen)),ages['seen']))
    units=[(k,u) for k in squares for u in W.square(k,write=False)['units']]
    for b,(look,bay,color) in houses.items():
        b=int(b); u=[(k,u) for k,u in units if u[2]==b]; assert u,b
        c=np.mean([np.array(polygon(x[6],origin(k)).centroid.coords[0]) for k,x in u],0); floors=max(x[1] for _,x in u)
        seen[str(b)]=[look,bay,floors,'f',0,color,*(int(round(v)) for v in c),floors]; years[b]='0'
    ages['seen']=''.join(years[b] for b in sorted(years))

def floors(W,houses):
    """Corrects floor counts after a land register: [square, number of the house, floors, its street edges in the outer ring]."""
    for key,house,count,street in houses:
        t=W.square(key,write=False); unit,=[u for u in t['units'] if u[2]==house]
        if unit[1]==count: continue
        if unit[:2]!=[46,1] or len(unit[6])!=1: raise ValueError(f'Review changed footprint {house}')
        points=[tuple(p) for p in np.array(unit[6][0]).reshape(-1,2).cumsum(0).tolist()]; walls=unit[7]; fronts={((x,z),(x+dx,z+dz)) for x,z,dx,dz,*_ in along(walls)}
        for n,(a,b) in enumerate(zip(points,points[1:]+points[:1])):   # tile rings run opposite the outward-facing wall chain
            if n in street: fronts.remove((b,a))
            else: walls.extend([9999,*b,a[0]-b[0],a[1]-b[1],46,3])
        if fronts: raise ValueError(f'Review changed walls {house}')
        unit[:2]=[46+32*(count-1),count]; W.square(key)

def cover(W,houses):
    """Roofs over what the land register draws as a yard: [square, number of the house, metres to the roof]. The largest part of the house gets it."""
    for key,house,high in houses:
        o=origin(key); unit=max((u for u in W.square(key)['units'] if u[2]==house),key=lambda u:polygon(u[6][:1],o).area); holes={tuple(p) for r in unit[6][1:] for p in np.array(r).reshape(-1,2).cumsum(0).tolist()}
        chains=[[]]; k=0; walls=unit[7]
        while k<len(walls):   # a chain begins with its corner; 9999 begins the next
            if walls[k]==9999: chains.append(walls[k+1:k+3]); k+=3
            elif k==0: chains[0]=walls[:2]; k=2
            else: chains[-1]+=walls[k:k+4]; k+=4
        chains=[c for c in chains if tuple(c[:2]) not in holes]; unit[0]=round(high*10); unit[6]=unit[6][:1]
        unit[7]=chains[0]+[v for c in chains[1:] for v in (9999,*c)]

def heights(W,houses):
    """Another height for the parts of a house of one height: [square, number of the house, metres it has, metres it gets, floors]."""
    for key,house,was,high,count in houses:
        units=[u for u in W.square(key)['units'] if u[2]==house]; parts=[u for u in units if u[0] in(round(was*10),round(high*10))]; assert parts,house
        for u in parts: u[:2]=[round(high*10),count]
        for u in units:   # walls that begin over a neighbor of that height
            k=2
            while k<len(u[7]):
                if u[7][k]==9999: k+=3; continue
                if u[7][k+2]==round(was*10): u[7][k+2]=round(high*10)
                k+=4

# ---- a street as it is painted and furnished

def lanes(W,square,street,begins,ends,values):
    """The lanes of the piece of `street` that begins and ends in these shapes: its edge from the seventh value on."""
    t=W.square(square); o=origin(square); a,b=shape(begins),shape(ends)
    for e in t['edges']:
        q=line(e[5],o)
        if e[4]==street and a.contains(Point(q[0])) and b.contains(Point(q[-1])): e[6:]=values

def repaint(W,square,clear_marks,clear_stops,squares_for_bars,paint):
    """The paint of a street: the map's marks and stop lines within these shapes go, bars there are drawn as rows of squares, and `paint`
    is laid: strokes [x0, z0, x1, z1, width, color] in centimetres from the square's corner; 0 white, 1 blue, 2 yellow, 3 dark."""
    t=W.square(square); o=origin(square)
    def within(l,area): return all(area.contains(Point(p)) for p in line(l,o))
    marks,stops,bars=shape(clear_marks),shape(clear_stops),shape(squares_for_bars)
    t['marks']=[m for m in t['marks'] if not within(m[1:],marks)]; t['stop']=[l for l in t['stop'] if not within(l,stops)]
    t['dotted']=[i for i,l in enumerate(t['bars']) if within(l,bars)]; t['paint']=paint

def furnish(W,square,lamps=None,things=(),park=None):
    """`lamps`: {in, style} gives the lamps there another shape. `things`: of one kind each, {move|drop, ...}: those in `in` (and not in
    `keep`) go, `add` rows come, or those of `in` facing backwards move to `to`. `park`: parked cars `clear` out of a shape, `add` come."""
    t=W.square(square); o=origin(square); at=lambda r:Point(o[0]+r[0]/10,o[1]+r[1]/10)
    if lamps:
        area=shape(lamps['in'])
        for l in t['lamps']:
            if area.contains(at(l)): l[3:]=[lamps['style']]
    for c in things:
        rows=t['things'].get(c['kind'],[]); area=shape(c['in'])
        if 'to' in c: rows=[[*decimetres(c['to'],o),*r[2:]] if area.contains(at(r)) and r[3]<0 else r for r in rows]
        else: rows=[r for r in rows if not area.contains(at(r))]
        t['things'][c['kind']]=rows+[[*decimetres(p,o),*more] for p,*more in c.get('add',[])]
    if park:
        cars=t['park']; area=shape(park['clear'])
        for kind in list(cars): cars[kind]=[r for r in cars[kind] if not area.contains(at(r))]
        for kind,x,z,turn in park['add']: cars[kind].append([*decimetres((x,z),o),turn])

STEPS={f.__name__:f for f in(tree_kinds,add_trees,median,ground,promenade,cut_paving,move_lane,lift_roads,off_water,clear_road,stand,looks,cover,heights,floors,lanes,repaint,furnish)}

def apply(W,fixes):
    for step in fixes['steps']:
        given=dict(step); STEPS[given.pop('do')](W,**given)

def main(*args):
    write='--write' in args; names=[a for a in args if a!='--write']
    if not names: sys.exit(__doc__)
    path=os.path.join(ROOT,'cities',os.environ.get('CITY') or 'barcelona','fixes')
    for name in names:
        W=World(folder())
        with open(os.path.join(path,f'{name}.json'),encoding='utf-8') as f: apply(W,json.load(f))
        if write: W.save()

if __name__=='__main__': main(*sys.argv[1:])

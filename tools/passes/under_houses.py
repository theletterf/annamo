"""Streets and paths that run beneath a house. Usage: python tools/passes/under_houses.py WORK PLAN [--write]
WORK holds segment.json from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL), PLAN is the plan.json of tools/world/town.sh: nothing outside its squares changes.
The survey leaves out a street of which any part is in a tunnel, and the land register draws a house that spans a street like one that stands on it. Here
- a street of which only a part is covered gets its lanes back, and the pavement that lies across it goes;
- where it is covered, the house begins above the traffic: 6 in the fourth place of a unit, see underside() in src/buildings/canopy.js. A larger house is cut in two for it, and what stands
  beside the way gets walls down to the ground;
- where a street is covered and the register has no house, a plain deck is laid over it.
How much room there is beneath is an estimate. Run it on the finished squares, before clear_lanes.py. May be run again."""
from finished import Squares
from overture import name,rows
from relief import ground
from repo import world
from tiles import ground_edges,origin,pack,poly,polygons,run,steps,tile_of,walls
import collections as C,glob,json,math,re,sys
from pathlib import Path
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point
from shapely.ops import substring
import frame as G

CARS={'primary','secondary','tertiary','residential','living_street','unclassified'}; FEET={'pedestrian','footway','cycleway','path','service'}
OVER=6; ROOM=dict(car=4.6,foot=3.); HALF=dict(car=6.5,foot=2.); LONGEST=60; NEAR=.12
spans=lambda r,what: [f.get('between') or (0,1) for f in r.get('road_flags') or [] if what in (f.get('values') or [])]

def pieces(p,own,foot=None,blank=3):
    """The walls of p, a part of a house whose walls are `own` (from, to, foot, kind). Where the house was cut, a blank wall stands on the ground, or none if p begins at `foot`."""
    out=[]
    for k,ring in enumerate([p.exterior,*p.interiors]):
        q=np.array(ring.coords)[:-1]; q=q if ring.is_ccw==(k==0) else q[::-1]
        for a,b in zip(q,np.roll(q,-1,0)):
            d=b-a; l=math.hypot(*d)
            if l<.05: continue
            d=d/l; got=[]
            for A,B,lo,kind in own:
                e=B-A; m=math.hypot(*e)
                if m<.05 or abs(d@e)/m<.99 or max(abs((A-a)[0]*d[1]-(A-a)[1]*d[0]),abs((B-a)[0]*d[1]-(B-a)[1]*d[0]))>NEAR: continue
                s,t=sorted(((A-a)@d,(B-a)@d)); s,t=max(0,s),min(l,t)
                if t-s>.05: got.append((s,t,lo,kind))
            out+=[(a+d*s,a+d*t,lo if foot is None else max(lo,foot),kind) for s,t,lo,kind in got]
            if foot is None and not got and not on(own,(a+b)/2): out.append((a,b,0.,blank))
    if foot is not None and not out: q=np.array(p.exterior.coords); q=q if p.exterior.is_ccw else q[::-1]; out=[(q[0],q[1],foot,blank)]   # the walls say how high it begins
    return out
def on(own,p): return any(LineString([A,B]).distance(Point(p))<NEAR for A,B,*_ in own if np.any(A!=B))

def down(own,side,house,foot=0.,blank=3):
    """The walls `own` of a house, brought down to the ground along the line `side`, where its neighbour no longer does."""
    out=[]; have=[]
    for A,B,lo,kind in own:
        l=math.hypot(*(B-A)); d=(B-A)/max(l,1e-6); x=LineString([A,B]).intersection(side.buffer(NEAR,cap_style='flat')) if l>.05 and lo>0 else None
        if x is None or x.length<.3: out.append((A,B,lo,kind)); have+=[LineString([A,B])] if l>.05 and lo<=0 else []; continue
        s,t=(f((np.array(c)-A)@d for c in shapely.get_coordinates(x)) for f in(min,max))
        for u,v,f in((0,s,lo),(s,t,foot),(t,l,lo)):
            if v-u>.05: out.append((A+d*u,A+d*v,f,kind))
        have.append(LineString([A+d*s,A+d*t]))
    rest=side if not have else side.difference(shapely.union_all(have).buffer(2*NEAR,cap_style='flat'))
    for l in shapely.get_parts(rest):
        c=np.array(l.coords)
        for a,b in zip(c,c[1:]):
            if math.dist(a,b)<.3: continue
            n=np.array([-(b-a)[1],(b-a)[0]])/math.dist(a,b); a,b=(a,b) if house.contains(Point((a+b)/2+n*.3)) else (b,a); out.append((a,b,foot,blank))
    return out

def chain(W,o):
    out=[]; last=None
    for A,B,lo,kind in W:
        a,b=(np.rint((np.array(v)-o)*10).astype(int).tolist() for v in(A,B))
        if a==b: continue
        if a!=last: out+=([9999] if out else [])+a
        out+=[b[0]-a[0],b[1]-a[1],round(lo*10),int(kind)]; last=b
    return out

def single(units):
    """The parts of a house that was cut up, each wall in only one of them."""
    seen=set()
    for u in units:
        c=[]; last=None
        for x,z,dx,dz,lo,kind in walls(u[7]):
            if (x,z,dx,dz) in seen: continue
            seen.add((x,z,dx,dz))
            if (x,z)!=last: c+=([9999] if c else [])+[x,z]
            c+=[dx,dz,lo,kind]; last=(x+dx,z+dz)
        u[7]=c or u[7]

def section(p,d,pave,others,far=12):
    """How far it is from the middle of a street to the kerb or to half way to the next street, on its left and on its right."""
    out=[]
    for n in(np.array([d[1],-d[0]]),np.array([-d[1],d[0]])):
        ray=LineString([p,p+n*far]); hit=[ray.intersection(q) for q in pave]; w=min([Point(p).distance(h) for h in hit if not h.is_empty],default=far)
        ray=LineString([p+n*.3,p+n*far]); out.append(min([w]+[Point(p).distance(h)/2 for q in others if not(h:=ray.intersection(q)).is_empty]))
    return out

def main(work,plan,write):
    WORLD=world(); mine={f'{i}_{j}' for i,j in json.load(open(plan))['tiles']}; squares=Squares(WORLD); W=squares.tiles; stat=C.Counter(); said=[]
    H,at=ground(WORLD); high=lambda x,z:float(H[int(np.clip(round(z/16-at['z0']),0,len(H)-1)),int(np.clip(round(x/16-at['x0']),0,H.shape[1]-1))])
    hand={int(n) for f in glob.glob(f'cities/{G.CITY}/*.js') for n in re.findall(r'\b\d{5,8}\b',Path(f).read_text())}
    near={f'{i+a}_{j+b}' for i,j in(map(int,k.split('_')) for k in mine) for a in(-1,0,1) for b in(-1,0,1)}&set(W)
    U=[]; pave=[]; road=[]; owner=[]
    for k in sorted(near):
        o=origin(k); U+=[[k,n,u,shapely.make_valid(poly(u[6],o))] for n,u in enumerate(W[k].get('units',[]))]; road+=[LineString(run(e[5],o)) for e in ground_edges(W[k]) if len(e[5])>3]
        for n,q in enumerate(W[k].get('raised',[])): pave.append(poly(q,o)); owner.append((k,n))
    UT,PT,RT=STRtree([u[3] for u in U]),STRtree(pave),STRtree(road); ways=[]; cover=[]; level=[]
    for r in rows(work,'segment'):
        if r['geometry']['type']!='LineString': continue
        g=G.geom(r); L=g.length
        if r.get('subtype')=='rail' and r.get('class')!='subway': level.append(g)
        if r.get('subtype')!='road': continue
        kind='car' if r.get('class') in CARS else 'foot' if r.get('class') in FEET else None; up=max([q.get('value') or 0 for q in r.get('level_rules') or []],default=0)
        if up>0 or spans(r,'is_bridge'): level.append(g)
        T=[(a,b) for a,b in spans(r,'is_tunnel') if (b-a)*L<LONGEST]; low=min([q.get('value') or 0 for q in r.get('level_rules') or []],default=0)
        if not T or kind is None or spans(r,'is_indoor') or low<-1 and kind=='foot' or not {tile_of(*g.interpolate(s,normalized=True).coords[0]) for s in(0,.5,1)}&mine: continue
        if kind=='car' and sum(b-a for a,b in spans(r,'is_tunnel'))<=.5: ways.append((r,g))
        if kind=='foot' or sum(b-a for a,b in T)<=.5: cover+=[(kind,substring(g,max(0,a*L-3),min(L,b*L+3)),substring(g,a*L,b*L),name(r)) for a,b in T]
    # ---- the lanes
    fresh=[]; cut=C.defaultdict(list)
    lost=[(r,g) for r,g in ways if all(tile_of(*c) in mine for c in g.coords) and sum(len(RT.query(g.interpolate(s),predicate='dwithin',distance=5))==0 for s in np.arange(3,g.length-3,4))*4>.25*g.length]
    for r,g in lost:
        L=g.length; ks=sorted({0.,1.,*(k['at'] for k in r.get('connectors') or [])}); back=[(x.get('when') or {}) for x in r.get('access_restrictions') or [] if x.get('access_type')=='denied']; back=[w['heading'] for w in back if set(w)=={'heading'}]
        ks=[ks[0],*(a for a in ks[1:-1] if any(road[i].distance(g.interpolate(a,normalized=True))<1 for i in RT.query(g.interpolate(a,normalized=True),predicate='dwithin',distance=1))),ks[-1]]
        for a,b in zip(ks,ks[1:]):
            s=substring(g,a,b,normalized=True)
            if s.length<2: continue
            others=[q for _,q in lost if q is not g and q.distance(s)<14]+[road[i] for i in RT.query(s,predicate='dwithin',distance=14)]; P=[pave[i] for i in PT.query(s,predicate='dwithin',distance=14)]; S=[]
            for t in np.arange(min(5,s.length/2),max(s.length-5,s.length/2+.1),4):
                p,q=(np.array(s.interpolate(max(0,min(s.length,t+v))).coords[0]) for v in(-1,1)); p0=np.array(s.interpolate(t).coords[0]); d=(q-p)/(math.dist(p,q) or 1)
                if not any(x.contains(Point(p0)) for x in P): S.append(section(p0,d,P,others))
            l,m=np.median(np.array(S),0) if S else (2.,2.); w=float(np.clip(l+m,3,14)); off=float(np.clip((m-l)/2,-2,2)); one=bool(back)
            if back and back[0]=='forward': s=s.reverse(); off=-off
            n=max(1,min(3,int((w+.25)//2.75))); mid=[off-w/2+w/n*(i+.5) for i in range(n)]
            if not one: mid=[c for c in mid if c>0] or [min(2,w/4)]
            c=np.array(s.simplify(.08).coords); k=tile_of(*s.centroid.coords[0])
            if k not in W: continue
            W[k].setdefault('edges',[]).append([np.rint(c[0]*10).astype(int).tolist(),np.rint(c[-1]*10).astype(int).tolist(),int(one),round(w*10),name(r) or '',steps(c,origin(k)),[round(v*10) for v in mid]]); fresh.append(s); stat['streets with lanes again, pieces']+=1
            for x in shapely.get_parts(s.intersection(shapely.union_all(P))) if P else []:
                if x.length<.5: continue
                e=s.intersection(x.buffer(1.5)); band=e.buffer(w/2+.2,cap_style='flat')
                for i in PT.query(band,predicate='intersects'): cut[i].append(band)
    roofed=shapely.union_all([wide.buffer(HALF['car'],cap_style='flat') for kind,wide,*_ in cover if kind=='car'])
    for i in PT.query(roofed,predicate='intersects'): cut[i]
    for i in sorted(cut,key=lambda i:-owner[i][1]):   # an islet left where the house stood goes too
        k,n=owner[i]; q=pave[i].difference(shapely.union_all(cut[i])); left=[p for p in polygons(q) if p.area>.8 and not(p.area<40 and p.intersection(roofed).area>.5*p.area)]
        if k in mine and (cut[i] or len(left)<1): W[k]['raised'][n:n+1]=[r for p in left if(r:=pack(p,origin(k)))]; stat['pavements cut']+=1
    for k in {tile_of(*c) for c in shapely.get_coordinates(roofed)}&mine:   # what stood against the wall now stands on the roadway
        o=origin(k); t=W[k]; free=lambda q,far: not roofed.dwithin(Point(np.array(q[:2])/10+o),far) or any(pave[i].contains(Point(np.array(q[:2])/10+o)) for i in PT.query(Point(np.array(q[:2])/10+o)))
        for kinds in(t.get('park',{}),{n:v for n,v in t.get('things',{}).items() if n=='signal'}):
            for n,v in kinds.items(): keep=[q for q in v if free(q,8 if n=='signal' else 1.5)]; stat['parked cars and signals gone']+=len(v)-len(keep); v[:]=keep
    # ---- the houses above
    band=C.defaultdict(list); bare=[]
    for kind,wide,line,nm in cover:
        z=wide.buffer(HALF[kind],cap_style='flat'); hit=[i for i in UT.query(line,predicate='intersects') if U[i][3].intersection(line).length>1 and U[i][2][2] not in hand and U[i][0] in mine]
        for i in hit: band[i].append((kind,z,line))
        if kind=='car':
            for i in UT.query(z,predicate='intersects'):   # a narrow part of the same bridge beside it
                if i not in hit and U[i][0] in mine and U[i][2][2] not in hand and U[i][3].intersection(z).area>.6*U[i][3].area: band[i].append((kind,z,line))
            if not hit and line.length<30 and not any(q.crosses(line) for q in level): bare.append((line,nm))
    new=[]; over={}; deck={}   # houses over the same stretch of a street are one bridge, at one height
    for i,l in band.items():
        if any(t=='car' for t,*_ in l): deck[i]=next((j for j in deck if shapely.union_all([q for _,q,_ in band[j]]).intersects(shapely.union_all([q for _,q,_ in l]))),i)
    for i,l in sorted(band.items()):
        k,n,u,p=U[i]
        if u[3]==OVER: continue
        o=origin(k); own=[(np.array([x,z])/10+o,np.array([x+dx,z+dz])/10+o,lo/10,kd) for x,z,dx,dz,lo,kd in walls(u[7])]; z=shapely.union_all([q for _,q,_ in l]); kind='car' if any(t=='car' for t,*_ in l) else 'foot'
        q=p.intersection(z); street=max(high(*g.interpolate(s,normalized=True).coords[0]) for _,_,g in l for s in(0,.5,1)); foot=max(2.1,round(street+ROOM[kind]-u[4]/10,1))   # a wall that begins lower would stop the traffic: buildWall() in src/buildings/house.js
        mates=[j for j in deck if deck[j]==deck[i]] if i in deck else []
        if mates:
            low=max(street+ROOM['car'],*(U[j][2][4]/10+2.1 for j in mates)); foot=round(low-u[4]/10,1)
        thin=p.difference(q); thin=thin.difference(thin.buffer(-.8,join_style=2).buffer(.85,join_style=2)).intersection(z.buffer(2.5)); q=shapely.union_all([q,thin.buffer(.02,join_style=2).intersection(p)])   # the map ends the passage a little short of the front
        whole=q.area>.6*p.area; q=p if whole else q; top=max([u[0]/10,foot+1.2]+[(U[j][2][4]+U[j][2][0]-u[4])/10 for j in mates if U[j][3].area<150]); stat[f'houses over a way for {"cars" if kind=="car" else "walkers"}']+=1; said.append((nm_of(l,cover),k,n,round(p.area),'whole' if whole else round(q.area),foot))
        rest=[] if whole else [r for r in polygons(p.difference(q)) if r.area>2]; parts=[r for r in polygons(q) if r.area>1]
        if not parts: continue
        make=lambda r,foot,pub,h:[round(h*10),u[1],u[2],pub,u[4],u[5],pack(r,o),chain(pieces(r,own,foot),o)]
        done=[make(r,None,u[3],u[0]/10) for r in rest]+[make(r,foot,OVER,top) for r in parts]; single(done); over[i]=shapely.union_all(parts); W[k]['units'][n]=done[0]; new+=[(k,v) for v in done[1:]]
        for key in('setbacks','roofs'):
            if not whole and str(n) in(W[k].get(key) or {}): del W[k][key][str(n)]
    if over:
        every=shapely.union_all(list(over.values()))
        for i in UT.query(every,predicate='dwithin',distance=NEAR):
            if i in over: continue
            k,n,u,p=U[i]; side=p.boundary.intersection(every.buffer(NEAR)); side=shapely.union_all([l for l in shapely.get_parts(shapely.line_merge(side)) if l.geom_type=='LineString' and l.length>.4])
            if side.is_empty or k not in mine or u[3] in(3,4,5): continue
            o=origin(k); own=[(np.array([x,z])/10+o,np.array([x+dx,z+dz])/10+o,lo/10,kd) for x,z,dx,dz,lo,kd in walls(u[7])]; W[k]['units'][n][7]=chain(down(own,side,p),o); stat['neighbours with walls down to the ground']+=1
    for a in {j for j in deck.values() if j in over}:   # what is still open between them
        l=[g for j in deck if deck[j]==a for *_,g in band[j]]; z=shapely.union_all([g.buffer(HALF['car'],cap_style='flat') for g in l]).convex_hull; mates=[j for j in deck if deck[j]==a and j in over]; k,n,u,_=U[a]; o=origin(k); v=W[k]['units'][n] if U[a][3].area<150 else None
        if v is None or len(mates)<2: continue
        z=z.difference(shapely.union_all([U[i][3] for i in UT.query(z)])).buffer(-.3,join_style=2).buffer(.35,join_style=2)
        for p in polygons(z):
            if p.area>6: p=shapely.geometry.polygon.orient(p.simplify(.2)); q=np.array(p.exterior.coords)[:-1]; foot=min(w[4] for w in walls(v[7]))/10; new.append((k,[v[0],1,u[2],OVER,u[4],u[5],pack(p,o),chain([(a,b,foot,3) for a,b in zip(q,np.roll(q,-1,0))],o)])); stat['gaps in a bridge closed']+=1
    for line,nm in merged(bare):
        k=tile_of(*line.centroid.coords[0]); o=origin(k); z=line.buffer(HALF['car'],cap_style='flat').convex_hull; j=min((i for i in UT.query(line.buffer(40)) if U[i][0]==k),key=lambda i:U[i][3].distance(line),default=UT.nearest(line));   # ages.json counts a square's houses
        z=max(polygons(z.difference(shapely.union_all([U[i][3] for i in UT.query(z)]))),key=lambda q:q.area,default=None)
        if z is None or U[j][3].distance(z)>2 or k not in mine: stat['covered by nothing the register knows']+=1; continue
        base=high(*line.centroid.coords[0]); q=np.array(shapely.geometry.polygon.orient(z).exterior.coords)[:-1]; new.append((k,[round((ROOM['car']+1.4)*10),1,U[j][2][2],OVER,round(base*10),U[j][2][5],pack(z,o),chain([(a,b,ROOM['car'],3) for a,b in zip(q,np.roll(q,-1,0))],o)])); stat['decks where the register has no house']+=1; said.append((nm,k,'deck',round(z.area)))
    for k,v in new: W[k]['units'].append(v)
    for l in said: print('  ',*l)
    for n,v in stat.items(): print(f'{v:6} {n}')
    if write: squares.save({*(k for k,_ in new),*mine})

def nm_of(l,cover): return next((n for _,_,g,n in cover for _,_,h in l if g is h and n),'')
def merged(bare):
    """Both ways of a street lie under the same deck."""
    out=[]
    for l,n in bare:
        j=next((j for j,(q,_) in enumerate(out) if q.distance(l)<16),None)
        if j is None: out.append((l,n))
        else: out[j]=(shapely.union_all([out[j][0],l]),n)
    return out

if __name__=='__main__':
    a=[v for v in sys.argv[1:] if v!='--write']; main(a[0],a[1],'--write' in sys.argv)

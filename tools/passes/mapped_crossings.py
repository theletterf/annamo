"""Zebra crossings where OpenStreetMap marks one as a point of the street. Usage: python tools/passes/mapped_crossings.py WORK PLAN [--write]
WORK holds infrastructure.json from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL), PLAN is the plan.json of tools/world/town.sh: nothing outside its squares changes.
build_world.py paints the crossings that are drawn as a line from kerb to kerb; most towns have only the point. Here the zebra runs square across the street, up to 2.5 m before or
after the point where the kerb turns away. Crossings said to be unmarked are left out. A stop line goes with it where a traffic light stands. Lane lines stop short of it and what is parked or stands on it goes.
Run it on the finished squares, before mapped_signs.py. May be run again."""
from finished import Squares
from overture import rows,tags
from repo import world
from tiles import origin,poly,run,tile_of
import collections as C,json,math,sys
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon
import frame as G
WIDE=3.6; CAR=dict(hatch=(4.2,1.8),suv=(4.5,1.85),van=(5,1.95),moto=(1.9,.7))
lines=lambda g:[l for l in getattr(g,'geoms',[g]) if l.geom_type=='LineString' and l.length>0]

def across(p,h,pave,most=26):
    """The way over the street through p, for traffic along h: both its ends lie on a kerb. None if there is no such way."""
    n=np.array([-h[1],h[0]]); ray=LineString([p-n*most,p+n*most]); left=lines(ray.difference(pave)); l=min(left,key=lambda l:l.distance(Point(p)),default=None)
    if l is None or l.distance(Point(p))>1 or not 2.6<l.length<most*.9: return None
    a,b=map(np.array,(l.coords[0],l.coords[-1])); band=l.buffer(WIDE/2,cap_style=2)
    return (a,b) if band.intersection(pave).area<.1*band.area else None

def stripes(a,b,road):
    ln=np.hypot(*(b-a)); d=(b-a)/ln; n=np.array([-d[1],d[0]])*WIDE*.42
    return [l for t in np.arange(.55,ln-.2,1.) for l in lines(LineString([a+d*t-n,a+d*t+n]).intersection(road)) if l.length>1]

def read_streets(W,near):
    """The middle lines of the streets on the ground, which of them are one-way, and the expressways."""
    street=[]; oneway=[]; high=[]
    for k in near:
        for e in W[k].get('edges',[]):
            if len(e[5])<=3: continue
            l=LineString(run(e[5],origin(k)))
            if len(e)>8 and e[8]: high.append(l)
            else: street.append(l); oneway.append(e[2])
    return street,oneway,high

def each_of(W,near,*path):
    """What the tiles hold under these names, one after another, with the corner of its tile."""
    for k in near:
        t=W[k]
        for n in path[:-1]: t=t.get(n,{})
        for q in t.get(path[-1],[]): yield q,origin(k)

class Town:
    """The squares to work on (`mine`), and what lies in them and in those around."""
    def __init__(self,plan):
        self.squares=Squares(world()); self.W=W=self.squares.tiles; self.mine={f'{i}_{j}' for i,j in json.load(open(plan))['tiles']}
        self.near=near={f'{i+a}_{j+b}' for i,j in (map(int,k.split('_')) for k in self.mine) for a in(-1,0,1) for b in(-1,0,1)}&set(W)
        self.pave=[poly(q,o) for q,o in each_of(W,near,'raised')]; house=[poly(u[6],o) for u,o in each_of(W,near,'units')]
        self.street,self.oneway,high=read_streets(W,near)
        self.have=[LineString(np.array(q[:4],float).reshape(2,2)/10+o) for q,o in each_of(W,near,'zebra')]   # the zebras, old and new
        self.post=[np.array(q[:2],float)/10+o for q,o in each_of(W,near,'things','signal') if q[3]&5]
        self.PT,self.HT,self.ST,self.UT=map(STRtree,(self.pave,house,self.street,high or [Point(9e9,0)]))

def unmarked(t):
    return t.get('crossing')=='unmarked' and t.get('crossing:markings') in(None,'no') or t.get('crossing:markings')=='no'

def clear_way(town,p,h,around):
    """The way over the street nearest to the point p that is clear from kerb to kerb and of other zebras, or None."""
    for back in(0,.8,-.8,1.6,-1.6,2.5,-2.5):
        way=across(np.array([p.x,p.y])+h*back,h,around)
        if way and not any(z.distance(LineString(way))<WIDE+.8 for z in town.have): return way

def place(town,p,t):
    """Where the crossing at p goes: (street, how far along it, its direction, the way over it, the pavements around). Or a word on why it goes nowhere."""
    if unmarked(t): return 'unmarked'
    i=town.ST.nearest(p); s=town.street[i]
    if s.distance(p)>6: return 'away from the streets'
    if len(town.UT.query(p,predicate='dwithin',distance=9)): return 'by an expressway'
    if any(z.distance(p)<4 for z in town.have): return 'there already'
    at=s.project(p); a,b=(np.array(s.interpolate(max(0,min(s.length,at+d))).coords[0]) for d in(-2,2)); h=(b-a)/(np.hypot(*(b-a)) or 1)
    around=shapely.union_all([town.pave[i] for i in town.PT.query(p.buffer(32))]); way=clear_way(town,p,h,around)
    if way is None: return 'no clear way from kerb to kerb'
    if len(town.HT.query(zebra(LineString(way)),predicate='intersects')): return 'against a house'
    return i,at,h,way,around

def zebra(l): return l.buffer(WIDE/2,cap_style=2)

def flat(l,o):
    """A line with two ends as a square has it: where it begins, and the step to its other end."""
    q,e=(np.round((np.array(c)-o)*10).astype(int).tolist() for c in(l.coords[0],l.coords[-1])); return q+[e[0]-q[0],e[1]-q[1]]

def paint(town,t,o,spot):
    """Puts the zebra and its stop lines into the tile t. Returns how many stop lines there are."""
    i,at,h,(a,b),around=spot; l=LineString((a,b)); dm=lambda q:np.round((np.array(q)-o)*10).astype(int).tolist()
    t.setdefault('zebra',[]).append(dm(a)+dm(b)+[round(WIDE*10)])
    t.setdefault('bars',[]).extend(flat(q,o) for q in stripes(a,b,zebra(l).difference(around.buffer(.12))))
    waits=[w for sign in((1,) if town.oneway[i] else (1,-1)) if(w:=stop_line(town,l,town.street[i].interpolate(at),h*sign,town.oneway[i],around)) is not None]
    if waits: t.setdefault('stop',[]).extend(flat(w,o) for w in waits)
    return len(waits)

def stop_line(town,l,p,g,oneway,around):
    """The line to wait at before the zebra l, for traffic along g, where a light says when. None if there is no light or no room."""
    right=np.array([-g[1],g[0]]); c=np.array(l.interpolate(l.project(Point(p.coords[0]))).coords[0])-g*(WIDE/2+1.1)
    if not any(math.dist(c-g*3,q)<13 for q in town.post): return None
    wait=min(lines(LineString([c-right*(15 if oneway else 0),c+right*15]).difference(around)),key=lambda q:q.distance(Point(c)),default=None)
    return wait if wait is not None and 1.5<wait.length<24 and wait.distance(Point(c))<.3 else None

def crossings(town,work,stat):
    """Paints the crossings of the map. Returns the new zebras."""
    new=[]
    for r in rows(work,'infrastructure'):
        if r.get('class')!='crossing' or r['geometry']['type']!='Point': continue
        p=G.geom(r)
        if tile_of(p.x,p.y) not in town.mine: continue
        stat['points']+=1; spot=place(town,p,tags(r))
        if isinstance(spot,str): stat['  '+spot]+=1; continue
        l=LineString(spot[3]); k=tile_of(*l.interpolate(.5,normalized=True).coords[0])
        if k not in town.mine or k not in town.W: continue
        new.append(l); town.have.append(l); stat['  painted']+=1
        if n:=paint(town,town.W[k],origin(k),spot): stat['  with a stop line']+=n
    return new

def unpark(t,o,off,stat):
    """Takes away the cars of a tile that are parked on a zebra; `off` says whether a shape is clear of them all."""
    for n,cars in(t.get('park') or {}).items():
        L,B=CAR[n]; ok=[]
        for c in cars:
            x,z=np.array(c[:2])/10+o; d=np.array([math.sin(c[2]),math.cos(c[2])])*L/2; ok.append(off(LineString([(x-d[0],z-d[1]),(x+d[0],z+d[1])]).buffer(B/2,cap_style=2)))
        stat['parked there']+=ok.count(False); t['park'][n]=[c for c,y in zip(cars,ok) if y]

def clear_things(t,o,off,stat):
    for n,l in(t.get('things') or {}).items():
        if n in('signal','metro'): continue
        ok=[off(Point(np.array(q[:2])/10+o).buffer(.8)) for q in l]; stat['things there']+=ok.count(False); t['things'][n]=[q for q,y in zip(l,ok) if y]

def cut_marks(marks,o,ZT):
    """The lane lines of a tile, ending 1.4 m before a zebra."""
    out=[]
    for m in marks:
        hit=ZT.query(g:=LineString(run(m[1:],o)),predicate='dwithin',distance=1.4) if m[-1] is not None and len(m)>4 else ()
        if not len(hit): out.append(m); continue
        for l in lines(g.difference(shapely.union_all(ZT.geometries[hit]).buffer(1.4))):
            if l.length>3: q=np.round((np.array(l.coords)-o)*10).astype(int); out.append([m[0]]+np.vstack([q[:1],np.diff(q,axis=0)]).ravel().tolist())
    return out

def main(work,plan,write):
    town=Town(plan); stat=C.Counter(); new=crossings(town,work,stat)
    ZT=STRtree([zebra(z) for z in new] or [Polygon()]); off=lambda g:len(ZT.query(g,predicate='intersects'))==0
    for k in town.near&town.mine:
        t=town.W[k]; o=origin(k); unpark(t,o,off,stat); clear_things(t,o,off,stat)
        if 'marks' in t: t['marks']=cut_marks(t['marks'],o,ZT)
    for n,v in stat.items(): print(f'{v:6} {n}')
    if write: town.squares.save(town.mine)

if __name__=='__main__': main(*[a for a in sys.argv[1:] if a!='--write'],'--write' in sys.argv)

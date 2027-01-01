"""Zebra crossings where OpenStreetMap marks one as a point of the street. Usage: python tools/passes/mapped_crossings.py WORK PLAN [--write]
WORK holds infrastructure.json from tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL), PLAN is the plan.json of tools/world/town.sh: nothing outside its squares changes.
build_world.py paints the crossings that are drawn as a line from kerb to kerb; most towns have only the point. Here the zebra runs square across the street, up to 2.5 m before or
after the point where the kerb turns away. Crossings said to be unmarked are left out. A stop line goes with it where a traffic light stands. Lane lines stop short of it and what is parked or stands on it goes.
Run it on the finished squares, before mapped_signs.py. May be run again."""
from repo import world
from tiles import origin, poly, run
import collections as C,glob,json,math,os,sys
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

def main(work,plan,write):
    WORLD=os.path.join(world(),''); mine={f'{i}_{j}' for i,j in json.load(open(plan))['tiles']}; stat=C.Counter()
    FILES={f:json.load(open(f)) for f in sorted(glob.glob(WORLD+'[-0-9]*_*.json'))}; W={k:t for d in FILES.values() for k,t in d.items()}
    near={f'{i+a}_{j+b}' for i,j in (map(int,k.split('_')) for k in mine) for a in(-1,0,1) for b in(-1,0,1)}&set(W)
    pave=[p for k in near for q in W[k].get('raised',[]) for p in[poly(q,origin(k))]]; house=[poly(u[6],origin(k)) for k in near for u in W[k].get('units',[])]
    street=[]; oneway=[]; high=[]
    for k in near:
        for e in W[k].get('edges',[]):
            if len(e[5])>3: l=LineString(run(e[5],origin(k))); high.append(l) if len(e)>8 and e[8] else (street.append(l),oneway.append(e[2]))
    have=[LineString(np.array(q[:4],float).reshape(2,2)/10+origin(k)) for k in near for q in W[k].get('zebra',[])]
    post=[np.array(q[:2],float)/10+origin(k) for k in near for q in W[k].get('things',{}).get('signal',[]) if q[3]&5]
    PT,HT,ST,UT=map(STRtree,(pave,house,street,high or [Point(9e9,0)])); new=[]
    for r in json.load(open(os.path.join(work,'infrastructure.json')))['rows']:
        if r.get('class')!='crossing' or r['geometry']['type']!='Point': continue
        t=dict(r.get('source_tags') or []); p=G.geom(r)
        if f'{math.floor(p.x/400)}_{math.floor(p.y/400)}' not in mine: continue
        stat['points']+=1
        if t.get('crossing')=='unmarked' and t.get('crossing:markings') in(None,'no') or t.get('crossing:markings')=='no': stat['  unmarked']+=1; continue
        i=ST.nearest(p); s=street[i]
        if s.distance(p)>6: stat['  away from the streets']+=1; continue
        if len(UT.query(p,predicate='dwithin',distance=9)): stat['  by an expressway']+=1; continue
        if any(z.distance(p)<4 for z in have+new): stat['  there already']+=1; continue
        at=s.project(p); a,b=(np.array(s.interpolate(max(0,min(s.length,at+d))).coords[0]) for d in(-2,2)); h=(b-a)/(np.hypot(*(b-a)) or 1)
        around=shapely.union_all([pave[i] for i in PT.query(p.buffer(32))]); way=None
        for back in(0,.8,-.8,1.6,-1.6,2.5,-2.5):
            way=across(np.array([p.x,p.y])+h*back,h,around)
            if way and not any(z.distance(LineString(way))<WIDE+.8 for z in have+new): break
            way=None
        if way is None: stat['  no clear way from kerb to kerb']+=1; continue
        l=LineString(way); band=l.buffer(WIDE/2,cap_style=2)
        if len(HT.query(band,predicate='intersects')): stat['  against a house']+=1; continue
        m=l.interpolate(.5,normalized=True); k=f'{math.floor(m.x/400)}_{math.floor(m.y/400)}'
        if k not in mine or k not in W: continue
        o=origin(k); t=W[k]; a,b=way; new.append(l); stat['  painted']+=1; dm=lambda q:np.round((np.array(q)-o)*10).astype(int).tolist()
        t.setdefault('zebra',[]).append(dm(a)+dm(b)+[round(WIDE*10)]); flat=lambda l:(lambda q,e:q+[e[0]-q[0],e[1]-q[1]])(dm(l.coords[0]),dm(l.coords[-1]))
        t.setdefault('bars',[]).extend(flat(q) for q in stripes(a,b,band.difference(around.buffer(.12))))
        for sign in(1,)if oneway[i] else(1,-1):   # a line to wait at, where a light says when
            g=h*sign; right=np.array([-g[1],g[0]]); c=np.array(l.interpolate(l.project(Point(s.interpolate(at).coords[0]))).coords[0])-g*(WIDE/2+1.1)
            if not any(math.dist(c-g*3,q)<13 for q in post): continue
            wait=min(lines(LineString([c-right*(15 if oneway[i] else 0),c+right*15]).difference(around)),key=lambda q:q.distance(Point(c)),default=None)
            if wait is not None and 1.5<wait.length<24 and wait.distance(Point(c))<.3: t.setdefault('stop',[]).append(flat(wait)); stat['  with a stop line']+=1
    ZT=STRtree([z.buffer(WIDE/2,cap_style=2) for z in new] or [Polygon()]); off=lambda g:len(ZT.query(g,predicate='intersects'))==0
    for k in near&mine:
        t=W[k]; o=origin(k)
        for n,cars in(t.get('park') or {}).items():
            L,B=CAR[n]; ok=[]
            for c in cars:
                x,z=np.array(c[:2])/10+o; d=np.array([math.sin(c[2]),math.cos(c[2])])*L/2; ok.append(off(LineString([(x-d[0],z-d[1]),(x+d[0],z+d[1])]).buffer(B/2,cap_style=2)))
            stat['parked there']+=ok.count(False); t['park'][n]=[c for c,y in zip(cars,ok) if y]
        for n,l in(t.get('things') or {}).items():
            if n in('signal','metro'): continue
            ok=[off(Point(np.array(q[:2])/10+o).buffer(.8)) for q in l]; stat['things there']+=ok.count(False); t['things'][n]=[q for q,y in zip(l,ok) if y]
        marks=[]
        for m in t.get('marks',[]):
            hit=ZT.query(g:=LineString(run(m[1:],o)),predicate='dwithin',distance=1.4) if m[-1] is not None and len(m)>4 else ()
            if not len(hit): marks.append(m); continue
            for l in lines(g.difference(shapely.union_all(ZT.geometries[hit]).buffer(1.4))):
                if l.length>3: q=np.round((np.array(l.coords)-o)*10).astype(int); marks.append([m[0]]+np.vstack([q[:1],np.diff(q,axis=0)]).ravel().tolist())
        if 'marks' in t: t['marks']=marks
    for n,v in stat.items(): print(f'{v:6} {n}')
    if write:
        for f,d in FILES.items():
            if mine&set(d): json.dump(d,open(f,'w'),ensure_ascii=False,separators=(',',':'))

if __name__=='__main__': main(*[a for a in sys.argv[1:] if a!='--write'],'--write' in sys.argv)

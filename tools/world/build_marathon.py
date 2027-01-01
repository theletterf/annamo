"""The marathon: a course picked by hand in cities/<city>/marathon.json, joined along the streets, which are closed to traffic on the day.

CITY=<city> python tools/world/build_marathon.py OVERTURE_DIR     writes marathon.json beside the city's squares (streets: Overture Maps, ODbL)
OVERTURE_DIR holds segment.json of tools/fetch/fetch_overture.py. marathon.json of the city holds `km`, `course`, `stages` and `water`. `course` lists the places it passes, [name, longitude, latitude]; a fourth value, "turn", says that the runners turn round there.
Elsewhere a way that comes back to where it was is cut short, since a place may lie on the other side of a wide street. `stages` names the parts,
all of one length. `water` is how many metres lie between two tables. The last place has to lie a little further than `km`: the finish is where
the distance is full. `shut` lists places [longitude, latitude] no way passes, such as a tunnel beside which the race stays on the street. `open` lists
places [x, z] in metres where the map closes the end of a bridge across the street: there its parapet is taken away. A city without that file has no marathon. Run tools/checks/marathon_check.mjs after it.
"""
import collections,json,math,os,sys
from pathlib import Path
from shapely.geometry import LineString,Polygon
from shapely.geometry.polygon import orient
from repo import ROOT,world
import frame
from ways import COST,Streets,length,along,off,thin
SOURCE=Path(ROOT)/'cities'/frame.CITY/'marathon.json'
STEP=5; NEAR=25; LOOP=600   # metres: between points, how near counts as back where one was, and the longest detour that is cut
STOPS=(0,1,2,3,7,10); ACROSS=14; BESIDE=1.8   # edges of a bridge that stop somebody, how far from a place they are opened, and the metres the line keeps off them
SHIELD=21   # metres from the course to the curtain of light, less than what counts as off the course in src/player/marathon.js
UNIT=2.3; GAP=2.5; CAR=4.2; LEAST=5; LINED=32   # metres: a barrier, between the street and a barrier across, how far behind it a police car stands, the least room beside the line, and the barriers along it
CLOSED={**COST,'service':1.4,'pedestrian':1.05,'living_street':1.05,'footway':4}   # footpaths only to get across

def even(P,step=STEP):
    """Points at even distances."""
    o=[P[0]]; s=0
    for p,q in zip(P,P[1:]):
        l=math.dist(p,q)
        while s+l>=step*len(o):
            t=(step*len(o)-s)/l; o.append((p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))
        s+=l
    return o+[P[-1]] if math.dist(o[-1],P[-1])>.5 else o
def shorten(P,turns):
    """Leaves out where the way comes back to where it was, but for the turns, which are places on it."""
    o=[]; i=0
    while i<len(P):
        o.append(P[i]); back=[k for k in range(i+6,min(len(P),i+LOOP//STEP)) if math.dist(P[i],P[k])<min(NEAR,(k-i)*STEP/2)]   # half, so that a street corner is not cut
        back=[k for k in back if max(math.dist(P[i],p) for p in P[i:k])>NEAR*.8 and not any(math.dist(t,p)<STEP*2 for t in turns for p in P[i:k+1])]
        i=back[-1] if back else i+1
    return o
def roads(world):
    """The roadways of the squares: a line in metres and how wide it is. Roads with heights of their own pass over or under the streets."""
    seen=set()
    for f in Path(world).glob('[-0-9]*_*.json'):
        for t in json.loads(f.read_text()).values():
            for e in t.get('edges',[]):
                if len(e)>8 and e[8] or str(e[:2]) in seen: continue
                seen.add(str(e[:2])); x,z=e[0]; P=[(x/10,z/10)]
                for dx,dz in zip(e[5][2::2],e[5][3::2]): x+=dx; z+=dz; P.append((x/10,z/10))
                yield P,e[3]/10
class Course:
    """The line, to ask how far off a place is, how the line runs there and how much room the street takes on each side of it."""
    def __init__(s,P,world):
        s.P=P; s.cells=collections.defaultdict(list)
        for i,p in enumerate(P): s.cells[p[0]//40,p[1]//40].append(i)
        s.near=[(R,w) for R,w in roads(world) if any(s.off(*p)[0]<30 for p in even(R,8))]
        s.room=[[LEAST,LEAST] for _ in P]   # to the left and to the right
        for R,w in s.near:
            for a,b in zip(E:=even(R,3),E[1:]):
                d,i=s.off(*b)
                if d>16 or (l:=math.dist(a,b))<1e-6: continue
                (ux,uz),h=s.way(i),((b[0]-a[0])/l,(b[1]-a[1])/l)
                if abs(ux*h[0]+uz*h[1])<.9: continue
                side=(b[1]-P[i][1])*ux-(b[0]-P[i][0])*uz
                for k in(0,1): s.room[i][k]=max(s.room[i][k],min(18,w/2+(side if k else -side)))
        s.room=[[max(q[k] for q in s.room[max(0,i-2):i+3]) for k in(0,1)] for i in range(len(P))]
    def off(s,x,z):
        """How far the line is, and its nearest point. More than 40 m off it does not matter how far."""
        I,J=x//40,z//40
        return min(((math.dist((x,z),s.P[i]),i) for a in(-1,0,1) for b in(-1,0,1) for i in s.cells.get((I+a,J+b),())),default=(99,0))
    def way(s,i):
        a,b=s.P[max(0,i-1)],s.P[min(len(s.P)-1,i+1)]; l=math.dist(a,b) or 1; return (b[0]-a[0])/l,(b[1]-a[1])/l
def closed(course,stages):
    """What keeps the traffic out: rows of barriers [x, z, heading in degrees, how many] and police cars [x, z, heading]. One row across every
    street that meets the course, and rows along both sides of it where a stage begins or ends."""
    fences=[]; cars=[]; free=lambda x,z,d:course.off(x,z)[0]>d
    for R,w in course.near:
        for line in(E:=even(R,1),E[::-1]):
            was=None
            for a,b in zip(line,line[1:]):
                d,i=course.off(*b); (ux,uz),l=course.way(i),math.dist(a,b) or 1; h=((b[0]-a[0])/l,(b[1]-a[1])/l); P=course.P[i]
                side=(b[1]-P[1])*ux-(b[0]-P[0])*uz; past=d>course.room[i][int(side>0)]+GAP
                if not past: was=b; continue
                if was is None or abs(ux*h[0]+uz*h[1])>.85: continue
                if d>25: was=None; continue
                n=max(1,round((w+.4)/UNIT)); ends=[(b[0]-h[1]*k*n*UNIT/2,b[1]+h[0]*k*n*UNIT/2) for k in(-1,1)]
                if not all(free(*e,5) for e in ends):   # at a slant: a little further out, unless it is another street by then
                    if math.dist(was,b)<14: continue
                    was=None; continue
                was=None
                if any(math.dist(b,f[:2])<6 for f in fences): continue
                fences.append((*b,math.degrees(math.atan2(h[1],h[0]))+90,n))
                c=(b[0]+h[0]*CAR,b[1]+h[1]*CAR)
                if w>=5.5 and free(*c,9) and not any(math.dist(c,q[:2])<45 for q in cars): cars.append((*c,math.degrees(math.atan2(h[1],h[0]))+90+18))
    for k in range(stages+1):
        at=round((len(course.P)-1)*k/stages); reach=round(LINED/STEP)
        for i in range(max(1,at-reach),min(len(course.P)-1,at+reach)):   # two barriers for each point of the line
            (ux,uz),(x,z)=course.way(i),course.P[i]
            for s in(-1,1):
                r=course.room[i][s>0]+.4; p=(x-uz*r*s,z+ux*r*s)
                if free(*p,LEAST-.3) and not any(math.dist(p,f[:2])<f[3]*UNIT/2+UNIT+.5 for f in fences if abs(math.sin(math.radians(f[2])-math.atan2(uz,ux)))>.5): fences.append((*p,math.degrees(math.atan2(uz,ux)),2))
    # not on top of a row that came later
    cars=[c for c in cars if all(abs((c[0]-x)*-math.sin(a:=math.radians(h))+(c[1]-z)*math.cos(a))>2.4 or abs((c[0]-x)*math.cos(a)+(c[1]-z)*math.sin(a))>n*UNIT/2+2.4 for x,z,h,n in fences)]
    return dict(fences=[round(v,1) if k%4<2 else round(v)%180 if k%4==2 else v for k,v in enumerate(v for f in fences for v in f)],
                cars=[round(v,1) if k%3<2 else round(v)%360 for k,v in enumerate(v for c in cars for v in c)])
def decks(world):
    """The edges of roads with heights of their own: the file, the list they are in, which one, and its two ends in metres."""
    for f in sorted(Path(world).glob('[-0-9]*_*.json')):
        pack=json.loads(f.read_text())
        for key,t in pack.items():
            w=(t.get('road') or {}).get('w')
            if not w: continue
            ox,oz=(int(v)*frame.TILE for v in key.split('_'))
            yield f,pack,[(e,(ox+e[1]/100,oz+e[2]/100),(ox+e[3]/100,oz+e[4]/100)) for e in w]
def unblock(edges,places):
    """Opens the ends of bridges at the given places: every edge in one line with the one there goes on as a street does (kind 5). Says how many."""
    n=0
    for x,z in places:
        near=[(off((x,z),a,b),a,b) for e,a,b in edges if e[0] in STOPS]
        d,a,b=min(near,default=(9,0,0))
        if d>1: continue
        ux,uz=(b[0]-a[0]),(b[1]-a[1]); l=math.hypot(ux,uz); ux/=l; uz/=l
        for e,p,q in edges:
            if e[0] in STOPS and all(abs((r[0]-x)*uz-(r[1]-z)*ux)<1.2 and abs((r[0]-x)*ux+(r[1]-z)*uz)<ACROSS for r in (p,q)): e[0]=5; n+=1
    return n
def clear(P,edges):
    """The line kept off the parapets that run beside it, on the side where the road is: on the left of an edge."""
    out=[]
    for i,(x,z) in enumerate(P):
        p,q=P[max(0,i-1)],P[min(len(P)-1,i+1)]; l=math.dist(p,q) or 1
        for e,a,b in edges:
            if e[0] not in (1,2) or min(abs(a[0]-x),abs(b[0]-x))>12 or min(abs(a[1]-z),abs(b[1]-z))>12: continue
            m=math.dist(a,b)
            if m<.1 or off((x,z),a,b)>=BESIDE: continue
            ux,uz=(b[0]-a[0])/m,(b[1]-a[1])/m
            if abs(ux*(q[0]-p[0])+uz*(q[1]-p[1]))/l<.8: continue
            side=(x-a[0])*uz-(z-a[1])*ux   # metres to the left of the edge
            if side<BESIDE: x+=uz*(BESIDE-side); z-=ux*(BESIDE-side)
        out.append((x,z))
    return out
def shield(P):
    """The lines round the course that nobody crosses during a race, with the course on their left: [x, z, x, z, ...] each. Small islands between two parts of the course are left open."""
    area=LineString(P).buffer(SHIELD).simplify(.7); area=orient(Polygon(area.exterior,[h for h in area.interiors if Polygon(h).area>1500]))
    return [[round(v,1) for p in ring.coords for v in p] for ring in (area.exterior,*area.interiors)]
def main(overture):
    if not SOURCE.exists(): return print(f'{frame.CITY} has no marathon')
    plan=json.loads(SOURCE.read_text()); streets=Streets(overture,world(),plan.get('shut',[]),closed=True,cost=CLOSED)
    at=[streets.snap(*frame.ll(lon,lat)) for _,lon,lat,*_ in plan['course']]; P=[]
    for (name,*_),A in zip(plan['course'],at):
        if A[0]>45: print(f'{name}: {A[0]:.0f} m from the course')
    for A,B in zip(at,at[1:]): P+=[p for p in streets.route(A,B)[0] if not P or math.dist(p,P[-1])>.3]
    turns=[A[3] for q,A in zip(plan['course'],at) if q[3:]==['turn']]
    edges=[]
    for f,pack,es in decks(world()):
        if n:=unblock(es,plan.get('open',[])): f.write_text(json.dumps(pack,separators=(',',':'),ensure_ascii=False)); print(f'{n} edges opened in {f.name}')
        edges+=es
    P=even(clear(even(shorten(even(P),turns)),edges)); whole=length(P); full=plan['km']*1000
    k=0
    for (name,*_),A in zip(plan['course'],at):   # where it passes each place, to compare with the kilometres one knows
        near=next((j for j in range(k,len(P)) if math.dist(P[j],A[3])<40),k); k=near; print(f'  {near*STEP/1000:5.2f} km  {name}')
    if whole<full: sys.exit(f'The course has only {whole:.0f} m of {full:.0f}')
    line=thin(along(P,0,full),.6); print(f'{whole-full:.0f} m past the finish; {len(line)} points')
    shut=closed(Course(even(line),world()),len(plan['stages'])); print(len(shut['fences'])//4,'rows of barriers,',sum(shut['fences'][3::4]),'in all;',len(shut['cars'])//3,'police cars')
    out=dict(km=plan['km'],water=plan['water'],stages=plan['stages'],line=[round(float(v),1) for p in line for v in p],**shut,shield=shield([tuple(map(float,p)) for p in line]))
    Path(world(),'marathon.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
if __name__=='__main__':
    if len(sys.argv)<2: sys.exit(__doc__)
    main(sys.argv[1])

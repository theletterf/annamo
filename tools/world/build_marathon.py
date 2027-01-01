"""The marathon: a course picked by hand in cities/<city>/marathon.json, joined along the streets, which are closed to traffic on the day.

CITY=<city> python tools/world/build_marathon.py OVERTURE_DIR     writes marathon.json beside the city's squares (streets: Overture Maps, ODbL)
OVERTURE_DIR holds segment.json of tools/fetch/fetch_overture.py. marathon.json of the city holds `km`, `course`, `stages` and `water`. `course` lists the places it passes, [name, longitude, latitude]; a fourth value, "turn", says that the runners turn round there.
Elsewhere a way that comes back to where it was is cut short, since a place may lie on the other side of a wide street. `stages` names the parts,
all of nearly one length. `water` is how many metres lie between two tables. The last place has to lie a little further than `km`: the finish is where
the distance is full. `shut` lists places [longitude, latitude] no way passes, such as a tunnel beside which the race stays on the street. `open` lists
places [x, z] in metres where the map closes the end of a bridge across the street: there its parapet is taken away. A city without that file has no marathon. Run tools/checks/marathon_check.mjs after it.
"""
import collections,json,math,os,sys
from pathlib import Path
from shapely.geometry import LineString,Polygon
from shapely.geometry.polygon import orient
from repo import ROOT,world
import frame
from shapely import STRtree,points
from tiles import origin,outlines,tile_of
from routing import COST,Streets,length,along,off,thin
SOURCE=Path(ROOT)/'cities'/frame.CITY/'marathon.json'
STEP=5; NEAR=25; LOOP=600   # metres: between points, how near counts as back where one was, and the longest detour that is cut
STOPS=(0,1,2,3,7,10); ACROSS=14; BESIDE=1.8   # edges of a bridge that stop somebody, how far from a place they are opened, and the metres the line keeps off them
SHIELD=21   # metres from the course to the curtain of light, less than what counts as off the course in src/player/marathon.js
UNIT=2.3; GAP=2.5; CAR=4.2; LEAST=5; LINED=32   # metres: a barrier, between the street and a barrier across, how far behind it a police car stands, the least room beside the line, and the barriers along it
REACH=7; SIGN=.6   # metres: the furthest a leg of an arch or a table stands from the line, and how far behind the edge of the road a kilometre sign stands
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
        s.P=P; s.world=world; s.trees={}; s.cells=collections.defaultdict(list)
        for i,p in enumerate(P): s.cells[p[0]//40,p[1]//40].append(i)
        s.near=[(R,w) for R,w in roads(world) if any(s.off(*p)[0]<30 for p in even(R,8))]
        s.room=[[LEAST,LEAST] for _ in P]; s.own=[(99,0,0)]*len(P)   # to the left and to the right; the roadway one is on: how far its middle is, to which side, and its width
        for R,w in s.near:
            for a,b in zip(E:=even(R,3),E[1:]): s.widen(a,b,w)
        s.room=[[max(q[k] for q in s.room[max(0,i-2):i+3]) for k in(0,1)] for i in range(len(P))]
    def widen(s,a,b,w):
        """Takes in the piece a-b of a roadway w metres wide, if it runs along the line."""
        d,i=s.off(*b); l=math.dist(a,b)
        if d>16 or l<1e-6: return
        ux,uz=s.way(i)
        if abs(ux*(b[0]-a[0])/l+uz*(b[1]-a[1])/l)<.9: return
        side=(b[1]-s.P[i][1])*ux-(b[0]-s.P[i][0])*uz
        for k in(0,1): s.room[i][k]=max(s.room[i][k],min(18,w/2+(side if k else -side)))
        s.own[i]=min(s.own[i],(abs(side),side,w))
    def drawn(s,kind):
        """The pavements (`raised`) or houses (`units`) of the squares round the line."""
        if not s.trees:
            shapes={'raised':[],'units':[]}; near={tile_of(x+a,z+b) for x,z in s.P[::4] for a in(-20,0,20) for b in(-20,0,20)}
            for f in Path(s.world).glob('[-0-9]*_*.json'):
                if f.stem not in{"_".join(str(int(v)//2) for v in k.split("_")) for k in near}: continue
                for key,t in json.loads(f.read_text()).items():
                    if key in near:
                        shapes['raised']+=outlines(t.get('raised',[]),origin(key)); shapes['units']+=outlines([u[6] for u in t.get('units',[])],origin(key))
            s.trees={k:STRtree(v) for k,v in shapes.items()}
        return s.trees[kind]
    def houses(s,i):
        """How near the line comes to a house where people wait for a start at point i, from 15 m before it to 5 m after."""
        return min((d for p in s.P[max(0,i-3):i+2] for d in s.drawn('units').query_nearest(points(p),all_matches=False,return_distance=True)[1]),default=99)
    def first(s,i,kind):
        """How far the first pavement or house is straight to the left and to the right of point i. 0 on one, 99 where none is within 12 m."""
        (x,z),(ux,uz)=s.P[i],s.way(i); steps=[k/4 for k in range(49)]
        return [steps[min(hit)] if len(hit:=s.drawn(kind).query(points([(x-uz*d*side,z+ux*d*side) for d in steps]),predicate='intersects')[0]) else 99 for side in(-1,1)]
    def kerbs(s,i):
        """How far the raised pavements are to the left and to the right, as drawn in the squares. LEAST where none is near."""
        return [max(d,LEAST-1) if 0<d<99 else LEAST for d in s.first(i,'raised')]
    def room_at(s,i): return s.room[i] if s.own[i][0]<99 else s.kerbs(i)
    def road(s,i):
        """How far the edges of the roadway are on which one is, to the left and to the right: not those of a second one beyond a strip of green, and not behind a house."""
        d,side,w=min(s.own[max(0,i-1):i+2]); edges=(w/2-side,w/2+side) if d<w/2-1 else s.kerbs(i)
        return [min(e,*(h-.3 for h in walls if h)) for e,walls in zip(edges,zip(*(s.first(j,'units') for j in range(max(0,i-3),min(len(s.P),i+2)))))]
    def off(s,x,z):
        """How far the line is, and its nearest point. More than 40 m off it does not matter how far."""
        I,J=x//40,z//40
        return min(((math.dist((x,z),s.P[i]),i) for a in(-1,0,1) for b in(-1,0,1) for i in s.cells.get((I+a,J+b),())),default=(99,0))
    def way(s,i):
        a,b=s.P[max(0,i-1)],s.P[min(len(s.P)-1,i+1)]; l=math.dist(a,b) or 1; return (b[0]-a[0])/l,(b[1]-a[1])/l
def leaving(course,line,put):
    """Calls put(was,b,heading) where a street has left the room of the course on its way out: at b, `was` is the last place inside. Goes on a
    little further out until put is content."""
    was=None
    for a,b in zip(line,line[1:]):
        d,i=course.off(*b); (ux,uz),l=course.way(i),math.dist(a,b) or 1; h=((b[0]-a[0])/l,(b[1]-a[1])/l); P=course.P[i]
        side=(b[1]-P[1])*ux-(b[0]-P[0])*uz
        if d<=course.room[i][int(side>0)]+GAP: was=b; continue
        if was is None or abs(ux*h[0]+uz*h[1])>.85: continue
        if d>25 or put(was,b,h): was=None
def across(course,R,w,fences,cars):
    """One row of barriers where a street meets the course, at each of its ends, and a police car behind it."""
    n=max(1,round((w+.4)/UNIT)); free=lambda x,z,d:course.off(x,z)[0]>d
    def put(was,b,h):
        if not all(free(b[0]-h[1]*k*n*UNIT/2,b[1]+h[0]*k*n*UNIT/2,5) for k in(-1,1)): return math.dist(was,b)>=14   # at a slant: by then it is another street
        if any(math.dist(b,f[:2])<6 for f in fences): return True
        turn=math.degrees(math.atan2(h[1],h[0]))+90; fences.append((*b,turn,n)); c=(b[0]+h[0]*CAR,b[1]+h[1]*CAR)
        if w>=5.5 and free(*c,9) and not any(math.dist(c,q[:2])<45 for q in cars): cars.append((*c,turn+18))
        return True
    for line in(E:=even(R,1),E[::-1]): leaving(course,line,put)
def beside(course,at,fences):
    """Rows along both sides of the course where a stage begins or ends, two barriers for each point of the line."""
    reach=round(LINED/STEP)
    for i in range(max(1,at-reach),min(len(course.P)-1,at+reach)):
        (ux,uz),(x,z)=course.way(i),course.P[i]; turn=math.atan2(uz,ux)
        for s in(-1,1):
            r=course.room_at(i)[s>0]+.4; p=(x-uz*r*s,z+ux*r*s)
            if course.off(*p)[0]<=LEAST-.3: continue
            if not any(math.dist(p,f[:2])<f[3]*UNIT/2+UNIT+.5 for f in fences if abs(math.sin(math.radians(f[2])-turn))>.5): fences.append((*p,math.degrees(turn),2))
def apart(c,fence):
    """Whether a police car stands clear of a row of barriers."""
    x,z,h,n=fence; a=math.radians(h); dx,dz=c[0]-x,c[1]-z
    return abs(dx*-math.sin(a)+dz*math.cos(a))>2.4 or abs(dx*math.cos(a)+dz*math.sin(a))>n*UNIT/2+2.4
def flat(rows,turn):
    """One list of numbers: places to 10 cm, headings (the third of each) in whole degrees under `turn`, the rest as it is."""
    return [v if k>2 else round(v)%turn if k==2 else round(v,1) for r in rows for k,v in enumerate(r)]
def bend(course,i):
    """How much the line turns round a point, in degrees: from 20 m before it to 10 m after."""
    ways=[course.way(min(len(course.P)-1,max(0,i+k))) for k in range(-4,3)]
    return sum(math.degrees(math.acos(max(-1,min(1,a[0]*b[0]+a[1]*b[1])))) for a,b in zip(ways,ways[1:]))
def ends_of(course,stages):
    """Where stages begin and end, as points of the line: as evenly as streets allow, since an arch wants a straight road whose middle the line keeps to, and no house in the way."""
    last=len(course.P)-1
    def cost(i,ideal):
        d,side,w=course.own[i]; return bend(course,i)+abs(i-ideal)*.5+12*max(0,6-course.houses(i))+(8*abs(side)+4*max(0,8-w) if d<99 else 40)
    return [0]+[min(range(round(last*k/stages)-10,round(last*k/stages)+11),key=lambda i:cost(i,last*k/stages)) for k in range(1,stages)]+[last]
def closed(course,ends):
    """What keeps the traffic out: rows of barriers [x, z, heading in degrees, how many] and police cars [x, z, heading]. One row across every
    street that meets the course, and rows along both sides of it where a stage begins or ends."""
    fences=[]; cars=[]
    for R,w in course.near: across(course,R,w,fences,cars)
    for i in ends: beside(course,i,fences)
    cars=[c for c in cars if all(apart(c,f) for f in fences)]   # not on top of a row that came later
    return dict(fences=flat(fences,180),cars=flat(cars,360))
def clear_of(p,fences,room):
    """Whether a place is at least `room` metres from every row of barriers."""
    return all(off(p,*(((x-math.cos(a:=math.radians(h))*k,z-math.sin(a)*k)) for k in(n*UNIT/2,-n*UNIT/2)))>room for x,z,h,n in fences)
def spot(course,s,reach,fences,half=0):
    """A place beside the line near `s` metres along it, on the right or else on the left: the point of the line, x, z and its heading, and how many metres to the right of it.
    `reach(room)` is how far from the line, given the room on that side; `half`, how far the thing stretches along the course both ways."""
    for i in sorted(range(len(course.P)),key=lambda i:abs(i*STEP-s))[:9]:
        (x,z),(ux,uz)=course.P[i],course.way(i)
        for side in(1,-1):
            r=reach(course.room_at(i)[side>0]); ends=[(x-uz*r*side+ux*k,z+ux*r*side+uz*k) for k in(-half,0,half)]
            if all(course.off(*p)[0]>LEAST-.9 and clear_of(p,fences,.5) for p in ends): return x,z,math.degrees(math.atan2(uz,ux)),r*side
def legs(left,right):
    """How far to the left and to the right of the line the legs of an arch stand that is in the middle of a road, given the room on both sides."""
    half=min(REACH+.5,(left+right)/2-.35); mid=max(3.2-half,min(half-3.2,(right-left)/2)) if half>3.2 else 0; return half-mid,half+mid
def stands(course,plan,fences,ends):
    """What stands along the course: `arches` where stages begin and end [x, z, heading, metres to the left leg, and to the right one], a sign at each
    full kilometre and a table with water every `water` metres, both [x, z, heading, metres to the right of that point of the line]. Where there is no room that is 0."""
    full=plan['km']*1000; arches=[]
    for i in ends: ux,uz=course.way(i); arches.append((*course.P[i],math.degrees(math.atan2(uz,ux)),*legs(*course.road(i))))
    signs=[spot(course,km*1000,lambda r:min(r+SIGN,REACH+2),fences) for km in range(1,int(full//1000)+1)]
    tables=[spot(course,s,lambda r:min(REACH,r),fences,3) for s in range(plan['water'],int(full),plan['water'])]
    print(signs.count(None),'kilometre signs and',tables.count(None),'tables find no room')
    return {k:[round(float(v),1) for p in l for v in p or (0,0,0,0)] for k,l in dict(arches=arches,signs=signs,tables=tables).items()}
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
def opened(places):
    """The edges of all bridges, once those at `places` are opened in the files of the squares."""
    edges=[]
    for f,pack,es in decks(world()):
        if n:=unblock(es,places): f.write_text(json.dumps(pack,separators=(',',':'),ensure_ascii=False)); print(f'{n} edges opened in {f.name}')
        edges+=es
    return edges
def passes(P,course,at):
    """Says where the line passes each place, to compare with the kilometres one knows."""
    k=0
    for (name,*_),A in zip(course,at):
        k=next((j for j in range(k,len(P)) if math.dist(P[j],A[3])<40),k); print(f'  {k*STEP/1000:5.2f} km  {name}')
def joined(plan,overture):
    """The course along the streets, at even distances."""
    streets=Streets(overture,world(),plan.get('shut',[]),closed=True,cost=CLOSED)
    at=[streets.snap(*frame.ll(lon,lat)) for _,lon,lat,*_ in plan['course']]; P=[]
    for (name,*_),A in zip(plan['course'],at):
        if A[0]>45: print(f'{name}: {A[0]:.0f} m from the course')
    for A,B in zip(at,at[1:]): P+=[p for p in streets.route(A,B)[0] if not P or math.dist(p,P[-1])>.3]
    turns=[A[3] for q,A in zip(plan['course'],at) if q[3:]==['turn']]
    P=even(clear(even(shorten(even(P),turns)),opened(plan.get('open',[])))); passes(P,plan['course'],at)
    return P
def main(overture):
    if not SOURCE.exists(): return print(f'{frame.CITY} has no marathon')
    plan=json.loads(SOURCE.read_text()); P=joined(plan,overture); whole=length(P); full=plan['km']*1000
    if whole<full: sys.exit(f'The course has only {whole:.0f} m of {full:.0f}')
    line=thin(along(P,0,full),.6); print(f'{whole-full:.0f} m past the finish; {len(line)} points')
    course=Course(even(line),world()); ends=ends_of(course,len(plan['stages'])); shut=closed(course,ends); rows=list(zip(*[iter(shut['fences'])]*4))
    print(len(rows),'rows of barriers,',sum(shut['fences'][3::4]),'in all;',len(shut['cars'])//3,'police cars')
    out=dict(km=plan['km'],water=plan['water'],stages=plan['stages'],line=[round(float(v),1) for p in line for v in p],**shut,**stands(course,plan,rows,ends),ends=[round(min(i*STEP,full),1) for i in ends[:-1]]+[full],shield=shield([tuple(map(float,p)) for p in line]))
    Path(world(),'marathon.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
if __name__=='__main__':
    if len(sys.argv)<2: sys.exit(__doc__)
    main(sys.argv[1])

"""The places below ground a city has: world/underground.json lists them all, and world/underground-<id>.json holds the plan of each that can be walked through.

    CITY=roma python tools/fetch/fetch_underground.py

cities/<city>/underground.json says what there is, who may visit it and from which open survey a plan comes: a WFS layer and the numbers of its records.
Or `drawing` names a file beside it, a printed plan traced by hand in metres (see docs/underground.md).
Where the survey drew the walls and not the floor, `walls` names them and `hull` how closely an outline is laid round them (1: the widest), or `outline` runs along them by hand.
`survey` is what was measured, `hypothesis` what the archaeologists suppose; the plan keeps the two apart. Nothing else is added: a place without an outline gets
no plan. Each place also gets a sign at the nearest street, so run this again after every rebuild of the squares.

underground.json:       {checked, sources, places: [{id, name, sign, kind, period, about, access, note, source, x, z, post: [x, z, yaw], front: [x, z], plan?}]}
underground-<id>.json:  metres from `origin`; floors: [[kind, [outline, hole, ...]], ...], walls: [[ring, [kind of each side]], ...], way: [x, z, yaw], height, look: tuff or brick.
                        A place of several levels also has `level` and `name` for that first stretch, `more`: the other stretches, each with its own level, name, origin, floors and walls,
                        and `stairs`: [[stretch, x, z, yaw, stretch, x, z, yaw], ...], 0 being the first stretch, in metres from the origin of each"""
import json,math,os,sys,urllib.parse,urllib.request
from itertools import batched,pairwise
from pathlib import Path
import frame as G, finished
import shapely
from repo import ROOT
from shapely.affinity import affine_transform,rotate
from shapely.geometry import LineString,Point,Polygon
SURVEYED,SUPPOSED,WIDE=0,1,2     # the kinds of floors and walls; WIDE: surveyed, in a room too wide for a gallery
SEAM=.05                          # m: drawings that touch in the survey may leave a hair between them
END=.6                            # m before the line where a traced gallery breaks off that count as unsure
INSIDE=2.6                        # m: so far in there has to be room behind the door, as cave.js puts one there
ROOM=2.6                          # m: wider than this is no gallery
STAND=1.1                         # m from the edge of the road to the sign

def records(source,numbers):
    """The outlines of some records of a survey, as one shape in the game's metres."""
    query=urllib.parse.urlencode({'service':'WFS','version':'2.0.0','request':'GetFeature','typeNames':source['layer'],'outputFormat':'application/json','srsName':'EPSG:4326','CQL_FILTER':f"{source['key']} IN ({','.join(map(str,numbers))})"})
    with urllib.request.urlopen(f"{source['wfs']}?{query}",timeout=60) as answer: found=json.load(answer)['features']
    missing={*numbers}-{f['properties'][source['key']] for f in found}
    if missing: sys.exit(f'the survey no longer has {missing}')
    return shapely.union_all([shapely.make_valid(G.geom(f)) for f in found])

def laid(sheet,at):
    """What puts a shape of a sheet into the game: turned by its compass, with its way in at `at`."""
    turn,(x,z),(X,Z)=math.radians(sheet['up']),at,sheet['way']; c,s=math.cos(turn),math.sin(turn)
    return lambda shape: affine_transform(shape,[c,-s,s,c,x-c*X+s*Z,z-s*X-c*Z])

def polygon(rings):
    outline,*holes=[list(batched(ring,2)) for ring in rings]; return Polygon(outline,holes)

def traced(sheet,at):
    """A plan traced from print: what it shows, what it leaves unsure, and the way in."""
    place=laid(sheet,at); floor=polygon(sheet['floor'])
    if not sheet.get('sure',True): return Polygon(),place(floor),at   # built from measurements, not drawn
    ends=[LineString(batched(line,2)).buffer(END) for line in sheet['closed']]+[shapely.box(*hollow) for hollow in sheet['frayed']]
    unsure=shapely.union_all(ends).intersection(floor)
    return place(floor.difference(unsure)),place(unsure),at

def between(walls,hull,outline):
    """The floor between the walls a survey drew. What it drew no wall along is unsure at its edge. `outline` runs along the walls by hand where no hull would do."""
    whole=Polygon([G.ll(*p) for p in outline]) if outline else shapely.concave_hull(walls,hull); floor=whole.difference(walls).buffer(-.15).buffer(.15,join_style='mitre'); floor=max(parts(floor),key=lambda p:p.area)
    unsure=whole.exterior.difference(walls.buffer(.1)).buffer(END).intersection(floor)
    return floor.difference(unsure),unsure

def pillars(room,side):
    """Four square pillars, as deep in a room as they would hold up its roof, where a source speaks of them and the drawing leaves them out."""
    a,b,c,_=(Point(p) for p in room.minimum_rotated_rectangle.exterior.coords[:4]); turn=math.atan2(b.y-a.y,b.x-a.x)
    at=lambda u,v: (a.x+(b.x-a.x)*u+(c.x-b.x)*v,a.y+(b.y-a.y)*u+(c.y-b.y)*v)
    return [rotate(shapely.box(x-side/2,y-side/2,x+side/2,y+side/2),turn,use_radians=True) for u in (.32,.68) for v in (.32,.68) for x,y in [at(u,v)]]

def storeys(sheet,at,main,room):
    """The other levels of a traced plan, and the stairs that join them. `main`: the plan of the level one comes in on."""
    if 'levels' not in sheet: return {}
    place=laid(sheet,at); guess=place(polygon([sheet['guess']])) if 'guess' in sheet else Polygon(); stairs=[(s[:3],s[3:]) for s in sheet['stairs']]; built=[main]
    for n,(level,name,floor) in enumerate(sheet['levels'],1):
        shape=place(polygon(floor)); spot=next(Point(x,z) for ends in stairs for k,x,z in ends if k==n)
        built.append({'level':level,'name':name,**plan(shape.difference(guess),shape.intersection(guess),place(spot).coords[0],room)})
    def end(k,x,z): return [k,*doorway(whole_of(built[k]),place(Point(x,z)).coords[0],built[k]['origin'])]
    joined=[[*end(*a),*end(*b)] for a,b in stairs]
    return {'level':sheet['level'][0],'name':sheet['level'][1],'more':[{k:v for k,v in b.items() if k not in ('way','area')} for b in built[1:]],'stairs':joined}

def whole_of(built):
    """The floor of a built plan again, in the game's metres."""
    x,z=built['origin']; return polygon([[v+(z if i%2 else x) for i,v in enumerate(ring)] for ring,_ in built['walls']])

def doorway(whole,way,origin):
    """Where a door stands in a plan, from its origin, and where it looks: into the room."""
    at,nx,nz=door(whole,way); return [round(at.x-origin[0],2),round(at.y-origin[1],2),round(math.atan2(nx,-nz),3)]

def drawn(home,p,source):
    """What a place is built from: what is sure of it, what is not, and the way in."""
    q=p['plan']
    if 'drawing' in q: sheet=json.loads((home/q['drawing']).read_text()); return traced(sheet,G.ll(*sheet.get('lies',p['at'])))
    way=G.ll(*q['way'])
    if 'walls' in q: return *between(records(source,q['walls']),q.get('hull'),q.get('outline')),way
    survey=records(source,q['survey']); hypothesis=records(source,q['hypothesis']) if 'hypothesis' in q else Polygon()
    if 'pillars' in q:
        posts=shapely.union_all(pillars(records(source,q['survey'][:1]),q['pillars'])); round_them=posts.buffer(.4,join_style='mitre').difference(posts)
        survey=survey.difference(posts.buffer(.4,join_style='mitre')); hypothesis=hypothesis.union(round_them)
    return survey,hypothesis,way

def parts(shape): return [p for p in getattr(shape,'geoms',[shape]) if p.geom_type=='Polygon' and p.area>.02]
def flat(ring,origin): return [round(v-o,2) for p in list(ring.coords)[:-1] for v,o in zip(p,origin,strict=True)]

def door(whole,way):
    """The spot in the outer wall nearest to `way` from which one can take a few steps straight in, and the direction."""
    edge=whole.exterior; room=whole.buffer(-.3); near=edge.project(Point(way)); best=None
    for step in range(200):
        for side in (1,-1):
            at=edge.interpolate((near+side*step*.1)%edge.length); d=at.distance(Point(way))
            if best and d>=best[0]: continue
            a,b=min(pairwise(edge.coords),key=lambda s:LineString(s).distance(at)); nx,nz=b[1]-a[1],a[0]-b[0]; n=math.hypot(nx,nz); nx,nz=nx/n,nz/n
            if not whole.contains(Point(at.x+nx*.3,at.y+nz*.3)): nx,nz=-nx,-nz
            if room.covers(LineString([(at.x+nx*.32,at.y+nz*.32),(at.x+nx*INSIDE,at.y+nz*INSIDE)])): best=d,at,nx,nz
    if not best: sys.exit(f'no door near {way}')
    return best[1:]

def plan(survey,hypothesis,way,room=ROOM):
    """Floors and walls of a place, each marked as surveyed or supposed. Only what can be reached from `way` stays."""
    whole=shapely.union_all([survey.buffer(SEAM,join_style='mitre'),hypothesis.buffer(SEAM,join_style='mitre')]).simplify(.02)
    whole=min(parts(whole),key=lambda p:p.distance(Point(way)))
    known=survey.buffer(SEAM*1.6,join_style='mitre'); wide=survey.buffer(-room/2).buffer(room/2+.4)
    origin=tuple(round(v) for v in whole.centroid.coords[0])
    def kind(p): return WIDE if wide.contains(p) else SURVEYED if known.covers(p) else SUPPOSED
    floors=[[k,[flat(r,origin) for r in (p.exterior,*p.interiors)]] for k,s in ((SURVEYED,whole.intersection(known)),(SUPPOSED,whole.difference(known))) for p in parts(s)]
    walls=[]
    for ring in (whole.exterior,*whole.interiors):
        ring=shapely.segmentize(ring,1.5); walls.append([flat(ring,origin),[kind(LineString(s).interpolate(.5,normalized=True)) for s in pairwise(ring.coords)]])
    return {'origin':origin,'area':round(whole.area),'floors':floors,'walls':walls,'way':doorway(whole,way,origin)}

def roads(world):
    """Every street with a name, as (name, width, line)."""
    for key,tile in finished.each(world):
        i,j=map(int,key.split('_'))
        for e in tile.get('edges',[]):
            if not e[4] or (len(e)>8 and e[8]): continue   # bridges and tunnels have heights of their own
            x,z,line=i*G.TILE,j*G.TILE,[]
            for dx,dz in zip(e[5][::2],e[5][1::2],strict=True): x+=dx/10; z+=dz/10; line.append((x,z))
            if len(line)>1: yield e[4],e[3]/10,LineString(line)

def post(streets,x,z,street):
    """Where the sign stands and one goes down: on the side of the nearest road that the place is on. [x, z, yaw] and [x, z]."""
    here=Point(x,z); _,w,line=min(streets,key=lambda r:r[2].distance(here)+(0 if r[0].lower()==street.lower() else 60))
    d=line.project(here); p,q=line.interpolate(max(0,d-.5)),line.interpolate(min(line.length,d+.5)); at=line.interpolate(d)
    nx,nz=q.y-p.y,p.x-q.x; n=math.hypot(nx,nz); nx,nz=nx/n,nz/n
    if nx*(x-at.x)+nz*(z-at.y)<0: nx,nz=-nx,-nz
    off=w/2+STAND
    return [round(at.x+nx*off,1),round(at.y+nz*off,1),round(math.atan2(-nx,-nz),3)],[round(at.x+nx*(w/2-.6),1),round(at.y+nz*(w/2-.6),1)]

def main():
    home=Path(ROOT)/'cities'/G.CITY; world=home/'public'/'world'; told=json.loads((home/'underground.json').read_text())
    streets=list(roads(world)); out=[]
    for p in told['places']:
        x,z=G.ll(*p['at']); stand,front=post(streets,x,z,p['street']); source=told['sources'][p['source']]
        row={k:p[k] for k in ('id','name','sign','kind','period','about','access','note','source')}|{'x':round(x,1),'z':round(z,1),'post':stand,'front':front}
        if 'plan' in p:
            q=p['plan']; built=plan(*drawn(home,p,source),q.get('room',ROOM))
            if 'drawing' in q: sheet=json.loads((home/q['drawing']).read_text()); built|=storeys(sheet,G.ll(*sheet.get('lies',p['at'])),built,q.get('room',ROOM))
            row['plan']={k:q[k] for k in ('records','depth','sure','guess','unsure') if k in q}
            (world/f"underground-{p['id']}.json").write_text(finished.dumps({'source':source['name'],'license':source['license'],'records':q['records'],'height':q['height'],'look':q.get('look','tuff'),**built})+'\n')
        out.append(row); print(p['id'],'sign',round(math.dist((x,z),stand[:2])),'m away',row['post'])
    sources={k:{f:s[f] for f in ('name','link','license','terms') if f in s} for k,s in told['sources'].items()}
    (world/'underground.json').write_text(finished.dumps({'checked':told['checked'],'sources':sources,'places':out})+'\n')

if __name__=='__main__': main()

"""Takes the doubtful little blocks out of the streets, in the shipped tiles.

python tools/passes/small_structures.py overture/building.json [--write]     then python tools/passes/restand.py

The municipal map draws kiosks, pergolas, canopies, vents and transformer boxes with the same outline as a house, and says nothing
about what they are. As houses they came out as blank blocks. Here each group of volumes that touches no other is compared with the
buildings of Overture Maps (OpenStreetMap, the national map of Spain and Microsoft's outlines; see fetch_overture.py):

- up to 20 m2 it goes, unless it is a known kiosk;
- up to 45 m2 it stays only if another map shows a building of its own there;
- up to 200 m2, with one floor, it goes if no other map shows any building there;
- a known open roof (a filling station, a shelter) becomes a canopy on posts: 3 in the units' fourth place, drawn by src/buildings/canopy.js.

Before any of that, tanks are marked: 4 in the fourth place, for what Overture calls a storage tank and for round volumes on
industrial land (world/industry.json). What is left standing alone and small (under 60 m2, two floors at most) that no other map
shows as a building of its own becomes a shed: 5. Both get a height of their own, an estimate; src/buildings/smallBlocks.js draws them.

Named places, landmarks and houses with a drawing of their own stay. Lamps on a wall that goes get a post, and lawns close over the gap.
Run it after fill_gaps.py and restand.py. Running it twice changes nothing.
"""
from finished import Squares,rewrite
from volumes import joined,take_out
from overture import rows as fetched
from tiles import area,origin
import base64,collections,glob,json,math,re,sys
from pathlib import Path
import numpy as np,shapely
from shapely.ops import unary_union
from shapely.strtree import STRtree
import frame

W=Path('public/world'); T=400; TINY,SMALL,LOW,SHED=20,45,200,60
HOUSES={'building','house','residential','apartments','detached','semidetached_house','terrace','public','school','chapel','church'}
squares=Squares(W); at=squares.tiles
U=[(k,n,u) for k,t in at.items() for n,u in enumerate(t.get('units',[]))]; P=[area(u[6],origin(k)) for k,_,u in U]
places=json.loads((W/'places.json').read_text()); uses=json.loads((W/'uses.json').read_text()); ages=json.loads((W/'ages.json').read_text()); lights=json.loads((W/'lights.json').read_text())
# houses that are drawn by hand or go by a name
CITY=Path('cities')/frame.CITY   # houses that its drawings and halls name stay
KEEP={int(n) for f in [*glob.glob('src/landmarks/*.js'),*glob.glob(f'{CITY}/*.js'),*glob.glob(f'{CITY}/drawings/*.js')] for n in re.findall(r'\b\d{5,8}\b',Path(f).read_text())}
KEEP|={h[0] for v in places.values() for h in v[0]+v[2]}
KEEP.discard(47446)   # Vall d'Hebron: its drawing only dresses walls, so loose boxes on its grounds may go
NAMED={n for v in places.values() for *_,n,_ in v[1] if isinstance(n,int)}   # a campus keeps its houses, not the loose boxes round them

rows=fetched(sys.argv[1]); G=[shapely.make_valid(frame.geom(r)) for r in rows]; other=STRtree(G)
groups=joined(len(U),((a,b) for a,b in zip(*(v.tolist() for v in STRtree(P).query(P,predicate='dwithin',distance=.3))) if a<b))

# tanks
ind=json.loads((W/'industry.json').read_text()); bits={k:base64.b64decode(v) for k,v in ind['tiles'].items()}
def industrial(p):
    i,j=int(p.x//T),int(p.y//T); b=bits.get(f'{i}_{j}')
    if not b: return False
    q=int((p.y-j*T)//8)*50+int((p.x-i*T)//8); return bool(b[q>>3]>>(q&7)&1)
port=json.loads((W/'port.json').read_text())['tanks']; portT=STRtree([shapely.Point(x,z).buffer(r) for x,z,r,_ in port])
tank=set()
for i,(k,n,u) in enumerate(U):
    q=P[i]; A=q.area
    if u[2] in KEEP or u[3] in (1,3) or not 4<=A<=400 or u[1]>3 or q.geom_type!='Polygon' or len(portT.query(q.centroid,predicate='within')): continue
    hit=[(a,j) for j in other.query(q,predicate='intersects') if (a:=G[j].intersection(q).area)>.5*A]
    kind=rows[max(hit)[1]].get('class') if hit else None
    round_=len(q.exterior.coords)>8 and 4*math.pi*A/q.exterior.length**2>.87
    if u[3]==4 or kind=='storage_tank' or round_ and industrial(q.centroid) and kind not in HOUSES-{'building'}: tank.add(i)

gone=set(); roofs=set(); sheds=set(); why=collections.Counter()
for g in groups:
    if sum(P[i].area for i in g)>1500 or any(U[i][2][2] in KEEP or i in tank for i in g): continue
    if sum(P[i].area for i in g)>=TINY and any(U[i][2][2] in NAMED for i in g): continue
    p=unary_union([P[i] for i in g]); A=p.area; low=max(U[i][2][1] for i in g)<=1
    if A<=0: continue
    hit=[(a,j) for j in other.query(p,predicate='intersects') if (a:=G[j].intersection(p).area)>.25*A]
    a,j=max(hit,default=(0,None)); kind=rows[j].get('class') if hit else None; own=bool(hit) and G[j].area<1.6*A
    if own and kind=='kiosk': continue
    shed=A<SHED and max(U[i][2][1] for i in g)<=2 and all(U[i][2][3] in (0,2,5) for i in g) and (not own or kind not in HOUSES or kind=='building' and industrial(p.centroid))
    if A<=TINY: r='tiny'
    elif own and low and kind in('roof','carport','shelter'): roofs.update(g); why['open roof']+=1; continue
    elif A<=SMALL and not own and (low or not hit): r='small'
    elif A<LOW and low and not hit: r='low and on no other map'
    else:
        if shed: sheds.update(g)
        continue
    gone.update(g); why[r]+=1
print(dict(why)); print(len(gone),'of',len(U),'volumes go;',len(tank),'tanks,',len(sheds),'shed volumes')
for i in tank: U[i][2][3]=4; U[i][2][0]=int(round(10*min(11,max(2.2,2.3*math.sqrt(P[i].area/math.pi)))))
for i in sheds: U[i][2][3]=5; U[i][2][0]=26 if P[i].area<SMALL else 30

# a lamp on a wall that goes, or that is now lower than the lamp, gets a post
lost=[P[i] for i in sorted(gone|sheds|tank)]; hole=STRtree(lost); rest=STRtree([P[i] for i in range(len(U)) if i not in gone|sheds|tank]); stat=collections.Counter()
drop=collections.defaultdict(set)
for i in gone: drop[U[i][0]].add(U[i][1])
for i in roofs: U[i][2][3]=3
def close(green,m,q,o):
    """The hole cut for this volume alone is filled. Where the hole is shared, the lawn gets a patch a little larger than the volume."""
    rings=green[m][1]
    for n in range(1,len(rings)):
        h=area([rings[n]],o)
        if h.contains(q.representative_point()) and h.area<1.6*q.area+5: del rings[n]; return
    e=shapely.simplify(q.buffer(.45,join_style=2),.1); e=max(getattr(e,'geoms',[e]),key=lambda g:g.area)
    r=np.round((np.array(e.exterior.coords[:-1])-o)*10).astype(int); green.append([green[m][0],[[int(v) for v in np.diff(r,axis=0,prepend=0).ravel()]]])
roofed=CITY/'roofs.json'; measured=json.loads(roofed.read_text()) if roofed.exists() else {}
def posts(rows,o,s):
    for r in rows:
        if len(r)>3 and r[3] and r[3]!=3:
            q=shapely.Point(r[0]*s+o[0],r[1]*s+o[1])
            if len(hole.query(q,predicate='dwithin',distance=.7)) and not len(rest.query(q,predicate='dwithin',distance=.7)): r[3]=0; stat['lamps given a post']+=1
for k,t in at.items():
    o=origin(k); posts(t.get('lamps',[]),o,.1); posts(lights.get(k,[]),o,1)
    out=drop.get(k)
    if not out: continue
    units=t['units']
    # lawns close over the gap where the grass went all round
    lawns=[area(q,o) for _,q in t.get('green',[])]
    for n in sorted(out):
        q=area(units[n][6],o); ring=q.buffer(.5).difference(q.buffer(.2))
        for m,l in enumerate(lawns):
            if ring.area and l.intersection(ring).area>.7*ring.area: close(t['green'],m,q,o); stat['lawns closed']+=1; break
    new,n=take_out(k,t,out,places,uses,ages); stat['houses gone']+=n
    if k in measured: measured[k]={str(new[int(n)]):v for n,v in measured[k].items() if int(n) in new}
print(dict(stat))
if '--write' in sys.argv:
    squares.save()
    roofed.write_text(json.dumps(measured,sort_keys=True,separators=(',',':'))+'\n')
    for n,d in (('places',places),('uses',uses),('ages',ages),('lights',lights)): rewrite(W/f'{n}.json',d)

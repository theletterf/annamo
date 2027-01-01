"""Turns the Lazio region's 1:5000 map (DBGT 2020, CC BY 4.0) into what tools/world/build_world.py takes for a survey, in the game's frame.
usage: CITY=roma python cities/roma/tools/survey.py DBT_DIR overture_dir relief.npz OUT
DBT_DIR holds the shapefiles region.py puts together. Writes OUT/survey.pkl, plan.json, heights.npz, seafront.json and river.json."""
import sys,os,json,pickle,math,numpy as np,shapely,pyogrio
from shapely.geometry import Polygon,box,LineString,Point
from shapely.ops import unary_union,substring
import frame as G
D,OV,REL,OUT=sys.argv[1:5]; os.makedirs(OUT,exist_ok=True)
T=G.TILE; PARTS=[(-10,-10,12,-2),(-3,-2,12,10),(-2,10,8,16),(8,10,14,18),(14,14,18,22),(-12,-2,-3,10),(-7,10,-2,14),(12,-2,18,10),(14,10,18,14),(18,4,22,10),(18,2,20,4),(-4,16,8,24),(-4,14,-2,16),(-4,24,4,26),(8,18,14,22),(18,10,27,20),(22,6,27,10),(18,20,22,22)]   # in tiles, from and to: the north from Monte Mario to Villa Ada, the old city with its surroundings, Ostiense, the Appia, Via Appia Pignatelli to its end, the east from Tiburtina to the Tuscolano, Centocelle, the EUR with Magliana, Montagnola, Tre Fontane and the towers south of it, Grotta Perfetta, Cinecittà with the Parco degli Acquedotti, Torre Spaccata, the Appia by the Villa dei Quintili, the west from Battistini over Aurelio and Villa Pamphilj to Monteverde Nuovo, Portuense
NEW=[(27,12,32,27),(-16,-11,-10,-2),(5,-14,15,-10),(12,-10,16,-2),(18,-5,21,2),(22,4,31,6),(32,25,35,29),(27,6,29,12),(-10,22,-4,24),(-1,-12,5,-10),(25,20,27,24),(16,-6,18,-2),(7,-15,14,-14),(-17,-9,-16,-2),(32,13,33,20),(-10,24,-7,26),(21,-2,22,4),(-13,-14,-11,-11),(35,27,36,31),(-14,-2,-12,0),(28,27,32,28),(32,23,34,25),(29,6,30,9),(22,1,23,4),(-18,-7,-17,-4),(-15,-12,-13,-11),(3,-13,5,-12),(-9,21,-7,22),(-16,-2,-14,-1),(-10,26,-8,27),(20,2,21,4),(15,-11,16,-10),(32,22,33,23),(-7,24,-6,25),(31,28,32,29),(34,29,35,30),(16,-7,17,-6),(26,24,27,25),(30,6,31,7),(36,30,37,31),(-14,-13,-13,-12),
     (23,-5,30,4),(-6,26,9,30),(-17,0,-12,12),(-12,10,-7,19),(14,22,21,28),(-10,-13,-1,-10),(-7,14,-4,22),(18,-7,28,-5),(16,-11,21,-7),(-4,-16,2,-13),(4,24,10,26),(22,20,25,24),(-14,-17,-11,-14),(14,28,18,30),(-14,12,-12,16),(-18,3,-17,11),(30,-3,31,4),(-9,27,-6,29),(22,-5,23,1),(-16,-15,-14,-12),(-10,19,-7,21),(8,22,11,24),(-18,-12,-16,-9),(15,-12,20,-11),(21,22,22,27),(-1,-13,3,-12),(-6,24,-4,26),(21,-9,23,-7),(-6,-15,-4,-13),(-17,-1,-14,0),(21,-5,22,-2),(15,-13,17,-12),(9,26,10,28),(18,28,20,29),(-15,12,-14,14),(-7,25,-6,27),(-18,-9,-17,-7),(-17,-14,-16,-12),(13,22,14,24),(22,24,24,25),(-11,-13,-10,-11),(28,-6,29,-5),(-17,-2,-16,-1),(-13,16,-12,17),(-10,21,-9,22),(2,-14,3,-13),(-11,19,-10,20),(-14,-14,-13,-13),(-16,-12,-15,-11),(23,-8,24,-7),(10,24,11,25),(17,-7,18,-6),(22,25,23,26),(-7,-14,-6,-13),(21,-10,22,-9),(-15,-16,-14,-15),(-8,26,-7,27),
     (-9,30,3,38),(-8,-20,15,-16),(33,13,39,21),(31,-1,38,4),(-16,17,-12,25),(10,25,14,31),(1,-22,11,-20),(2,-16,21,-15),(17,-15,23,-12),(-12,20,-10,28),(-13,30,-9,34),(24,24,26,32),(-18,12,-15,17),(-11,-18,-8,-13),(31,-4,35,-1),(-7,38,3,39),(23,-13,25,-8),(38,2,41,5),(33,21,37,23),(3,30,10,31),(38,23,40,26),(22,26,24,29),(15,-18,18,-16),(25,-10,27,-7),(11,22,13,25),(39,13,40,19),(2,-15,7,-14),(26,29,27,34),(-19,10,-18,15),(-8,-16,-4,-15),(15,-15,17,-13),(-10,29,-6,30),(-14,25,-12,27),(-17,17,-16,21),(-15,30,-13,32),(-11,34,-9,36),(21,-12,23,-10),(8,31,12,32),(7,-23,10,-22),(-15,14,-14,17),(34,12,36,13),(-8,-15,-6,-14),(38,0,39,2),(26,25,27,27),(30,-5,31,-3),(37,23,38,25),(-6,39,-4,40),(11,-21,13,-20),(40,17,41,19),(-10,27,-9,29),(3,-14,5,-13),(9,28,10,30),(-1,-21,1,-20),(32,20,33,22),(25,32,26,33),(27,-8,28,-7),(-12,19,-11,20),(21,27,22,28),(-8,-14,-7,-13),(15,-19,16,-18),(-4,-21,-3,-20),(-10,36,-9,37),(-14,32,-13,33),(37,4,38,5),(41,4,42,5),(22,-10,23,-9),(25,-11,26,-10),(18,-17,19,-16),(36,23,37,24),(13,24,14,25),(23,25,24,26),(14,-15,15,-14),(-15,25,-14,26),(23,29,24,30),(-9,-19,-8,-18),(-18,17,-17,18),(-14,16,-13,17),(-12,34,-11,35),(-18,11,-17,12),(24,-8,25,-7),(20,-12,21,-11),(39,1,40,2),(38,12,39,13),(-16,31,-15,32),(23,-14,24,-13)]   # up to the line of each neighbourhood: Tor di Quinto, Val Melaina, Monte Sacro, Nomentano, Pietralata, Collatino, Prenestino-Centocelle, Alessandrino, Torre Spaccata, Torre Maura, Torrenova, Casal Morena, Tor di Valle, Primavalle, Trionfale. Then Della Vittoria, Aurelio, Gianicolense, Portuense, Torrino, Fonte Ostiense, Giuliano-Dalmata, Torricola, Capannelle, Ottavia, Tor di Quinto beyond the Tiber, Monte Sacro Alto, Ponte Mammolo, Tor Cervara, Tor Sapienza. Then Cecchignola, Mezzocammino, Tor de' Cenci, Vallerano, Magliana Vecchia, La Pisana, Tomba di Nerone, Grottarossa, Castel Giubileo, Casal Boccone, San Basilio, Acqua Vergine, Torre Gaia and the airport of Ciampino
# down the Tiber to the sea: Acilia, Ostia Antica, the three quarters of Ostia with their beaches and the harbor
NEW+=[(-34,31,-16,37),(-39,34,-34,43),(-42,44,-37,50),(-36,48,-31,53),(-23,37,-16,40),(-26,29,-19,31),(-16,33,-13,37),(-29,54,-25,57),(-48,46,-42,48),(-34,37,-29,39),(-31,50,-29,55),(-22,40,-18,42),(-25,55,-23,59),(-41,43,-35,44),(-37,47,-36,52),(-34,39,-32,41),(-29,52,-27,54),(-46,45,-42,46),(-38,33,-34,34),(-40,50,-37,51),(-33,30,-30,31),(-24,59,-21,60),(-21,42,-19,43),(-16,37,-14,38),(-27,57,-25,58),(-16,32,-14,33),(-29,37,-27,38),(-44,48,-42,49),(-26,28,-24,29),(-33,53,-31,54),(-19,30,-17,31),(-23,58,-22,59),(-30,55,-29,56),(-32,39,-31,40),(-27,53,-26,54),(-18,40,-17,41),(-31,49,-30,50),(-34,41,-33,42),(-29,51,-28,52),(-32,54,-31,55),(-13,34,-12,35),(-36,47,-35,48),(-24,37,-23,38),(-43,44,-42,45),(-35,32,-34,33),(-37,44,-36,45),(-16,38,-15,39),(-49,46,-48,47)]
PARTS+=NEW
TILES=[(i,j) for a,b,c,d in PARTS for i in range(a,c) for j in range(b,d)]; land=unary_union([box(*(v*T for v in p)) for p in PARTS]); X0,Z0,X1,Z1=map(int,land.bounds); wide=land.buffer(420,join_style=2)
c=np.array([G.utm(x,z) for x in(X0-450,X1+450) for z in(Z0-450,Z1+450)]); BB=(*c.min(0),*c.max(0))
def layer(n):
    m,_,g,f=pyogrio.raw.read(f'{D}/{n}.shp',bbox=BB); g=shapely.from_wkb(g); k=shapely.intersects(shapely.transform(shapely.force_2d(g),G.loc),wide.buffer(300)); g=g[k]; f=[v[k] for v in f]; z=np.array([np.median(shapely.get_coordinates(q,include_z=True)[:,2]) for q in g]); return shapely.transform(shapely.force_2d(g),G.loc),z,dict(zip(m['fields'],f)),g
polys=lambda g:[g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
rows=lambda n:json.load(open(f'{OV}/{n}.json'))['rows']; name=lambda r:(r.get('names') or {}).get('primary') or ''
V,VZ,VF,VR=layer('AC_VEI'); P,PZ,PF,PR=layer('AC_PED'); GR,GZ,_,GRR=layer('AR_VRD_AR_VRD_SUP'); U,UZ,UF,_=layer('UN_VOL'); E,*_=layer('EDIFC_CR_EDF_IS'); TR,_,_,_=layer('ALBERO'); Q,QZ,QF,QR=layer('PT_QUO'); R,_,_,_=layer('ASTA_F_ASTA_F_ASU')
# the sea of OpenStreetMap, which leaves out the harbor's moles, and the beaches, where tools/passes/beaches.py lays the sand
sea=unary_union([G.geom(r).buffer(0) for r in rows('water') if r.get('subtype')=='ocean']).intersection(wide); sand=unary_union([G.geom(r).buffer(.8) for r in rows('land') if r.get('class')=='beach' and 'olygon' in r['geometry']['type']]).intersection(wide); shapely.prepare(sea)
DELTA=box(-25000,11000,-6000,30000)   # below Mezzocammino the plain lies hardly over the river, and its banks are low
vl,pl=VF['LIVELLO'].astype(str),PF['LIVELLO'].astype(str); river=unary_union([shapely.make_valid(r) for r in R if r.area>4e5]).intersection(wide); over=river.buffer(-6)   # the Tiber and the Aniene; the Almone, a brook, is left out
# the bridges are the map's level 1 where it crosses the river
bv=[i for i in range(len(V)) if vl[i]=='1' and (V[i].intersection(over).area>60 or V[i].intersection(river).area>120)]; bp=[i for i in range(len(P)) if pl[i]=='1' and P[i].intersection(over).area>30]
bridge=unary_union([V[i].buffer(.05) for i in bv]+[P[i].buffer(.05) for i in bp]).buffer(1.2).buffer(-1.2)
# in the east, the south and the west streets also cross railways: a level bridge with no street below it is roadway like any other, and the ground rises to it. The rest are viaducts, see decks.py
streets0=shapely.STRtree([shapely.make_valid(V[i]) for i in range(len(V)) if vl[i]=='0']); flat_=lambda i:np.ptp(shapely.get_coordinates(VR[i],include_z=True)[:,2])<=3 and sum(streets0.geometries[k].intersection(shapely.make_valid(V[i])).area for k in streets0.query(V[i],predicate='intersects'))<.1*V[i].area
rv=[i for i in range(len(V)) if vl[i]=='1' and i not in bv and (V[i].representative_point().x>4800 or V[i].representative_point().x<-1200 or V[i].representative_point().y>6400 or V[i].representative_point().y<-4000) and V[i].intersects(land) and flat_(i)]; print('bridges over railways',len(rv))
# ---- between the walls: what lies by the river and lower than the streets
LOW=lambda g:1. if DELTA.contains(g.centroid) else 13.2 if g.centroid.y<4300 else 10.6 if g.centroid.y<6400 else 9.2 if g.centroid.y<11600 else 5.5   # further down there are no walls, and the streets by the river lie lower
aniene=unary_union([shapely.make_valid(r) for r in R if 4e5<r.area<1e6]).intersection(wide); banks=aniene.buffer(24)   # a narrow river with houses close by: only its banks lie low
near=unary_union([river.difference(aniene).difference(DELTA).buffer(75),river.intersection(DELTA).buffer(10),banks])
high=[g for A,z,ok in((V,VZ,vl=='0'),(P,PZ,pl=='0'),(GR,GZ,np.ones(len(GR),bool)),(U,VZ[:0],None)) for k,g in enumerate(A) if (ok is None or ok[k] and z[k]>=LOW(g)) and g.intersects(near)]
isle=unary_union([Polygon(h) for p in polys(river) for h in p.interiors if Polygon(h).area>1e4])   # an island: its houses and streets stand high, its shores are quays
high+=[unary_union([g for g in U if isle.contains(g.representative_point())]+[V[k] for k in range(len(V)) if vl[k]=='0' and isle.contains(V[k].representative_point())]).buffer(9,join_style=2).buffer(-6,join_style=2)]
high+=[u.buffer(5,join_style=2) for u in (shapely.make_valid(g) for g in U) if u.intersects(banks)]
zone=near.difference(unary_union(high+[bridge]).buffer(.15)); zone=zone.buffer(-2.5).buffer(2.5).difference(sea)
seams=[]   # an island in the river is cut through with a line, and the river ends at the sea: no bank stands along these
for isle_ in [Polygon(h) for p in polys(zone) for h in p.interiors if Polygon(h).area>1e4 and DELTA.contains(Polygon(h))]:
    x=isle_.centroid.x; a,b=isle_.bounds[1]-400,isle_.bounds[3]+400; cut=LineString([(x,a),(x,b)]); zone=zone.difference(cut.buffer(.05)); seams.append([x,a,x,b])
zone=[p for p in polys(zone) if p.intersection(river).area>2000]
zone=[Polygon(p.exterior).simplify(.6) for p in zone]   # the bridges on both sides of the island cut the river there, so no ring lies in another
ZU=unary_union(zone); shapely.prepare(ZU); WET=unary_union([ZU,sea]); shapely.prepare(WET); OFF=unary_union([WET,sand]); shapely.prepare(OFF)
for p in zone:
    c=list(p.exterior.coords); seams+=[[round(v,1) for v in(*a,*b)] for a,b in zip(c,c[1:]) if sea.distance(Point((a[0]+b[0])/2,(a[1]+b[1])/2))<1.5]
print('seams',seams)
print('river zones',[round(p.area) for p in zone],'bridges',len(polys(bridge)),[round(p.area) for p in polys(bridge)])
# ---- roadway and what is none though the map says so: parks, squares, the castle's moat
S=[(r,G.geom(r)) for r in rows('segment') if r.get('subtype')=='road']; car=[g for r,g in S if r.get('class') in('primary','secondary','tertiary','residential','unclassified','trunk','motorway','living_street','service') and not any('is_tunnel' in (f.get('values') or []) for f in r.get('road_flags') or [])]
CT=shapely.STRtree(car); calm=unary_union([G.geom(r).buffer(0) for r in rows('land_use') if r.get('class') in('pedestrian','plaza','park','garden','dog_park') and 'Polygon' in r['geometry']['type']])
street=shapely.STRtree([shapely.make_valid(V[i]) for i in [i for i in range(len(V)) if vl[i]=='0']+bv+rv])
quiet=[]
for p in polys(calm.intersection(wide)):   # a square that cars cross keeps their way
    c=[car[i] for i in CT.query(p,predicate='intersects')]; q=p.difference(unary_union([l.buffer(4.2,cap_style=2) for l in c])) if c else p; quiet+=[x for x in polys(q.buffer(-2).buffer(2)) if x.area>120]
quiet=shapely.STRtree([*quiet,*[shapely.make_valid(u) for u in U],*polys(WET)])
def roadway(g):   # what is no house, river or quiet ground, one street at a time: the outline of the whole map's at once takes far too long
    g=shapely.make_valid(g); k=quiet.query(g,predicate='intersects')
    if len(k): g=shapely.make_valid(g.difference(unary_union([quiet.geometries[i] for i in k])))
    return g.buffer(-.3,join_style=2).buffer(.3,join_style=2)
pieces=[]
for g in street.geometries: pieces+=[p for p in polys(roadway(g)) if p.area>1 and p.intersects(wide)]
# ---- trees: the map's, and those people have added since
at=[tuple(p) for p in shapely.get_coordinates(TR)]; tt=shapely.STRtree(shapely.points(at)); PALM=('Phoenix','Washingtonia','Trachycarpus','Chamaerops'); PINE=('Pinus','Cupressus','Cedrus'); kinds=[]; more=0
for r in rows('land'):
    if r.get('class')!='tree': continue
    g=G.geom(r); t=dict(tuple(x) for x in r.get('source_tags') or []); s=t.get('genus') or t.get('species') or ''; k=2 if s.startswith(PALM) or t.get('leaf_type')=='palm' else 3 if s.startswith(PINE) or t.get('leaf_type')=='needleleaved' else 1 if s and not s.startswith('Platanus') else 0
    if g.geom_type!='Point': continue
    if s or k: kinds.append((g.x,g.y,k))
    if not len(tt.query(g,predicate='dwithin',distance=4)): at.append((g.x,g.y)); more+=1
at=[p for p in at if not shapely.contains_xy(OFF,*p) and wide.contains(Point(p))]
mass=[[p,float(h)] for g,h in zip(U,UF['UN_VOL_AV'].astype(float)) for p in polys(shapely.make_valid(g)) if p.area>1.5 and p.intersects(wide) and h>=2.2]
mass=[m for m in mass if m[0].distance(Point(2160,3325))>5]   # the summer opera's seats in the Baths of Caracalla come down every autumn
for m in mass:   # the northern arm of Bernini's colonnade is as high as its twin, not twice as high as the map says
    if m[1]>40 and 5000<m[0].area<7000 and m[0].distance(Point(-763,607))<60: m[1]=17.5
# one number a building, the same from whichever square one looks
import zlib,collections
plots=[p for g in E for p in polys(shapely.make_valid(g))]; PT=shapely.STRtree(plots); own=collections.defaultdict(list); rest=[]
for k,(p,h) in enumerate(mass):
    w=PT.query(p.representative_point(),predicate='within'); own[('plot',int(min(w,key=lambda i:plots[i].area)))].append(k) if len(w) else rest.append(k)
RT=[mass[k][0].buffer(.05) for k in rest]; RU=polys(unary_union(RT)) if RT else []; UT=shapely.STRtree(RU)
for k in rest: own[('free',int(UT.query(mass[k][0].representative_point(),predicate='within')[0]))].append(k)
taken=set(); houses=[]
# The map makes one building of a whole block. Its volumes of some size are the houses in it: each gets a number, and with it a front, of its own
whole=[Point(38,594).buffer(75)]+[G.geom(r).buffer(0) for r in rows('building') if 'olygon' in r['geometry']['type'] and (r.get('class') in('church','cathedral','chapel','basilica','civic','government','public','museum','school','university','hospital','barracks','palace','castle','military','monastery','train_station','theatre','hotel') or r.get('subtype') in('religious','civic','military','education'))]
WT=shapely.STRtree(whole)
def split(l):
    big=[k for k in l if mass[k][0].area>=110]; u=unary_union([mass[k][0] for k in l])
    if len(big)<2 or any(whole[i].intersection(u).area>.3*u.area for i in WT.query(u,predicate='intersects')): return [l]
    o={k:[k] for k in big}
    for k in l:
        if k in o: continue
        e=mass[k][0].buffer(.2); o[max(big,key=lambda b:(e.intersection(mass[b][0]).area,-mass[k][0].distance(mass[b][0])))].append(k)
    return list(o.values())
own={(kind,k,n):q for (kind,k),l in own.items() for n,q in enumerate(split(l))}
for (kind,*_),l in sorted(own.items()):
    c=unary_union([mass[k][0] for k in l]).centroid; b=zlib.crc32(f'{round(c.x)}|{round(c.y)}'.encode())%9000000+1000
    while b in taken: b+=1
    taken.add(b); houses.append((b,kind=='plot',(c.x,c.y),[mass[k] for k in l]))
OPEN=[Point(2942,-1135),Point(65,-3079)]   # an arch between two palaces and a gate on a bridge: streets run through them, so north.js draws them
houses=[h for h in houses if not any(a.buffer(.1).contains(p) for a,_ in h[3] for p in OPEN)]
jets=unary_union([G.geom(r) for r in rows('infrastructure') if r.get('class')=='fountain'])   # the map counts the rims of fountains among the lawns
green=[p for g,z in zip(GR,GZ) for p in polys(shapely.make_valid(g).difference(OFF)) if p.area>2 and p.intersects(wide) and not(p.area<260 and p.distance(jets)<3)]
# parks of which the map only draws the outline, such as the Circus Maximus: lawn wherever it has nothing else
lawns=unary_union([G.geom(r).buffer(0) for r in rows('land_use') if r.get('class') in('park','cemetery') and 'olygon' in r['geometry']['type']]).intersection(wide); shapely.prepare(lawns); known=unary_union([shapely.make_valid(g) for A in(GR,V,P,U) for g in A if lawns.intersects(g)]+[jets.buffer(3),OFF]+[g.buffer(1.5) for r,g in S if lawns.intersects(g)])
bare=[p for p in polys(lawns.difference(known.buffer(.2)).buffer(-1.5).buffer(1.5)) if p.area>400]; green+=bare; print('lawns by their parks',len(bare),round(sum(p.area for p in bare)))
inf=rows('infrastructure'); pt=lambda c:[(q.x,q.y) for r in inf if r.get('class')==c for q in[G.geom(r)] if q.geom_type=='Point' and wide.contains(q)]
# Along the Appia, on Monte Mario, up the river, in the EUR and in the west the map draws no fields: what is wide open there, with no road or house near, is taken for grass.
COUNTRY=unary_union([*[box(*(v*T for v in p)) for p in NEW],Polygon([(-4800,-800),(-1600,-800),(-1600,4000),(-800,4000),(-800,5600),(-2800,5600),(-2800,4000),(-4800,4000)]),Polygon([(2450,6050),(2950,5450),(3000,4500),(3700,4150),(5300,4700),(5700,5500),(6900,5500),(7900,6300),(7900,9300),(2450,9300)]),Polygon([(-4450,-4450),(-700,-4450),(-700,-3400),(-1150,-3000),(-1150,-900),(-1250,-800),(-4450,-350)]),Polygon([(200,-4450),(5250,-4450),(5250,-2700),(1500,-2700),(1500,-3300),(200,-3300)]),Polygon([(-1600,8300),(-900,8300),(-900,7750),(-150,7400),(700,7300),(1300,6800),(3200,6900),(3200,9600),(1600,9600),(1600,10400),(-1600,10400)]),Polygon([(-1600,6300),(-900,6300),(-700,6800),(-700,7350),(-900,7750),(-900,8300),(-1600,8300)])])
# What the map has as crops or meadow is grass wherever a good piece of it is left between streets and houses
crops=unary_union([p for n in('CL_AGR_CL_AGR_SUP','PS_INC') for g in layer(n)[0] for p in polys(shapely.make_valid(g)) if p.area>4000]).buffer(1).buffer(-1).difference(COUNTRY); shapely.prepare(crops); COUNTRY=unary_union([COUNTRY,*[p for p in polys(crops) if p.area>4000]])
shapely.prepare(COUNTRY); around=land.buffer(300)
# One piece of 800 m at a time, with a margin for the rounding of corners: all streets, houses and lawns in one outline take far too long
CELL=800; full=[(shapely.STRtree(l),d) for l,d in((pieces,1.8),(polys(known),.2),([shapely.make_valid(g) for g in P],0),([m[0] for m in mass],4),(green,0))]
def wide_open(a,b):
    e=(a-16,b-16,a+CELL+16,b+CELL+16); c=shapely.make_valid(shapely.clip_by_rect(COUNTRY,*e)).intersection(box(*e)); c=c.intersection(around)
    if c.is_empty: return c
    q=box(*e).buffer(5); solid=[shapely.buffer(g,d) if d else g for t,d in full for g in [shapely.make_valid(shapely.clip_by_rect(t.geometries[k],*q.bounds)) for k in t.query(q,predicate='intersects')]]
    return c.difference(unary_union(solid)).buffer(-5).buffer(5).intersection(box(a,b,a+CELL,b+CELL))
a0,b0,a1,b1=map(int,COUNTRY.intersection(around).bounds); open_=unary_union([p.buffer(.01) for a in range(a0//CELL*CELL,a1+1,CELL) for b in range(b0//CELL*CELL,b1+1,CELL) for p in polys(wide_open(a,b))])
fields=[p.simplify(.3) for p in polys(open_) if p.area>900 and (p.area>4000 or not crops.contains(p.representative_point()))]; fields=[q for p in fields for q in polys(shapely.make_valid(p))]; green+=fields; print('fields',len(fields),round(sum(p.area for p in fields)))
# woods: the map draws hardly a tree in those OpenStreetMap knows, so they are planted here, one about every 16 m
woods=[q for r in rows('land') if r.get('class') in('forest','wood') and 'olygon' in r['geometry']['type'] for q in polys(G.geom(r).buffer(0).intersection(wide))]; seed=np.random.default_rng(7); have=shapely.STRtree(shapely.points(at)); solid=shapely.STRtree([m[0] for m in mass]); lanes=shapely.STRtree(pieces); planted=[]
for w in[w for w in woods if w.area>100]:
    a,b,c,d=w.bounds; X_,Z_=np.meshgrid(np.arange(a,c+16,16),np.arange(b,d+16,16)); q=np.c_[X_.ravel(),Z_.ravel()]+seed.uniform(-6,6,(X_.size,2)); q=q[shapely.contains_xy(w,q[:,0],q[:,1])]; g=shapely.points(q)
    if not len(q): continue
    bad=np.zeros(len(q),bool)
    for t,d in((have,8),(solid,4),(lanes,3)): bad[np.unique(t.query(g,predicate='dwithin',distance=d)[0])]=True
    planted+=[tuple(p) for p in q[~bad]]
at+=[p for p in dict.fromkeys(planted) if not shapely.contains_xy(OFF,*p)]; print('planted in the woods',len(planted),'on',round(sum(w.area for w in woods)))
# their floor is grass too, like the slope of Monte Mario towards the river
slope=Polygon([(-1150,-2150),(-790,-2150),(-790,-1650),(-900,-1300),(-1000,-900),(-1150,-900)]); near_=lambda g,t:[t.geometries[k] for k in t.query(g,predicate='intersects')]; roads_,walls_,green_,river_=(shapely.STRtree(l) for l in(pieces,[m[0] for m in mass],green,polys(OFF))); more_=[]
for w in [w for w in woods if w.area>300]+[slope.intersection(wide)]:
    q=w.difference(unary_union([p.buffer(1.8) for p in near_(w,roads_)]+[p.buffer(4) for p in near_(w,walls_)]+[p.buffer(.2) for p in near_(w,green_)+[p for p in more_ if p.intersects(w)]]+near_(w,river_))).buffer(-2).buffer(2)
    more_+=[a for p in polys(q) for a in polys(shapely.make_valid(p.simplify(.3))) if a.area>60]
green+=more_; print('floors of the woods',len(more_),round(sum(p.area for p in more_)))
# lakes and ponds: neither grass nor trees in them
still=[(r.get('class'),g) for r in rows('water') if r.get('class') in('lake','pond','reservoir','basin','water','canal') and 'olygon' in r['geometry']['type'] for g in [G.geom(r).buffer(0)] if g.area>200 and g.intersects(wide)]; SW=shapely.STRtree([g for _,g in still])
wet=lambda p:[still[k][1] for k in SW.query(p,predicate='intersects')]; dry=lambda p:[q for q in polys(shapely.make_valid(p.difference(unary_union(w)))) if q.area>2] if (w:=wet(p)) else [p]; green=[q for p in green for q in dry(p)]; at=[p for p in at if not wet(Point(p))]
walk=[]
for r,g in S:   # where people cross: OpenStreetMap draws each crossing as a line of its own
    if r.get('subclass')=='crosswalk' and g.geom_type=='LineString' and g.intersects(wide): walk.append(g)
pickle.dump(dict(houses=houses,plot=[p for p in plots if p.intersects(wide)],green=green,road=pieces,river=WET,tree=at,kinds=kinds,lamp=pt('street_lamp'),bench=pt('bench'),signal=pt('traffic_signals'),walk=walk),open(OUT+'/survey.pkl','wb'))
print('volumes',len(mass),'buildings',len(E),'houses',len(houses),'roadway',len(pieces),round(sum(p.area for p in pieces if p.intersects(land))),'trees',len(at),'of them from OpenStreetMap',more,'crossings',len(walk),'lamps',len(pt('street_lamp')),'benches',len(pt('bench')),'signals',len(pt('traffic_signals')))
# ---- the plan
HOODS=('Prati','Borgo','Della Vittoria','Campo Marzio','Ponte','Flaminio','Trionfale','Aurelio','Civitas Vaticana - Città del Vaticano','Trastevere','Regola','Parione','Colonna','Trevi','Pigna',"Sant'Eustachio","Sant'Angelo",'Campitelli','Ripa','Monti','Esquilino','Celio','Ludovisi','Sallustiano','Castro Pretorio','Pinciano','Salario','San Saba','Gianicolense','Testaccio','Ostiense','Portuense','Ardeatino','Appio-Latino','Appio-Pignatelli','Appio Claudio','Torricola','Tuscolano','Prenestino-Labicano','Tiburtino','Nomentano','Parioli','Tor di Quinto','Primavalle','Trieste','Val Melaina','Monte Sacro','Pietralata','Collatino','Prenestino-Centocelle','Don Bosco','Alessandrino','Torre Spaccata','Torre Maura','Capannelle','E.U.R.','Giuliano-Dalmata','Fonte Ostiense','Torrino','Torrenova','Casal Morena','Tor di Valle','Ottavia','Monte Sacro Alto','Ponte Mammolo','Tor Cervara','Tor Sapienza','Cecchignola','Mezzocammino',"Tor de' Cenci",'Vallerano','Magliana Vecchia','La Pisana','Tomba di Nerone','Grottarossa','Castel Giubileo','Casal Boccone','San Basilio','Acqua Vergine','Torre Gaia','Aeroporto di Ciampino','Acilia Nord','Acilia Sud','Casal Palocco','Ostia Antica','Lido di Ostia Ponente','Lido di Ostia Levante','Lido di Castel Fusano')
hoods=[[name(r),r['subtype'],[[round(v,1) for v in p] for p in max(polys(G.geom(r)),key=lambda q:q.area).simplify(3).exterior.coords]] for r in rows('division_area') if name(r) in HOODS and 'olygon' in r['geometry']['type']]
for h in hoods:
    if h[0].startswith('Civitas'): h[0],h[1]='Città del Vaticano','neighborhood'
    if h[0]=='E.U.R.': h[0]='EUR'
    if h[1] in('macrohood','microhood'): h[1]='neighborhood'
# the sea as far as one sees, for tools/world/build_far.py
afar=[[[round(v) for v in c] for c in p.simplify(8).exterior.coords] for r in json.load(open(OV.rstrip('/')+'sea/water.json'))['rows'] if r.get('subtype')=='ocean' for p in polys(G.geom(r).buffer(0).intersection(land.buffer(9000)))] if os.path.exists(OV.rstrip('/')+'sea/water.json') else []
json.dump(dict(land=[[int(v) for v in p] for p in land.exterior.coords],tiles=TILES,hoods=hoods,sea=afar),open(OUT+'/plan.json','w'),ensure_ascii=False); print('hoods',[h[0] for h in hoods])
# ---- heights: every corner of street, pavement and lawn carries one
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
pts=[]
for A,ok in((VR,vl=='0'),(PR,pl=='0'),(GRR,None),(QR,(QF['LIVELLO'].astype(str)=='0')),([VR[i] for i in bv+rv],None),([PR[i] for i in bp],None)):
    k=shapely.get_coordinates([g for n,g in enumerate(A) if ok is None or ok[n]],include_z=True); pts.append(np.c_[G.loc(k[:,:2]),k[:,2]])
k=np.concatenate(pts); k=k[~shapely.contains_xy(WET,k[:,0],k[:,1])&shapely.contains_xy(wide,k[:,0],k[:,1])]; k=k[np.unique(np.round(k[:,:2]),axis=0,return_index=True)[1]]; xy,v=k[:,:2],k[:,2]
for _ in range(2):
    d,i=cKDTree(xy).query(xy,k=13); m=np.median(v[i],1); r=np.median(np.abs(v[i]-m[:,None]),1); ok=np.abs(v-m)<np.maximum(1.6,4*r); xy,v=xy[ok],v[ok]
# by the river the map also has moats, ramps and landings: the street along the wall does not follow them down
T_=cKDTree(xy); by=np.nonzero(shapely.dwithin(ZU,shapely.points(xy),45))[0]; keep=np.ones(len(xy),bool)
for i in by: keep[i]=v[i]>np.percentile(v[T_.query_ball_point(xy[i],70)],70)-1.8
xy,v=xy[keep],v[keep]; print('left out by the river',(~keep).sum())
S_=16; x0,x1,z0,z1=X0//S_-15,X1//S_+15,Z0//S_-15,Z1//S_+15; X,Z=np.meshgrid(np.arange(x0,x1+1)*S_,np.arange(z0,z1+1)*S_); h=LinearNDInterpolator(xy,v)(X,Z); far=np.isnan(h); h[far]=v[cKDTree(xy).query(np.c_[X[far],Z[far]])[1]]   # outside the map, in the corners of its frame
h=gaussian_filter(h,.6)
for c,g in still:   # a lake lies level, as low as its shore
    if c!='lake' or not g.intersects(land): continue
    q=g.exterior if g.geom_type=='Polygon' else g.boundary; k=np.array([q.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,80)]); y=np.percentile([h[int(round(b/S_))-z0,int(round(a/S_))-x0] for a,b in k],10); h[shapely.contains_xy(g.buffer(3),X,Z)]=y; print('lake',round(g.area),round(y,1))
# Drained land by the coast lies under the sea, which the game draws under everything: there it stands a little over it. Off the shore the ground goes on
# as high as the land for a step of the grid, so that no quay slopes into the water, and is deep further out
h=np.where(shapely.contains_xy(ZU,X,Z),h,np.maximum(h,.9)); out_=shapely.contains_xy(sea,X,Z); h[out_]=np.maximum(h[out_],1.); h[shapely.contains_xy(sea.buffer(-40),X,Z)]=-5
for p in afar: h[shapely.contains_xy(Polygon(p).buffer(-40),X,Z)]=-5   # and so it is as far as the sea goes
np.savez_compressed(OUT+'/heights.npz',h=np.round(h,2),x0=x0,z0=z0); print('heights',len(v),h.shape,h.min(),h.max())
# ---- the river lies on a ground of its own, below its walls (src/shared/land.js, split)
ring=[]; line=[]
for p in zone:
    r=[(round(a,1),round(b,1)) for a,b in p.exterior.coords]; ring+=r+([zone[0].exterior.coords[0]] if p is not zone[0] else [])
    line+=r+[None]
ring=[(round(a,1),round(b,1)) for a,b in ring]
low=[]; nx=h.shape[1]; hit=shapely.intersects(shapely.box(X-S_,Z-S_,X+S_,Z+S_),ZU)
for b,a in zip(*np.nonzero(hit)): low.append([int(b*nx+a),-40])
json.dump(dict(line=line[:-1],ring=[v for p in ring for v in p],up=[],low=low),open(OUT+'/seafront.json','w'),separators=(',',':'))
# what stands in the river: quays with their height, bridges
quay=[]
bank=ZU.difference(river).intersection(land.buffer(60)); lowpts=np.concatenate([np.c_[G.loc(shapely.get_coordinates([g],include_z=True)[:,:2]),shapely.get_coordinates([g],include_z=True)[:,2]] for A,z in((PR,PZ),(GRR,GZ),(VR,VZ)) for g,w in zip(A,z) if w<LOW(shapely.transform(shapely.force_2d(g),G.loc))]+[np.c_[G.loc(shapely.get_coordinates(QR)),QZ]]); lowpts=lowpts[shapely.contains_xy(ZU,lowpts[:,0],lowpts[:,1])&~shapely.contains_xy(river,lowpts[:,0],lowpts[:,1])]; lt=cKDTree(lowpts[:,:2]) if len(lowpts) else None
for p in polys(bank.buffer(-.5).buffer(.5)):
    if p.area<60: continue
    y=7. if lt is None else float(np.median(lowpts[lt.query(p.representative_point().coords[0],k=min(9,len(lowpts)))[1],2])); quay.append([round(min(max(y,2.5),12),1),[[[round(a,1),round(b,1)] for a,b in r.coords[:-1]] for r in (p.simplify(.4).exterior,*p.simplify(.4).interiors)]])
# the city's walls, Aurelian's and those on the Janiculum, are lines of OpenStreetMap; whatever leads through them leaves a gap
ring_wall=[(9 if name(r)=='Mura Aureliane' else 6.5,G.geom(r).intersection(land)) for r in rows('infrastructure') if r.get('class')=='city_wall' and name(r) in('Mura Aureliane','Mura gianicolensi') and 'Line' in r['geometry']['type']]; by_wall=unary_union([g.buffer(12) for _,g in ring_wall]); shapely.prepare(by_wall)
gate=unary_union([g.buffer(6 if r.get('class') in('primary','secondary','tertiary','residential','unclassified','living_street') else 2.6,cap_style=2) for r,g in S if by_wall.intersects(g)]+[m[0].buffer(.6) for m in mass if by_wall.intersects(m[0])]+[p for p in pieces if by_wall.intersects(p)]+[ZU]); rampart=[]
for high_,g in ring_wall:
    g=g.difference(gate)
    rampart+=[[high_,[round(v,1) for p in l.simplify(.7).coords for v in p]] for l in getattr(g,'geoms',[g]) if l.geom_type=='LineString' and l.length>6]
print('ramparts',len(rampart),round(sum(LineString(np.reshape(l,(-1,2))).length for _,l in rampart)),'m')
# railway lines in the open, one line for each track; streets and houses that cross them leave a gap
tracks=[]; gaps=[p.buffer(.4) for p in pieces]+[m[0].buffer(.8) for m in mass if m[0].area>30]; GT=shapely.STRtree(gaps)
for r in rows('segment'):
    if r.get('subtype')!='rail' or r.get('class')!='standard_gauge': continue
    g=G.geom(r); bits=[tuple(f.get('between') or (0,1)) for f in r.get('rail_flags') or [] if {'is_tunnel','is_covered'}&set(f['values'])]; cuts=[0]+[v for b in sorted(bits) for v in b]+[1]
    for a,b in zip(cuts[::2],cuts[1::2]):
        l=substring(g,a,b,normalized=True).intersection(land) if b>a else LineString()
        near_=GT.query(l,predicate='intersects') if not l.is_empty else []
        if len(near_): l=l.difference(unary_union([gaps[k] for k in near_]))
        tracks+=[[round(v,1) for q in p.simplify(.25).coords for v in q] for p in getattr(l,'geoms',[l]) if p.geom_type=='LineString' and p.length>8]
print('tracks',len(tracks),round(sum(LineString(np.reshape(l,(-1,2))).length for l in tracks)),'m')
platform=[[round(v,1) for q in p.simplify(.4).exterior.coords[:-1] for v in q] for r in rows('infrastructure') if r.get('class')=='platform' and 'Polygon' in r['geometry']['type'] for g in [G.geom(r)] if g.length>200 and g.intersects(land) for p in polys(shapely.make_valid(g)) if p.area>200]
json.dump(dict(rampart=rampart,tracks=tracks,platform=platform,walls=[[[round(a,1),round(b,1)] for a,b in p.exterior.coords[:-1]] for p in zone if p.intersects(land.buffer(300))],quay=quay,seams=seams,bridges=[[[round(a,1),round(b,1)] for a,b in p.simplify(.4).exterior.coords[:-1]] for p in polys(bridge) if p.intersects(land.buffer(100))]),open(OUT+'/river.json','w'),separators=(',',':')); print('quays',[(q[0],round(Polygon(q[1][0]).area)) for q in quay],'low points',len(lowpts))
import cv2
im=np.full(((Z1-Z0+400)//4,(X1-X0+400)//4,3),235,np.uint8); px=lambda r:np.round((np.asarray(r)-(X0-200,Z0-200))/4).astype(np.int32)   # a dot for 4 m: at one for each the picture of the whole map would need more memory than all the rest
for L_,col in((pieces,(120,120,120)),(green,(120,190,130)),(zone,(200,150,60)),([m[0] for m in mass],(130,150,210)),(polys(bridge),(60,60,220))):
    for p in L_: cv2.fillPoly(im,[px(r.coords) for r in(p.exterior,*p.interiors)],col)
for q in quay: cv2.fillPoly(im,[px(q[1][0])],(150,200,220))
for g in walk: cv2.polylines(im,[px(g.coords)],False,(255,255,255),1)
for p in at: cv2.circle(im,tuple(int(v) for v in px([p])[0]),1,(20,110,20),-1)
cv2.rectangle(im,*[tuple(int(v) for v in px([p])[0]) for p in((X0,Z0),(X1,Z1))],(0,0,255),1); cv2.imwrite(OUT+'/check.png',im)

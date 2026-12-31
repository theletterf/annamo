"""Turns the land registry's plots and houses (tools/fetch/catastro.py) into what tools/world/build_world.py takes for a survey, for ground past Barcelona's
city line, which its 1:1000 map does not show.
usage: python tools/world/registry_survey.py plan overture_dir OUT "Sant Adrià de Besòs" ["Badalona: Gorg, Progrés" ...]     before anything new is in public/world
       python tools/world/registry_survey.py survey overture_dir registry_dir OUT
plan writes OUT/plan.json; survey writes OUT/survey.pkl, OUT/spots/level.json for tools/world/heights.py and OUT/check.png to look at.
Nobody publishes the kerbs here. A street's space is what the plots leave free, and the roadway takes its share of that by the kind of street:
an estimate, narrower where OpenStreetMap draws the pavements."""
import sys,os,json,math,pickle,zlib,collections as C,numpy as np,shapely
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import frame as G, extend as E
from overture import name,rows,tags
T=G.TILE; polys=E.polygons
def area(R,what):
    """The land of a town, or of some of its quarters: "Badalona: Gorg, Progrés"."""
    town,_,quarters=what.partition(':'); land=[G.geom(r).buffer(0) for r in R if name(r)==town and r.get('subtype')=='locality' and r.get('class')=='land']; assert len(land)==1,town+' is missing from division_area'
    if not quarters: return land[0]
    want=[q.strip() for q in quarters.split(',')]; got={name(r):g for r in R if r.get('subtype')=='neighborhood' and name(r) in want and land[0].contains((g:=G.geom(r).buffer(0)).representative_point())}; assert set(got)==set(want),set(want)-set(got)
    return unary_union(list(got.values())).buffer(1).buffer(-1).intersection(land[0])
def plan(ov,out,towns):
    os.makedirs(out,exist_ok=True); R=rows(ov,'division_area'); town=unary_union([area(R,t) for t in towns]); old,had=E.built(); missing=town.difference(old); whole=unary_union([old,town.buffer(.5)]).buffer(1).buffer(-1); land,*far=sorted((p for p in polys(whole) if p.area>1e5),key=lambda p:-p.area)
    for p in far: land=unary_union([land,p,shapely.shortest_line(land,p).buffer(1)])   # a river parts the ground, and the plan holds one outline
    land=land.simplify(.3); assert land.geom_type=='Polygon'; x0,y0,x1,y1=missing.bounds; shapely.prepare(missing)
    tiles={(i,j) for i in range(int(x0//T),int(x1//T)+1) for j in range(int(y0//T),int(y1//T)+1) if missing.intersection(box(i*T,j*T,i*T+T,j*T+T)).area>400}
    hoods=[]
    for r in R:
        if r.get('subtype') not in('microhood','neighborhood') and not (name(r) in towns and r.get('subtype')=='locality'): continue
        g=G.geom(r).simplify(4)
        if g.geom_type in('Polygon','MultiPolygon') and g.intersects(missing) and not name(r).startswith(('Pla','Jard')): p=max(polys(g),key=lambda q:q.area); hoods.append([name(r),'neighborhood',[[round(v,1) for v in c] for c in p.exterior.coords]])
    json.dump(dict(land=[[round(v,1) for v in p] for p in land.exterior.coords],tiles=sorted(tiles),all=sorted(tiles|had),mtm=[],hoods=hoods),open(out+'/plan.json','w'),ensure_ascii=False)
    print('new km2',round(missing.area/1e6,2),'tiles',len(tiles),'of them new',len(tiles-had),'hoods',[h[0] for h in hoods])
SHAPE=lambda r:shapely.make_valid(Polygon(G.loc(r[0]),[G.loc(h) for h in r[1:]]))
CAR=dict(primary=12,secondary=11,tertiary=9.5,residential=8.5,unclassified=8,living_street=5,service=4.5); LEAST=dict(living_street=3,service=2.8)   # kerb to kerb at most, both ways together
def heading(r):
    return any(x.get('access_type')=='denied' and set(x.get('when') or {})=={'heading'} for x in r.get('access_restrictions') or [])
USE={'industrial':16,'3_publicServices':11,'2_retail':17,'1_office':14}   # the register's main use of a house -> its row in KINDS, src/buildings/places.js
def spans(r,what): return [f.get('between') or (0,1) for f in r.get('road_flags') or r.get('rail_flags') or [] if what in (f.get('values') or [])]
def grounded(r):
    """What of a road lies on the ground. Expressways and longer bridges have surfaces of their own (tools/world/rondas/ways_overture.py) and are no streets of the survey."""
    if r.get('subtype')!='road': return [r]
    if r.get('class') in('motorway','trunk') or sum(v-u for u,v in spans(r,'is_tunnel'))>.5: return []
    c=np.array(r['geometry']['coordinates'],float)[:,:2]; m=np.array(G.geom(r).coords); s=np.r_[0,np.cumsum(np.hypot(*np.diff(m,axis=0).T))]; L=s[-1]
    up=sorted((u,v) for u,v in spans(r,'is_bridge') if (v-u)*L>25)
    if not up: return [r]
    o=[]; a=0
    for u,v in up+[(1,1)]:
        if (u-a)*L>4:
            f=[a,*[q/L for q in s if a*L+.01<q<u*L-.01],u]; at=lambda q:[float(np.interp(q*L,s,c[:,0])),float(np.interp(q*L,s,c[:,1]))]
            o.append(dict(r,geometry=dict(type='LineString',coordinates=[at(q) for q in f]),road_flags=[],connectors=[dict(k,at=min(1,max(0,(k['at']-a)/(u-a)))) for k in r.get('connectors') or [] if a-1e-6<=k['at']<=u+1e-6]))
        a=v
    return o
def survey(ov,reg,out):
    # what the squares are cut from: the same map without the roads that leave the ground
    os.makedirs(out+'/ov',exist_ok=True); S_=json.load(open(ov+'/segment.json')); S_['rows']=[q for r in S_['rows'] for q in grounded(r)]; json.dump(S_,open(out+'/ov/segment.json','w'))
    # the river is water like any other here: it has no quays. What grows or lies on open ground is drawn, else it would be paved
    WT=json.load(open(ov+'/water.json'))
    for r in WT['rows']:
        if r.get('subtype')=='river': r['subtype']='water'
    LU=json.load(open(ov+'/land_use.json')); green={'park','garden','grass','playground','pitch','forest','meadow','scrub','beach','cemetery'}; kind=dict(beach='beach',sand='beach',dune='beach',heath='scrub',scrub='scrub',shrub='scrub',grass='grass',grassland='meadow',forest='forest',wood='forest')
    areal=lambda r:r['geometry']['type'] in('Polygon','MultiPolygon'); region=shapely.box(*shapely.total_bounds([shapely.geometry.shape(r['geometry']) for r in S_['rows']])); laid=[]; more=[]
    for r in LU['rows']:
        if areal(r) and r.get('class') in green: laid.append(shapely.geometry.shape(r['geometry']).buffer(0))
    def lay(r,c):
        g=shapely.geometry.shape(r['geometry']).buffer(0)
        if not g.intersects(region): return
        g=g.difference(shapely.union_all([q for q in laid if q.intersects(g)]))
        if not g.is_empty and g.geom_type in('Polygon','MultiPolygon'): laid.append(g); more.append(dict(r,**{'class':c,'geometry':shapely.geometry.mapping(g)}))
    for r in rows(ov,'land'):
        if areal(r) and r.get('class') in kind: lay(r,kind[r['class']])
    for r in LU['rows']:
        if areal(r) and r.get('class') in('brownfield','construction','greenfield','landfill'): lay(r,'earth')
    LU['rows']+=more
    for n,d in(('water',WT),('land_use',LU)):
        if os.path.lexists(f'{out}/ov/{n}.json'): os.remove(f'{out}/ov/{n}.json')
        json.dump(d,open(f'{out}/ov/{n}.json','w'))
    for n in('building','building_part','infrastructure'):
        if not os.path.exists(f'{out}/ov/{n}.json'): os.symlink(os.path.abspath(f'{ov}/{n}.json'),f'{out}/ov/{n}.json')
    P=json.load(open(out+'/plan.json')); land=Polygon(P['land']); tiles=unary_union([box(i*T,j*T,i*T+T,j*T+T) for i,j in P['tiles']]); wide=tiles.buffer(420,join_style=2); shapely.prepare(wide); load=lambda n:json.load(open(f'{reg}/{n}.json')); tall=load('tall')
    # ---- houses: every part with its floors, and the height the laser found; where a tree or a newer house misleads it, the floors decide
    parts=C.defaultdict(list); told=0
    # ground where the register's volumes give way to something drawn by hand (CLEARED: a file of [x0,z0,x1,z1] in the city's frame), cut out
    # before the walls are worked out, so that the houses beside it keep their own
    cleared=unary_union([box(*r) for r in json.load(open(os.environ['CLEARED']))] if os.environ.get('CLEARED') else [])
    for p in load('parts'):
        n=p['floors']; v=[x for x in tall.get(p['ref'],[]) if x>1.5]; h=float(np.percentile(v,60)) if v else 0
        # The register gives churches, towers and halls no floors: where the laser found something high on a fair outline, it stands.
        if n<1:
            if h<5 or max(SHAPE(r).area for r in p['rings'])<60: continue
            n=max(1,round((h-1.2)/3.05))
        guess=1.2+3.05*n
        if .72*guess-1<h<1.45*guess+3: told+=1
        else: h=guess
        for r in p['rings']:
            for g in polys(SHAPE(r).difference(cleared)):
                if g.area>1.5 and g.intersects(wide): parts[p['ref'].split('_')[0]].append([g,round(h,1)])
    plots=[(p['ref'],g) for p in load('plots') for r in p['rings'] for g in polys(SHAPE(r)) if g.intersects(wide)]
    houses=[]; taken=set(); BU=[]; reg_={p['ref']:p for p in load('houses')}; built={r:p['year'] for r,p in reg_.items()}; years={}; uses={}
    for ref,l in sorted(parts.items()):
        # one plot may hold several houses that do not touch: each gets a number, and with it a front, of its own
        for c in polys(unary_union([g.buffer(.15) for g,_ in l])):
            m=[[g,h] for g,h in l if c.contains(g.representative_point())]
            if not m: continue
            q=unary_union([g for g,_ in m]).centroid; b=zlib.crc32(f'{round(q.x)}|{round(q.y)}'.encode())%9000000+1000
            while b in taken: b+=1
            taken.add(b); years[b]=built.get(ref,0); uses[b]=USE.get(reg_.get(ref,{}).get('use')); houses.append((b,True,(q.x,q.y),m)); BU+=[g for g,_ in m]
    B=unary_union([g.buffer(.02) for g in BU]); shapely.prepare(B); bt=STRtree(BU)
    # a plot is private ground if it is built on or small; parks, river banks and the streets themselves are plots too
    PL=[]
    for ref,g in plots:
        got=sum(BU[i].intersection(g).area for i in bt.query(g,predicate='intersects')); thick=2*g.area/g.length
        if got>.12*g.area or g.area<1500 and thick>4: PL.append(g)
    # ---- roadway
    seg=[(r,G.geom(r)) for r in S_['rows'] if r.get('subtype')=='road']; seg=[(r,g) for r,g in seg if g.geom_type=='LineString' and g.intersects(wide)]
    car=[(r,g) for r,g in seg if r.get('class') in CAR ]; side=[g for r,g in seg if r.get('subclass')=='sidewalk']; WT=STRtree([g for g in PL]+BU); ST=STRtree(side) if side else None; main=[(r,g) for r,g in car if r['class'] not in('service','living_street')]; MT=STRtree([g for _,g in main])
    WG=list(WT.geometries); road=[]; how=C.Counter()
    def reach(p,d,far,tree,shapes):
        ray=LineString([p,(p[0]+d[0]*far,p[1]+d[1]*far)]); o=Point(p); hit=[shapes[i].intersection(ray) for i in tree.query(ray,predicate='intersects')] if tree is not None else []; return min([o.distance(h) for h in hit if not h.is_empty],default=far)
    sideg=side; maing=[g for _,g in main]
    for r,g in car:
        c=r['class']; one=heading(r); most=CAR[c]*(.72 if one and c in('primary','secondary','tertiary') else 1); L_=[];R_=[]
        for t in np.arange(min(5,g.length/2),g.length,12):
            a,b,p=g.interpolate(max(0,t-1.5)),g.interpolate(min(g.length,t+1.5)),g.interpolate(t); l=math.hypot(b.x-a.x,b.y-a.y) or 1; n=(-(b.y-a.y)/l,(b.x-a.x)/l); p=(p.x,p.y)
            for sg,o in((1,L_),(-1,R_)):
                d=(n[0]*sg,n[1]*sg); w=reach(p,d,26,WT,WG); s=reach((p[0]+d[0]*.8,p[1]+d[1]*.8),d,14,ST,sideg)+.8 if ST else 99
                k=[max(1.1,s-1.1)] if 2.2<s<13 else [max(1.2,w-max(1.3,min(3.4,.36*w)))] if w<26 else [most/2]
                if k and c not in('service','living_street'):   # the other carriageway of a parted street, and the ground between them
                    for i in MT.query(LineString([p,(p[0]+d[0]*22,p[1]+d[1]*22)]),predicate='intersects'):
                        if maing[i] is g: continue
                        q=maing[i].intersection(LineString([(p[0]+d[0],p[1]+d[1]),(p[0]+d[0]*22,p[1]+d[1]*22)]))
                        if not q.is_empty: e=Point(p).distance(q); k.append(max(1.6,e/2-.9 if e>7 else e/2+.1))
                o.append(min(k)); how['pavement drawn' if 2.2<s<13 else 'plots' if w<26 else 'by its kind']+=1
        a,b=float(np.median(L_)),float(np.median(R_)); w=a+b
        if w>most: a,b=(min(a,most/2),min(b,most/2)) if min(a,b)>=most/2 else ((a,most-a) if a<b else (most-b,b))
        lo=LEAST.get(c,3.2)
        if a+b<lo: a=b=lo/2
        s=g.simplify(.15); road.append(unary_union([s.buffer(a,single_sided=True,cap_style=2,join_style=1),s.buffer(-b,single_sided=True,cap_style=2,join_style=1),*(Point(q).buffer(min(a,b)) for q in(s.coords[0],s.coords[-1]))]))
    calm=unary_union([G.geom(r).buffer(0) for r in rows(ov,'land_use') if r.get('class') in('pedestrian','plaza') and 'olygon' in r['geometry']['type']])
    drive=unary_union([g.buffer(1.7) for r,g in main]); R=unary_union(road).difference(calm.difference(drive)); R=R.buffer(3.2).buffer(-3.2)   # corners are rounded
    R=R.difference(unary_union([g.buffer(.9) for g in BU if g.intersects(R)])).buffer(-.6).buffer(.6).simplify(.06)
    pieces=[p for p in polys(R) if p.area>12]
    # one square of 100 m at a time: build_world.py looks for crossings among pieces of moderate size
    # ---- trees, lamps, lawns
    PALM=('Phoenix','Washingtonia','Trachycarpus','Chamaerops'); PINE=('Pinus','Cupressus','Cedrus'); trees=[]; kinds=[]
    for r in rows(ov,'land'):
        if r.get('class')!='tree': continue
        g=G.geom(r)
        if g.geom_type!='Point' or not wide.contains(g): continue
        t=tags(r); s=t.get('genus') or t.get('species') or ''; k=2 if s.startswith(PALM) or t.get('leaf_type')=='palm' else 3 if s.startswith(PINE) or t.get('leaf_type')=='needleleaved' else 1 if s and not s.startswith('Platanus') else 0
        trees.append((g.x,g.y))
        if s or k: kinds.append((g.x,g.y,k))
    inf=rows(ov,'infrastructure'); pt=lambda c:[(q.x,q.y) for r in inf if r.get('class')==c for q in[G.geom(r)] if q.geom_type=='Point' and wide.contains(q)]
    walk=[g for r,g in seg if r.get('subclass')=='crosswalk']
    json.dump(years,open(out+'/years.json','w')); json.dump({b:u for b,u in uses.items() if u},open(out+'/uses.json','w'))
    pickle.dump(dict(houses=houses,plot=PL,green=[],road=pieces,river=Polygon(),tree=trees,kinds=kinds,lamp=pt('street_lamp'),bench=pt('bench'),signal=pt('traffic_signals'),walk=walk,storey=(4.2,3.05)),open(out+'/survey.pkl','wb'))
    os.makedirs(out+'/spots',exist_ok=True); json.dump(dict(level=[[e,n,str(round(v,2))] for e,n,v in load('level')]),open(out+'/spots/level.json','w'))
    print('houses',len(houses),'parts',len(BU),'height measured',told,'plots',len(PL),'of',len(plots),'roadway',len(pieces),round(R.intersection(tiles).area),'widths by',dict(how),'trees',len(trees),'lamps',len(pt('street_lamp')),'crossings',len(walk),'benches',len(pt('bench')),'signals',len(pt('traffic_signals')))
    import cv2
    x0,z0,x1,z1=map(int,tiles.bounds); im=np.full((z1-z0,x1-x0,3),235,np.uint8); px=lambda r:np.round(np.asarray(r)-(x0,z0)).astype(np.int32)
    for L_,col in((PL,(190,215,225)),(pieces,(110,110,110)),(BU,(120,140,205))):
        for p in L_: cv2.fillPoly(im,[px(r.coords) for r in(p.exterior,*p.interiors)],col)
    for g in walk: cv2.polylines(im,[px(g.coords)],False,(255,255,255),2)
    for p in trees: cv2.circle(im,tuple(int(v) for v in px([p])[0]),1,(20,110,20),-1)
    for i,j in P['tiles']: cv2.rectangle(im,*[tuple(int(v) for v in px([p])[0]) for p in((i*T,j*T),(i*T+T,j*T+T))],(0,0,255),1)
    cv2.imwrite(out+'/check.png',im)
if __name__=='__main__':
    if sys.argv[1:2]==['plan']: plan(sys.argv[2],sys.argv[3],sys.argv[4:])
    elif sys.argv[1:2]==['survey']: survey(*sys.argv[2:5])
    else: sys.exit(__doc__)

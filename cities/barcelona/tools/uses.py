"""Barcelona knows far more about its houses than the open map: it overrides tools/world/build_uses.py, which runs this, with fixed rules over the
land registry, energy certificates, facility lists and OpenStreetMap, so that offices and public buildings get no shops and every house looks its age.

DATA: Barcelona.osm.pbf catastro.parquet cert*.json eq-*.json     it also writes ages.json; run it after build_places.py, and again whenever the units of a tile change

Barcelona.osm.pbf   OpenStreetMap (ODbL), download.bbbike.org/osm/bbbike/Barcelona
catastro.parquet    the footprints of the Catastro with their main use and year of construction, as collected by EUBUCCO v0.2 (ODbL, eubucco.com):
                    s3.eubucco.com/eubucco/v0.2/buildings/parquet/nuts_id=ES51/ES51.parquet, only the rows with city_id ES08019
cert*.json          energy certificates of buildings, Generalitat de Catalunya, analisi.transparenciacatalunya.cat/resource/j6ii-t3w2.json
                    with $select=us_edifici,any_construccio,referencia_cadastral,longitud,latitud,metres_cadastre and $where=codi_poblacio='08019'
eq-*.json           lists of facilities (administration, education, health, social services), Open Data BCN (CC BY 4.0), datastore_search

The first rule that applies decides; a house that none of them settles stays a block of flats with shops below, as before.
 1  build_places.py knows it as a school, a church, a market...: that stands.
 2  The Catastro's main use of the house. Homes are homes. Within the others the map or a list may say it more finely: a hotel among the
    businesses, a school among the public services.
 3  Two or more flats have a certificate, or one and no workplace: homes.
 4  The map's type of the building covers most of it: office, hotel, industry, stores, public building, school, and so on, or homes.
 5  A school, health center, police station or public office is listed inside it.
 6  Only workplaces have certificates, three of them or half the floor space: offices from three floors up, else stores or industry.
Row numbers are those of KINDS in src/buildings/places.js.
The year is the Catastro's, of the part with most floor space; else the median of the certificates, or start_date on the map.
ages.json has a string for each tile, a character for each house in the order in which the tile's units first name them, and under "seen"
one for the houses of facades.json: see yearOf in src/buildings/ages.js. Three years are one step, the first character is unknown.
"""
import collections,json,re
from pathlib import Path
import numpy as np,osmium,shapely,shapely.wkb
from shapely.geometry import Polygon
from shapely.strtree import STRtree
from finished import each
from tiles import origin,run
import frame,pyproj,pyarrow.parquet as parquet
SCHOOL,HOSPITAL,CLINIC,UNIVERSITY,LIBRARY,MUSEUM,POLICE,FIRE,HALL,STATION,OFFICE,HOTEL,INDUSTRY,STORES=0,1,2,4,6,8,9,10,11,12,14,15,16,17
HOMES=-1; PUBLIC={SCHOOL,HOSPITAL,CLINIC,UNIVERSITY,LIBRARY,MUSEUM,POLICE,FIRE,HALL,STATION,HOTEL}
TYPE={'office':OFFICE,'commercial':OFFICE,'hotel':HOTEL,'hostel':HOTEL,'industrial':INDUSTRY,'warehouse':INDUSTRY,'workshop':INDUSTRY,'garage':INDUSTRY,'garages':INDUSTRY,'parking':INDUSTRY,'service':INDUSTRY,
 'transformer_tower':INDUSTRY,'transportation':INDUSTRY,'hangar':INDUSTRY,'retail':STORES,'supermarket':STORES,'public':HALL,'civic':HALL,'government':HALL,'military':HALL,'sports_centre':HALL,'sports_hall':HALL,'school':SCHOOL,'kindergarten':SCHOOL,
 'college':UNIVERSITY,'university':UNIVERSITY,'hospital':HOSPITAL,'clinic':CLINIC,'museum':MUSEUM,'fire_station':FIRE,'train_station':STATION,
 'apartments':HOMES,'residential':HOMES,'house':HOMES,'terrace':HOMES,'detached':HOMES,'semidetached_house':HOMES,'dormitory':HOTEL}
LISTED=[(r"^(Escola|Col·legi|CEIP|Institut |Escola Bressol)",SCHOOL),(r"^(CAP |Centre d'Atenció Primària|CUAP)",CLINIC),(r"^(Hospital|Clínica) ",HOSPITAL),(r"^(Biblioteca) ",LIBRARY),
 (r"Mossos d'Esquadra|Guàrdia Urbana|Policia Nacional",POLICE),(r"^(Seu del Districte|Agència (Estatal d'Administració )?Tributària|Oficina d'Atenció Ciutadana|Departament d|Conselleria|Delegació|Tresoreria|Jutjat|Consolat)",HALL)]
def records(data):   # {tile: [[house, kind]]}; ages.json is written on the way, as only Barcelona knows the years
    if not data: raise SystemExit(__doc__)
    T=frame.TILE; vol=collections.defaultdict(list); space=collections.Counter(); floors=collections.Counter(); area=collections.Counter(); tile={}; municipal={}; order={}
    for key,t in each('public/world'):
        o=origin(key)
        order[key]=list(dict.fromkeys(u[2] for u in t.get('units',[])))
        for u in t.get('units',[]):
            a=run(u[6][0],o)
            if len(a)<3 or u[0]<22: continue
            g=shapely.make_valid(Polygon(a)); b=u[2]; vol[b].append(g); space[b]+=g.area*u[1]; area[b]+=g.area; floors[b]=max(floors[b],u[1]); tile.setdefault(b,collections.Counter())[key]+=g.area; municipal[b]=max(municipal.get(b,0),u[3])
    ids=list(vol); shape=dict(zip(ids,(shapely.union_all(vol[b]) for b in ids))); tree=STRtree([shape[b] for b in ids])
    def house(x,z,far=1.5):
        n=tree.query_nearest(shapely.points(x,z),max_distance=far,all_matches=False); return ids[n[0]] if len(n) else None
    # rule 1
    P=json.loads(Path('public/world/places.json').read_text()); settled={b:k for v in P.values() for b,k in v[0]}; settled|={h[0]:h[1] for v in P.values() for h in v[2]}
    # certificates by parcel
    par=collections.defaultdict(lambda:[0,0,0.,[],[]])
    E=[]
    for f in data[1:]:
        if f.endswith('.parquet'): continue
        d=json.loads(Path(f).read_text())
        if isinstance(d,dict): E+=d['result']['records']; continue
        for r in d:
            ref=(r.get('referencia_cadastral') or '')[:14]
            if len(ref)<14 or 'longitud' not in r: continue
            p=par[ref]; work=r['us_edifici'].startswith('Terciar'); p[work]+=1; p[3].append((float(r['longitud']),float(r['latitud']))); y=r.get('any_construccio','')
            try: p[2]+=float(r.get('metres_cadastre','0').replace(',','.')) if work else 0
            except ValueError: pass
            if y.isdigit() and 1700<int(y)<2030: p[4].append(int(y))
    homes=collections.Counter(); works=collections.Counter(); metres=collections.Counter(); years=collections.defaultdict(list)
    xy=np.array([np.median(p[3],0) for p in par.values()]); xy=frame.many(xy[:,0],xy[:,1])
    for (x,z),p in zip(xy,par.values()):
        b=house(x,z)
        if b is not None: homes[b]+=p[0]; works[b]+=p[1]; metres[b]+=p[2]; years[b]+=p[4]
    # the map's types
    kinds=collections.defaultdict(collections.Counter); wkb=osmium.geom.WKBFactory(); found=[]
    class Read(osmium.SimpleHandler):
        def area(s,a):
            if 'building' not in a.tags: return
            try: g=shapely.wkb.loads(wkb.create_multipolygon(a),hex=True)
            except Exception: return
            found.append(({k.k:k.v for k in a.tags},shapely.make_valid(shapely.transform(g,lambda c:frame.many(c[:,0],c[:,1])))))
    Read().apply_file(data[0],locations=True)
    for tag,g in found:
        k=TYPE.get(tag['building'])
        if tag['building'] in('yes','public','commercial','residential'):
            k={'hotel':HOTEL,'hostel':HOTEL}.get(tag.get('tourism'),{'government':HALL}.get(tag.get('office'),OFFICE if tag.get('office') else HALL if tag.get('amenity') in('townhall','courthouse','community_centre','social_facility','nursing_home') else k))
        y=re.match(r'(1[789]|20)\d\d',tag.get('start_date',''))
        if k is None and not y: continue
        for i in tree.query(g,predicate='intersects'):
            s=shape[ids[i]].intersection(g).area
            if s<.3*min(g.area,area[ids[i]]): continue
            if k is not None: kinds[ids[i]][k]+=s
            if y and s>.6*area[ids[i]]: years[ids[i]]+=[int(y[0])]*9
    # the Catastro: main use and year by floor space
    main=collections.defaultdict(collections.Counter); built=collections.defaultdict(collections.Counter)
    MAIN={'1_residential':HOMES,'3_industrial':INDUSTRY,'4_1_office':OFFICE,'4_2_retail':STORES,'4_3_publicServices':HALL}
    for f in data[1:]:
        if not f.endswith('.parquet'): continue
        c=parquet.read_table(f,columns=['city_id','geometry','construction_year','construction_year_source','subtype_raw','floors']).to_pydict(); near=pyproj.Transformer.from_crs(3035,4326,always_xy=True)
        g=shapely.make_valid(shapely.transform(shapely.from_wkb(c['geometry']),lambda p:frame.many(*near.transform(p[:,0],p[:,1])))); S=[shape[b] for b in ids]
        i,j=STRtree(g).query(S,predicate='intersects'); part=shapely.area(shapely.intersection(np.array(S)[i],g[j]))
        for a,b,s in zip(i,j,part):
            if c['city_id'][b]!='ES08019' or s<4: continue
            s*=float(max(1,c['floors'][b] or 1)); y=c['construction_year'][b]
            if c['subtype_raw'][b] in MAIN: main[ids[a]][MAIN[c['subtype_raw'][b]]]+=s
            if y and c['construction_year_source'][b]=='gov-spain' and 1000<int(y)<2030: built[ids[a]][int(y)]+=s
    def year(b): return built[b].most_common(1)[0][0] if built[b] else int(np.median(years[b])) if years[b] else 0
    listed={}
    for r in E:
        n=r.get('name',''); k=next((k for p,k in LISTED if re.search(p,n)),None)
        if k is None: continue
        try: x,z=frame.many(np.array([float(r['geo_epgs_4326_lon'])]),np.array([float(r['geo_epgs_4326_lat'])]))[0]
        except (KeyError,ValueError,TypeError):
            try: x,z=frame.many(np.array([float(r['geo_epgs_4326_y'])]),np.array([float(r['geo_epgs_4326_x'])]))[0]   # the health list has them the other way round
            except (KeyError,ValueError,TypeError): continue
        b=house(x,z,4)
        if b is not None: listed.setdefault(b,k)
    out=collections.defaultdict(list); by=collections.Counter(); what=collections.Counter()
    def rule(b):
        if b in settled: return settled[b],1
        k,s=kinds[b].most_common(1)[0] if kinds[b] else (None,0); finer=k if s>.6*area[b] else None
        if main[b]:
            m=main[b].most_common(1)[0][0]
            if m==HALL: return next((k for k in (finer,listed.get(b)) if k in PUBLIC),HALL),2
            if m in (OFFICE,STORES) and finer==HOTEL: return HOTEL,2
            return m,2
        if homes[b]>1 or homes[b]>works[b]: return HOMES,3
        if finer is not None: return finer,4
        if b in listed: return listed[b],5
        if works[b] and not homes[b] and not kinds[b].get(HOMES) and (works[b]>2 or metres[b]>.5*space[b]): return (OFFICE if floors[b]>2 else STORES if works[b]>1 else INDUSTRY),6
        return None,0
    for b in ids:
        k,r=rule(b); by[r]+=1
        if k is None or k==HOMES: continue
        what[k]+=1
        if r>1:
            for key in tile[b]: out[key].append([b,k])   # a house across the edge of a tile is listed in each
    STEPS='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
    def step(b): y=year(b) if b in shape else 0; return STEPS[min(63,max(1,1+(y-1840)//3))] if y else STEPS[0]
    seen=sorted(int(b) for b in json.loads(Path('public/world/facades.json').read_text()))
    ages={k:''.join(map(step,v)) for k,v in sorted(order.items()) if v}; ages={k:v for k,v in ages.items() if v.strip('0')}|{'seen':''.join(map(step,seen))}
    Path('public/world/ages.json').write_text(json.dumps(ages,separators=(',',':'))+'\n')
    print(len(ids),'houses; settled by rule',dict(sorted(by.items()))); print('kinds',dict(what)); print('with a year',sum(year(b)>0 for b in ids),'of which official',sum(bool(built[b]) for b in ids))
    return out

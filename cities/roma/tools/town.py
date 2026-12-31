"""What the game wants of Rome besides the squares: the picture from above, shop names, what buildings are for, and empty lists for what nobody has surveyed.
usage: CITY=roma python cities/roma/tools/town.py picture DBT_DIR WORK        before tools/world/build_far.py: WORK/ortho.webp, drawn from the regional map
       CITY=roma python cities/roma/tools/town.py lists overture_dir WORK OUT  after it: trades.json, places.json, uses.json ... beside the squares
       CITY=roma python cities/roma/tools/town.py places overture_dir OUT      only the first three of these, on finished squares
       CITY=roma python cities/roma/tools/town.py special special.json OUT     after either: churches, schools and more where the city's own map has them.
The last takes the layer DIPPU:CartaPerLaQualita_Edifici_Edilizia_Speciale of https://geoportale.comune.roma.it/geoserver/ows (WFS GetFeature, outputFormat=application/json,
srsName=EPSG:4326). `places` and `lists` run it too if that file lies in overture_dir as special.json."""
import pickle,sys,os,json,math,re,collections as C,shutil,numpy as np,shapely
from shapely.geometry import Polygon,Point,LineString
HERE=os.path.dirname(os.path.abspath(__file__))
import frame as G, build_trades as trades, build_uses as uses, build_places as public
from fronts import survey,fronts
T=G.TILE; polys=lambda g:[g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def picture(D,W):   # there is no aerial photograph with a clear licence: roofs, streets and lawns in their usual colors, for what is seen from afar
    import pyogrio,cv2
    tl=json.load(open(W+'/plan.json'))['tiles']; m=3.0; x0,x1=min(t[0] for t in tl)*T-1600,(max(t[0] for t in tl)+1)*T+1600; z0,z1=min(t[1] for t in tl)*T-1600,(max(t[1] for t in tl)+1)*T+1600
    c=np.array([G.utm(x,z) for x in(x0,x1) for z in(z0,z1)]); bb=(*c.min(0),*c.max(0)); H,Wd=round((z1-z0)/m),round((x1-x0)/m); im=np.full((H,Wd,3),(142,160,172),np.uint8)
    def layer(n): _,_,g,_=pyogrio.raw.read(f'{D}/{n}.shp',bbox=bb); return shapely.transform(shapely.force_2d(shapely.from_wkb(g)),G.loc)
    px=lambda r:np.round((np.asarray(r)-(x0,z0))/m*16).astype(np.int32); rng=np.random.default_rng(5)
    def fill(n,cols):
        for g in layer(n):
            c=cols[rng.integers(len(cols))]
            for p in polys(g): cv2.fillPoly(im,[px(r.coords) for r in(p.exterior,*p.interiors)],c,lineType=cv2.LINE_AA,shift=4)
    fill('CL_AGR_CL_AGR_SUP',[(66,102,90),(72,108,102),(80,116,116),(62,96,86)]); fill('PS_INC',[(70,106,98)]); fill('BOSCO',[(54,86,72)]); fill('ASTA_F_ASTA_F_ASU',[(74,92,84)]); fill('INVASO',[(74,92,84)]);
    for p in pickle.load(open(W+'/survey.pkl','rb'))['green']: cv2.fillPoly(im,[px(r.coords) for r in(p.exterior,*p.interiors)],(66,102,90),lineType=cv2.LINE_AA,shift=4)   # with the fields survey.py adds
    fill('AR_VRD_AR_VRD_SUP',[(62,98,84),(56,90,80),(70,104,96)]); fill('AC_VEI',[(112,114,116)]); fill('AC_PED',[(150,160,168)]); fill('PONTE',[(140,150,158)])
    fill('UN_VOL',[(92,122,168),(100,132,178),(112,140,182),(128,150,180),(150,164,180),(86,112,152),(160,172,184)])
    for x,z in shapely.get_coordinates(layer('ALBERO')): cv2.circle(im,(int((x-x0)/m),int((z-z0)/m)),2,(44,74+int(rng.integers(20)),58),-1,cv2.LINE_AA)
    n=cv2.resize(rng.normal(0,7,(H//3,Wd//3,1)).astype(np.float32),(Wd,H))[...,None]; im=np.clip(im+n,0,255).astype(np.uint8)
    cv2.imwrite(W+'/ortho.webp',im,[cv2.IMWRITE_WEBP_QUALITY,70]); json.dump([x0,z0,x1,z1],open(W+'/ortho.webp.json','w')); print('picture',im.shape,os.path.getsize(W+'/ortho.webp')//1000,'kB')
def places(OV,OUT):
    units,walls,where=survey(OUT); streets=fronts(walls,OUT)
    shops,busy,post=trades.from_places(OV,OUT); trades.write(OUT,shops)
    use=uses.from_buildings(OV,units,streets[2])
    P,kind=public.from_overture(OV,units,walls,where,streets,use,busy,post)
    U=uses.by_tile(use,where,kind)
    dump=lambda n,d:json.dump(d,open(f'{OUT}/{n}.json','w'),ensure_ascii=False,separators=(',',':'))
    dump('places',P); uses.write(OUT,U); print('public buildings',len(kind),C.Counter(kind.values()),'names',sum(len(v[1]) for v in P.values()),'others',len(use))
    if os.path.exists(f'{OV}/special.json'): special(f'{OV}/special.json',OUT)
# What the city's own map of special buildings calls a footprint, to the kinds of src/buildings/places.js. Farmhouses, villas and palazzi are lived in, and stay houses.
DOS=str.maketrans('…—Š‚•ø','àùèéò°')   # accents in its names were read with the wrong code page
SPECIAL={'EC':5,'SC':0,'OS':1,'TE':7,'EM':8,'SF':12,'CA':11,'AP':11}
GENERIC=re.compile(r'^(chiesa|scuola|caserma|ospedale|teatro|museo)$|^(convent[io]|chiesa ?,|chiese|istitut[io] religios)',re.I)   # a name that names nothing
def hall(g,others):   # one roof over a church: its middle, the way it faces, length, width, how much of that it fills, whether there is room before it
    m=g.minimum_rotated_rectangle; q=list(m.exterior.coords); e=sorted(((math.dist(q[i],q[i+1]),i) for i in(0,1))); wd,ln=e[0][0],e[1][0]; i=e[1][1]; d=((q[i+1][0]-q[i][0])/ln,(q[i+1][1]-q[i][1])/ln); o=m.centroid
    room=lambda s:min((h.distance(Point(o.x+d[0]*s*(ln/2+3),o.y+d[1]*s*(ln/2+3))) for h in others if h.distance(g)>.5),default=20); sg=1 if room(1)>=room(-1) else -1
    return [round(o.x,1),round(o.y,1),round(d[0]*sg,4),round(d[1]*sg,4),round(ln,1),round(wd,1),round(g.area/m.area,2),int(room(sg)>4)]
def special(FILE,OUT):
    units,walls,where=survey(OUT); parts=C.defaultdict(list)
    for b,_,g in units: parts[b].append(g)
    whole={b:shapely.union_all(l) for b,l in parts.items()}; tree=shapely.STRtree([g for *_,g in units]); found={}; named={}
    for f in json.load(open(FILE))['features']:
        p=f['properties']; k=SPECIAL.get((p.get('TIPOLOGIA') or '')[:2])
        if k is None or 'ertinenza' in (p.get('CLASSE') or '') or not f.get('geometry'): continue   # outbuildings
        s=G.geom(f).buffer(0); n=' '.join((p.get('DENOMINAZIONE') or '').translate(DOS).split()).strip(' ,;.'); n=n.title() if n.isupper() else n
        if k==5 and re.search(r'\b(sinagoga|moschea)\b',n,re.I): k=13   # no belfry and no cross
        for b in sorted({units[i][0] for i in tree.query(s)}):
            if whole[b].area<60 or whole[b].intersection(s).area<=.5*whole[b].area: continue
            if found.get(b)!=5: found[b]=k; named[b]=n   # a church in a school is a church
    read=lambda n:json.load(open(f'{OUT}/{n}.json')); P=read('places'); U=read('uses')
    used={b for l in U.values() for b,_ in l}; have={b:k for t in P.values() for b,k in t[0]}; signed={s[6] for t in P.values() for s in t[1]}; told={s[5].lower() for t in P.values() for s in t[1]}
    new=C.Counter(); halls=0
    for b,k in sorted(found.items()):
        t=P.setdefault(where[b],[[],[],[],[]]); had=have.get(b)
        if had is None and (b not in used or k==5) or had==11 and k!=11: t[0]=sorted([r for r in t[0] if r[0]!=b]+[[b,k]]); have[b]=k; new[k]+=1
        if have.get(b)!=k: continue
        g=whole[b]
        if k==5 and 150<g.area<4000 and g.geom_type=='Polygon' and not any(h[0]==b for h in t[2]):
            h=hall(g,[units[j][2] for j in tree.query(g.buffer(40)) if units[j][0]!=b])
            if h[7]: t[2].append([b,k]+h); halls+=1
        n=named[b]; front=[w for w in walls.get(b,[]) if math.dist(w[:2],w[2:])>6]
        if front and b not in signed and 6<len(n)<=52 and n.lower() not in told and not GENERIC.search(n):
            w=max(front,key=lambda w:math.dist(w[:2],w[2:])); L=math.dist(w[:2],w[2:]); told.add(n.lower()); signed.add(b)
            t[1].append([round((w[0]+w[2])/2,1),round((w[1]+w[3])/2,1),round(math.atan2((w[3]-w[1])/L,-(w[2]-w[0])/L),3),round(L,1),k,n,b,1])
    for l in U.values(): l[:]=[r for r in l if r[0] not in have]
    dump=lambda n,d:json.dump(d,open(f'{OUT}/{n}.json','w'),ensure_ascii=False,separators=(',',':'))
    dump('places',P); dump('uses',{k:l for k,l in U.items() if l}); print('from the city map: buildings',len(found),'newly',dict(new),'church roofs',halls)
def lists(OV,W,OUT):
    places(OV,OUT); dump=lambda n,d:json.dump(d,open(f'{OUT}/{n}.json','w'),ensure_ascii=False,separators=(',',':'))
    for n,d in dict(facades={},skins={'at':[],'tiles':{}},ages={},botany={},water={}).items(): dump(n,d)
    for n,d in dict(metro=[],subway=[],platforms=[],buses=dict(paths=[],patterns=[],times=[],trips=[]),tram=dict(paths=[],patterns=[],times=[],trips=[])).items():   # build_transit.py fills these; what it wrote stays
        if not os.path.exists(f'{OUT}/{n}.json'): dump(n,d)
    shutil.copy(W+'/seafront.json',OUT); shutil.copy(W+'/river.json',os.path.join(HERE,'..','river.json'))
if __name__=='__main__': globals()[sys.argv[1]](*sys.argv[2:])

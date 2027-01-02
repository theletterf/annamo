"""What the game wants of Rome besides the squares: the picture from above, shop names, what buildings are for, and empty lists for what nobody has surveyed.
usage: CITY=roma python cities/roma/tools/town.py picture DBT_DIR WORK        before tools/world/build_far.py: WORK/ortho.jpg, drawn from the regional map
       CITY=roma python cities/roma/tools/town.py lists overture_dir WORK OUT  after it: trades.json, places.json, uses.json ... beside the squares
       CITY=roma python cities/roma/tools/town.py places overture_dir OUT      only the first three of these, on finished squares
       CITY=roma python cities/roma/tools/town.py special special.json OUT     after either: churches, schools and more where the city's own map has them.
The last takes the layer DIPPU:CartaPerLaQualita_Edifici_Edilizia_Speciale of https://geoportale.comune.roma.it/geoserver/ows (WFS GetFeature, outputFormat=application/json,
srsName=EPSG:4326). `places` and `lists` run it too if that file lies in overture_dir as special.json.
       CITY=roma python cities/roma/tools/town.py nurseries overture_dir OUT   last: the city's own nurseries and preschools, from its open data (CC BY).
It takes nidi.csv and infanzia.csv (datasets d158 and d156 of https://dati.comune.roma.it) and address.json of tools/fetch/fetch_overture.py, which says
where a street number is (CC BY 4.0). Running it again changes nothing. `places` and `lists` run it too if nidi.csv lies in overture_dir."""
import csv,pickle,sys,os,json,math,re,collections as C,shutil,unicodedata,numpy as np,shapely
from shapely.geometry import Polygon,Point,LineString
HERE=os.path.dirname(os.path.abspath(__file__))
import frame as G, build_trades as trades, build_uses as uses, build_places as public
from fronts import survey,fronts
T=G.TILE; polys=lambda g:[g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
def picture(D,W):   # there is no aerial photograph with a clear licence: roofs, streets and lawns in their usual colors, for what is seen from afar
    import pyogrio,cv2
    tl=json.load(open(W+'/plan.json'))['tiles']; m=3.65; x0,x1=min(t[0] for t in tl)*T-1600,(max(t[0] for t in tl)+1)*T+1600; z0,z1=min(t[1] for t in tl)*T-1600,(max(t[1] for t in tl)+1)*T+1600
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
    country(im,m)
    for r in json.load(open(W+'/plan.json'))['sea']: cv2.fillPoly(im,[px(r)],(98,80,52),lineType=cv2.LINE_AA,shift=4)   # what build_far.py and the game take for the sea
    n=cv2.resize(rng.normal(0,7,(H//3,Wd//3,1)).astype(np.float32),(Wd,H))[...,None]; im=np.clip(im+n,0,255).astype(np.uint8)
    # a JPEG: a picture this large and this speckled is more than WebP can hold
    assert cv2.imwrite(W+'/ortho.jpg',im,[cv2.IMWRITE_JPEG_QUALITY,92]); json.dump([x0,z0,x1,z1],open(W+'/ortho.jpg.json','w')); print('picture',im.shape,os.path.getsize(W+'/ortho.jpg')//1000,'kB')
def country(im,m):   # past the last town the region drew nothing is known: fields, as on the horizon
    import cv2
    k=round(300/m); bare=cv2.erode(cv2.inRange(im,(142,160,172),(142,160,172)),np.ones((k,k),np.uint8),borderValue=255); n,part,stats,_=cv2.connectedComponentsWithStats(bare)
    wide=[i for i in range(1,n) if stats[i,4]*m*m>1e6]; out=cv2.dilate(np.isin(part,wide).astype(np.uint8),np.ones((k+2,k+2),np.uint8)); im[(out>0)&(im==(142,160,172)).all(2)]=(68,104,94); print('fields past the map',len(wide))
def places(OV,OUT):
    units,walls,where=survey(OUT); streets=fronts(walls,OUT)
    shops,busy,post=trades.from_places(OV,OUT); trades.write(OUT,shops)
    use=uses.from_buildings(OV,units,streets[2])
    P,kind=public.from_overture(OV,units,walls,where,streets,use,busy,post)
    U=uses.by_tile(use,where,kind)
    dump=lambda n,d:json.dump(d,open(f'{OUT}/{n}.json','w'),ensure_ascii=False,separators=(',',':'))
    dump('places',P); uses.write(OUT,U); print('public buildings',len(kind),C.Counter(kind.values()),'names',sum(len(v[1]) for v in P.values()),'others',len(use))
    if os.path.exists(f'{OV}/special.json'): special(f'{OV}/special.json',OUT)
    if os.path.exists(f'{OV}/nidi.csv'): nurseries(OV,OUT)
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
# The city's lists give an address and no coordinates. A list of 2022-23: only what the city runs itself is taken, private nurseries come and go.
LISTS=[('infanzia',"Scuola dell'infanzia"),('nidi','Nido')]
SAINT=re.compile(r'^(S|SAN|SANT|SANTA|SANTO|SS|SANTI)$')
SMALL={'di','del','della','dei','degli','delle','dello','da','dal','dalla','in','nel','nella','e','la','il','lo','le','gli','i','che','non','al','a','con','per'}
def plain(s):   # a street's name as both lists write it: no accents, points or apostrophes, and every saint alike
    s=unicodedata.normalize('NFKD',s.replace('’',"'")).encode('ascii','ignore').decode().upper()
    return ' '.join('S' if SAINT.match(w) else w for w in re.sub(r'[^A-Z0-9]',' ',s).split())
def called(what,n):   # 'POLO 0/6 L'ARCA (EX VERDI)' to "Nido L'Arca"
    n=re.sub(r"([AEIOU])'(?!\w)",lambda m:m[1]+'\u0300',n)   # NOE' is Noè
    n=re.sub(r"\(.*?\)|^POLO 0[/-]6 |^(MICRO)?NIDO (DI )?| - POMERIGGIO$",'',n.strip()).replace('.','. ').replace("L' ","L'")
    big=lambda w:w if re.fullmatch(r'[IVX]{2,}',w) else re.sub(r"(^|['’\-/])(\w)",lambda m:m[1]+m[2].upper(),w.lower())
    low=lambda i,w:w.capitalize() if w[:2]=="C'" else w.lower() if i and w.lower() in SMALL else re.sub(r"^\w+'",lambda m:m[0].lower(),w) if i else w
    return unicodedata.normalize('NFC',' '.join([what]+[low(i,big(w)) for i,w in enumerate(n.split())]))
def nurseries(OV,OUT):
    units,walls,where=survey(OUT); front,FT,box=fronts(walls,OUT); size=C.Counter()
    for b,_,g in units: size[b]+=g.area
    numbers=C.defaultdict(dict)
    with open(f'{OV}/address.json') as f:
        for r in json.load(f)['rows']:
            m=re.match(r'\d+',r.get('number') or '')
            if m and r.get('street'): numbers[plain(r['street'])].setdefault(int(m[0]),r)
    read=lambda n:json.load(open(f'{OUT}/{n}.json')); P=read('places'); used={b for l in read('uses').values() for b,_ in l}
    kind={b:k for t in P.values() for b,k in t[0]}; signs=[s for t in P.values() for s in t[1]]; signed={s[6] for s in signs}; told={s[5].lower() for s in signs}; schools=[s[:2] for s in signs if s[4]==0]
    busy=C.Counter(front[i][0] for i in FT.query_nearest([Point(r[0]/10,r[1]/10) for r in read('trades')],max_distance=2,all_matches=False)[1]); done=C.Counter()
    for file,what in LISTS:
        raw=open(f'{OV}/{file}.csv','rb').read()
        try: raw=raw.decode('utf-8-sig')
        except UnicodeDecodeError: raw=raw.decode('cp1252')
        for r in csv.DictReader(raw.splitlines(),delimiter=';'):
            if r.get('Natura giuridica','COMUNALE')!='COMUNALE': continue
            m=re.match(r'(\D.*?) (\d+)\b',plain(r['Indirizzo'])); street=numbers.get(m[1]) if m else None
            if not street: done['no such address']+=1; continue
            q=int(m[2]); near=min(street,key=lambda v:(v%2!=q%2,abs(v-q)))
            if abs(near-q)>8: done['no such address']+=1; continue
            p=G.geom(street[near])
            if not box(p): done['off the map']+=1; continue
            i=FT.query_nearest(p,max_distance=30)
            if not len(i): done['no house there']+=1; continue
            b,w=front[i[0]]; l=FT.geometries[i[0]]; n=called(what,r['Nome scuola'])
            if n.lower() in told or b in signed: done['known']+=1; continue
            new=b not in kind
            if new and (any(math.dist(s,(p.x,p.y))<60 for s in schools) or b in used or not 250<=size[b]<9000 or busy[b]>2): done['near a school, or in a house of another use']+=1; continue
            if kind.get(b,0)!=0 or l.length<4 or len(n)>52: done['near a school, or in a house of another use']+=1; continue
            t=P.setdefault(where[b],[[],[],[],[]])
            if new: t[0]=sorted(t[0]+[[b,0]]); kind[b]=0
            at=l.interpolate(min(max(l.project(p),2),l.length-2)); L=math.dist(w[:2],w[2:]); told.add(n.lower()); signed.add(b); schools.append([at.x,at.y])
            t[1].append([round(at.x,1),round(at.y,1),round(math.atan2((w[3]-w[1])/L,-(w[2]-w[0])/L),3),round(L,1),0,n,b,1]); done['new school' if new else 'a school gets its name']+=1
    with open(f'{OUT}/places.json','w') as f: json.dump(P,f,ensure_ascii=False,separators=(',',':'))
    print('nurseries',dict(done))
def lists(OV,W,OUT):
    places(OV,OUT); dump=lambda n,d:json.dump(d,open(f'{OUT}/{n}.json','w'),ensure_ascii=False,separators=(',',':'))
    for n,d in dict(facades={},skins={'at':[],'tiles':{}},ages={},botany={},water={}).items(): dump(n,d)
    for n,d in dict(metro=[],subway=[],platforms=[],buses=dict(paths=[],patterns=[],times=[],trips=[]),tram=dict(paths=[],patterns=[],times=[],trips=[])).items():   # build_transit.py fills these; what it wrote stays
        if not os.path.exists(f'{OUT}/{n}.json'): dump(n,d)
    shutil.copy(W+'/seafront.json',OUT); shutil.copy(W+'/river.json',os.path.join(HERE,'..','river.json'))
if __name__=='__main__': globals()[sys.argv[1]](*sys.argv[2:])

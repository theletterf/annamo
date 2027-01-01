"""Traffic signs at their real spots. Usage: python tools/passes/signs.py WORK [--write]
WORK keeps what is fetched: the city's inventories of signs and posts (Open Data BCN, infraestructures-inventari-senyals and -suports, CC BY 4.0) and,
if there, feat.json with the signs Mapillary has recognised in street photographs and the way they face (CC BY-SA 4.0; [kind, lon, lat, compass]).
The inventory tells the kind, the wording and the spot, not the way a sign faces. That comes from a recognised sign of the same kind beside it, or from the street:
a sign looks at the traffic that comes towards it, a no entry sign out of the street it closes and towards the street that crosses it.
Writes `signs` into the squares of public/world and the list of faces to tools/passes/signs/faces.json, which tools/assets/sign_sheet.mjs draws. May be run again.
A post is [x, z (dm), what holds it (1 a post, 2 a lamp post, 3 a traffic light, 4 a wall, 5 a signpost for walkers, 6 an arm from a wall), top (cm), y (cm), yaw (1/100 rad), face, y, yaw, face, ...]; a face below zero is number -1-face of the square's `plates`."""
from ckan import table
from finished import Squares
from tiles import run,tile_of
from repo import ROOT,known
import collections as C,json,math,os,re,sys
import numpy as np,shapely
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon
HERE=os.path.dirname(os.path.abspath(__file__)); import frame as G
WORK=sys.argv[1]; WRITE='--write' in sys.argv; WORLD=os.path.join(ROOT,'public','world','')
SIGNS=table(WORK,'infraestructures-inventari-senyals','ID_Senyal,Codi_Senyal,ID_Suport,X_ETRS89,Y_ETRS89,Desc_Llegenda,Data_Alta,Data_Baixa')
HOLD={r['ID_Suport']:r['Desc_Tipus_Suport'] for r in table(WORK,'infraestructures-inventari-suports','ID_Suport,Desc_Tipus_Suport,X_ETRS89,Y_ETRS89,Data_Baixa')}

# ---- what each code of the city looks like. A face is a name with its measures in metres; tools/assets/sign_sheet.mjs knows how to draw it.
DISC,TRI,SQ=(.6,.6),(.7,.62),(.6,.6)
def plate(text,w=.6):   # a white plate with a few words, wrapped as the city does
    m=re.match(r'((?:[←→] ?)+)(.*)',text); lines=[]; body=m[2] if m else text
    for part in body.split('/') if '/' in body else [body]:
        words=part.split(); n=23 if len(part)>34 else 19; new=True
        for x in words:
            if not new and len(lines[-1])+len(x)<n: lines[-1]+=' '+x
            else: lines.append(x); new=False
    if m: lines=[m[1].strip()]+lines
    return 'plate|'+'/'.join(lines),w,round(.075+.075*len(lines),3)
ARROWS={'l':'<','r':'>','lr':'<>'}
def heading(t): l='<' in t; r='>' in t; return 'lr' if l and r else 'l' if l else 'r' if r else ''
def note(t):   # the wording of a plate, brought down to what the city writes most often
    a=heading(t); s=re.sub(r'[<>=\-]{2,}|[<>]',' ',t).lower().replace('è','e').replace('ò','o'); s=re.sub(r'\s+',' ',s).strip()
    pre={'l':'← ','r':'→ ','lr':'← → '}.get(a,'')
    if re.search(r'\d{4}[ -]?[a-z]{3}\b|\b[a-z]{1,2}[ -]\d{4}|matr|\bmat\b',s): return pre+'wheel' if a else 'wheel'   # number plates of residents stay out of the game
    for k,v in (('girada','Girada tancada bus'),('zona de seg','Zona de seguretat'),('excepte bus i taxi','Excepte bus i taxi'),('excepte bus','Excepte bus'),('taxis i bici','Excepte taxis i bicicletes'),('carrega','Excepte càrrega i descàrrega'),('càrrega','Excepte càrrega i descàrrega'),
        ('excepte bici','Excepte bicicletes'),('veïns i serv','Excepte veïns i serveis'),('veïns','Excepte veïns'),('excepte serv','Excepte serveis'),('parq','Excepte pàrquing'),('pàrq','Excepte pàrquing'),('park','Excepte pàrquing'),('pàrk','Excepte pàrquing'),('autoritz','Excepte vehicles autoritzats'),('tot el carrer','Inclús motos a tot el carrer'),
        ('zones senyal','Motos excepte en zones senyalitzades'),('inclus motos','Inclús motos en vorera'),('inclús motos','Inclús motos en vorera'),('inclos','Inclús motos en vorera'),('inclus veh','Inclús motos en vorera'),('en vorera','Motos en vorera'),('hotel','Hotel'),('ambul','Ambulàncies'),('escolar','Autocars escolars'),('motos','Motos'),
        ('1 abril','1 abril - 30 juny/1 oct. - 31 des.'),('1 gener','1 gener - 31 març/1 juliol - 30 set.'),('altres mesos','Prohibit els altres mesos'),('pas elevat','Pas elevat'),('a tota la pl','A tota la plaça'),('turismes','Excepte turismes'),('recarrega','Zona de recàrrega'),('recàrrega','Zona de recàrrega'),('bateria','Semibateria'),
        ('dissabte','Laborables de dilluns a dissabte 8-20 h'),('dilluns a divendres','Laborables de dilluns a divendres 8-20 h'),('0-24','0-24 h'),('5:00 a','5-23 h'),('23:00','23-5 h'),('de 7 a 22','De 7 a 22 h'),('diumenge','Diumenges de 6 a 16 h')):
        if k in s: return pre+v
    return pre.strip() or None
BAY,TILE=(.45,.68),(.6,.8)
FACES={'R-101':'noentry','R-100':'closed','R-308':'nopark','R-307':'nostop','R-303':'noleft','R-302':'noright','R-304':'nouturn','R-400a':'go|r','R-400b':'go|l','R-400c':'go|u','R-400d':'go|tr','R-400e':'go|tl','R-401a':'pass|r','R-401b':'pass|l','R-401c':'pass|b','R-402':'round','R-403a':'go|ur','R-403b':'go|ul','R-403c':'go|lr',
  'R-116':'no|ped','R-114':'no|bike','R-106':'no|truck','R-107':'no|truck','R-104':'no|moto','R-102':'no|car','R-407':'cycle','R-407a':'cycle','R-407_FIN':'cyclend','R-410':'walk','R-305':'nopass','R-502':'end','R-500':'end'}
WARN={'21':'children','15':'bump','25':'two','22':'bike','6':'tram','7':'tram','20':'ped','4':'round','18':'works','13':'curve','14':'curve','17':'narrow','1':'cross','3':'lights'}
NOTES={'C-1a':'←','C-1b':'→','C-1c':'← →','C-5g':'Excepte serveis','B-11a':'← Excepte bus','B-11b':'→ Excepte bus','CID30min':'Excepte càrrega i descàrrega'}
# by the whole code, or else by how it begins, the first that fits: name, width and height, and 1 for a plate under another sign
WHOLE={**{c:(n,*DISC,0) for c,n in FACES.items()},'R-1':('yield',*TRI,0),'R-2':('stop',*DISC,0),'S-13':('crossing',*SQ,0),'S-18':('taxi',*SQ,0),'S-35':('bikes',*SQ,0),'S-35REC':('bikes',*SQ,0),'S-33':('bikes',*SQ,0),'S-11':('oneway',*SQ,0),'S-28':('living',.6,.42,0),'S-29':('livingend',.6,.42,0),
  'A-7':('parkbike',.6,.9,0),'B-29abc':('loadnote',.45,.24,1),'B-9ab':('residents',*BAY,0),'A-51':('parkway|u',.6,.75,0),'A-54':('parkway|r',.6,.75,0),'A-55':('parkway|l',.6,.75,0),'B-46':('school',.6,.85,0),'B-1':('buslane',*SQ,0),'B-50':('mind|bus',.45,.6,0),'B-51':('mind|tram',.45,.6,0),
  'Espejo':('mirror',*SQ,0),'GRUA':(*plate('grua'),1),'Caj_5-23h':(*plate('5-23 h'),1),'Caj_23-5h':(*plate('23-5 h'),1),'C-5w':('exbike',.6,.26,1),'C-5b':('exbike',.6,.26,1)}
BEGINS=[(r'R-30[78][DILabcde]',lambda m,t:('nopark' if m[0][4]=='8' else 'nostop',*DISC,0)),(r'R-301_(\d+)',lambda m,t:('speed|'+m[1],*DISC,0)),(r'R-20([1-5])_([\d.]+)',lambda m,t:(f"limit|{'ttlwh'[int(m[1])-1]}|{m[2]}",*DISC,0)),('R-407',('cycle',*DISC,0)),('R-',None),
  (r'P-(\d+)',lambda m,t:('warn|'+WARN.get(m[1],'!'),*TRI,0)),('S-17',('park',*SQ,0)),('S-15',('deadend',*SQ,0)),('S-19',('busstop',*SQ,0)),(r'A-27[ab]_(\d+)',lambda m,t:('zone|green|'+m[1],*BAY,0)),('A-27|A-28',('zone|green|',*BAY,0)),('A-25|A-22|A-24|A-26',('zone|blue|',*BAY,0)),
  ('B-22|B-23|B-25|B-26|B-27|B-32|LVPART',('load',*BAY,0)),('A-3[2-5](.?)',lambda m,t:('wheel|'+(heading(t) or {'a':'l','b':'r'}.get(m[1],'')),.6,.2,1)),('A-52',('parkway|r',.6,.75,0)),('A-53',('parkway|l',.6,.75,0)),
  ('A-42([ab]?)$',lambda m,t:(*plate(note(t) or {'a':'← Hotel','b':'→ Hotel'}.get(m[1],'Hotel')),1) if 'H' in (t or 'H') else words(m.string,t)),('A-4',lambda m,t:('charge',*BAY,0) if 'H' in (t or 'H') else words(m.string,t)),
  ('B-1b',('buslane',*SQ,0)),('B-2b',('buslane2',*TILE,0)),('B-56',('shared',*DISC,0)),('B-55',('photo',.5,.5,0)),('B-41',('camera|radar',.45,.62,0)),('ZonaVig',('camera|zona',.45,.62,0)),('B-53',('camera|trànsit',.45,.62,0)),('B-61',('calm',*TILE,0)),('B-49',('NUMBER',.92,.3,0)),('VIANAN',('WALK',.95,.15,0)),
  ('PuntVerd|B-92',('greenpoint',*BAY,0)),('Eurovelo',('eurovelo',.4,.4,0)),('A-|C-|CAJ|CID|Altres|B-11',lambda m,t:words(m.string,t))]
def words(b,t):
    """The plates that tell by their words what they mean."""
    if b.startswith(('A-','C-','CAJ')) and re.match(r'\W*excepte bici',t.lower()): return 'exbike',.6,.26,1
    n=note(t) or NOTES.get(b)
    if not n: return None
    return ('wheel|'+heading(t),.6,.2,1) if n.endswith('wheel') else (*plate(n),1)
def face(c,t):
    """(name, width, height, is it a plate under another sign?) or None."""
    b=re.sub(r'_OBSO.*|_Obsolet','',c)
    if b in WHOLE: return WHOLE[b]
    for begin,what in BEGINS:
        if m:=re.match(begin,b): return what(m,t) if callable(what) else what

# ---- the city as the game has it
squares=Squares(WORLD); W=squares.tiles
E=[]; WALLS=[]; PAVE=[]; LEFT={}; lamps=[]; lights=[]; trees=[]
def poly(p,o):
    try: a=Polygon(run(p[0],o),[run(h,o) for h in p[1:] if len(h)>5]); return a if a.is_valid else a.buffer(0)
    except Exception: return None
for k,t in W.items():
    o=np.array(k.split('_'),float)*400
    E+=[(LineString(run(e[5],o)),e[2],e[3]/10,e[4],e[9] if len(e)>9 else None) for e in t.get('edges',[])]
    WALLS+=[p for u in t.get('units',[]) if (p:=poly(u[6],o)) is not None]; PAVE+=[p for r in t['raised'] if (p:=poly(r,o)) is not None]
    if t.get('cut'): LEFT[k]=shapely.union_all([p for r in t['cut'][0] if (p:=poly(r,o)) is not None]); shapely.prepare(LEFT[k])   # the ground that the rondas leave
    lamps+=[(*(np.array(a[:2])/10+o),a[3]) for a in t.get('lamps',[])]; lights+=[(*(np.array(a[:2])/10+o),a[2],a[3]) for a in t.get('things',{}).get('signal',[])]; trees+=[np.array(a[:2])/10+o for a in t.get('trees',[])]
ET,WT,PT=(STRtree(x) for x in([e[0] for e in E],WALLS,PAVE)); LT=cKDTree([l[:2] for l in lamps]); ST=cKDTree([l[:2] for l in lights]); TT=cKDTree(trees)
def arms(p,r):
    out=[]
    for i in ET.query(p.buffer(r)):
        g,ow,w,n,_=E[i]; s=g.project(p); a,b,q=g.interpolate(max(0,s-1)),g.interpolate(min(g.length,s+1)),g.interpolate(s); L=math.dist(a.coords[0],b.coords[0]) or 1; dx,dz=(b.x-a.x)/L,(b.y-a.y)/L
        out.append((q.distance(p)-w/2,int(i),dx,dz,(dx*(p.y-q.y)-dz*(p.x-q.x))>0,g.length-s,s))
    return sorted(out)
def traffic(near):   # the way out of the page for a sign beside this street
    if not near: return None
    _,i,dx,dz,right,*_=near[0]; g=1 if E[i][1] or right else -1; return np.array([-dx*g,-dz*g])
def closed(near):    # no entry: out of the street that ends here, turned towards those who come along the street that crosses it
    arm=[b for b in near if E[b[1]][1] and b[5]<b[6]+4 and b[5]<45]
    if not arm: return (np.array(near[0][2:4]) if E[near[0][1]][1] else traffic(near)) if near else None
    b=min(arm,key=lambda b:abs(b[0])); n=np.array(b[2:4]); end=np.array(E[b[1]][0].coords[-1]); c=[]
    for i in ET.query(Point(*end).buffer(18)):
        g,ow,*_=E[i]; P=np.array(g.coords)
        if i==b[1]: continue
        for d,v,inn in((np.hypot(*(P[-1]-end)),P[-1]-P[-2],1),(np.hypot(*(P[0]-end)),P[1]-P[0],0)):
            v=v/(np.hypot(*v) or 1)
            if d<18 and abs(v@n)<.75: c.append(v if ow or inn else -v)
    if c and np.hypot(*(t:=np.mean(c,0)))>.3: n=n-.7*t/np.hypot(*t)
    return n
def across(near,text):   # a plate with a street's numbers is read by those who are about to turn into it
    n=re.sub(r"^\W*(C|Av|Pg|Pl|Rda|Rbla|Trav|Ctra|Gran)\b[./]?\s*",'',text); n=re.sub(r'[<>=\-]|\d.*','',n).strip().lower().split(' ')[-1]
    return traffic([b for b in near if len(n)>2 and E[b[1]][3] and n not in E[b[1]][3].lower()] or near)

# ---- the signs seen in photographs
KIND={'noentry':'regulatory--no-entry','nopark':'regulatory--no-parking','nostop':'regulatory--no-stopping','park':'information--parking','crossing':'information--pedestrians-crossing','noleft':'regulatory--no-left','noright':'regulatory--no-right','yield':'regulatory--yield','stop':'regulatory--stop','cycle':'regulatory--bicycles-only','NUMBER':'object--traffic-sign--direction-front',
  'zone':'object--traffic-sign--information-parking','load':'object--traffic-sign--information-parking','warn|children':'warning--children','warn|bump':'warning--road-bump','speed':'regulatory--maximum-speed','go|u':'regulatory--go-straight','go|r':'regulatory--turn-right','go|l':'regulatory--turn-left','parkbike':'information--parking'}
SEEN={}; p=os.path.join(WORK,'feat.json')
if os.path.exists(p):
    f=json.load(open(p)); xy=G.many(np.array([a[1] for a in f]),np.array([a[2] for a in f]))
    for k,v in KIND.items():
        ix=[i for i,a in enumerate(f) if a[0].startswith(v)]; SEEN[k]=(cKDTree(xy[ix]),[f[i][3] for i in ix])
def seen(name,x,z):
    s=SEEN.get(name) or SEEN.get(name.split('|')[0]) or SEEN.get('|'.join(name.split('|')[:2]))
    if not s: return None
    l=s[0].query_ball_point((x,z),5)
    if not l: return None
    v=np.array([(math.sin(math.radians(s[1][i])),-math.cos(math.radians(s[1][i]))) for i in l]); m=v.mean(0); return m/np.hypot(*m) if np.hypot(*m)>.9 else None   # only if they agree

# ---- places for the pedestrian signposts, whose wording the inventory does not give: the nearest sights, each pointing its true way
SIGHTS=[(n,*G.ll(a,b)) for n,a,b in(('Mercat de Sant Antoni',2.16205,41.37862),('Pl. Universitat',2.1637,41.3857),('Pl. Catalunya',2.1701,41.3870),('La Rambla',2.1734,41.3813),('La Boqueria',2.1717,41.3817),('MACBA',2.1668,41.3833),('Catedral',2.1761,41.3843),('Santa Maria del Mar',2.1820,41.3839),
 ('Palau de la Música',2.1752,41.3876),('Monument a Colom',2.1777,41.3758),('Arc de Triomf',2.1806,41.3911),('Parc de la Ciutadella',2.1868,41.3883),('Museu Picasso',2.1809,41.3852),('Casa Batlló',2.1649,41.3917),('La Pedrera',2.1620,41.3953),('Sagrada Família',2.1744,41.4036),('Sant Pau',2.1744,41.4116),('Monumental',2.1811,41.4001),
 ('Pl. Glòries',2.1874,41.4030),('Pl. Espanya',2.1489,41.3751),('Font Màgica',2.1517,41.3712),('Estadi Olímpic',2.1557,41.3648),('Castell de Montjuïc',2.1661,41.3634),('MNAC',2.1532,41.3690),('Camp Nou',2.1228,41.3809),('Park Güell',2.1527,41.4145),('Turó de la Rovira',2.1617,41.4192),('Diagonal Mar',2.2170,41.4090),('Fòrum',2.2215,41.4110),
 ('Rambla del Poblenou',2.2030,41.4010),('Barceloneta',2.1895,41.3795),('Platja del Bogatell',2.2065,41.3945),('Port Olímpic',2.1995,41.3865),('Port Vell',2.1822,41.3765),('Estació de Sants',2.1400,41.3790),('Estació de França',2.1856,41.3843),('Pl. Reial',2.1752,41.3800),('Pl. Sant Jaume',2.1770,41.3826),('Pl. del Sol',2.1565,41.4010),('Casa Vicens',2.1507,41.4035),
 ('Monestir de Pedralbes',2.1121,41.3957),('Fundació Miró',2.1600,41.3686),('Poble Espanyol',2.1480,41.3690),('El Born CCM',2.1838,41.3857),('CCCB',2.1665,41.3838),('Zoo',2.1895,41.3860),('CosmoCaixa',2.1313,41.4132),('Parc del Laberint',2.1460,41.4400))]
def blades(x,z,n):
    l=sorted((math.dist((x,z),(a,b)),t,a-x,b-z) for t,a,b in SIGHTS); l=[q for q in l if 70<q[0]<2200]; out=[]
    for d,t,dx,dz in l:
        if len(out)<n and all((dx*a[1]+dz*a[2])/(d*math.hypot(a[1],a[2]))<.96 for a in out): out.append((t,dx,dz))
    return out

# ---- post by post
posts=C.defaultdict(list)
for r in SIGNS:
    if not r['Data_Baixa'] and r['X_ETRS89']: posts[r['ID_Suport']].append((r['Codi_Senyal'].strip(),re.sub(r'\s+',' ',(r['Desc_Llegenda'] or '').strip()),float(r['X_ETRS89']),float(r['Y_ETRS89'])))
ids=list(posts); XY=G.loc([posts[i][0][2:] for i in ids]); stat=C.Counter(); count=C.Counter(); size={}; out=C.defaultdict(list); lost=C.Counter()
SURE=known('by_hand',(0,0,0))      # this stretch of Sepúlveda has its signs from photographs (cities/barcelona/drawings/sepulvedaStreet.js)
done=[]
for i,(x,z) in zip(ids,XY):
    k=tile_of(x,z)
    if k not in W: continue
    stat['posts in the city']+=1
    if math.dist((x,z),SURE[:2])<SURE[2]*2.2: stat['left to the hand-set stretch']+=1; continue
    p=Point(x,z); near=arms(p,35)
    if k in LEFT and not LEFT[k].contains(p) and not len(PT.query(p,predicate='within')): stat['left out: in the cutting of a ronda']+=1; continue
    how=HOLD.get(i,'Pal'); kind=1; wall=None
    # what holds it: a lamp post or a traffic light of the game if one stands there, a wall, or a post of its own
    if how in('Fanal','Pal Llum'):
        d,j=LT.query((x,z))
        if d<3.2 and lamps[j][2]!=1: x,z=lamps[j][:2]; kind=2
    if how.startswith('Sem'):
        d,j=ST.query((x,z))
        if d<4: x,z=lights[j][:2]; kind=3
    if kind==1:
        inside=WT.query(p,predicate='within')
        if len(inside) or how=='Paret':
            j=inside[0] if len(inside) else WT.query_nearest(p,max_distance=3,all_matches=False); j=int(j if np.isscalar(j) or isinstance(j,np.integer) else (j[0] if len(j) else -1))
            if j<0 and how=='Paret': kind=1
            elif j>=0:
                b=WALLS[j].exterior if hasattr(WALLS[j],'exterior') else WALLS[j].boundary; s=b.project(p); q=b.interpolate(s); a,c=b.interpolate(max(0,s-.4)),b.interpolate(min(b.length,s+.4)); n=np.array([c.y-a.y,a.x-c.x]); n/=np.hypot(*n) or 1
                if WALLS[j].contains(Point(q.x+n[0]*.3,q.y+n[1]*.3)): n=-n
                if p.distance(q)>(3 if how=='Paret' else 2): stat['left out: inside a building']+=1; continue
                if len(WT.query(Point(q.x+n[0]*.5,q.y+n[1]*.5),predicate='within')): stat['left out: inside a building']+=1; continue
                if how=='Paret': x,z=q.x+n[0]*.04,q.y+n[1]*.04; kind=4; wall=n; x,z=(x-n[1]*.6,z+n[0]*.6) if LT.query((x,z))[0]<.6 else (x,z)     # beside a lantern, not behind it
                else: x,z=q.x+n[0]*.4,q.y+n[1]*.4
        if kind==1:   # a post stands on the pavement, a hand's breadth inside the kerb
            p=Point(x,z)
            if not len(PT.query(p,predicate='within')):
                j=PT.query_nearest(p,max_distance=3,all_matches=False)
                if len(j):
                    g=PAVE[int(j[0])]; q=g.boundary.interpolate(g.boundary.project(p)); v=np.array([q.x-x,q.y-z]); v/=np.hypot(*v) or 1; x,z=q.x+v[0]*.35,q.y+v[1]*.35
                elif near and near[0][0]<-.4 and E[near[0][1]][2]>3: stat['left out: in the carriageway']+=1; continue
            else:
                g=PAVE[int(PT.query(p,predicate='within')[0])]; q=g.boundary.interpolate(g.boundary.project(p))
                if 0<q.distance(p)<.3: v=np.array([x-q.x,z-q.y])/q.distance(p); x,z=q.x+v[0]*.32,q.y+v[1]*.32
            for T_,r in((TT,.55),(LT,.4)):
                d,j=T_.query((x,z))
                if d<r: a=near[0] if near else None; x,z=x+(a[2] if a else 1)*.7,z+(a[3] if a else 0)*.7
    # the faces, each group with the way it looks
    L=[]; walk=0; base=traffic(near); base=base if base is not None else np.array([0.,1.]); used=C.Counter(); codes={c for c,*_ in posts[i]}
    for c,t,*_ in posts[i]:
        if '_OBSO' in c and c.split('_OBSO')[0][:4]!=c and any(o!=c and o.startswith(('B-2','A-2')) for o in codes if '_OBSO' not in o): continue
        f=face(c,t)
        if not f: lost[c]+=1; continue
        name,w,h,under=f
        if name=='WALK': walk=max(walk,int(re.search(r'\d',c)[0]) if re.search(r'\d',c) else 3); continue
        if name=='NUMBER' and not re.search(r'[A-Za-z]{3}',t): continue
        if under: L.append([name,w,h,1,None,t]); continue
        n=seen(name,x,z); stat['faces seen in a photograph' if n is not None else 'faces by rule']+=1
        if n is None: n=closed(near) if name=='noentry' else across(near,t) if name=='NUMBER' else base
        if n is None: n=base
        if name in used and name!='NUMBER':     # the same sign twice: for the other side of a two-way street, or for the other street at the corner
            if name!='noentry' and near and E[near[0][1]][1]: continue
            n0=[a[4] for a in L if a[0]==name][0]; o=[np.array(b[2:4]) for b in near if name=='noentry' and E[b[1]][1] and b[5]<b[6] and b[5]<35 and np.array(b[2:4])@n0<.4]; n=o[0] if o else -n0
            if used[name]>1: continue
        used[name]+=1; L.append([name,w,h,0,n/ (np.hypot(*n) or 1),t])
    if walk:
        n=blades(x,z,min(4,max(2,walk)))
        for t,dx,dz in n: L.append(['WALK|'+t,.95,.15,2,np.array([-dz,dx])/math.hypot(dx,dz),t])
        kind=5
    if not L: stat['left out: no face known']+=1; continue
    if kind==4:   # on a wall: flat against it, or on an arm square to it if the traffic comes along the wall
        m=[a for a in L if a[3]==0]; n=m[0][4] if m else base
        if n@wall<.35 and any(a[0]!='NUMBER' for a in m): kind=6; x,z=x+wall[0]*.36,z+wall[1]*.36; v=np.array([-wall[1],wall[0]])
        for a in m: a[4]=wall if kind==4 else v*(1 if a[4]@v>=0 else -1)
        base=wall if kind==4 else base
    # stacks: signs that look the same way go one above the other, with their plates below them
    mains=[a for a in L if a[3]==0]; plates=[a for a in L if a[3]==1]; stacks=[]
    if not mains and plates: mains=[[*plates[0][:3],0,base,'']]; plates=plates[1:]
    parking=lambda n:n.split('|')[0] in('park','nopark','nostop','load','zone')
    for a in mains:
        s=next((s for s in stacks if s[0]@a[4]>.5),None)
        if s is None: s=[a[4],[]]; stacks.append(s)
        s[1].append([a,[]])
    allm=[m for s in stacks for m in s[1]]
    for a in plates:
        q=a[0]; ok=(lambda n:n in('park',)) if q.startswith('wheel') or q in('plate|Motos','plate|Hotel') else (lambda n:n=='load') if q=='loadnote' else (lambda n:n in('nopark','nostop')) if 'otos' in q or 'mesos' in q or '1 ' in q else (lambda n:not parking(n)) if ('Excepte' in q or q=='exbike') and 'bus' not in q and 'càrrega' not in q else parking
        l=[m for m in allm if ok(m[0][0])] or allm; m=min(l,key=lambda m:len(m[1])) 
        if len(m[1])<3 and q not in [b[0] for b in m[1]]: m[1].append(a)
    low={1:2.15,2:2.35,3:3.5,4:2.35,5:2.3,6:2.35}[kind]; rows=[]; top=0
    set_=[]; most=1.75 if kind==4 else 2.3     # a ledge runs above the shops
    for n,ms in stacks:   # only signs that stand back to back share a height; others would cut through each other
        y=max([t for m,t in set_ if m@n>-.85],default=low)
        ms.sort(key=lambda m:-{'NUMBER':0,'noentry':3,'stop':4,'yield':4}.get(m[0][0].split('|')[0],2))
        for m in ms[::-1]:
            for a in m[1][::-1]+[m[0]]:
                if y+a[2]>low+most and rows: continue
                rows.append((y+a[2]/2,n,a)); y+=a[2]+.03
        set_.append((n,y)); top=max(top,y)
    y=2.75
    for a in [a for a in L if a[3]==2]: rows.append((y,a[4],a)); y-=.18; top=2.95
    if kind==5 and top<2.95: top=2.95
    done.append((k,x,z,kind,top,rows)); stat['posts set']+=1; stat['on '+{1:'its own post',2:'a lamp post',3:'a traffic light',4:'a wall',6:'an arm from a wall',5:'a signpost for walkers'}[kind]]+=1
    for _,_,a in rows:
        stat['signs set']+=1
        if a[0].split('|')[0] not in('NUMBER','WALK'): count[a[0]]+=1; size[a[0]]=a[1:3]
# faces in the sheet: all that occur more than a few times; a rarer one falls back to the plain form of its family
KEEP=[f for f,n in count.most_common() if n>=10]; idx={f:i for i,f in enumerate(KEEP)}; plain={'zone':'zone|green|','plate':None,'limit':None,'speed':'speed|30','warn':'warn|!'}
num=lambda t:(re.sub(r'\s*[<>=\-]{2,}\s*',' ',t),heading(t))
for k,x,z,kind,top,rows in done:
    t=W[k]; i,j=map(int,k.split('_')); r=[round((x-i*400)*10),round((z-j*400)*10),kind,round(top*100)]
    for y,n,a in rows:
        f=a[0]
        if f=='NUMBER' or f.startswith('WALK|'):
            if f=='NUMBER':
                q,h=num(a[5]); m=re.match(r"(.*?)\s*(\d+)?\s*/?\s*([\d\-]+)?\s*$",q); s='#'.join(['N',m[1].strip(' .,')[:26],'/'.join(v for v in (m[2],m[3]) if v and v!='-'),h])
            else: s='W#'+a[5]
            P=out[k,'plates']
            if s not in P: P.append(s)
            f=-1-P.index(s)
        else:
            f=idx.get(f,idx.get(plain.get(f.split('|')[0])))
            if f is None: stat['rare faces left out']+=1; continue
        r+=[round(y*100),round(math.atan2(n[0],n[1])*100),f]
    if len(r)>4: out[k,'signs'].append(r)
for k,v in stat.items(): print(f'{v:7} {k}')
print('codes without a face',sum(lost.values()),lost.most_common(25)); print(len(KEEP),'faces;',len([1 for k in out if k[1]=='plates']),'squares with plates of their own, most',max(len(v) for k,v in out.items() if k[1]=='plates'))
os.makedirs(HERE+'/signs',exist_ok=True); json.dump([[f,*size[f]] for f in KEEP],open(HERE+'/signs/faces.json','w'),ensure_ascii=False,indent=0)
if WRITE:
    for k,t in W.items():
        for n in('signs','plates'):
            t.pop(n,None)
            if (k,n) in out: t[n]=out[k,n]
    squares.save()

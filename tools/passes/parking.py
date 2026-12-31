"""Parked cars and motorbikes only where the city has parking. Usage: python tools/passes/parking.py TRAMS.json Barcelona.osm.pbf [--write]
TRAMS.json is the city's list of regulated bays (Open Data BCN, trams-aparcament-superficie, CC BY 4.0); it is fetched through the portal's data API if the file is missing.
A car stays if it stands in one of those bays, up to the number of places the city gives, and OpenStreetMap does not forbid parking on that side of the street.
Loading bays keep a few vans. Motorbikes stand only in motorcycle parking mapped in OpenStreetMap. Works on the finished squares in public/world, and may be run again."""
from repo import ROOT,known
from finished import Squares
from tiles import origin,run,tile_of
import ckan
import collections as C,json,math,os,sys
import numpy as np,osmium
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon
import frame as G
WORLD=os.path.join(ROOT,'public','world',''); FILE,PBF=sys.argv[1:3]; WRITE='--write' in sys.argv
if not os.path.exists(FILE): json.dump(ckan.records('26f6ecdd-b0ac-46c4-84f0-a312640913ca'),open(FILE,'w'))
SURE=known('by_hand',(0,0,0))   # this stretch of Sepúlveda was set by hand after photographs (cities/barcelona/fixes/sepulveda.json)
rnd=lambda *a:(math.sin(sum(v*k for v,k in zip(a,(12.9898,78.233,37.719))))*43758.5453)%1
# the city's bays, each stretch once
bays=[]; seen=set()
for r in json.load(open(FILE)):
    if r['TIPUS_TRAM']=='BUS' or 'interior' in (r['ADREÇA'] or ''): continue      # coaches; places inside a block
    try: a,b=G.loc([(float(r['UTM_IX']),float(r['UTM_IY'])),(float(r['UTM_FX']),float(r['UTM_FY']))]); n=int(float(r['PLACES'] or 0))
    except (TypeError,ValueError): continue
    k=(*np.round((a+b)/4),round(math.dist(a,b)/3))
    if n<1 or k in seen or math.dist(a,b)<3: continue
    seen.add(k); bays.append((LineString([a,b]),n,r['TIPUS_TRAM']))
BT=STRtree([b[0] for b in bays])
# streets with what OpenStreetMap says about parking, and the motorbike parks
DRIVE=set('motorway trunk primary secondary tertiary residential unclassified living_street motorway_link trunk_link primary_link secondary_link tertiary_link service busway'.split()); WALK={'pedestrian','living_street'}
ways=[]; motos=[]
class H(osmium.SimpleHandler):
    def way(s,w):
        t=w.tags; h=t.get('highway'); m=t.get('amenity')=='motorcycle_parking'
        if not m and h not in DRIVE|WALK: return
        try: p=[(n.lon,n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        a=np.array(p); a=G.many(a[:,0],a[:,1])
        if len(a)<2 or abs(a).max()>12000: return
        if m: motos.append((a,int(t.get('capacity')) if (t.get('capacity') or '').isdigit() else 99)); return
        if t.get('tunnel')=='yes' or t.get('area')=='yes': return
        no=[False,False]
        for i,side in enumerate(('left','right')):
            for q in (side,'both'):
                if t.get('parking:'+q)=='no' or t.get('parking:lane:'+q) in('no','no_stopping','no_parking') or t.get(f'parking:{q}:restriction') in('no_stopping','no_parking') or t.get(f'parking:{q}:access')=='no': no[i]=True
        ways.append((LineString(a),h in WALK,no))
H().apply_file(PBF,locations=True); WT=STRtree([w[0] for w in ways])
def forbidden(x,z):
    p=Point(x,z); i=WT.query_nearest(p,max_distance=22,all_matches=False)
    if not len(i): return ''
    g,walk,no=ways[i[0]]
    if walk: return 'on a pedestrian street'
    s=g.project(p); a,b=g.interpolate(max(0,s-.5)),g.interpolate(min(g.length,s+.5)); side=(b.x-a.x)*(z-a.y)-(b.y-a.y)*(x-a.x)>0   # z runs south, so positive is to the right
    return 'where OpenStreetMap forbids it' if no[int(side)] else ''
squares=Squares(WORLD); tiles=squares.tiles; stat=C.Counter(); taken=C.Counter(); kept=[]
for k,t in sorted(tiles.items()):
    i,j=map(int,k.split('_')); out={}
    for kind,l in t.get('park',{}).items():
        stat['before',kind]+=len(l)
        keep=[]
        for c in l:
            x,z=i*400+c[0]/10,j*400+c[1]/10
            if math.dist((x,z),SURE[:2])<SURE[2]: keep.append(c); continue
            if kind=='moto': continue
            p=Point(x,z); near=[(bays[n][0].distance(p),n) for n in BT.query(p.buffer(6.5))]
            near=sorted(q for q in near if q[0]<=6.5 and taken[q[1]]<max(1,round(bays[q[1]][1]*(.3 if bays[q[1]][2]=='DUM' else 1))))
            if not near: stat['gone','outside the bays or above their number']+=1; continue
            why=forbidden(x,z)
            if why: stat['gone',why]+=1; continue
            n=near[0][1]
            if bays[n][2]=='DUM' and kind!='van' and rnd(x,z)<.6: stat['gone','car in a loading bay']+=1; continue
            taken[n]+=1; keep.append(c)
        if keep: out[kind]=keep; stat['after',kind]+=len(keep); kept+=[(i*400+c[0]/10,j*400+c[1]/10) for c in keep]
    t['park']=out
# motorbikes: rows across the long axis of each mapped park, clear of trees, posts and whatever else stands there
stuff=[(float(k.split('_')[0])*400+a[0]/10,float(k.split('_')[1])*400+a[1]/10) for k,t in tiles.items() for l in [t.get('trees',[]),t.get('lamps',[]),*t.get('things',{}).values()] for a in l]+kept; ST=cKDTree(np.array(stuff)); done=[]
LT=[]; HT=[]
for k,t in tiles.items():
    o=origin(k)
    for e in t.get('edges',[]):
        g=LineString(run(e[5],o)) if len(e[5])>3 else None
        if g and g.length>1: LT+=[(g.offset_curve(c) if c else g).buffer(1.1) for v in e[6] for c in ({v/10} if e[2] else {max(v,min(15,e[3]/4))/10,-max(v,min(15,e[3]/4))/10})]
    HT+=[Polygon(run(u[6][0],o)) for u in t.get('units',[]) if len(u[6][0])>5]
LT=STRtree(LT); HT=STRtree(HT)
for a,cap in motos:
    g=Polygon(a) if len(a)>3 and np.allclose(a[0],a[-1]) else LineString(a).buffer(1.05,cap_style=2)
    if not g.is_valid or g.area<3: continue
    c=np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]; u,v=c[1]-c[0],c[2]-c[1]
    if np.hypot(*u)<np.hypot(*v): u,v=v,u
    L,B=np.hypot(*u),np.hypot(*v); u,v=u/L,v/B; m=c.mean(0); n=0
    for row in range(max(1,min(4,int(B//2.6)))):
        off=(row-(max(1,min(4,int(B//2.6)))-1)/2)*2.6
        for s in np.arange(-L/2+.55,L/2-.4,.98):
            p=m+u*s+v*off; x,z=p
            if n>=cap or rnd(x,z)<.22 or not g.buffer(.3).contains(Point(p)): continue
            f=Polygon([p+u*.35+v*.95,p-u*.35+v*.95,p-u*.35-v*.95,p+u*.35-v*.95]); k=tile_of(x,z)
            if k not in tiles or ST.query(p)[0]<1.3 or (done and min(math.dist(p,q) for q in done[-60:])<.8) or len(LT.query(f,predicate='intersects')) or len(HT.query(f,predicate='intersects')): stat['moto','no room']+=1; continue
            i,j=map(int,k.split('_')); tiles[k]['park'].setdefault('moto',[]).append([round((x-i*400)*10),round((z-j*400)*10),round(math.atan2(v[0],v[1])+.12*(rnd(z,x)-.5),2)]); done.append(p); n+=1; stat['after','moto']+=1
for k in sorted(stat,key=str): print(*k,stat[k])
print('bays',len(bays),'motorbike parks',len(motos))
if WRITE:
    squares.save()

"""Adds buildings that the municipal map lacks to the shipped tiles.

python tools/passes/fill_gaps.py Barcelona.osm.pbf footprints.csv.gz...     then restand.py, build_places.py

The outline comes from OpenStreetMap (download.bbbike.org/osm/bbbike/Barcelona). Microsoft's GlobalMLBuildingFootprints (ODbL, the files
of quadkeys 120222232 and 120222233) says from the air that the building stands, and how tall it is on average. Its own outlines are too
rough to build from: rail yards, pitches and bare ground are among them. A building is added when three quarters of it are free in the
game, and either the air pictures show it or the map gives its floors or height. Roadways are kept clear. House numbers start at FIRST.
"""
from finished import Squares
from relief import ground
from tiles import origin
import collections,gzip,json,math,sys
from pathlib import Path
import numpy as np,osmium,shapely,shapely.wkb
from shapely.geometry import LineString,Point,Polygon
from shapely.strtree import STRtree
from shapely.ops import unary_union
import frame
from skyline import refresh
T=400; FIRST=20_000_000; W=Path('public/world')
SKIP={'roof','ruins','construction','collapsed','carport','greenhouse','tent','container','no','bridge','grandstand','storage_tank','proposed'}
city=json.loads((W/'city.json').read_text())
squares=Squares(W); at={k:t for k,t in squares.tiles.items() if t.get('hoods')}   # the empty squares past the edge stay empty
for t in at.values(): t['units']=[u for u in t.get('units',[]) if u[2]<FIRST]
pts=lambda r,o:np.cumsum(np.array(r,float).reshape(-1,2),0)/10+o
U=[]; top=[]
for k,t in at.items():
    for u in t['units']:
        a=pts(u[6][0],origin(k)); U.append(shapely.make_valid(Polygon(a)) if len(a)>2 else Polygon()); top.append((u[0]+u[4])/10)
tree=STRtree(U)
roads=[LineString(pts(e[5],origin(k))).buffer(e[3]/20+.4,cap_style=2) for k,t in at.items() for e in t.get('edges',[]) if len(e[5])>3]; RT=STRtree(roads)
wkb=osmium.geom.WKBFactory(); found=[]
class Read(osmium.SimpleHandler):
    def area(s,a):
        if 'building' not in a.tags: return
        try: g=shapely.wkb.loads(wkb.create_multipolygon(a),hex=True)
        except Exception: return
        g=shapely.make_valid(shapely.transform(g,lambda c:frame.many(c[:,0],c[:,1]))); p=g.centroid
        if g.area>40 and f'{int(p.x//T)}_{int(p.y//T)}' in at: found.append((a.orig_id(),{k.k:k.v for k in a.tags},g))
Read().apply_file(sys.argv[1],locations=True); found.sort(key=lambda r:r[0])
seen=[]; tall=[]
for f in [a for a in sys.argv[2:] if a!='--dry']:
    for l in gzip.open(f,'rt'):
        d=json.loads(l)
        if d['geometry']['type']!='Polygon': continue
        c=np.array(d['geometry']['coordinates'][0],float)
        if 2.08<c[0,0]<2.24 and 41.33<c[0,1]<41.47: seen.append(shapely.make_valid(Polygon(frame.many(c[:,0],c[:,1])))); tall.append(d['properties'].get('height') or 0)
air=STRtree(seen); stat=collections.Counter(); new=[]
def num(s):
    try: return float(str(s).split(';')[0].replace('m','').replace(',','.'))
    except ValueError: return 0
def pieces(g): return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon']
spots=[(1117,-2388,95)]   # the Sagrada Família is modelled by hand
for id,tag,g in found:
    kind=tag['building']
    if kind in SKIP or num(tag.get('layer',0))<0 or tag.get('location')=='underground': stat['left out by kind']+=1; continue
    if any(g.centroid.distance(Point(x,z))<r for x,z,r in spots): continue
    near=unary_union([U[k] for k in tree.query(g,predicate='intersects')])
    if near.intersection(g).area>.25*g.area: continue
    hit=[(seen[k].intersection(g).area,tall[k]) for k in air.query(g,predicate='intersects')]; share=sum(a for a,_ in hit)/g.area; m=max(hit)[1] if hit else 0
    lv,hh=num(tag.get('building:levels',0)),num(tag.get('height',0))
    if share<.4 and not (lv or hh): stat['not confirmed']+=1; continue
    if share>=.4 and m<2.5 and not (lv or hh): stat['too low']+=1; continue
    low=kind in('industrial','warehouse','retail','commercial','garage','shed','service','sports_hall','supermarket','hangar')
    h=hh if 2<hh<120 else lv*3.2+1.2 if lv else m+1 if low else m*1.12+2   # an average over the outline lies under the roof line, by this much where the lidar knows better
    q=g.difference(near.buffer(.05)) if not near.is_empty else g; rd=unary_union([roads[k] for k in RT.query(q,predicate='intersects')])
    if not rd.is_empty:
        if rd.intersection(q).area>.3*q.area: stat['on a roadway']+=1; continue
        q=q.difference(rd)
    for p in pieces(q.buffer(-.4,join_style=2).buffer(.4,join_style=2).simplify(.25)):
        if p.area>40: new.append((id,Polygon(p.exterior,[r for r in p.interiors if Polygon(r).area>12]),h,max(1,round((h-1.2)/3.2)) if not lv else int(lv),tag))
    stat['added']+=1
G,L=ground(W); nz,nx=G.shape
def under(p): i,j=p[:,0]/16-L['x0'],p[:,1]/16-L['z0']; return float(np.median(G[np.clip(np.round(j).astype(int),0,nz-1),np.clip(np.round(i).astype(int),0,nx-1)]))
N=[p for _,p,*_ in new]; NT=STRtree(N); base=[under(np.array(p.exterior.coords)) for p in N]; ids={i:FIRST+n for n,i in enumerate(sorted({r[0] for r in new}))}; touched=set()
B=json.loads((W/'botany.json').read_text()); lamps=json.loads((W/'lights.json').read_text()); gone=collections.Counter()
for n,(id,p,h,fl,tag) in enumerate(new):
    c=p.centroid; key=f'{int(c.x//T)}_{int(c.y//T)}'; t=at.get(key)
    if t is None: stat['no tile']+=1; continue
    o=origin(key); touched.add(key); rings=[]; chain=[]
    for k,r in enumerate([p.exterior,*p.interiors]):
        if r.is_ccw!=(k==0): r=r.reverse() # a wall is drawn from one side only: the house has to lie on its inner side
        q=np.round((np.array(r.coords[:-1])-o)*10).astype(int); q=q[(q!=np.roll(q,1,0)).any(1)]; rings.append([int(v) for v in np.diff(q,axis=0,prepend=0).ravel()])
        if chain: chain.append(9999)
        chain+=[int(v) for v in q[0]]
        for a,b in zip(q,np.roll(q,-1,0)):
            d=(b-a)/10; l=math.hypot(*d); w=np.array([d[1],-d[0]])/max(l,.01); m=(a+b)/20+o; e=m+w*.6
            if p.contains(Point(e)): e=m-w*.6
            s=Point(e); by=[top[j] for j in tree.query(s,predicate='intersects')]+[base[j]+new[j][2] for j in NT.query(s,predicate='intersects') if j!=n]
            lo=max(0,min(h,max(by)-base[n])) if by else 0; far=min((roads[j].distance(s) for j in RT.query(s.buffer(16))),default=99)
            chain+=[int(b[0]-a[0]),int(b[1]-a[1]),round(lo*10),3 if by else 0 if far<16 and k==0 else 1]
    hood=min(((Point(np.array(u[6][0][:2])/10).distance(Point(c.x-o[0],c.y-o[1])),u[5]) for u in t['units']),default=(0,0))[1]
    t['units'].append([round(h*10),fl,ids[id],0,round(base[n]*10),hood,rings,chain])
    shapely.prepare(p); wide=p.buffer(.3); I=lambda x,z:wide.contains(Point(x+o[0],z+o[1]))
    keep=[not I(r[0]/10,r[1]/10) for r in t.get('trees',[])]
    if not all(keep):
        code=B.get(key)
        if code and len(code)==len(keep): B[key]=''.join(ch for ch,k in zip(code,keep) if k)
        gone['trees']+=len(keep)-sum(keep); t['trees']=[r for r,k in zip(t['trees'],keep) if k]
    for name,box in [('lamps',t),*[(k,t.get('things',{})) for k in('bench','table','bins','rack','basket','fount')],*[(k,t.get('park',{})) for k in list(t.get('park',{}))]]:
        if name in box: was=len(box[name]); box[name]=[r for r in box[name] if not I(r[0]/10,r[1]/10)]; gone[name]+=was-len(box[name])
    if key in lamps: was=len(lamps[key]); lamps[key]=[r for r in lamps[key] if not I(r[0],r[1])]; gone['surveyed lamps']+=was-len(lamps[key])
print(dict(stat)); print(len(new),'volumes in',len(touched),'tiles; cleared',{k:v for k,v in gone.items() if v})
if '--dry' not in sys.argv:
    put=lambda p,d:Path(p).write_text(json.dumps(d,separators=(',',':'),ensure_ascii=False))
    squares.save(touched)
    put(W/'botany.json',B); put(W/'lights.json',lamps); refresh(W,touched)
    import cv2,pieces as paper; X0,Z0,X1,Z1=city['rect']; PX=paper.PX; im=paper.read_map(W)   # and on the paper map
    for _,p,*_ in new: cv2.fillPoly(im,[np.round((np.array(p.exterior.coords)-(X0,Z0))/PX*16).astype(np.int32)],(0xa0,0xb9,0xcd),lineType=cv2.LINE_AA,shift=4)
    paper.save_map(W,im)

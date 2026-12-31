"""Takes away the bare ground past the city line, where the municipal map shows nothing, and the traffic on it.
Sports grounds also get the kind of floor their sport is played on.
usage: python tools/world/trim.py squares_dir plan.json division_area.json land_use.json out_dir     writes the squares and a new plan.json"""
from tiles import points
import sys,os,json,glob
import shapely
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
import frame as G
from overture import name,rows,tags
S,PL,DV,LU,OUT=sys.argv[1:6]; T=G.TILE; os.makedirs(OUT,exist_ok=True); plan=json.load(open(PL)); land=Polygon(plan['land']).buffer(0)
city=next(G.geom(r) for r in rows(DV) if name(r)=='Barcelona' and r.get('subtype')=='locality' and r.get('class')=='land')
def code(r,ox,oz):
    o=[];x=z=0
    for a,b in list(r.coords)[:-1]:
        i,j=round((a-ox)*10),round((b-oz)*10)
        if o and i==x and j==z: continue
        o+=[i-x,j-z]; x,z=i,j
    return o
polys=lambda g:[g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
W={os.path.basename(f):json.load(open(f)) for f in glob.glob(S+'/*_*.json')}; past=land.difference(city.buffer(1)); near=past.buffer(20); M=[]; shapely.prepare(near)
for t in W.values():
    for k,t in t.items():
        i,j=map(int,k.split('_'))
        if not near.intersects(box(i*T,j*T,i*T+T,j*T+T)): continue
        for q in t.get('raised',[])+[u[6] for u in t.get('units',[])]:
            r=points(q[0],i*T,j*T)
            if len(r)>3:
                p=Polygon(r).buffer(0)
                if p.intersects(near): M.append(p.intersection(near.envelope))
keep=land.difference(past.difference(unary_union(M).buffer(11).buffer(12).buffer(-12))).buffer(-5).buffer(5).simplify(.3); keep=max(polys(keep),key=lambda p:p.area); shapely.prepare(keep)
PITCH=[]
for r in rows(LU):
    if r.get('class')!='pitch': continue
    k=tags(r); sp=k.get('sport') or ''; su=r.get('surface') or ''; g=G.geom(r).buffer(0)
    PITCH.append((g,'turf' if any(v in sp for v in('soccer','rugby','hockey','american','baseball')) or su=='recreation_grass' else 'padel' if 'padel' in sp else 'sand' if 'boules' in sp or su=='recreation_sand' and sp!='tennis' else 'court' if 'tennis' in sp and 'table' not in sp else 'hard'))
PT=shapely.STRtree([g for g,_ in PITCH])
gone=n=0; tiles=[]
for f,sq in W.items():
    for k,t in sq.items():
        i,j=map(int,k.split('_'))
        t['names']=[n for n in t.get('names',[]) if not n[0].startswith(('Túnel','Túnels'))]   # the street above has the say
        for q in t.get('green',[]):
            if q[0]=='pitch':
                o=Polygon(points(q[1][0],i*T,j*T)).buffer(0); b=max(((PITCH[a][0].intersection(o).area,PITCH[a][1]) for a in PT.query(o)),default=(0,'hard')); q[0]=b[1]
for f,sq in W.items():
    for k in list(sq):
        t=sq[k]; i,j=map(int,k.split('_')); ox,oz=i*T,j*T; b=box(ox,oz,ox+T,oz+T)
        if keep.contains(b): tiles.append([i,j]); continue
        fl=unary_union([Polygon(points(p[0],ox,oz),[points(h,ox,oz) for h in p[1:]]).buffer(0) for p in t['floor']]) if 'floor' in t else b
        g=[p for p in polys(fl.intersection(keep)) if p.area>2]
        if not g and not t.get('pond'): del sq[k]; gone+=1; continue
        tiles.append([i,j]); t['floor']=[[c for c in (code(r,ox,oz) for r in (p.exterior,*p.interiors)) if len(c)>5] for p in g]
        ins=lambda x,z:keep.contains(Point(x/10+ox,z/10+oz)); a=len(t.get('edges',[]))
        def ok(e):
            l=points(e[5],ox,oz); l=LineString(l) if len(l)>1 else None; c=[l.interpolate(d) for d in range(0,int(l.length)+1,6)] if l else []; return sum(keep.contains(p) for p in c)>=.85*len(c)
        t['edges']=[e for e in t.get('edges',[]) if ok(e)]; n+=a-len(t['edges'])
        for q,c in(('trees',0),('lamps',0),('zebra',0),('stop',0),('bars',0),('cycle',0),('marks',1)):
            if t.get(q): t[q]=[v for v in t[q] if not isinstance(v[c],(int,float)) or ins(v[c],v[c+1])]
        for q in('things','park'):
            if t.get(q): t[q]={c:[v for v in l if ins(v[0],v[1])] for c,l in t[q].items()}
    if sq: json.dump(sq,open(f'{OUT}/{f}','w'),ensure_ascii=False,separators=(',',':'))
had={(i,j) for i,j in tiles}; plan['tiles']=sorted(tiles); plan['land']=[[round(v,1) for v in p] for p in keep.exterior.coords]; json.dump(plan,open(OUT+'/plan.json','w'),ensure_ascii=False)
print('km2',round(land.area/1e6,2),'->',round(keep.area/1e6,2),'tiles',len(tiles),'empty',gone,'street pieces dropped',n)

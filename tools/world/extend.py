"""Grows Barcelona past what is built, up to the city line, without rebuilding what is there.

usage: python tools/world/extend.py plan division_area.json plan.json [I_J ...]
  writes the plan of what is new: the whole land of the city, the 400 m tiles with ground still missing and the municipal map's tiles
  they need. Squares named as I_J are planned too, so that they can be built again and compared with the ones in the game.
  It reads public/world as it is, so run it before anything new is written there.

       python tools/world/extend.py heights mtm_dir relief.npz plan.json out.npz [base_dir [land.json]]
       python tools/world/extend.py shore land.json      Overture's land: where it says land, nothing past the map lies under the sea
  a height grid for the whole city that keeps the game's own heights under everything already built, and turns over to fresh
  ones over BLEND metres, from SHELF metres beyond it.

       python tools/world/extend.py merge base_dir new_dir out_dir
  joins freshly built squares to the game's. base_dir holds public/world as it was before the city grew, new_dir the fresh squares.
  A tile the base lacks is taken whole. A tile it has keeps all it holds and only gets what lies past the ground that stood there.
  new_dir may be a later public/world itself, after tools that rewrite every square: running the merge again with the same base
  undoes whatever they changed in the old city."""
from finished import each,square_files
from tiles import points
import overture,relief
from repo import ROOT
import sys,os,json,subprocess,tempfile
import numpy as np,shapely,shapely.prepared
from shapely.geometry import Polygon,box
from shapely.ops import unary_union
import fetch_mtm as M, frame as G
T=G.TILE; BLEND=200; SEA=-4.99; SHELF=130; WORLD=os.path.join(ROOT,'public','world')
def built(world=WORLD):
    """The ground that already stands, and its tiles."""
    ground=[]; tiles=set()
    for key,t in each(world):
        i,j=map(int,key.split('_')); tiles.add((i,j))
        if t.get('floor') is None: ground.append(box(i*T,j*T,i*T+T,j*T+T))
        else: ground+=[Polygon(points(p[0],i*T,j*T)).buffer(0) for p in t['floor'] if len(p[0])>5]
    return unary_union(ground).buffer(2).buffer(-2),tiles
def plan(areas,out,also=()):
    rows=overture.rows(areas)
    city=next(G.geom(r) for r in rows if overture.name(r)=='Barcelona' and r.get('subtype')=='locality' and r.get('class')=='land')
    old,had=built(); missing=city.difference(old); whole=unary_union([old,city])
    land=max(getattr(whole,'geoms',[whole]),key=lambda p:p.area).simplify(.3)
    x0,y0,x1,y1=land.bounds; shapely.prepare(missing)
    tiles={(i,j) for i in range(int(x0//T),int(x1//T)+1) for j in range(int(y0//T),int(y1//T)+1) if missing.intersection(box(i*T,j*T,i*T+T,j*T+T)).area>(400 if (i,j) not in had else 4000)}
    for s in also:
        i,j=map(int,s.split('_')); tiles|={(2*i+a,2*j+b) for a in(0,1) for b in(0,1)}
    mt=M.sheets(tiles)
    hoods=[]
    for r in rows:
        if r.get('subtype') not in('microhood','macrohood','neighborhood') or overture.name(r).startswith(('Pla','Jard')): continue
        g=G.geom(r).simplify(4)
        if g.geom_type not in('Polygon','MultiPolygon') or not g.intersects(land): continue
        p=max(getattr(g,'geoms',[g]),key=lambda q:q.area); hoods.append([overture.name(r),r['subtype'],[[round(v,1) for v in c] for c in p.exterior.coords]])
    json.dump(dict(land=[[round(v,1) for v in p] for p in land.exterior.coords],tiles=sorted(tiles),all=sorted(tiles|had),mtm=sorted(mt),hoods=hoods),open(out,'w'),ensure_ascii=False)
    print('missing km2',round(missing.area/1e6,1),'tiles',len(tiles),'of them new',len(tiles-had),'squares',len({(i//2,j//2) for i,j in tiles}),'map tiles',len(mt))
def code(ring,ox,oz):
    """A ring or line in decimetres: its first point, then steps."""
    o=[];x=z=0
    for a,b in ring:
        i,j=round((a-ox)*10),round((b-oz)*10)
        if o and i==x and j==z: continue
        o+=[i-x,j-z]; x,z=i,j
    return o
def polygons(g): return [g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polygons(q)]
def shape_of(q,ox,oz): return Polygon(points(q[0],ox,oz),[points(h,ox,oz) for h in q[1:] if len(h)>5]).buffer(0)
def code_of(p,ox,oz): return [code(list(r.coords)[:-1],ox,oz) for r in (p.exterior,*p.interiors) if len(r.coords)>3]
def whole(t,i,j):
    """All of a tile's ground."""
    if t.get('floor') is None: return box(i*T,j*T,i*T+T,j*T+T)
    return unary_union([shape_of(p,i*T,j*T) for p in t['floor'] if len(p[0])>5])
def join(a,b,i,j,old):
    """The tile a, with what b has beyond the ground old."""
    ox,oz=i*T,j*T; t=dict(a); inside=shapely.prepared.prep(old)
    out=lambda x,z:not inside.contains(shapely.Point(x,z))
    at=lambda v:out(v[0]/10+ox,v[1]/10+oz)            # a thing that starts with its own x, z
    along=lambda r:len(r)>1 and (lambda l:out(*l[len(l)//2]))(points(r,ox,oz))
    cut=lambda p,done:[q for q in polygons(p.difference(done)) if q.area>.5]
    if a.get('floor') is not None:
        g=unary_union([whole(a,i,j),whole(b,i,j).difference(whole(a,i,j).buffer(.05))]).buffer(.05).buffer(-.05)
        if g.area>box(ox,oz,ox+T,oz+T).area-1: t.pop('floor')
        else: t['floor']=[code_of(p,ox,oz) for p in polygons(g) if p.area>1]
    if a.get('cut'):   # where the Rondas cut the ground, the streets are drawn from this list, not from the floor: the new ground goes on it
        new=whole(b,i,j).difference(whole(a,i,j).buffer(.05))
        street,past=a['cut']; got=unary_union([shape_of(p,ox,oz) for p in street]+[Polygon()])
        # never over the openings for the roads that run below: the square less past, or less street where there is no past
        new=new.difference(box(ox,oz,ox+T,oz+T).difference(unary_union([shape_of(p,ox,oz) for p in past or street]+[Polygon()])))
        add_=[code_of(q,ox,oz) for q in polygons(new.difference(got)) if q.area>1]
        if past: past=[code_of(q,ox,oz) for p in past for q in polygons(shape_of(p,ox,oz).difference(new)) if q.area>1]
        t['cut']=[street+add_,past if t.get('floor') else 0]
    def fresh(have,items):
        """Those of items that are not there yet, each once: joining twice must add nothing."""
        seen={json.dumps(v) for v in have}; o=[]
        for v in items:
            k=json.dumps(v)
            if k not in seen: seen.add(k); o.append(v)
        return o
    def add(key,items):
        items=fresh(t.get(key) or [],items)
        if items: t[key]=list(t.get(key) or [])+items
    def covered(key,ring):
        """The old ground, and what the tile already has there."""
        return unary_union([old,*(shape_of(ring(v),ox,oz) for v in a.get(key,[]))]).buffer(.3)
    # houses, with the neighbourhood each names and the setbacks listed by their number
    there=shapely.STRtree([shape_of(u[6],ox,oz) for u in a.get('units',[])]); hoods=list(a.get('hoods') or []); units=[]; back={}
    for n,u in enumerate(b.get('units',[])):
        p=shape_of(u[6],ox,oz)
        if p.is_empty or not out(*p.representative_point().coords[0]) or sum(there.geometries[k].intersection(p).area for k in there.query(p))>.3*p.area: continue
        u=list(u); h=(b.get('hoods') or [''])[u[5]] if b.get('hoods') else ''
        if h not in hoods: hoods.append(h)
        u[5]=hoods.index(h)
        if str(n) in (b.get('setbacks') or {}): back[str(len(a.get('units',[]))+len(units))]=b['setbacks'][str(n)]
        units.append(u)
    if units: add('units',units); t['hoods']=hoods
    if back: t['setbacks']={**(a.get('setbacks') or {}),**back}
    done=covered('raised',lambda v:v); add('raised',[code_of(q,ox,oz) for r in b.get('raised',[]) for q in cut(shape_of(r,ox,oz),done)])
    done=covered('green',lambda v:v[1]); add('green',[[c,code_of(q,ox,oz)] for c,r in b.get('green',[]) for q in cut(shape_of(r,ox,oz),done)])
    done=covered('pond',lambda v:v[0]); add('pond',[[code_of(q,ox,oz),y] for r,y in b.get('pond',[]) for q in cut(shape_of(r,ox,oz),done)])
    for k in('blocks','stop','bars','cycle','dogs'): add(k,[r for r in b.get(k,[]) if along(r)])
    for k in('marks','walks','posts','seps'): add(k,[r for r in b.get(k,[]) if along(r[1:])])
    add('edges',[e for e in b.get('edges',[]) if along(e[5]) and e not in a.get('edges',[])])
    for k in('trees','lamps','zebra','signs','play'): add(k,[v for v in b.get(k,[]) if at(v)])
    four=lambda f:[f[n:n+4] for n in range(0,len(f)-3,4)]
    f=fresh(four(a.get('flocks') or []),[q for q in four(b.get('flocks') or []) if at(q)])
    if f: t['flocks']=list(a.get('flocks') or [])+[v for q in f for v in q]
    have={n for n,_ in a.get('names',[])}; names={n:list(l) for n,l in a.get('names',[])}
    for n,l in b.get('names',[]):
        new=fresh(names.get(n,[]),[r for r in l if along(r)])
        if new: names.setdefault(n,[]).extend(new)
    if names: t['names']=[[n,l] for n,l in names.items()]
    for k in('things','park'):
        d={c:list(l) for c,l in (a.get(k) or {}).items()}
        for c,l in (b.get(k) or {}).items():
            new=fresh(d.get(c,[]),[v for v in l if at(v)])
            if c=='table':   # two terraces never share a spot
                for v in new:
                    if all((v[0]-q[0])**2+(v[1]-q[1])**2>14**2 for q in d.get(c,[])): d.setdefault(c,[]).append(v)
            elif new: d.setdefault(c,[]).extend(new)
        if d: t[k]=d
    if t.get('units') and units or out(ox+T/2,oz+T/2):
        for p in b.get('plates') or []:
            if p not in (t.get('plates') or []): add('plates',[p])
    return t
def squares(d):
    return {os.path.basename(f):json.load(open(f)) for f in square_files(d)}
def merge(base,new,out):
    old,had=built(base); ground=unary_union([Polygon(p.exterior) for p in polygons(old)]).buffer(3); shapely.prepare(ground)
    A,B=squares(base),squares(new); n=m=0
    for f in sorted(set(A)|set(B)):
        a,b=A.get(f,{}),B.get(f,{}); o={}
        for key in {**a,**b}:
            i,j=map(int,key.split('_'))
            if key not in a: o[key]=b[key]; n+=1
            elif key in b and not ground.contains(box(i*T,j*T,i*T+T,j*T+T)):
                o[key]=join(a[key],b[key],i,j,ground); m+=o[key]!=a[key]
            else: o[key]=a[key]
        if o!=a or out!=base: json.dump(o,open(f'{out}/{f}','w'),separators=(',',':'),ensure_ascii=False)
    # years and uses, where they are listed by tile: a tile whose houses did not change keeps what it had
    units=lambda W:{k:[u[2] for u in t.get('units',[])] for d in W.values() for k,t in d.items()}
    was,now=units(A),units(squares(out))
    for name in('ages.json','uses.json'):
        p,q=f'{base}/{name}',f'{out}/{name}'
        if not(os.path.exists(p) and os.path.exists(q)): continue
        x,y=json.load(open(p)),json.load(open(q)); end='\n' if open(q).read().endswith('\n') else ''
        for k in set(x)|set(y):
            if k in was and was[k]==now.get(k):
                if k in x: y[k]=x[k]
                else: y.pop(k,None)
        open(q,'w').write(json.dumps(y,separators=(',',':'))+end)
    print('tiles added',n,'grown',m)
def heights(mtm,relief_npz,planned,out,base=WORLD,*coast):
    p=json.load(open(planned))
    with tempfile.TemporaryDirectory() as tmp:
        json.dump(dict(p,tiles=p['all']),open(tmp+'/plan.json','w'))
        subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'heights.py'),mtm,relief_npz,tmp+'/plan.json',tmp+'/h.npz',*coast],check=True)
        z=np.load(tmp+'/h.npz'); h,x0,z0=z['h'].copy(),int(z['x0']),int(z['z0'])
    old,file=relief.ground(base); ox,oz=file['x0'],file['z0']; ground,_=built(base); step=16
    X,Z=np.meshgrid((np.arange(old.shape[1])+ox)*step,(np.arange(old.shape[0])+oz)*step)
    far=shapely.distance(shapely.points(X.ravel(),Z.ravel()),ground).reshape(X.shape); w=np.clip(1-(far-SHELF)/BLEND,0,1)   # beaches and quays lie just past the built ground: they keep their heights too
    a,b=ox-x0,oz-z0; assert a>=0 and b>=0 and a+old.shape[1]<=h.shape[1] and b+old.shape[0]<=h.shape[0],'the new grid must cover the old one'
    part=h[b:b+old.shape[0],a:a+old.shape[1]]
    # the ground under and beside a built Ronda stays as well, even where it runs through land that is not built yet
    ways=[shapely.LineString(np.array(points(e[5],*[int(v)*T for v in k.split('_')]))) for d in squares(base).values() for k,t in d.items() for e in t.get('edges',[]) if len(e)>8 and e[8] and len(e[5])>3]
    w[(old<=SEA)&(far>0)&(part>SEA)]=0   # past its edge the old grid said sea (-5) where it had no data: there the new land stands as measured
    if ways: w=np.maximum(w,np.clip(1-(shapely.distance(shapely.points(X.ravel(),Z.ravel()),unary_union(ways)).reshape(X.shape)-30)/60,0,1)*(old>SEA))
    # land that is far from every square of the plan is none of its business: it keeps what it had
    squares_=unary_union([box(i*T,j*T,i*T+T,j*T+T) for i,j in p['tiles']]); shapely.prepare(squares_)
    w=np.maximum(w,np.clip(shapely.distance(shapely.points(X.ravel(),Z.ravel()),squares_).reshape(X.shape)/BLEND,0,1))
    part[:]=np.round(old*w+part*(1-w),2)
    np.savez_compressed(out,h=h,x0=x0,z0=z0); print('grid',h.shape,'kept',int((w==1).sum()),'blended',int(((w>0)&(w<1)).sum()))
def shore(coast,base=WORLD):
    """The far country in city.json lifted out of the water where Overture's land says it is land: by height alone the low coast was taken for sea."""
    from scipy.ndimage import distance_transform_edt
    c=json.load(open(base+'/city.json')); b=c['beyond']; n,m,s=b['n'],b['m'],b['s']; h=relief.grid(b['d'],n,m)
    X,Z=np.meshgrid(b['x0']+np.arange(n)*s,b['z0']+np.arange(m)*s); dry=np.zeros(X.shape,bool)
    for r in overture.rows(coast):
        if r.get('subtype')=='land' and r['geometry']['type']!='Point': dry|=shapely.contains_xy(G.geom(r).buffer(-30),X,Z)
    least=np.clip(distance_transform_edt(dry)*s/50,1,5).round(); low=dry&(h<least); h[low]=least[low]
    b['d']=relief.steps(h,b['d']); json.dump(c,open(base+'/city.json','w'),ensure_ascii=False,separators=(',',':')); print('far country lifted out of the sea',int(low.sum()),'of',low.size)
if __name__=='__main__':
    if sys.argv[1]=='plan': plan(sys.argv[2],sys.argv[3],sys.argv[4:])
    elif sys.argv[1]=='heights': heights(*sys.argv[2:8])
    elif sys.argv[1]=='shore': shore(sys.argv[2])
    elif sys.argv[1]=='merge': merge(*sys.argv[2:5])
    else: sys.exit(__doc__)

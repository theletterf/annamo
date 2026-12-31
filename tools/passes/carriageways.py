"""Gives streets back the roadway that the pavement had swallowed. Usage: python tools/passes/carriageways.py KERBS_DIR Barcelona.osm.pbf [--write]
Where the kerb lines of the municipal map have a gap, tools/world/build_world.py takes a crossing and the pavements round it for one surface and raises it all.
KERBS_DIR keeps the kerb lines of the map (Mapa Topogràfic Municipal, CC BY 4.0), fetched here if missing. OpenStreetMap (ODbL) tells which streets are for walkers, run level with the pavement or lie in a tunnel: those stay.
Along a street the roadway reaches to the kerbs on either side, or as far as its mapped lanes if there is none; at a crossing it is what one can reach from the lanes without stepping over a kerb.
Trees, lamps, islands and houses keep their ground. Works on the finished squares, may be run again; run tools/passes/signs.py afterwards."""
from repo import ROOT
from finished import Squares
from tiles import origin,outlines,pack,poly,polygons,run,steps,tile_of
import collections as C,concurrent.futures as F,glob,json,multiprocessing,os,re,sys,time
import numpy as np,osmium,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point,Polygon,box
from shapely.ops import unary_union
import frame as G
T0=time.time(); say=lambda *a:print(f'{time.time()-T0:4.0f} s',*a,flush=True)
def share(f,l):   # the work over all processor cores, in order
    with multiprocessing.get_context('fork').Pool() as p: return p.map(f,l,chunksize=max(1,len(l)//200))
KERBS,PBF=sys.argv[1:3]; WRITE='--write' in sys.argv; WORLD=os.path.join(ROOT,'public','world','')
squares=Squares(WORLD); W=squares.tiles
snap=lambda g:shapely.set_precision(shapely.make_valid(g),.01)   # a common grid, so that near-touching edges cannot break the cutting
# kerb lines
os.makedirs(KERBS,exist_ok=True); need=set()
for k in W:
    for u in(0,200,400):
        for v in(0,200,400): a=G.utm(*(origin(k)+(u,v))); need.add((int(a[0]//400),int(a[1]//400)))
need={t for t in need if not os.path.exists(f'{KERBS}/{t[0]}_{t[1]}.json')}
if need:
    import fetch_mtm as M
    def one(t):
        x,y=t[0]*400,t[1]*400; s=M.ask('WMSVIALITAT','Linies_comunicacions',x,y)
        json.dump([[(round(x+a/M.PX,2),round(y+400-b/M.PX,2)) for a,b in r] for d in re.findall(r'<path id="[^"]*" d="([^"]*)"',s) for r in M.path(d)],open(f'{KERBS}/{t[0]}_{t[1]}.json','w'))
    with F.ThreadPoolExecutor(3) as ex: list(ex.map(one,need))
KERB=[LineString(G.loc(l)) for f in glob.glob(KERBS+'/*.json') for l in json.load(open(f)) if len(l)>1]; KERB=[l for l in KERB if l.length>.4]
seg=np.array([(*a,*b) for l in KERB for a,b in zip(l.coords,l.coords[1:]) if a!=b]); SEG=shapely.linestrings(seg.reshape(-1,2,2)); SD=seg[:,2:]-seg[:,:2]; SD/=np.hypot(*SD.T)[:,None]; ST=STRtree(SEG)
# the game's own ground
RA=[]; HOUSE=[]; GREEN=[]; STAND=[]; E=[]
for k,t in W.items():
    o=origin(k); RA+=outlines(t['raised'],o); HOUSE+=outlines((u[6] for u in t.get('units',[])),o); GREEN+=outlines((g[1] for g in t.get('green',[])),o)
    STAND+=[np.array(a[:2])/10+o for l in(t.get('trees',[]),t.get('lamps',[]),*(t.get('things',{}).get(n,[]) for n in('signal','metro','bus','fount'))) for a in l]
    E+=[(LineString(run(e[5],o)),e[3]/10,e[4],k,e[2],n) for n,e in enumerate(t.get('edges',[])) if not(len(e)>8 and e[8])]
RT,HT,GT,TT,ET=(STRtree(x) for x in(RA,HOUSE,GREEN,[Point(p) for p in STAND],[e[0] for e in E]))
# what OpenStreetMap knows of the street
WAY=[]
class H(osmium.SimpleHandler):
    def way(s,w):
        t=w.tags; h=t.get('highway')
        if h is None or h in('footway','steps','path','corridor','construction','proposed','platform','cycleway','track','elevator') or t.get('area')=='yes': return
        try: a=np.array([(n.lon,n.lat) for n in w.nodes])
        except osmium.InvalidLocationError: return
        p=G.many(a[:,0],a[:,1])
        if len(p)>1 and abs(p).max()<12000: WAY.append((LineString(p),h,{k:t[k] for k in('tunnel','covered','lanes','width','surface','oneway','access','service','name') if k in t}))
H().apply_file(PBF,locations=True); OT=STRtree([w[0] for w in WAY])
def mapped(parts):   # the way that runs along these pieces, by the vote of points on them
    vote=C.Counter()
    for g in parts:
        for v in np.arange(min(2,g.length/2),g.length,max(4,g.length/25)):
            p=g.interpolate(v); d=np.subtract(g.interpolate(min(g.length,v+1.5)).coords[0],g.interpolate(max(0,v-1.5)).coords[0]); d=d/(np.hypot(*d) or 1); best=(8,None)
            for i in OT.query(p.buffer(8)):
                w=WAY[i][0]; q=w.distance(p)
                if q>=best[0]: continue
                s=w.project(p); u=np.subtract(w.interpolate(min(w.length,s+1.5)).coords[0],w.interpolate(max(0,s-1.5)).coords[0]); u=u/(np.hypot(*u) or 1)
                if abs(u@d)>.8: best=(q,i)
            vote[best[1]]+=1
    n=sum(vote.values()); vote.pop(None,None)
    if not vote or sum(vote.values())<.4*n: return None
    kind=C.Counter()
    for i,c in vote.items(): kind[WAY[i][1]]+=c
    k=kind.most_common(1)[0][0]; return WAY[max((i for i in vote if WAY[i][1]==k),key=vote.get)]
stat=C.Counter(); long=C.Counter(); todo=[]; lawn=set()   # lawn: grass that the plan lays over a street
def under(e):
    g=e[0]; i=RT.query(g,predicate='intersects'); l=[int(j) for j in GT.query(g,predicate='intersects') if g.intersection(GREEN[j]).length>4]
    if not len(i) and not l: return None
    over=g.intersection(unary_union([RA[j] for j in i]+[GREEN[j] for j in l]).buffer(-.5))
    parts=[p for p in shapely.get_parts(over) if p.geom_type=='LineString' and p.length>3] 
    return (parts,l,mapped(parts)) if parts else None
for (g,w,name,k,ow,num),r in zip(E,share(under,E)):
    if r is None: continue
    parts,l,m=r; h=m[1] if m else None; t=m[2] if m else {}; L=sum(p.length for p in parts)
    why='no such street in OpenStreetMap' if not m else 'for walkers or level with the pavement' if h in('pedestrian','living_street') else 'in a tunnel or under a roof' if t.get('tunnel','no')!='no' or t.get('covered','no')!='no' else 'a private or service lane' if h=='service' and (L>.5*g.length or t.get('access') in('private','no')) else 'paved in stone, level' if t.get('surface') in('paving_stones','sett','cobblestone','unhewn_cobblestone') and L>.6*g.length else ''
    if why: stat['left: '+why]+=1; long['left: '+why]+=L; continue
    try: lanes=float(t['lanes'])
    except (KeyError,ValueError): lanes=0
    stat['streets to open']+=1; long['streets to open']+=L; lawn|=set(l); todo.append((g,max(3.2,w if w!=6 or not lanes else lanes*3.1),parts,lanes,ow,k,num))
def reach(p,n,most):   # how far the roadway goes from p towards n: to a kerb that runs along, if there is one
    ray=LineString([p,p+n*most]); d=None
    for i in ST.query(ray,predicate='intersects'):
        if abs(SD[i]@n)>.7: continue
        q=shapely.intersection(SEG[i],ray); r=shapely.distance(q,Point(p))
        if r>1.1 and (d is None or r<d): d=r
    return d
def smooth(v): v=np.array(v,float); return np.array([np.median(v[max(0,i-3):i+4]) for i in range(len(v))])
def across(g,most):   # where the map draws a crossing over this street: two lines a zebra's width apart
    at=[]
    for i in ST.query(g,predicate='intersects'):
        q=shapely.intersection(g,SEG[i])
        if q.geom_type!='Point': continue
        v=g.project(q); d=np.subtract(g.interpolate(min(g.length,v+1)).coords[0],g.interpolate(max(0,v-1)).coords[0]); d=d/(np.hypot(*d) or 1)
        if abs(d@SD[i])<.45: at.append((v,d,SD[i]))
    at.sort(key=lambda a:a[0]); out=[]; i=0
    while i+1<len(at):
        a,b=at[i],at[i+1]; gap=b[0]-a[0]
        if gap<.6: at.pop(i+1); continue
        if 2.4<gap<7.5 and abs(a[2]@b[2])>.9: out.append(((a[0]+b[0])/2,gap,a[1],a[2])); i+=2
        else: i+=1
    return out
def corridor(job):
    g,w,parts,lanes,ow,*_=job; carve=[]; far=0; A=[]; B=[]
    for part in parts:
        a,b=sorted((g.project(Point(part.coords[0])),g.project(Point(part.coords[-1])))); a=max(0,a-2); b=min(g.length,b+2); n=max(2,int(b-a)+1); s=np.linspace(a,b,n); P=np.array([g.interpolate(v).coords[0] for v in s]); D=np.gradient(P,axis=0); D/=np.maximum(np.hypot(*D.T),1e-6)[:,None]; N=np.c_[-D[:,1],D[:,0]]; side=[]
        for sg in(1,-1):
            v=[reach(p,q*sg,w/2+6.5) for p,q in zip(P,N)]; v=[x if x is not None else np.nan for x in v]; known=np.isfinite(v); far+=int((~known).sum())
            v=np.where(known,v,w/2); side.append(np.clip(smooth(v),1.5,None))
        A+=list(side[0]); B+=list(side[1])
        ring=np.r_[P+N*side[0][:,None],(P-N*side[1][:,None])[::-1]]; q=Polygon(ring); carve.append(q if q.is_valid else q.buffer(0))
    # lanes over the measured width, as many as OpenStreetMap counts if that fits
    hi,lo=float(np.median(A)),-float(np.median(B)); W_=hi-lo; n=int(lanes) if lanes and 2.6<=W_/lanes<=5.6 else max(1,min(5,int((W_+.25)//2.9))); lw=W_/n; cen=[lo+lw*(i+.5) for i in range(n)]
    if not ow: cen=[c for c in cen if c>.4] or [min(2,W_/4)]
    dash=[]
    if g.length>20:
        for i in range(1,n):
            c=lo+lw*i
            for part in parts:
                if part.length>8:
                    q=part.offset_curve(c); dash+=[(1 if not ow and abs(c)<lw/2 else 0,l) for l in shapely.get_parts(q) if l.geom_type=='LineString' and l.length>6]
    return carve,far,(round(W_*10),[round(c*10) for c in cen]) if sum(p.length for p in parts)>.5*g.length else None,dash,[(*g.interpolate(v).coords[0],gap,d,e,lo,hi) for v,gap,d,e in across(g,w)]
say(len(todo),'streets to open'); r=r1=share(corridor,todo); carve=[q for c in r for q in c[0]]; far=sum(c[1] for c in r); say('corridors')
# crossings: from the lanes to whatever kerb stands around them
ends=C.defaultdict(int)
for g,*_ in E: 
    for c in(g.coords[0],g.coords[-1]): ends[tuple(np.round(c,0))]+=1
nodes=[c for g,*_ in todo for c in(g.coords[0],g.coords[-1]) if ends[tuple(np.round(c,0))]>2]; nodes=[p for p in unary_union([Point(c).buffer(11) for c in nodes]).geoms] if nodes else []; rooms=[]
# the map leaves gaps in its kerbs, at the end of a promenade for instance: where no lane passes through one, close it
tips=C.Counter(tuple(np.round(c,1)) for l in KERB for c in(l.coords[0],l.coords[-1])); tips=[Point(p) for p,n in tips.items() if n==1 and len(ST.query(Point(p).buffer(.25),predicate='intersects'))<2]
about=STRtree(nodes) if nodes else None; tips=[p for p in tips if nodes and len(about.query(p.buffer(30),predicate='intersects'))]; near=STRtree(tips); GAP=[]
for i,p in enumerate(tips):
    for j in near.query(p.buffer(16),predicate='intersects'):
        if j<=i: continue
        l=LineString([p,tips[j]]); small=[GREEN[q] for q in GT.query(l.buffer(8),predicate='intersects') if GREEN[q].area<60]; q=unary_union([l,*small]).convex_hull if small else l
        for q in(q,l):
            if not len(ET.query(q.buffer(.6),predicate='intersects')): GAP.append(q); break
PT=STRtree(GAP); say(len(GAP),'gaps in kerbs closed')
def crossing(z):
    around=z.buffer(17); near=[E[i][0].intersection(around) for i in ET.query(around)]; near=[l for l in near if not l.is_empty]
    if not near: return None
    core=unary_union(near); zone=core.buffer(13).intersection(around); hs=[HOUSE[i].buffer(1.6) for i in HT.query(zone)]; ks=[SEG[i] for i in ST.query(zone)]; gs=[GREEN[i].boundary for i in GT.query(zone)]+[GAP[i] for i in PT.query(zone)]
    free=zone.difference(unary_union([x.buffer(.08) for x in ks+gs]+hs)) if ks or hs or gs else zone; soft=free.buffer(-1.25); keep=[p for p in polygons(soft) if p.intersects(core)]
    if not keep: return None
    room=unary_union(keep).buffer(1.35).intersection(zone); wall=unary_union([HOUSE[i].buffer(1.75) for i in HT.query(zone)]) if hs else Polygon(); leak=room.boundary.intersection(wall).length if hs else 0
    if leak>9: return 'crossings whose kerbs leave it open'      # it ran over the pavement to the houses: keep to the lanes
    return room
for r in share(crossing,nodes):
    if r is None: continue
    if isinstance(r,str): stat[r]+=1
    else: stat['crossings between their kerbs']+=1; rooms.append(r)
say('crossings')
# join with the roadway there is, round the corners, and leave what stands its ground
LT=STRtree([GREEN[i] for i in sorted(lawn)]); LA=[GREEN[i] for i in sorted(lawn)]
lane=[l.offset_curve(c/10) for (g,*_),r in zip(todo,r1) if r[2] for l in[g] for c in r[2][1]]; NT=STRtree(lane)   # what stands in the middle of a lane was put there by mistake
odd=[not len(NT.query(Point(p).buffer(1.15),predicate='intersects')) for p in STAND]
def join(k):   # square by square, with a margin so that the seams match
    sq=box(*origin(k),*(origin(k)+400)); p=snap(unary_union([PARTS[i].intersection(sq.buffer(14)) for i in PQ.query(sq.buffer(14))]))
    if p.is_empty: return []
    around=snap(p.buffer(12)); pav=snap(unary_union([snap(RA[i].intersection(around)) for i in RT.query(around)]+[snap(LA[i].intersection(around)) for i in LT.query(around)])); road=snap(around.difference(pav)); q=snap(unary_union([snap(unary_union([road,p]).buffer(1.6).buffer(-1.6)),p])); q=snap(q.buffer(-1).buffer(1)).intersection(around)
    zone=box(*q.bounds).buffer(3) if not q.is_empty else q; stay=[HOUSE[i].buffer(1.5,quad_segs=2) for i in HT.query(q,predicate='dwithin',distance=1.5)]+[GREEN[i].intersection(zone).buffer(.25,quad_segs=2) for i in GT.query(q,predicate='intersects') if i not in lawn]+[Point(STAND[i]).buffer(.75) for i in TT.query(q) if odd[i]]
    q=snap(q.difference(snap(unary_union(stay)))) if stay else snap(q); q=q.intersection(pav); q=snap(q.buffer(-.2).buffer(.2))
    # scraps of pavement left on the wrong side of a kerb
    ks=[SEG[i] for i in ST.query(around)]; near=q.buffer(12,quad_segs=2); rest=snap(pav.difference(q)).intersection(near); line=shapely.buffer(shapely.multilinestrings(ks),.06,quad_segs=1) if ks else Polygon(); wide=shapely.buffer(shapely.multilinestrings(ks),.2,quad_segs=1) if ks else Polygon(); side=q.buffer(.1,quad_segs=1); shapely.prepare(side); shapely.prepare(wide); rim=unary_union([around.boundary,near.boundary]).buffer(.2,quad_segs=1); shapely.prepare(rim); more=[]
    if ks:
        for a in polygons(rest.difference(line)):
            if a.area>220 or a.area<.5 or rim.intersects(a) or not side.intersects(a): continue
            if any(odd[i] for i in TT.query(a,predicate='intersects')) or len(HT.query(a.buffer(1),predicate='intersects')) or any(i not in lawn for i in GT.query(a,predicate='intersects')): continue
            z=box(*a.buffer(1).bounds); open_=a.boundary.intersection(side.intersection(z)).difference(wide.intersection(z)).length
            if open_>.35*a.length: more.append(a.buffer(.09))
    q=unary_union([q,*more]) if more else q; return [a for a in polygons(q.intersection(sq)) if a.area>2]
PARTS=[*carve,*rooms]; PQ=STRtree(PARTS); out=[a for l in share(join,list(W)) for a in l]; say('joined')
print('opened',round(sum(p.area for p in out)),'m2;',far,'metres of side without a kerb')
for k,v in stat.most_common(): print(f'{v:6} {k}'+(f' ({long[k]/1000:.1f} km)' if k in long else ''))
XT=STRtree(out); jobs=[k for k in W if len(XT.query(box(*origin(k),*(origin(k)+400))))]; FREE=lambda c,a,o:not c.contains(Point(np.array(a[:2])/10+o))
def square(k):   # the pavement, grass and furniture of one square after the cut
    t=W[k]; o=origin(k); c=unary_union([out[j] for j in XT.query(box(*o,*(o+400)))]).simplify(.08); new={'raised':[],'green':[],'things':{}}; n=0; shapely.prepare(c)
    def trim(r):
        p=poly(r,o)
        if p.is_empty or not p.intersects(c): return [r]
        return [v for q in polygons(p.difference(c)) if q.area>.8 and (v:=pack(q,o))]
    for r in t['raised']: a=trim(r); n+=a!=[r]; new['raised']+=a
    for kind,r in t.get('green',[]): new['green']+=[[kind,v] for v in trim(r)]
    for l in('table','rack','bench','basket'):
        if l in t.get('things',{}): new['things'][l]=[a for a in t['things'][l] if FREE(c,a,o)]
    for l in('trees','lamps'): new[l]=[a for a in t.get(l,[]) if FREE(c,a,o)]
    return n,new
changed=0; lost=C.Counter(); dirty=set()
for k,(n,new) in zip(jobs,share(square,jobs)):
    t=W[k]; changed+=n; dirty.add(k)
    for l,v in new['things'].items(): lost[l]+=len(t['things'][l])-len(v); t['things'][l]=v
    for l in('trees','lamps'): lost[l]+=len(t.get(l,[]))-len(new[l])
    for l in('raised','green','trees','lamps'):
        if l in t: t[l]=new[l]
say('squares cut')
# lanes, lane lines and zebra crossings of the reopened streets
add=C.Counter()
GROUND=STRtree(LEFT:=[p for k,t in W.items() for p in outlines(t['raised'],origin(k))]); onpave=lambda g:len(GROUND.query(g,predicate='intersects'))>0
old=[l.interpolate(.5,normalized=True) for k,t in W.items() for b in t.get('bars',[]) if (l:=LineString(run(b,origin(k)))).length>0]; OB=STRtree(old); ROOMS=unary_union(rooms) if rooms else Polygon(); shapely.prepare(ROOMS)
OM=STRtree(oldmark:=[LineString(run(m[1:],origin(k))) for k,t in W.items() for m in t.get('marks',[]) if len(m)>4]); ZEB=[]; fresh=[]
for r in r1:
    for x,z,gap,d,e,lo,hi in r[4]:
        c=np.array([x,z]); e=e if e@np.array([-d[1],d[0]])>0 else -e; row=[]
        for v in np.arange(lo+.55,hi-.3,1.0):
            q=c+e*v; l=LineString([q-d*gap*.42,q+d*gap*.42]); m=Point(q)
            if len(OB.query(m.buffer(1.4),predicate='intersects')) or any(abs(m.x-u)<.9 and abs(m.y-w)<.9 for u,w in fresh) or onpave(l): continue
            row.append((q,l))
        if len(row)<3: continue
        a,b=row[0][0],row[-1][0]; k=tile_of(*c)
        if k not in W: continue
        o=origin(k); t=W[k]; dirty.add(k); fresh+=[tuple(q) for q,_ in row]; ZEB.append(LineString([a,b]).buffer(gap/2+1.2) if len(row)>1 else Point(a).buffer(gap)); add['zebra crossings']+=1
        t.setdefault('bars',[]).extend(steps(l.coords,o) for _,l in row); t.setdefault('zebra',[]).append([*(int(v) for v in np.round((a-o)*10)),*(int(v) for v in np.round((b-o)*10)),round(gap*10)])
no=unary_union([ROOMS,*ZEB])
for job,r in zip(todo,r1):
    g,w,parts,lanes,ow,k,num=job; e=W[k]['edges'][num]
    if r[2] and (e[3],e[6])!=(r[2][0],r[2][1]): e[3],e[6]=r[2]; dirty.add(k); add['streets with measured lanes']+=1
    for solid,l in r[3]:
        for l in shapely.get_parts(l.simplify(.1).difference(no)):
            if l.length<6 or onpave(l.buffer(.3)): continue
            if sum(oldmark[i].intersection(l.buffer(1.3)).length for i in OM.query(l.buffer(1.3)))>.3*l.length: continue
            m=l.interpolate(.5,normalized=True); k2=tile_of(m.x,m.y)
            if k2 in W: W[k2].setdefault('marks',[]).append([solid]+steps(l.coords,origin(k2))); dirty.add(k2); add['lane lines']+=1
if WRITE:
    squares.save(dirty)
    import cv2,pieces; X0,Z0=json.load(open(WORLD+'city.json'))['rect'][:2]; im=pieces.read_map(WORLD.rstrip('/'))   # the big map shows the same streets
    px=lambda c:np.round((np.array(c.coords)-(X0,Z0))/pieces.PX*16).astype(np.int32)
    for q in out: cv2.fillPoly(im,[px(r) for r in(q.exterior,*q.interiors)],(241,248,251),lineType=cv2.LINE_8,shift=4)
    pieces.save_map(WORLD.rstrip('/'),im,72)
say(changed,'pavements cut in',len(dirty),'tiles; off the roadway:',dict(lost),'; painted:',dict(add))
json.dump([[list(map(list,p.exterior.coords))] for p in out],open(os.path.join(KERBS,'..','carved.json'),'w'))

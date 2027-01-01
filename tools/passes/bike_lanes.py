"""Keeps cars out of the bike lanes. Usage: python tools/passes/bike_lanes.py WORK [--write]
tools/world/build_world.py spreads the lanes of a street from kerb to kerb and knows only the bike lanes that OpenStreetMap draws as ways of their own. The city's
inventory of bike lane separators (Open Data BCN, infraestructures-inventari-separa-carrils-bici, CC BY 4.0; WORK as for tools/passes/street_posts.py) shows the others:
a line of them runs along the street, and between it and the nearer kerb lies the bike lane. Where a car lane comes too close to such a line, or to a drawn
bike lane, the lanes of that street are laid again over what is left of the roadway, fewer if they no longer fit, and the lane lines with them. A bike lane that
only its separators tell of is added to `cycle`, so that it is painted and ridden on. Works on the finished squares and may be run again. Then run
tools/passes/street_posts.py WORK --write, tools/passes/clear_lanes.py --write and tools/passes/build_lamps.py."""
from repo import ROOT
from finished import Squares
from tiles import ground_edges,origin,outlines,own_side,run,steps,way
import collections as C,json,os,sys
import numpy as np,shapely
from shapely import STRtree
from shapely.geometry import LineString,Point,box
from shapely.ops import substring,unary_union
import frame as G
WORK=sys.argv[1]; WRITE='--write' in sys.argv; WORLD=os.path.join(ROOT,'public','world','')
CAR=1.25      # from the middle of a car to a separator
BIKE=2.0      # from the middle of a car to the middle of a drawn bike lane, whose lines lie .95 m either way
NARROW,LANE=2.5,2.75
SURE=(-48,55,90)   # Carrer de Sepúlveda, set by hand after photographs
squares=Squares(WORLD); W=squares.tiles
RAW=[q for q in json.load(open(os.path.join(WORK,'infraestructures-inventari-separa-carrils-bici.json'))) if (q.get('data_baixa') or '9999')[:4]=='9999' and q['x_etrs89']]
SEP=np.unique(np.round(G.loc([(float(q['x_etrs89']),float(q['y_etrs89'])) for q in RAW]),1),axis=0); SP=shapely.points(SEP); ST=STRtree(SP)
PAVE=[]; CYC=[]; TAKEN=[]
for k,t in W.items():
    o=origin(k); PAVE+=outlines(t.get('raised',[]),o); CYC+=[LineString(run(c,o)) for c in t.get('cycle',[]) if len(c)>3]
    TAKEN+=[Point(np.array(r[:2])/10+o) for l in (*t.get('park',{}).values(),*(t.get('things',{}).get(n,[]) for n in('bins','rack','dock'))) for r in l]
PT,CT,KT=STRtree(PAVE),STRtree(CYC),STRtree(TAKEN)
def local(g,xy):
    """Points as metres along the line and to its right, and the way it runs there."""
    p=shapely.points(xy); s=shapely.line_locate_point(g,p); at=lambda v:shapely.get_coordinates(shapely.line_interpolate_point(g,np.clip(v,0,g.length)))
    d=at(s+.5)-at(s-.5); d/=np.maximum(np.hypot(*d.T),1e-6)[:,None]; o=xy-at(s); return s,o[:,1]*d[:,0]-o[:,0]*d[:,1],d
def kerb(p,n,most=14):
    ray=LineString([p+n*.1,p+n*most]); return min([Point(p).distance(shapely.intersection(ray,PAVE[i])) for i in PT.query(ray,predicate='intersects')],default=most)
def by_separators(g,i):
    """Bike lanes that the separators numbered i tell of, those near a street g."""
    s,o,d=local(g,SEP[i]); j=np.argsort(o)
    for c in np.split(j,np.flatnonzero(np.diff(o[j])>.7)+1):
        if len(c)<5 or len(np.unique(s[c]//6))*6<.25*g.length: continue
        m=float(np.median(o[c])); some=c[::max(1,len(c)//9)]; l,r=(float(np.median([kerb(SEP[i[a]],np.array([-d[a][1],d[a][0]])*sg) for a in some])) for sg in(-1,1))
        drawn=drawn_side(g,i[c],m); sg=drawn or (-1 if l<r else 1); deep=l if sg<0 else r
        if not drawn and not 1.4<deep<6: stat['lines of separators without a kerb near']+=1; continue
        deep=min(deep,2.4) if deep>4.2 or drawn else deep       # a wide one has a row of parked cars behind it
        yield min(m,m+sg*deep),max(m,m+sg*deep),m+sg*max(1.1,deep/2),float(s[c].min()),float(s[c].max()),bool(drawn),False
def drawn_side(g,line,m):
    """On which side of a line of separators, m to the right of the street, the map draws a bike lane: 1 right, -1 left, 0 if it draws none."""
    near=CT.query(shapely.MultiPoint(SEP[line]),predicate='dwithin',distance=2.6)
    if not len(near): return 0
    q=shapely.union_all([CYC[a] for a in near]); v=np.array([shapely.shortest_line(b,q).coords[1] for b in SP[line]]); far=np.hypot(*(v-SEP[line]).T)
    return 0 if np.mean(far<2.6)<=.5 else 1 if np.median(local(g,v[far<2.6])[1])>m else -1
def as_drawn(g,w):
    """Bike lanes that the map draws along the street."""
    mid=substring(g,min(8,g.length/3),max(g.length-8,g.length*2/3))
    for i in CT.query(mid,predicate='dwithin',distance=w/2+1.5):
        c=CYC[i]; v=np.array([c.interpolate(a).coords[0] for a in np.arange(0,c.length+.1,3)]); s,o,_=local(g,v); on=(s>.5)&(s<g.length-.5)&(abs(o)<w/2+1.5)
        if on.sum()*3<.25*g.length or on.sum()<5 or np.ptp(np.percentile(o[on],[10,90]))>1.6: continue
        m=float(np.median(o[on])); yield m-.75,m+.75,m,float(s[on].min()),float(s[on].max()),True,True
def strips(g,w):
    """Bike lanes along this street as (from, to, middle, first metre, last metre, drawn already), by their offset to the right."""
    i=ST.query(g,predicate='dwithin',distance=w/2+2)
    return [*(by_separators(g,i) if len(i)>=5 else ()),*as_drawn(g,w)]
near=lambda v,t: v>t[0]-CAR and v<t[1]+CAR
def free(lo,hi,ST_,NARROW=NARROW):
    """What the strips leave of the roadway from lo to hi. A strip near an edge takes all up to that edge."""
    gaps=[(lo,hi)]
    for a,b,*_ in ST_:
        new=[]
        for l,h in gaps:
            if b<=l or a>=h: new.append((l,h)); continue
            if a-l>=NARROW: new.append((l,a-.1))
            if h-b>=NARROW: new.append((b+.1,h))
        gaps=new
    return gaps
def lay(gaps,most):
    out=[]; lines=[]
    for l,h in sorted(gaps,key=lambda g:g[0]-g[1]):
        n=min(most-len(out),max(1,int((h-l+.25)//LANE)))
        if n<1: break
        w=(h-l)/n; out+=[l+w*(i+.5) for i in range(n)]; lines+=[l+w*i for i in range(1,n)]
    return sorted(out),sorted(lines)
stat=C.Counter(); km=C.Counter(); MARK=[]
for k,t in W.items(): MARK+=[(k,m,LineString(run(m[1:],origin(k)))) for m in t.get('marks',[]) if len(m)>4]
MT=STRtree([m[2] for m in MARK]); drop=set(); fresh=C.defaultdict(list); paint=[]; dirty=set(); tight=[]
def roadway(e,own,every,w):
    """From where to where the lanes of a street reach."""
    if len(every)>1: lw=float(np.median(np.diff(every))) if e[2] or len(own)>1 else 2*own[0]; lw=max(NARROW,min(5.5,lw))
    else: lw=w if w<5.25 else max(3,w-2.15 if abs(every[0])>.5 else w-4.3)
    return every[0]-lw/2,every[-1]+lw/2
def new_lanes(e,gaps):
    """The lanes of a street in the gaps, the lines between them and how far its middle moves; or None if there is no room for both ways."""
    if e[2]: return *lay(gaps,len(e[6])),0
    if len(gaps)==1: l,h=gaps[0]; shift=(l+h)/2; side=(0,(h-l)/2)
    else: shift=0; side=(max(gaps[-1][0],-gaps[0][1],0),min(gaps[-1][1],-gaps[0][0]))
    if side[1]-side[0]<2.3: return None
    lan,lines=lay([side],len(e[6])); return lan,[-v for v in lines]+([0] if len(gaps)==1 else [])+lines,0 if abs(shift)<.1 else shift
def take_lines(g,w,every):
    """Marks the lines between the old lanes to go. Returns how far they went, by square: {key: [[from, to]]}."""
    old=[(u+v)/2 for u,v in zip(every,every[1:])]; reach=C.defaultdict(list)
    for i in MT.query(g,predicate='dwithin',distance=w/2+.5):
        l=MARK[i][2]
        if i in drop or l.length<3: continue
        s,o,_=local(g,shapely.get_coordinates(l))
        if np.ptp(o)>.8 or np.ptp(s)<.6*l.length or not any(abs(np.median(o)-v)<.45 for v in old): continue
        drop.add(i); reach[MARK[i][0]].append((float(s.min()),float(s.max()))); dirty.add(MARK[i][0])
    return {sq:joined(sorted(r)) for sq,r in reach.items()}
def joined(R):
    """Stretches in order, those that meet made one."""
    one=[list(R[0])]
    for a,b in R[1:]:
        if a<=one[-1][1]+1: one[-1][1]=max(b,one[-1][1])
        else: one.append([a,b])
    return one
def paint_lines(g,e,lines,shift,reach):
    for sq,one in reach.items():
        for l,v in((substring(g,a,b).offset_curve(v+shift),v) for a,b in one for v in lines):
            if l.geom_type=='LineString' and l.length>4: fresh[sq].append([1 if not e[2] and v==0 else 0]+steps(l.simplify(.05).coords,origin(sq)))
def lay_again(k,e,g,S):
    """Lays the lanes of a street again beside its bike lanes S, if one of them comes too close."""
    w=e[3]/10; off=[v/10 for v in e[6]]; own=off if e[2] else own_side(off,w); every=own if e[2] else own+[-v for v in own]
    if not any(near(v,q) for v in every for q in S): return
    stat['streets with a lane too close']+=1; km['before']+=g.length*sum(any(near(v,q) for q in S) for v in every); every=sorted(every)
    # the measured edge of the lanes is a guess: where it leaves nothing, try the whole roadway
    gaps=free(*roadway(e,own,every,w),S) or free(-w/2,w/2,S) or free(-w/2-.3,w/2+.3,S,2.1); laid=new_lanes(e,gaps) if gaps else None
    if not laid: stat['too narrow for both ways' if gaps else 'too narrow']+=1; km['too narrow']+=g.length; tight.append((e[4],k,round(g.length),w,off,[tuple(round(v,1) for v in q[:3]) for q in S])); return
    lan,lines,shift=laid
    km['after']+=g.length*sum(any(near(v+shift,q) for q in S) for v in (lan if e[2] else lan+[-v for v in lan]))
    km['lanes less']+=g.length*(len(off)-len(lan)); stat['streets laid again']+=1; stat['with fewer lanes']+=len(lan)<len(off)
    paint_lines(g,e,lines,shift,take_lines(g,w,every))
    if shift:
        q=g.offset_curve(shift,join_style=2)
        if q.geom_type!='LineString' or q.length<=.7*g.length: stat['middle line could not move']+=1; return
        e[5]=steps(q.simplify(.05).coords,origin(k)); stat['middle line moved']+=1
    if len(e)>7 and e[7] is not None and e[7]>=0: stat['with a bus lane']+=1; e[7]=len(lan)-1 if e[7]==len(off)-1 else min(e[7],len(lan)-1)
    e[6]=[round(v*10) for v in lan]; dirty.add(k)
for k,t in W.items():
    for e in ground_edges(t):
        P=way(e,origin(k))
        if len(P)<2: continue
        g=LineString(P)
        if g.length<20 or g.distance(Point(SURE[:2]))<SURE[2] and 'Sep' in e[4]: continue
        S=strips(g,e[3]/10); paint+=[(g,q) for q in S if not q[5]]; lay_again(k,e,g,S)
# ---- the bike lanes that only separators show
def by_tile(line):
    """The pieces of a line longer than 4 m, tile by tile."""
    x0,z0,x1,z1=line.bounds
    for i in range(int(x0//400),int(x1//400)+1):
        for j in range(int(z0//400),int(z1//400)+1):
            if (sq:=f'{i}_{j}') in W: yield from ((sq,v) for v in shapely.get_parts(line.intersection(box(i*400,j*400,i*400+400,j*400+400))) if v.length>4)
for g,(a,b,m,s0,s1,*_) in paint:
    s0,s1=max(3,s0-3),min(g.length-3,s1+3)
    if s1-s0<12: continue
    l=substring(g,s0,s1).offset_curve(m)
    if l.geom_type!='LineString' or l.is_empty: continue
    ground=[PAVE[i].buffer(.8) for i in PT.query(l,predicate='dwithin',distance=.8)]+[TAKEN[i].buffer(2.6) for i in KT.query(l,predicate='dwithin',distance=1.9)]+[c.buffer(1.9) for i in CT.query(l,predicate='dwithin',distance=1.9) for c in[CYC[i]]]
    for q in shapely.get_parts(l.difference(unary_union(ground)) if ground else l):
        for sq,v in by_tile(q) if q.length>=10 else (): W[sq].setdefault('cycle',[]).append(steps(v.simplify(.08).coords,origin(sq))); dirty.add(sq); km['bike lane added']+=v.length; CYC.append(v)
for i in drop: MARK[i][1].append(None)
for sq in dirty: t=W[sq]; t['marks']=[m for m in t.get('marks',[]) if m[-1] is not None]+fresh[sq]
for q in stat.items(): print(f'{q[1]:6} {q[0]}')
for q in km.items(): print(f'{q[1]/1000:6.1f} km {q[0]}')
print(len(drop),'lane lines gone,',sum(map(len,fresh.values())),'new')
json.dump(tight,open(os.path.join(WORK,'tight.json'),'w'),ensure_ascii=False)
if WRITE:
    squares.save(dirty)

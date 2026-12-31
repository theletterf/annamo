"""The bridges, viaducts, underpasses and tunnels of a city whose own map knows how high its streets lie on each level. Takes the place of ways.py and levels.py.
usage: CITY=<city> RONDAS_WORK=dir python ways_map.py overture_dir map_dir      then heights, ribbons, shapes and squares.py
       CITY=<city> RONDAS_WORK=dir python ways_map.py back                      puts the finished squares into the city's map
Which streets they are says Overture Maps (ODbL); cities/<city>/tools/levels.py reads the heights from the map in map_dir. All that lies on the ground stays a street of the survey,
expressways too. The squares have to be those of a fresh build, without roads of their own."""
from paths import *
import glob,json,shutil,sys,numpy as np,shapely
import frame as G, registry_survey as RS
from overture import name,rows
from repo import own,world
from finished import each,square_files
CARS=('motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street'); BIG=('motorway','trunk')
LEAST=14                # metres: a shorter bridge or tunnel stays a bend of the ground
HIGH,DEEP=2.4,2.6       # so far above what lies below, or below what lies above, a street needs a surface of its own
CLEAR=6.2               # a bridge the map does not know yet leaves this much room
STEP=8

def cut_up(k,step=STEP):
    """A line's corners, no more than `step` metres apart: x, z, height, and which way it leads."""
    d=np.diff(k[:,:2],axis=0); l=np.hypot(*d.T); out=[]
    for a,b,u,n in zip(k,k[1:],d,l):
        if n<.05: continue
        m=max(1,int(np.ceil(n/step))); out+=[(*(a+(b-a)*t/m),*(u/n)) for t in range(m+1)]
    return np.array(out).reshape(-1,5)

class Known:
    """The city's heights, by level."""
    def __init__(self,lines,decks):
        self.tree={}; self.at={}
        for side in(-1,0,1):
            got=[cut_up(k) for level,k in lines if np.sign(level)==side]; self.at[side]=np.concatenate(got) if got else np.zeros((0,5)); self.tree[side]=shapely.STRtree(shapely.points(self.at[side][:,:2]))
        self.decks=decks; self.deck_tree=shapely.STRtree(shapely.points(decks[:,:2]))
    def lined(self,line,side,reach):
        """The heights of the map's own lines on a level that lead the same way as a street. Where two lie side by side, or one over the other, the nearest counts."""
        best={}
        for i in self.tree[side].query(line.buffer(reach,cap_style='flat'),predicate='intersects') if line.length>.1 else []:
            x,z,h,u,w=self.at[side][i]; p=shapely.Point(x,z); s=line.project(p); a,b=(line.interpolate(max(0,min(line.length,s+t))) for t in(-1,1)); l=np.hypot(b.x-a.x,b.y-a.y) or 1
            if abs((b.x-a.x)*u+(b.y-a.y)*w)/l>.9:
                k,d=int(s//STEP),line.distance(p)
                if k not in best or d<best[k][0]: best[k]=(d,(x,z,h))
        return [q for _,q in best.values()]
    def along(self,line,side,reach):
        """The heights on a bridge or in a tunnel. The map may have the road on a bridge as the ground, and what leads below it as a tunnel; failing that too, a bridge has the corners of its deck."""
        got=self.lined(line,side,reach) or (self.lined(line,0,reach) if side>0 else [])
        if not got and side>0:
            got=[tuple(self.decks[i]) for i in self.deck_tree.query(line.buffer(reach,cap_style='flat'),predicate='intersects')]
            if got: m=np.median([h for *_,h in got]); got=[q for q in got if abs(q[2]-m)<6]
        return got

def room(w,space,trees):
    """How wide the roadway of a bridge or tunnel is, by what the map leaves on both sides of its middle: None if it does not say."""
    line=w['g']; side=w['side']; L=line.length; found=[]
    for s in np.linspace(.15,.85,5)*L:
        p=line.interpolate(s); a,b=line.interpolate(max(0,s-1)),line.interpolate(min(L,s+1)); l=np.hypot(b.x-a.x,b.y-a.y) or 1; n=np.array([-(b.y-a.y),b.x-a.x])/l; m=np.array([p.x,p.y])
        for i in trees[side].query(p,predicate='within')[:1]:
            q=space[side][i].boundary; half=[q.distance(p) if (c:=q.intersection(shapely.LineString([m,m+n*k*20]))).is_empty else c.distance(p) for k in(-1,1)]; found.append(2*min(half))
    return float(np.median(found)) if found else None

def lanes(out,space):
    """Gives every bridge and tunnel its lanes, the same from end to end, and also the street that leads onto it."""
    trees={k:shapely.STRtree(v) for k,v in space.items()}; at={}; alike=lambda a,b:a['one']==b['one'] and a['link']==b['link'] and (a['kind']==b['kind'] or a['name'] and a['name']==b['name'])
    for k,w in enumerate(out):
        for n in(w['n'][0],w['n'][-1]): at.setdefault(n,[]).append(k)
    def on(k,w): return [j for n in(w['n'][0],w['n'][-1]) for j in at[n] if j!=k and alike(w,out[j])]
    for k,w in enumerate(out):
        if not w['side'] or 'lanes' in w: continue
        group=[k]; seen={k}
        for i in group:
            for j in on(i,out[i]):
                if out[j]['side'] and j not in seen: seen.add(j); group.append(j)
        got=sorted((v,out[i]['g'].length) for i in group if (v:=room(out[i],space,trees)) is not None); big=w['kind'] in(*BIG,'primary') and not w['link']
        if got: far=np.cumsum([l for _,l in got]); wide=got[int(np.searchsorted(far,far[-1]/2))][0]; n=int((wide-(1.6 if w['kind'] in BIG else .2))/(3.4 if w['kind'] in BIG else 3.2))
        else: n=0
        n=int(np.clip(n,2 if big or not w['one'] else 1,2 if w['link'] else 3)) if w['one'] else 4 if n>=4 else 2
        for i in group: out[i]['lanes']=n
    todo=[(k,0) for k,w in enumerate(out) if w['side']]
    for k,far in todo:
        for j in on(k,out[k]):
            if 'lanes' not in out[j] and far<130: out[j]['lanes']=out[k]['lanes']; todo.append((j,far+out[j]['g'].length))

def beside(folder): return [folder+n for n in('heights.json','city.json','ages.json','botany.json') if n!='botany.json' or os.path.exists(folder+n)]   # what goes with the squares

def snapshot():
    """The city's squares as they are, in BEFORE."""
    here=world(); [shutil.rmtree(d,ignore_errors=True) for d in(BEFORE,AFTER,WORK+'mtm')]; [os.makedirs(d) for d in(BEFORE,AFTER,WORK+'mtm')]
    had=[k for k,t in each(here) if t.get('road')]
    if had: raise SystemExit(f'{len(had)} squares have roads of their own already, such as {had[:4]}: this step needs those of a fresh build')
    for f in [*square_files(here),*beside(f'{here}/')]: shutil.copy(f,BEFORE)
    return {tuple(map(int,k.split('_'))) for k,_ in each(here)}

def pieces(ov,area,ground):
    """Every street for cars as its pieces between two crossings, each with what Overture says of it. `ground`: where bridges are part of the ground."""
    shapely.prepare(area); edge=shapely.boundary(ground); out=[]
    for r in rows(ov,'segment'):
        if r.get('subtype')!='road' or r.get('class') not in CARS: continue
        g=G.geom(r)
        if g.length<.5 or not g.intersects(area): continue
        L=g.length; up,tu=RS.spans(r,'is_bridge'),RS.spans(r,'is_tunnel'); joints=[k['at'] for k in r.get('connectors') or []]; ids={round(k['at']*L,1):k['connector_id'] for k in r.get('connectors') or []}
        banks=[g.project(p)/L for p in shapely.points(shapely.get_coordinates(g.intersection(edge)))] if up and g.intersects(edge) else []
        level=[(q.get('value') or 0,*(q.get('between') or (0,1))) for q in r.get('level_rules') or []]; fast=[(q['max_speed']['value'],*(q.get('between') or (0,1))) for q in r.get('speed_limits') or [] if q.get('max_speed')]
        c=np.array(g.coords); s=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; at=lambda spans,m,other=0: next((v for v,a,b in spans if a<=m<=b),other)
        cuts=sorted({0,1,*(round(v,6) for v in[*joints,*banks,*(q for span in(up,tu) for b in span for q in b)])})
        for a,b in zip(cuts,cuts[1:]):
            if (b-a)*L<.3: continue
            m=(a+b)/2; q=[a*L,*(v for v in s if a*L+.05<v<b*L-.05),b*L]; line=shapely.LineString([[np.interp(v,s,c[:,k]) for k in(0,1)] for v in q])
            on=any(u<=m<=v for u,v in up) and not ground.contains(line.interpolate(.5,normalized=True)); under=not on and any(u<=m<=v for u,v in tu)
            out.append(dict(n=[ids.get(round(v,1),f'{r["id"]}@{v:.1f}') for v in q],g=line,side=1 if on else -1 if under else 0,layer=at(level,m,1 if on else -1 if under else 0),kind=r['class'],link=r.get('subclass')=='link',name=name(r),one=RS.heading(r),speed=at(fast,m)))
    return out

def standing(out,known,spots):
    """Which bridges stand above what is below, and which tunnels lie under what is above. The rest are streets on the ground. Those that hang together are one."""
    T=shapely.STRtree(shapely.points(spots[:,:2])); lines=shapely.STRtree([w['g'] for w in out]); at={}
    for k,w in enumerate(out):
        if w['side']:
            for n in(w['n'][0],w['n'][-1]): at.setdefault((n,w['side']),[]).append(k)
    seen=set(); kept=0; lost=0
    for k,w in enumerate(out):
        if not w['side'] or k in seen: continue
        group=[]; todo=[k]; seen.add(k)
        while todo:
            i=todo.pop(); group.append(i)
            for n in(out[i]['n'][0],out[i]['n'][-1]):
                for j in at[n,w['side']]:
                    if j not in seen: seen.add(j); todo.append(j)
        apart=0; found=False; length=sum(out[i]['g'].length for i in group)
        for i in group:
            v=out[i]; v['high']=known.along(v['g'],v['side'],6)
            for x,z,h in v['high']:
                q=spots[T.query(shapely.Point(x,z),predicate='dwithin',distance=14),2]
                if len(q): found=True; apart=max(apart,h-np.percentile(q,15) if w['side']>0 else np.percentile(q,85)-h)
            if not v['high'] and w['side']>0:   # a bridge newer than the map: over whatever it crosses there has to be room
                for j in lines.query(v['g'],predicate='crosses'):
                    if out[j]['layer']<v['layer'] and not set(out[j]['n'])&set(v['n']):
                        p=v['g'].intersection(out[j]['g']).representative_point(); v.setdefault('over',[]).append([p.x,p.y,CLEAR])
        enough=apart>(HIGH if w['side']>0 else DEEP) if found else any(out[i].get('over') for i in group) or w['side']<0 and length>60
        if length<LEAST or not enough:
            lost+=1
            for i in group: out[i].update(side=0,layer=0); out[i].pop('over',0); out[i].pop('high',0)
        else: kept+=1
    print('bridges and tunnels with a surface of their own',kept,'| left on the ground',lost)

def main(ov,source):
    tiles=snapshot(); CLOSE=170; area=shapely.union_all([shapely.box(i*400-CLOSE,j*400-CLOSE,i*400+400+CLOSE,j*400+400+CLOSE) for i,j in tiles])
    book=own(G.CITY,'levels'); a,b,c,d=area.bounds; k=np.array([G.utm(x,z) for x in(a,c) for z in(b,d)]); map_=book.levels(source,(*k.min(0),*k.max(0)))
    out=pieces(ov,area,book.on_the_ground()); known=Known(map_['lines'],map_['decks']); standing(out,known,map_['spots'])
    lanes(out,map_['space']); ways=[]
    for i,w in enumerate(out):
        kind=w['kind'] if w['side'] or w['kind'] not in BIG else 'primary'   # an avenue on the ground is no expressway, however fast
        t=dict(highway=kind+('_link' if w['link'] and kind not in('residential','unclassified','living_street') else ''),name=w['name'],oneway='yes' if w['one'] else 'no',layer=str(w['layer'] if w['side'] else 0))
        if w.get('lanes'): t['lanes']=str(w['lanes'])
        if w['speed']: t['maxspeed']=str(w['speed'])
        if w['side']>0: t['bridge']='yes'
        if w['side']<0: t['tunnel']='yes'
        ways.append(dict(id=i+1,n=w['n'],p=np.round(shapely.get_coordinates(w['g']),2).tolist(),t=t,**(dict(own=True) if w['side'] else {}),**(dict(over=True) if w['side']>0 else {}),**{k:w[k] for k in('high',) if w.get(k)},**(dict(room=w['over']) if w.get('over') else {})))
    near=shapely.union_all([w['g'].buffer(260) for w in out if w['side']]); shapely.prepare(near); spots=map_['spots']; spots=spots[shapely.contains_xy(near,spots[:,0],spots[:,1])]
    street=known.at[0]; street=street[shapely.contains_xy(near,street[:,0],street[:,1])]
    if os.path.exists(WORK+'flat.json'): os.remove(WORK+'flat.json')
    json.dump(dict(spots=np.round(spots,2).tolist(),street=np.round(street,3).tolist()),open(WORK+'known.json','w')); json.dump(ways,open(WORK+'ways.json','w'),ensure_ascii=False)
    print(len(tiles),'tiles',len(ways),'pieces of street',len(spots),'heights of the ground',len(street),'of streets')

def back():
    here=world()
    for f in [*square_files(AFTER),*beside(AFTER)]: shutil.copy(f,here)
    tiles=dict(each(here)); print('tiles with roads of their own',sum('road' in t for t in tiles.values()))
    if hasattr(book:=own(G.CITY,'levels'),'settled'): book.settled(tiles)   # what the city drew by hand in the place of such roads

if __name__=='__main__': back() if sys.argv[1]=='back' else main(*sys.argv[1:])

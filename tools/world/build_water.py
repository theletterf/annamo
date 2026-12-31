"""Which ponds of the map are fountains and which swimming pools, and the fountains' jets: water.json beside the city's squares.

CITY=<city> python tools/world/build_water.py DATA...

Every city can take them from OpenStreetMap (ODbL) through Overture: DATA is a folder with water.json and infrastructure.json of
tools/fetch/fetch_overture.py. Jets are an estimate from the shape of the basin (tools/lib/spouts.py). Fountains that are drawn by hand get none here:
those of cities/<city>/basins.json and at `drawn_water` in its known.json. water.json holds for each square the kind of every pond in the order of
its file (0 pond, 1 fountain, 2 swimming pool) and its jets. Run it again after every rebuild of the squares.
A city with a list of its own fountains has a function read(DATA) in cities/<city>/tools/water.py, DATA being the list of arguments, which returns
(rows of Overture's water.json, [(name, x, z, still)]). This script then does the rest, with the sea and shore.png (tools/lib/coast.py);
--write cuts out of the squares the lawns that lie across a pond.
"""
import collections as C,glob,json,math,os,re,sys
from pathlib import Path
import numpy as np,shapely
from shapely.geometry import Point,Polygon
from shapely.ops import unary_union
from repo import ROOT,known,own,world
import frame as G
from spouts import spouts
from coast import cut_lawns,harbor,org,poly,shore

def from_map(data):
    WORLD=os.path.join(world(),''); T=G.TILE
    org=lambda k:np.array([int(v)*T for v in k.split('_')],float)
    run=lambda r,o:np.cumsum(np.array(r,float).reshape(-1,2),0)/10+o
    rows=lambda n:json.load(open(os.path.join(data,n+'.json')))['rows']
    name=lambda r:(r.get('names') or {}).get('primary') or ''
    ponds=[]
    for f in sorted(glob.glob(WORLD+'*_*.json')):
        if not re.fullmatch(r'-?\d+_-?\d+\.json',os.path.basename(f)): continue
        for k,t in json.load(open(f)).items():
            for i,(p,y) in enumerate(t.get('pond',[])): ponds.append((k,i,shapely.make_valid(Polygon(run(p[0],org(k)),[run(r,org(k)) for r in p[1:] if len(r)>5]))))
    tree=shapely.STRtree([g for _,_,g in ponds]); kind=C.Counter(); jets=C.defaultdict(list)
    for r in rows('water'):
        if r.get('class')!='swimming_pool' or 'Polygon' not in r['geometry']['type']: continue
        g=shapely.make_valid(G.geom(r))
        for j in tree.query(g):
            if ponds[j][2].intersection(g).area>.4*ponds[j][2].area: kind[ponds[j][:2]]=2
    basins=os.path.join(ROOT,'cities',G.CITY,'basins.json')
    drawn=[shapely.Point(x,z).buffer(r*.6) for l in (json.load(open(basins)).values() if os.path.exists(basins) else ()) for x,z,r,*_ in l]
    drawn+=[shapely.Point(p).buffer(3) for p in known('drawn_water')]
    drawn=shapely.unary_union(drawn)
    def jet(x,z,h,dx=0,dz=0,tone=0):
        k=f'{math.floor(x/T)}_{math.floor(z/T)}'; o=org(k); jets[k].append([round((x-o[0])*10),round((z-o[1])*10),round(h*10),round(dx*10),round(dz*10),tone])
    done=[]; many=0
    for r in sorted((r for r in rows('infrastructure') if r.get('class')=='fountain'),key=lambda r:r['geometry']['type']=='Point'):   # outlines before points
        g=G.geom(r); hit=[j for j in tree.query(g,predicate='dwithin',distance=1.5) if g.geom_type=='Point' or ponds[j][2].intersection(g).area>.3*min(ponds[j][2].area,g.area)]
        if not hit: continue
        for j in hit: kind[ponds[j][:2]]=1
        # a basin cut by the edge of a square is one again
        whole=shapely.union_all([ponds[j][2].buffer(.06) for j in hit])
        if whole.intersects(drawn) or any(whole.intersects(d) for d in done) or whole.area>1500: continue
        done.append(whole); many+=1; spouts(jet,whole,name(r),2.6)
    out={}
    for k,i,_ in ponds: out.setdefault(k,{'k':[]})['k'].append(kind[k,i])
    for k,l in jets.items(): out.setdefault(k,{'k':[]})['j']=l
    json.dump(out,open(WORLD+'water.json','w'),separators=(',',':'))
    print(many,'fountains play,',sum(map(len,jets.values())),'jets;',sum(v==2 for v in kind.values()),'swimming pools')

def from_list(rows,fountains):
    """For a city with a list of its own fountains, and the sea. `rows` are those of Overture's water.json, for the pools and the sea;
    `fountains` rows of (name, x, z, still: whether it has no jets). A fountain without a basin on the map gets a bowl."""
    folder=Path(world()); T=G.TILE
    tiles={}
    for f in folder.glob('*_*.json'):
        if re.fullmatch(r'-?\d+_-?\d+',f.stem): tiles.update(json.loads(f.read_text()))
    ponds=[(k,i,poly(p,org(k)),y/10) for k,t in tiles.items() for i,(p,y) in enumerate(t.get('pond',[]))]
    pools=[G.geom(r) for r in rows if r.get('class')=='swimming_pool' and 'Polygon' in r['geometry']['type']]
    tree=shapely.STRtree(pools); kind={}
    for k,i,g,y in ponds: kind[k,i]=2 if any(pools[j].intersection(g).area>.4*g.area for j in tree.query(g)) else 0
    harbor(rows,ponds,kind)
    if '--write' in sys.argv: cut_lawns(folder,tiles,ponds,kind)

    # a basin cut by the edge of a tile is one again
    whole=[(g,[(k,i)]) for k,i,g,y in ponds if kind[k,i]!=3]
    def join():
        t=shapely.STRtree([g for g,_ in whole]); seen=set()
        for a,(g,ids) in enumerate(whole):
            if a in seen: continue
            todo=[a]; mine=[]
            while todo:
                b=todo.pop()
                if b in seen: continue
                seen.add(b); mine.append(b); todo+=[c for c in t.query(whole[b][0].buffer(.12)) if c not in seen and whole[c][0].distance(whole[b][0])<.1]
            yield unary_union([whole[b][0].buffer(.06) for b in mine]),[i for b in mine for i in whole[b][1]]
    basins=list(join()); index=shapely.STRtree([g for g,_ in basins]); jets={}; bowls={}; taken=set(); lost=[]
    key=lambda x,z:f'{math.floor(x/T)}_{math.floor(z/T)}'
    def jet(x,z,h,dx=0,dz=0,tone=0):
        """Rises h metres over the water and comes down (dx, dz) further on. tone 1 is the Magic Fountain, which changes."""
        k=key(x,z); o=org(k); jets.setdefault(k,[]).append([round((x-o[0])*10),round((z-o[1])*10),round(h*10),round(dx*10),round(dz*10),tone])
    raised=[(k,poly(p,org(k))) for k,t in tiles.items() for p in t.get('raised',[])]; paved=shapely.STRtree([g for _,g in raised])
    green=shapely.STRtree(gg:=[poly(p,org(k)) for k,t in tiles.items() for _,p in t.get('green',[])])
    houses=shapely.STRtree(hh:=[poly(u[6],org(k)) for k,t in tiles.items() for u in t.get('units',[])])
    things=shapely.STRtree(tt:=[Point(r[0]/10+org(k)[0],r[1]/10+org(k)[1]) for k,t in tiles.items() for l in(t.get('trees',[]),t.get('lamps',[]),*t.get('things',{}).values()) for r in l])
    for name,x,z,dry in fountains:
        p=Point(x,z); near=sorted((basins[i][0].distance(p),i) for i in index.query(p.buffer(6))); near=[n for n in near if n[0]<6]
        if near:
            i=near[0][1]
            if i in taken: continue
            taken.add(i); g,ids=basins[i]
            for q in ids: kind[q]=0 if dry else 1
            if not dry: spouts(jet,g,name)
            continue
        # No basin on the map. A bowl goes where there is open pavement or lawn for it.
        if dry or key(x,z) not in tiles: lost.append(name); continue
        for r in(2.2,1.5,1.):
            ring=p.buffer(r+.5); on=any(raised[i][1].contains(ring) for i in paved.query(ring)) or any(gg[i].contains(ring) for i in green.query(ring))
            if on and not any(hh[i].intersects(ring) for i in houses.query(ring)) and not any(tt[i].within(ring) for i in things.query(ring)): break
        else: lost.append(name); continue
        k=key(x,z); o=org(k); bowls.setdefault(k,[]).append([round((x-o[0])*10),round((z-o[1])*10),round(r*10)]); jet(x,z,.7+.5*r)
        if r>1.4:
            for i in range(6): t=i/6*2*math.pi; jet(x+math.cos(t)*r*.72,z+math.sin(t)*r*.72,.5,-math.cos(t)*r*.42,-math.sin(t)*r*.42)
    out={}
    for k in sorted(tiles):
        n=len(tiles[k].get('pond',[])); e={}
        if n: e['k']=[kind[k,i] for i in range(n)]
        if k in jets: e['j']=jets[k]
        if k in bowls: e['b']=bowls[k]
        if e: out[k]=e
    print(len(fountains),'fountains in the list,',len(taken),'in a basin,',sum(map(len,bowls.values())),'bowls,',len(lost),'left out,',sum(map(len,jets.values())),'jets; pools',sum(v==2 for v in kind.values()))
    out['shore']=shore(folder,tiles,rows,ponds,kind)
    (folder/'water.json').write_text(json.dumps(out,separators=(',',':')))
    print('left out:',lost)

def main(*data):
    found=own(G.CITY,'water')
    if found: return from_list(*found.read(list(data)))
    if not data: sys.exit(__doc__)
    from_map(data[0])
if __name__=='__main__': main(*sys.argv[1:])

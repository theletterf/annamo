"""The walls of Ostia Antica, wall by wall, into the squares they stand in.

CITY=roma python cities/roma/tools/ruins.py Ostia_excavated.shp overture/building.json [--write]

The plan is Katherine A. Crawford's "Ostia Antica Digitized" (2023, CC BY 4.0, doi.org/10.5281/zenodo.7880869): the outline of every wall that
has been dug out, as lines. OpenStreetMap, through Overture Maps (ODbL), has those of the south and east that it lacks. The plan lies some 70 m off
in the coordinates it names, so it is moved until its lines meet those of OpenStreetMap; half of them then do within 0.3 m.

Each square gets `ruins`: [height in decimetres, outline, holes...] for every wall. Neither source says how high they stand. Most are given up to
2.6 m, the ones in HIGH what they have by eye. Where the city's own map has a house that is full of these walls it is no house: it goes, and the walls
in it stand as high as it did. No tree, lamp or car is left inside a wall. Squares that have their walls stay as they are."""
import json,struct,sys
import numpy as np,shapely
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import Polygon,box
from shapely.ops import polygonize,unary_union
import frame
from finished import Squares
from repo import world
from tiles import origin,run

AREA=box(-15450,16500,-13900,17800)
HIGH=[(-14774,17089,13,150),(-14475,16959,34,58),(-14383,16882,40,40),(-14640,17160,45,50),(-14700,17010,25,62)]   # x, z, how far around, decimetres: the Capitolium, the theatre, Neptune's baths, those of the forum, the house of Diana

def lines(path):
    """The lines of a shapefile, without what else it may hold."""
    b=open(path,'rb').read(); i=100; out=[]
    while i<len(b):
        n=struct.unpack('>i',b[i+4:i+8])[0]*2; r=b[i+8:i+8+n]; i+=8+n
        if struct.unpack('<i',r[:4])[0]!=3: continue
        k,m=struct.unpack('<2i',r[36:44]); ends=[*struct.unpack(f'<{k}i',r[44:44+4*k]),m]; p=np.frombuffer(r[44+4*k:44+4*k+16*m],'<f8').reshape(-1,2)
        out+=[p[a:b] for a,b in zip(ends,ends[1:]) if b-a>1]
    return out

def mapped(path):
    """What OpenStreetMap has of ruins: buildings of no kind that are all wall and no room."""
    out=[]
    for r in json.load(open(path))['rows']:
        if r.get('class') or r.get('subtype'): continue
        g=frame.geom(r)
        if g.intersects(AREA) and g.area<1.2*g.length: out+=[p for p in shapely.get_parts(shapely.make_valid(g)) if p.geom_type=='Polygon']
    return out

def fitted(plan,osm):
    """The plan moved onto OpenStreetMap: first as a whole, then line by line with ever less tolerance."""
    dots=lambda l:shapely.get_coordinates(shapely.segmentize(l,.7))
    p=np.concatenate([dots(shapely.linestrings(l)) for l in plan]); q=np.concatenate([dots(g.boundary) for g in osm]); near=cKDTree(q); mid=p.mean(0); some=p[::5]
    far=lambda a,b:np.minimum(near.query(some+(a,b),distance_upper_bound=6)[0],6).mean()
    _,a,b=min((far(a,b),a,b) for a in range(0,60,2) for b in range(40,100,2)); M=np.array([[1,0],[0,1],[a+mid[0],b+mid[1]]],float); P=np.c_[p-mid,np.ones(len(p))]
    for k in range(40):
        d,i=near.query(P@M); ok=d<max(1,5*.9**k); M,*_=np.linalg.lstsq(P[ok],q[i[ok]],rcond=None)
    print(f'moved by {M[2]-mid}, {np.median(d[ok]):.2f} m off at {ok.mean():.0%} of its points')
    return [np.c_[l-mid,np.ones(len(l))]@M for l in plan]

def masonry(plan):
    """The ground that walls cover: what lies between two lines less than 1.3 m apart."""
    net=unary_union(shapely.set_precision(unary_union([shapely.linestrings(l) for l in plan]),.05))
    thin=[f for f in polygonize(net) if f.buffer(-.75).area<.06*f.area]
    return unary_union([f.buffer(.01) for f in thin]+[net.buffer(.62,join_style=2,cap_style=2,mitre_limit=2).buffer(-.65,join_style=2,mitre_limit=2).buffer(.05,join_style=2)])

def steps(ring,at):
    q=np.round((np.array(ring.coords[:-1])-at)*10).astype(int); q=q[np.any(q!=np.roll(q,1,0),1)]; return np.diff(q,axis=0,prepend=[[0,0]]).ravel().tolist() if len(q)>2 else None

def free_of(t,o,walls,kinds=''):
    """Takes out of a square what would stand in a wall, and the cars, lamps and bins of a street as far as the excavations go.
    Returns the letters of the trees that stay, out of `kinds`, one letter per tree."""
    thick,dug=walls.buffer(.5),walls.buffer(10); shapely.prepare(thick); shapely.prepare(dug); free=lambda g,l:[r for r in l if not shapely.contains_xy(g,r[0]/10+o[0],r[1]/10+o[1])]
    if kinds and len(kinds)!=len(t.get('trees',[])): raise ValueError('the letters do not match the trees')
    kept=[] if 'trees' not in t else free(thick,t['trees']); stay={id(r) for r in kept}; kinds=''.join(c for c,r in zip(kinds,t.get('trees',[])) if id(r) in stay)
    if 'trees' in t: t['trees']=kept
    if 'lamps' in t: t['lamps']=free(dug,t['lamps'])
    for g,ground in (('things',thick),('park',dug)):
        for k,l in t.get(g,{}).items(): t[g][k]=free(dug if k in('bins','basket','signal') else ground,l)
    return kinds

def main(plan,osm,write):
    osm=mapped(osm); tr=Transformer.from_crs(3004,4326,always_xy=True)
    walls=masonry(fitted([frame.many(*tr.transform(*l.T)) for l in lines(plan)],osm))
    more=unary_union(osm).difference(walls.buffer(2.5)); walls=unary_union([walls,more.buffer(-.05).buffer(.05,join_style=2)]).buffer(.05,join_style=2).buffer(-.05,join_style=2)
    squares=Squares(world()); BOTANY=json.load(open(world()+'/botany.json')); n=dots=gone=0; told=set()
    if any('ruins' in t for t in squares.tiles.values()): sys.exit(print('the walls are there already'))
    for key,t in squares.tiles.items():
        o=origin(key); tile=box(*o,*(o+400))
        if not tile.intersects(AREA) or not tile.intersects(walls): continue
        halls=[]; houses=[]; units=[]
        for u in t.get('units',[]):
            ground=shapely.make_valid(Polygon(run(u[6][0],o))); old=walls.intersection(ground).area>.08*ground.area
            if old: halls.append((ground.buffer(1),u[0])); gone+=1
            else: units.append(u); houses.append(ground.buffer(.3))
        if 'units' in t: t['units']=units
        mine=walls.intersection(tile).difference(unary_union(houses)); rows=[]
        for p in shapely.get_parts(mine):
            p=p.simplify(.14) if p.geom_type=='Polygon' else None
            if p is None or p.area<.3: continue
            c=p.representative_point(); high=max([26,*[h for x,z,r,h in HIGH if np.hypot(c.x-x,c.y-z)<r],*[h for g,h in halls if g.contains(c)]]); rings=[steps(r,o) for r in (p.exterior,*[h for h in p.interiors if Polygon(h).area>.5])]
            if rings[0]: rows.append([high,*[r for r in rings if r]]); dots+=sum(len(r)//2 for r in rings if r)
        if not rows: continue
        t['ruins']=rows; n+=len(rows); told.add(key); kinds=free_of(t,o,mine,BOTANY.get(key,''))
        if kinds: BOTANY[key]=kinds
    if write: open(world()+'/botany.json','w').write(json.dumps(BOTANY,separators=(',',':'),ensure_ascii=False))
    print(n,'walls of',dots,'points in',len(told),'squares, in place of',gone,'houses'); print('wrote',squares.save(told) if write else 'nothing')

if __name__=='__main__': main(sys.argv[1],sys.argv[2],'--write' in sys.argv)

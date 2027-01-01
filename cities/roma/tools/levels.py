"""How high Rome's streets lie on each of their levels, from the region's 1:5000 map (DBGT 2014, CC BY 4.0), for tools/world/rondas/ways_map.py."""
import json,os,numpy as np,shapely,pyogrio
import frame as G
from repo import ROOT

def read(folder,name,box):
    _,_,g,f=(r:=pyogrio.raw.read(f'{folder}/{name}.shp',bbox=box)); return shapely.from_wkb(g),dict(zip(r[0]['fields'],f))

def corners(g):
    k=shapely.get_coordinates(g,include_z=True); return np.c_[G.loc(k[:,:2]),k[:,2]] if len(k) else np.zeros((0,3))

def levels(folder,box):
    """What lies within `box` (UTM): `spots`, corners of the ground as x, z, height; `lines`, the middles of the streets as (level, corners), where 0 is the ground, 1 and 2 bridges, -1 tunnels;
    `decks`, the corners of what bridges carry; `space`, by side of the ground, the outlines of the roadway up there (1) or down there (-1)."""
    spots=[]; decks=[]; space={}
    for name in('AC_VEI','AC_PED','PT_QUO'):
        g,f=read(folder,name,box); level=f['LIVELLO'].astype(int); spots.append(corners(g[level==0]))
        if name=='AC_VEI': decks=corners(g[level>0]); space={k:shapely.make_valid(shapely.transform(shapely.force_2d(g[np.sign(level)==k]),G.loc)) for k in(-1,1)}
    g,_=read(folder,'AR_VRD_AR_VRD_SUP',box); spots.append(corners(g)); lines=[]
    g,f=read(folder,'EL_STR',box)
    for q,level in zip(g,f['LIVELLO'].astype(int)):
        for part in shapely.get_parts(q):
            k=corners(part)
            if len(k)>1 and k[:,2].min()>1: lines.append((int(level),k))   # a corner at the height of the sea has none
    spots=np.concatenate(spots); return dict(spots=spots[spots[:,2]>1],lines=lines,decks=decks[decks[:,2]>3],space=space)

def on_the_ground():
    """Bridges over the river: the ground itself runs across them (survey.py), and scenery.js draws them."""
    rings=json.load(open(os.path.join(ROOT,'cities','roma','river.json')))['bridges']; return shapely.union_all([shapely.make_valid(shapely.Polygon(r)) for r in rings])

def settled(tiles):
    """Once the squares have their roads: takes the viaducts and pillars out of river.json that pigneto.js would draw a second time. `tiles` are the finished ones, by key."""
    roads=[]
    for key,t in tiles.items():
        if 'road' not in t: continue
        i,j=map(int,key.split('_')); v=np.reshape(t['road']['v'],(-1,3))[:,:2]/100+(i*G.TILE,j*G.TILE)
        roads+=[shapely.Polygon(v[f]) for l in t['road']['s'].values() for f in np.reshape(l,(-1,3))]
    path=os.path.join(ROOT,'cities','roma','river.json'); o=json.load(open(path)); tree=shapely.STRtree(roads); had=len(o['decks']),len(o['pillars'])
    def covered(d):
        p=shapely.make_valid(shapely.Polygon(np.reshape(d[0],(-1,3))[:,:2])); near=[roads[k] for k in tree.query(p,predicate='intersects')]
        return bool(near) and shapely.union_all(near).buffer(.5).intersection(p).area>.3*p.area
    gone=[]; kept=[]
    for d in o['decks']: (gone if covered(d) else kept).append(d)
    away=shapely.union_all([shapely.Polygon(np.reshape(d[0],(-1,3))[:,:2]).buffer(1) for d in gone]); still=shapely.union_all([shapely.Polygon(np.reshape(d[0],(-1,3))[:,:2]) for d in kept])
    o['decks']=kept; o['pillars']=[p for p in o['pillars'] if not away.contains(shapely.Point(p[:2])) or still.contains(shapely.Point(p[:2]))]
    json.dump(o,open(path,'w'),separators=(',',':')); print('viaducts that are roads now',had[0]-len(kept),'of',had[0],'| pillars',had[1]-len(o['pillars']),'of',had[1])

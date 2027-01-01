"""Gives the quays of the canal and the marina of Badalona the ground back that the bridges took.

CITY=barcelona python tools/passes/mend_quays.py [--write]

tools/world/rondas/squares.py cuts the ground out where a road lies lower than it. Beside a bridge that is the street's ground, some
three metres over the quay; the quay below stays whole. Run it after harbor.py and after the roads."""
import json,sys
import shapely
from pathlib import Path
from finished import Squares
from tiles import origin,pack,poly
from repo import world
MAIN=__name__=='__main__'
def polygons(g): return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>.2]
def mend(floor,cut,quay):
    """What is missing of the floor on the quay."""
    return polygons(floor.intersection(quay).difference(cut))
if MAIN:
    W=Path(world()); S=Squares(W); area=0; n=0
    quays=shapely.union_all([shapely.make_valid(shapely.Polygon(list(zip(b['ring'][::2],b['ring'][1::2])))) for b in json.loads((W/'harbor.json').read_text()).values()])
    for k,t in S.tiles.items():
        if not t.get('cut') or not t.get('floor'): continue
        o=origin(k); square=shapely.box(*o,*(o+400))
        if not square.intersects(quays): continue
        whole=lambda l: shapely.union_all([shapely.make_valid(poly(p,o)) for p in l])
        for i,base in enumerate([whole(t['floor']),square]):   # the street, and the bed under it
            if new:=mend(base,whole(t['cut'][i]),quays): t['cut'][i]+=[r for p in new if (r:=pack(p,o))]; n+=1; area+=sum(p.area for p in new); print(k,'street' if i==0 else 'bed',round(sum(p.area for p in new)),'m2')
    print(n,'layers mended')
    if '--write' in sys.argv: S.save()

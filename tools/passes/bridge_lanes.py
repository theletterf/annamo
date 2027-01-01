"""Repair bounded gaps from node tools/checks/check_lanes.mjs --gaps. Dry run by default."""
import json
import sys
from collections import defaultdict
from shapely import LineString, Point, box, union_all, get_parts, set_precision
from finished import Squares
from repo import known,world
from road_audit import polygon, origin, encode

gaps = defaultdict(list)
for row in json.load(sys.stdin):
    gaps[row['tile']].append(row)

def repair(key,t):
    offset = origin(key)
    bounds = box(*offset,*(offset+4000))
    raised = [polygon(p,offset) for p in t['raised']]
    mask = union_all([p if p.is_valid else p.buffer(0) for p in raised])
    # Reject cuts near mapped buildings, water and greenery.
    protected = [polygon(u[6],offset) for u in t.get('units',[])]
    protected += [polygon(p,offset) for _,p in t.get('green',[])]
    protected += [polygon(p,offset) for p,_ in t.get('pond',[])]
    objects = list(t.get('trees',[]))+list(t.get('lamps',[]))
    for group in ('things','park'):
        for rows in t.get(group,{}).values():
            objects.extend(rows)
    obstacles = [Point(offset+r[:2]) for r in objects]
    cuts=[]
    for gap in gaps[key]:
        if gap['name'].startswith(tuple(known('keep_paved'))): continue
        pts=gap['points']
        line=LineString(pts[4:-4]).simplify(1)
        cut=line.buffer(15,quad_segs=3)
        if not bounds.contains(cut): continue
        if any(cut.distance(p)<8 for p in protected): continue
        if any(cut.distance(p)<15 for p in obstacles): continue
        # Both ends must have road width, not just a clear centre point.
        if any(mask.intersects(Point(pts[i]).buffer(12)) for i in [1,-2]): continue
        # Reject cuts splitting a broad paved space, and avoid parallel
        # detached asphalt ribbons in the middle of a pavement.
        if mask.covers(line.centroid.buffer(65)): continue
        if cut.intersection(mask).area < 350: continue
        if any(not p.is_valid and cut.intersects(p.buffer(0)) for p in raised): continue
        cuts.append(cut)
        print(key,gap['name'],len(pts)-12)
    if not cuts: return False
    cutter=union_all(cuts)
    out=[]
    for raw,p in zip(t['raised'],raised):
        if not p.is_valid or not cutter.intersects(p):
            out.append(raw)
            continue
        result=set_precision(p.difference(cutter),1)
        for part in get_parts(result):
            if part.geom_type=='Polygon' and part.area>=4:
                out.append(list(encode(part,offset)))
    t['raised']=out
    return True

squares=Squares(world())
changed=[key for key,t in squares.tiles.items() if key in gaps and repair(key,t)]
if '--write' in sys.argv: squares.save(changed)

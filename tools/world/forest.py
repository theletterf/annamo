"""Woodland for src/nature/forest.js: where trees may stand, from Overture's land cover, with every road, path, building and water taken out.
usage: python tools/world/forest.py overture_dir [out_file]        (default forest.json among the city's squares)
overture_dir holds land.json, land_use.json, segment.json, building.json and water.json of tools/fetch/fetch_overture.py.
The file: {"cell": 8, "tiles": {"i_j": base64}}, for each 400 m tile of the game 50 x 50 cells, two bits each (0 open, 1 wood, 2 scrub),
row by row from the north-west corner, the first cell in the lowest bits."""
import sys, os, json, base64
import numpy as np
from canvas import Canvas, places, polygons
from overture import rows
from repo import world
import frame as G

SRC = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(world(), 'forest.json')
CELL, PX, TILE = 8, 2, G.TILE; N = TILE // CELL; K = CELL // PX
# half the width that stays free of trunks, in metres
ROAD = dict(motorway=9, trunk=8, primary=8, secondary=7, tertiary=6, residential=5, unclassified=5, living_street=5, service=4,
            pedestrian=4.5, track=3, cycleway=3, footway=2.5, steps=2.5, path=2, bridleway=2)
OPEN = {'pitch', 'playground', 'dog_park', 'pedestrian', 'plaza', 'school', 'schoolyard', 'kindergarten', 'construction', 'greenfield',
        'brownfield', 'railway', 'cemetery', 'grave_yard', 'farmland', 'farmyard', 'vineyard', 'allotments', 'orchard', 'flowerbed',
        'bunker', 'quarry', 'industrial', 'works', 'retail', 'commercial', 'garages', 'track', 'stadium', 'marina', 'traffic_island'}

wood = [(2 if r.get('subtype') == 'shrub' else 1, p) for r in rows(SRC, 'land')
        if r.get('subtype') == 'forest' or r.get('class') in ('scrub', 'heath') for p in polygons(r)]
wood.sort(key=lambda w: -w[0])   # where both are mapped, the wood wins
all_ = np.concatenate([p[0] for _, p in wood])
i0, j0 = np.floor(all_.min(0) / TILE).astype(int); i1, j1 = np.floor(all_.max(0) / TILE).astype(int)
origin = np.array([i0 * TILE, j0 * TILE]); size = ((i1 - i0 + 1) * TILE // PX, (j1 - j0 + 1) * TILE // PX)
canvas = Canvas(origin, size, PX); draw, flat, fill = canvas.draw, canvas.flat, canvas.fill

for value, rings in wood: fill(rings, value)
for r in rows(SRC, 'land_use'):
    if r.get('class') in OPEN:
        for p in polygons(r): fill(p, 0)
for r in rows(SRC, 'water'):
    for p in polygons(r): fill(p, 0)
    if r['geometry']['type'] == 'LineString': draw.line(flat(places(r['geometry']['coordinates'])), fill=0, width=3)
for r in rows(SRC, 'segment'):
    if r['geometry']['type'] != 'LineString' or r.get('subtype') == 'water': continue
    if r.get('subtype') == 'rail' and r.get('class') == 'subway': continue
    flags = r.get('road_flags') or r.get('rail_flags') or []
    if any('is_tunnel' in f.get('values', []) and not f.get('between') for f in flags): continue   # the hill stays wooded above it
    half = 5 if r.get('subtype') == 'rail' else ROAD.get(r.get('class'), 4)
    pts = flat(places(r['geometry']['coordinates'])); width = max(1, round(2 * half / PX))
    draw.line(pts, fill=0, width=width, joint='curve')
    for x, z in pts[1:-1]: draw.ellipse((x - width / 2, z - width / 2, x + width / 2, z + width / 2), fill=0)
for r in rows(SRC, 'building'):
    for p in polygons(r):
        a = flat(p[0]); draw.polygon(a, fill=0); draw.line(a + a[:1], fill=0, width=round(2 * 3 / PX))   # 3 m round every house

px = np.asarray(canvas.img)
# a cell carries a tree only if the 4 m in its middle, where the trunk may stand, are all free woodland
mid = [px[1 + a::K, 1 + b::K] for a in (0, 1) for b in (0, 1)]
cells = np.where(np.logical_and.reduce([m > 0 for m in mid]), np.maximum.reduce(mid), 0).astype(np.uint8)
city = json.load(open(os.path.join(world(), 'city.json'))).get('tiles'); SEEN = 8   # woods further than 3.2 km from the map's squares are never drawn (src/nature/forest.js)
near = {(i + a, j + b) for i, j in city or [] for a in range(-SEEN, SEEN + 1) for b in range(-SEEN, SEEN + 1)}
tiles = {}
for j in range(j1 - j0 + 1):
    for i in range(i1 - i0 + 1):
        if city and (i + i0, j + j0) not in near: continue
        c = cells[j * N:(j + 1) * N, i * N:(i + 1) * N].ravel()
        if np.count_nonzero(c) < 4: continue
        b = c[0::4] | c[1::4] << 2 | c[2::4] << 4 | c[3::4] << 6
        tiles[f'{i + i0}_{j + j0}'] = base64.b64encode(b.tobytes()).decode()
json.dump(dict(cell=CELL, tiles=tiles), open(OUT, 'w'), separators=(',', ':'))
print('tiles', len(tiles), 'wood cells', int((cells == 1).sum()), 'scrub cells', int((cells == 2).sum()),
      'km2', round(float((cells > 0).sum()) * CELL * CELL / 1e6, 1), 'bytes', os.path.getsize(OUT))

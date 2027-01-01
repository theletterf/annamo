"""Where houses are factories and warehouses, for src/buildings/factories.js and src/buildings/far.js: from Overture's industrial land and buildings.
usage: python tools/world/industry.py overture_dir          writes industry.json among the city's squares
overture_dir holds land_use.json and building.json of tools/fetch/fetch_overture.py. Where a city has a port.json (Barcelona: run cities/barcelona/tools/port.py
first), its tanks are read.

A cell of 8 m is industrial if it lies on land mapped as industrial (or works) and no house of another use stands there, or if a house
mapped as industrial or as a warehouse stands there. The game takes a house as a factory if the cell under its middle is one, so the
squares of the map may be built again without running this.
The file: {"cell": 8, "tiles": {"i_j": base64 bits, row by row, the first cell in the lowest bit}, "tanks": {"i_j": [x, z, radius, ...]}},
the tanks counted from the tile's corner: a house that is one of them is not drawn, the tank of port.json stands there."""
import sys, os, json, base64
import numpy as np
from canvas import Canvas, polygons
from overture import rows
from repo import world
import frame as G

SRC = sys.argv[1]; OUT = os.path.join(world(), 'industry.json')
CELL, PX, TILE = 8, 2, G.TILE; N = TILE // CELL; K = CELL // PX

city = json.load(open(os.path.join(world(), 'city.json'))); x0, z0, x1, z1 = city['rect']
i0, j0 = x0 // TILE, z0 // TILE; W, H = -(-x1 // TILE) - i0, -(-z1 // TILE) - j0
origin = np.array([i0 * TILE, j0 * TILE]); size = (W * TILE // PX, H * TILE // PX)
canvas = Canvas(origin, size, PX); fill = canvas.fill

for r in rows(SRC, 'land_use'):
    if r.get('class') in ('industrial', 'works'):
        for p in polygons(r): fill(p, 255)
OTHER = {'residential', 'education', 'religious', 'medical', 'civic'}
buildings = rows(SRC, 'building')
for r in buildings:   # a house of another use on industrial land stays what it is
    if r.get('subtype') in OTHER or r.get('class') in ('office', 'hotel', 'apartments', 'house'):
        for p in polygons(r): fill(p, 0)
for r in buildings:
    if r.get('class') in ('industrial', 'warehouse', 'manufacture'):
        for p in polygons(r): fill(p, 255)

px = np.asarray(canvas.img)
mid = np.mean([px[1 + a::K, 1 + b::K] > 0 for a in (0, 1) for b in (0, 1)], axis=0) >= .5
tiles = {}
for j in range(H):
    for i in range(W):
        c = mid[j * N:(j + 1) * N, i * N:(i + 1) * N].ravel()
        if c.any(): tiles[f'{i + i0}_{j + j0}'] = base64.b64encode(np.packbits(c, bitorder='little').tobytes()).decode()
tanks = {}
port = os.path.join(world(), 'port.json')
for x, z, r, _ in json.load(open(port))['tanks'] if os.path.exists(port) else []:
    for i in range(int((x - r) // TILE), int((x + r) // TILE) + 1):
        for j in range(int((z - r) // TILE), int((z + r) // TILE) + 1):
            tanks.setdefault(f'{i}_{j}', []).extend([round(x - i * TILE, 1), round(z - j * TILE, 1), r])
json.dump(dict(cell=CELL, tiles=tiles, tanks=tanks), open(OUT, 'w'), separators=(',', ':'))
print('tiles', len(tiles), 'km2', round(float(mid.sum()) * CELL * CELL / 1e6, 1), 'bytes', os.path.getsize(OUT))

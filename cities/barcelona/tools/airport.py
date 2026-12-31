"""The airport at El Prat, for src/street/airport.js: the runways, the parked planes and the control tower.
usage: python cities/barcelona/tools/airport.py overture_dir          writes public/world/airport.json and levels the airfield in heights.json;
       run tools/passes/restand.py after it
overture_dir holds infrastructure.json of tools/fetch/fetch_overture.py (OpenStreetMap contributors, ODbL).

Runway lines and widths are the mapped ones. Where planes stand is TRACED BY HAND from the city's aerial photograph (PLANES below, tail and
nose of each, in dots of half a metre from a corner): the planes are those that stood there when it was taken, in colors of our own, so no
airline is shown. The control tower stands on its outline in the land registry, at the height the laser survey found.

The file: runways [[x, z]..., width]; planes [x, z, yaw, length, paint]; tower [x, z, height]; field [[x, z]...] the airfield's outline."""
import sys, json, math
import shapely
from shapely.geometry import shape
import frame as G

SRC = sys.argv[1]
# tail u, v, nose u, v
PLANES = {
    (-7900, 9950): [(400, 520, 447, 600), (505, 475, 550, 545), (610, 420, 655, 490), (725, 385, 765, 450), (855, 310, 900, 385), (965, 265, 1010, 340),
                    (1075, 215, 1115, 285), (1455, 105, 1350, 200), (1550, 300, 1440, 355)],
    (-7150, 9600): [(405, 462, 478, 430), (500, 510, 440, 528), (970, 408, 900, 440), (1140, 645, 1105, 750), (1300, 665, 1268, 770),
                    (930, 735, 965, 805), (760, 810, 800, 880), (560, 900, 595, 965), (470, 935, 500, 995)],
    (-7600, 10250): [(545, 975, 495, 865), (710, 885, 660, 775), (915, 815, 855, 695), (1050, 725, 1000, 630), (1180, 675, 1135, 565),
                     (1165, 185, 1075, 155)],
    (-7300, 8400): [(30, 1335, 70, 1280), (310, 1295, 265, 1190), (690, 1135, 690, 1070), (1105, 1070, 1045, 1090), (1045, 1335, 1015, 1270),
                    (1265, 695, 1315, 630), (1350, 750, 1385, 690), (1555, 735, 1560, 685)],
    (-6500, 8150): [(495, 480, 435, 515), (700, 545, 665, 545), (130, 835, 65, 825), (535, 900, 470, 910), (295, 1080, 235, 1115),
                    (990, 265, 945, 290), (915, 90, 865, 125)],
    (-8550, 8750): [(560, 1255, 475, 1300), (618, 1435, 555, 1465), (885, 1432, 815, 1465), (680, 1520, 595, 1550), (925, 1505, 850, 1545),
                    (130, 1515, 62, 1550), (1562, 1170, 1590, 1250)],
}
# white, then the color of the tail and the belly: ours, of no airline
PAINTS = ['#2f6fa8', '#c2452f', '#2f8a78', '#d9a02b', '#5b4a8a', '#33445c']

rows = json.load(open(f'{SRC}/infrastructure.json'))['rows']
air = [r for r in rows if r.get('subtype') == 'airport']
out = dict(runways=[], planes=[], tower=[-5729.0, 7873.0, 53.0])
for r in air:
    g = G.geom(r)
    if r.get('class') == 'runway' and g.geom_type == 'LineString':
        tags = dict(r.get('source_tags') or [])
        out['runways'].append([[[round(x, 1), round(z, 1)] for x, z in g.coords], float(tags.get('width', 45))])
    if r.get('class') == 'international_airport':
        out['field'] = [[round(x), round(z)] for x, z in max(shapely.get_parts(g), key=lambda p: p.area).simplify(8).exterior.coords]
n = 0
for (x0, z0), l in PLANES.items():
    for tu, tv, nu, nv in l:
        a, b = (x0 + tu * .5, z0 + tv * .5), (x0 + nu * .5, z0 + nv * .5)
        length = math.dist(a, b)
        # the trace takes in a little shadow at times: to the sizes that fly
        length = 65 if length > 52 else 38 if length > 30 else 32
        yaw = math.atan2(b[0] - a[0], b[1] - a[1])
        out['planes'].append([round((a[0] + b[0]) / 2, 1), round((a[1] + b[1]) / 2, 1), round(yaw, 3), length, PAINTS[n * 5 % len(PAINTS)]])
        n += 1
json.dump(out, open('public/world/airport.json', 'w'), separators=(',', ':'))
print(len(out['runways']), 'runways', n, 'planes')

# The airfield is flat, a few metres over the sea. The terrain model keeps the ramps and decks of the departures level by Terminal 1, which
# would lift the apron into a hill: nothing on the field stands higher than TOP.
TOP = 4.5
import numpy as np
L = json.load(open('public/world/heights.json'))
D = np.array(L['d']).reshape(L['nz'], L['nx']); D[:, 0] = np.cumsum(D[:, 0]); h = np.cumsum(D, 1)
X, Z = np.meshgrid((np.arange(L['nx']) + L['x0']) * 16, (np.arange(L['nz']) + L['z0']) * 16)
# Terminal 1 and its forecourt lie just outside the mapped field
flat = shapely.union(shapely.Polygon(out['field']).buffer(0), shapely.box(-7800, 9850, -6700, 10750))
high = shapely.contains_xy(flat, X, Z) & (h > TOP * 10)
if high.any():
    h[high] = int(TOP * 10)
    L['d'] = [int(v) for v in np.diff(h, axis=1, prepend=np.r_[0, h[:-1, 0]][:, None]).ravel()]
    json.dump(L, open('public/world/heights.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(int(high.sum()), 'points of the grid brought down')

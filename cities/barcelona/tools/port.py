"""The port's container terminals, its ships and the tanks, for src/street/port.js: what stands there and is seen from afar.
usage: python cities/barcelona/tools/port.py overture_dir          writes public/world/port.json
overture_dir holds building.json, infrastructure.json, land_use.json and segment.json of tools/fetch/fetch_overture.py.

Tanks are the mapped ones (class storage_tank) that stand on industrial land, with the mapped height where there is one.
Neither Overture nor the map has cranes, container stacks or ships, so those are TRACED BY HAND from the city's aerial photograph
(public/world/ortho-*.webp): the yards below, the quay lines and the ships. Inside a yard a container stands where the photograph
shows something colored or dark, not bare concrete, and no road or house is mapped. Heights of stacks, cranes and ships are estimates.

The file: tanks [x, z, radius, height]; aprons [[x, z]...] outlines; yards [angle, pitch along, pitch across, long side (0 along, 1 across), x, z (first cell), rows, columns,
heights as a string of digits row by row]; cranes [x, z, yaw, paint]; rtg [x, z, yaw, span]; ships [x, z, yaw, length, beam, kind]."""
import sys, json, math, os
import numpy as np
import shapely
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
from PIL import Image
import frame as G
from overture import rows

SRC = sys.argv[1]; OUT = 'public/world/port.json'
geom = lambda r: shapely.make_valid(shapely.transform(shapely.force_2d(shapely.geometry.shape(r['geometry'])), lambda c: G.many(c[:, 0], c[:, 1])))
# pixels of the three crops the outlines were traced on: west and north edge in metres, pixels a metre
CROP = dict(a=(-200, 2400, .85), b=(-1600, 3400, .75), c=(-2200, 6200, .75))
at = lambda c, px, py: (CROP[c][0] + px / CROP[c][2], CROP[c][1] + py / CROP[c][2])


def block(c, p, q, wide):
    """A block of stacks traced as its middle line and width, in pixels."""
    a, b = np.array(at(c, *p)), np.array(at(c, *q)); d = (b - a) / np.linalg.norm(b - a); n = np.array([-d[1], d[0]]) * wide / CROP[c][2] / 2
    return [a + n, b + n, b - n, a - n], math.atan2(d[1], d[0])


def area(c, pts, p, q):
    """A yard traced as its outline, its rows running from p to q."""
    return [np.array(at(c, *v)) for v in pts], math.atan2(q[1] - p[1], q[0] - p[0])


# ground that the game's terrain has as sea, being past its height survey: it is paved with the photograph again
APRONS = [('c', [(650, 1040), (805, 850), (1005, 865), (1175, 955), (1165, 990), (935, 1350), (420, 1350)])]
# (outline, angle), pitch along the rows, pitch across, container's long side across the rows, highest stack
YARDS = []
for p, q, w in [((766, 243), (892, 328), 66), ((698, 340), (948, 455), 54), ((660, 418), (893, 537), 60), ((610, 497), (858, 620), 60),
                ((572, 592), (815, 712), 60), ((520, 670), (775, 797), 60), ((485, 752), (740, 866), 56), ((440, 846), (690, 968), 60),
                ((402, 937), (655, 1052), 60), ((355, 1017), (515, 1085), 55), ((192, 1056), (268, 1132), 70)]:
    YARDS.append((block('a', p, q, w), 3.6, 13.2, 1, 3))          # the straddle carriers' yard under Montjuic
YARDS += [(area('a', [(28, 1150), (125, 1100), (185, 1175), (80, 1235)], (0, 10), (10, 6)), 13.4, 3.2, 0, 5),
          (area('b', [(505, 135), (850, 75), (915, 180), (895, 300), (760, 365), (535, 345)], (640, 215), (760, 171)), 13.2, 3.1, 0, 5),   # depot by the Ronda
          (area('b', [(1055, 235), (1190, 205), (1225, 290), (1125, 345)], (0, 10), (10, 6)), 13.2, 3.1, 0, 4),
          (area('b', [(292, 1005), (495, 1005), (480, 1160), (285, 1160)], (0, 0), (0, 10)), 13.2, 3.4, 0, 4),          # pier by the old dock
          (area('b', [(150, 755), (270, 750), (230, 850), (160, 900)], (160, 900), (240, 750)), 13.2, 3.4, 0, 3),
          (area('c', [(755, 1008), (968, 1168), (990, 1205), (900, 1305), (862, 1350), (466, 1350), (525, 1290), (700, 1070)], (745, 1030), (960, 1180)), 13.0, 3.2, 0, 5)]  # Moll Prat
# quays: the line of the edge from p to q with the water to its left (seen on the map), spacing of the gantry cranes, their paint
QUAYS = [('a', (985, 440), (640, 1150), 82, 0), ('c', (1163, 978), (930, 1348), 66, 1), ('b', (505, 1010), (492, 1190), 90, 0)]
# ships as bow and stern: 0 container, 1 tanker, 2 ferry or freighter
SHIPS = [('a', (918, 645), (836, 797), 0), ('a', (800, 905), (686, 1128), 0), ('a', (1243, 490), (1140, 702), 2),
         ('c', (1262, 990), (1072, 1226), 0), ('c', (1052, 1244), (974, 1340), 0), ('c', (1228, 1220), (1100, 1348), 0),
         ('b', (694, 1177), (630, 1298), 1), ('b', (586, 1412), (519, 1531), 1), ('b', (490, 1612), (432, 1733), 1),
         ('b', (787, 980), (737, 1072), 1), ('b', (573, 574), (553, 708), 2), ('b', (1136, 430), (1022, 519), 2)]

lu = rows(SRC, 'land_use')
industrial = shapely.union_all([geom(r) for r in lu if r.get('class') in ('industrial', 'works') and r['geometry']['type'] != 'Point'])
shapely.prepare(industrial)
buildings = rows(SRC, 'building')
solid = [geom(r) for r in buildings if r['geometry']['type'] != 'Point' and r.get('class') != 'storage_tank']
half = dict(motorway=9, trunk=8, primary=7, secondary=6, tertiary=5, residential=4, unclassified=4, service=2.5)
for r in rows(SRC, 'segment'):
    flags = r.get('road_flags') or []
    if r.get('subtype') == 'road' and r.get('class') in half and not any('is_tunnel' in f.get('values', []) for f in flags):
        solid.append(geom(r).buffer(half[r['class']]))
    elif r.get('subtype') == 'rail' and r.get('class') != 'subway': solid.append(geom(r).buffer(2.5))

# tanks
found = []
for r in buildings + rows(SRC, 'infrastructure'):
    if r.get('class') != 'storage_tank' or r['geometry']['type'] not in ('Polygon', 'MultiPolygon'): continue
    g = geom(r)
    rad = math.sqrt(g.area / math.pi)
    if rad < 3.5 or rad > 60 or not industrial.intersects(g.centroid): continue
    found.append((rad, g.centroid.x, g.centroid.y, r.get('height')))
tanks = []
for rad, x, z, h in sorted(found, key=lambda t: -t[0]):
    if any(math.hypot(x - a, z - b) < c * .7 for a, b, c, _ in tanks): continue
    tanks.append([round(x, 1), round(z, 1), round(rad, 1), round(float(h) if h else min(34, max(7, rad * (.95 if rad > 25 else 1.25))), 1)])
solid += [shapely.points(x, z).buffer(r + 1) for x, z, r, _ in tanks]
tree = STRtree(solid)

# the photograph
city = json.load(open('public/world/city.json')); o = city['ortho']
pics = {}


def pixel(x, z):
    for n, r in enumerate(o['rects']):
        if r[0] <= x < r[2] and r[1] <= z < r[3]:
            if n not in pics: pics[n] = np.asarray(Image.open(f'public/world/ortho-{n % o["nx"]}_{n // o["nx"]}.webp').convert('RGB'), float)
            a = pics[n]; s = a.shape[1] / (r[2] - r[0]); i, j = int((x - r[0]) * s), int((z - r[1]) * s)
            return a[max(0, j - 1):j + 2, max(0, i - 1):i + 2].reshape(-1, 3)
    return None


def boxed(x, z):
    p = pixel(x, z)
    if p is None: return False
    hi, lo = p.max(1), p.min(1)
    return float(np.mean(((hi - lo) / np.maximum(hi, 1) > .24) | (hi < 135))) >= .34


yards, taken, total = [], [], 0
rng = np.random.default_rng(7)
for (ring, ang), pu, pv, turn, top in YARDS:
    d = np.array([math.cos(ang), math.sin(ang)]); n = np.array([-d[1], d[0]])
    local = np.array([[p @ d, p @ n] for p in ring]); lo, hi = local.min(0), local.max(0)
    nu, nv = int((hi[0] - lo[0]) // pu), int((hi[1] - lo[1]) // pv)
    if nu < 1 or nv < 1: continue
    shape = Polygon(ring).buffer(2); cells = np.zeros((nv, nu), int)
    first = d * (lo[0] + pu / 2) + n * (lo[1] + pv / 2)
    long = n if turn else d
    base = None
    for j in range(nv):
        for i in range(nu):
            c = first + d * i * pu + n * j * pv
            if not shape.contains(shapely.points(*c)): continue
            line = LineString([c - long * 6.1, c + long * 6.1]).buffer(1.2)
            if len(tree.query(line, predicate='intersects')) or any(t.intersects(line) for t in taken): continue
            if not all(boxed(*(c + long * k)) for k in (0,)) and not (boxed(*(c - long * 3)) and boxed(*(c + long * 3))): continue
            # neighbors in a stack are of like height
            if base is None or rng.random() < .22: base = int(rng.integers(1, top + 1))
            cells[j, i] = max(1, min(top, base + int(rng.integers(-1, 2))))
    taken.append(Polygon(ring))
    if not cells.any(): continue
    total += int((cells > 0).sum())
    yards.append([round(ang, 4), pu, pv, turn, round(float(first[0]), 1), round(float(first[1]), 1), nv, nu, ''.join(map(str, cells.ravel()))])

# gantry cranes: along each quay, a little inland of its edge; yaw is the way of the boom, out over the water
cranes = []
for crop, p, q, step, paint in QUAYS:
    a, b = np.array(at(crop, *p)), np.array(at(crop, *q)); L = np.linalg.norm(b - a); d = (b - a) / L; sea = np.array([d[1], -d[0]])
    if sea[0] < 0: sea = -sea
    k = max(1, int(L // step))
    for i in range(k):
        c = a + d * (L * (i + .5) / k + float(rng.uniform(-.22, .22)) * step) - sea * 16
        cranes.append([round(float(c[0]), 1), round(float(c[1]), 1), round(math.atan2(sea[0], sea[1]), 3), paint])
# yard gantries across some of the blocks
rtg = []
for k, ((ring, ang), *_) in enumerate(YARDS):
    if k < 11 and k % 2 == 0 or k == len(YARDS) - 1:
        d = np.array([math.cos(ang), math.sin(ang)]); n = np.array([-d[1], d[0]])
        u = np.array([p @ d for p in ring]); v = np.array([p @ n for p in ring])
        if k < 11:
            for f in (.27, .71):
                c = d * (u.min() + (u.max() - u.min()) * f) + n * (v.min() + v.max()) / 2
                rtg.append([round(float(c[0]), 1), round(float(c[1]), 1), round(math.atan2(n[0], n[1]), 3), round(float(v.max() - v.min()) + 6, 1)])
        else:
            poly = Polygon(ring)
            for across in np.arange(v.min() + 25, v.max() - 20, 46):
                line = poly.intersection(LineString([d * u.min() + n * across, d * u.max() + n * across]))
                if line.length < 60: continue
                c = line.interpolate(float(rng.uniform(.2, .8)), normalized=True)
                rtg.append([round(c.x, 1), round(c.y, 1), round(math.atan2(n[0], n[1]), 3), 36])
ships = []
for crop, p, q, kind in SHIPS:
    a, b = np.array(at(crop, *p)), np.array(at(crop, *q)); L = float(np.linalg.norm(b - a)); c = (a + b) / 2; d = (a - b) / L
    ships.append([round(float(c[0]), 1), round(float(c[1]), 1), round(math.atan2(d[0], d[1]), 3), round(L), round(min(48, max(22, L * .13))), kind])

aprons = [[[round(float(v), 1) for v in at(c, *q)] for q in pts] for c, pts in APRONS]
json.dump(dict(aprons=aprons, tanks=tanks, yards=yards, cranes=cranes, rtg=rtg, ships=ships), open(OUT, 'w'), separators=(',', ':'))
print('tanks', len(tanks), 'yards', len(yards), 'stacks', total, 'cranes', len(cranes), 'yard cranes', len(rtg), 'ships', len(ships), 'bytes', os.path.getsize(OUT))

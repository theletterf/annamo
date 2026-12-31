"""What makes the port's ground a port, for src/street/portDetail.js: the edge of the quays, floodlight masts, the new cars and trailers
waiting on the quays, rails, pipes, the walls round the tank farms and the ships that cities/barcelona/tools/port.py does not have.
usage: python cities/barcelona/tools/port_detail.py overture_dir          writes public/world/portdetail.json
overture_dir holds building.json, infrastructure.json, segment.json and water.json of tools/fetch/fetch_overture.py. Run cities/barcelona/tools/port.py and
cities/barcelona/tools/port_photo.py first: their files are read.
Car and trailer parks are TRACED BY HAND from the city's photograph; which place in them is taken, and by what color, is read off the
photograph. Cruise ships, ferries and the ships at anchor stand where ships usually do, which no data says."""
import sys, os, json, math, ast
import numpy as np, shapely
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
from PIL import Image
import frame as G
from overture import rows
from finished import each
from tiles import area, origin

SRC = sys.argv[1]; OUT = 'public/world/portdetail.json'
geom = lambda r: shapely.make_valid(shapely.transform(shapely.force_2d(shapely.geometry.shape(r['geometry'])), lambda c: G.many(c[:, 0], c[:, 1])))
text = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'port_photo.py')).read()
PORT = Polygon(ast.literal_eval(text[text.index('PORT = [') + 7:text.index(']\nP, TILE') + 1]))
ground = json.load(open('public/world/portground.json')); SIDE = ground['side']
port = json.load(open('public/world/port.json'))


def lines(g):
    return [x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'LineString' and x.length > 2]


def polys(g):
    return [x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'Polygon']


flat = lambda pts: [round(float(v), 1) for p in pts for v in p]

# the game's own land, from its tiles: floor and pavement
TILE = 400; parts, decks = [], []
near = PORT.buffer(500)
for k, t in each('public/world'):
    o = origin(k)
    if not near.intersects(shapely.box(*o, *(o + TILE))): continue
    decks += [(area(u[6][:1], o), u[0] * .1) for u in t.get('units') or [] if len(u[6][0]) > 5]
    parts += [area(p[:1], o) for p in (t.get('floor') or []) + (t.get('raised') or []) if len(p[0]) > 5]
land = shapely.union_all(parts).buffer(.4).buffer(-.4)
sea = shapely.union_all([geom(r) for r in rows(SRC, 'water') if r.get('class') in ('ocean', 'sea', 'dock') and r['geometry']['type'] != 'Point'])
shapely.prepare(sea); shapely.prepare(land)

# quays: the edges of the game's land that have the sea just outside, the land on the left
quays = []
wide = PORT.buffer(100)
for poly in polys(land):
    poly = shapely.geometry.polygon.orient(poly.simplify(.6), 1)
    for ring in [poly.exterior, *poly.interiors]:
        c = list(ring.coords); run = []
        for a, b in zip(c, c[1:]):
            d = math.dist(a, b)
            if d < .1: continue
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            out = ((b[1] - a[1]) / d, -(b[0] - a[0]) / d)  # right of the way, which is out of the land
            wet = wide.contains(shapely.points(*mid)) and any(sea.intersects(shapely.points(mid[0] + out[0] * k, mid[1] + out[1] * k)) for k in (5, 12))
            if wet: run += [a, b] if not run else [b]
            elif run: quays.append(run); run = []
        if run: quays.append(run)
quays = [q for q in quays if LineString(q).length > 25]

buildings = [geom(r) for r in rows(SRC, 'building') if r['geometry']['type'] != 'Point' and r.get('class') != 'parking']
# the car parks of several floors keep cars on their roofs: what of the game's houses stands on them, and how high
parking = shapely.union_all([geom(r) for r in rows(SRC, 'building') if r['geometry']['type'] != 'Point' and r.get('class') == 'parking'])
shapely.prepare(parking)
roofs = [(g, h) for g, h in decks if g.intersects(parking)]
roof_tree = STRtree([g for g, _ in roofs])


def roof(x, z):
    p = shapely.points(x, z)
    return max((roofs[k][1] for k in roof_tree.query(p, predicate='intersects')), default=0)
roads, rails = [], []
half = dict(motorway=10, trunk=9, primary=8, secondary=7, tertiary=6, residential=5, unclassified=5, service=3)
for r in rows(SRC, 'segment'):
    flags = r.get('road_flags') or r.get('rail_flags') or []
    under = any(v in f.get('values', []) for f in flags for v in ('is_tunnel', 'is_bridge', 'is_abandoned', 'is_disused'))
    if r.get('subtype') == 'road' and r.get('class') in half and not under: roads.append(geom(r).buffer(half[r['class']]))
    elif r.get('subtype') == 'rail' and r.get('class') in ('standard_gauge', 'unknown', 'narrow_gauge') and not under: rails.append(geom(r))
tanks = [shapely.points(x, z).buffer(r) for x, z, r, _ in port['tanks']]

def yard_shape(y):
    ang, pu, pv, turn, fx, fz, nv, nu, _ = y
    u = np.array([math.cos(ang), math.sin(ang)]); n = np.array([-u[1], u[0]]); o = np.array([fx, fz]) - u * pu / 2 - n * pv / 2
    return Polygon([o, o + u * nu * pu, o + u * nu * pu + n * nv * pv, o + n * nv * pv])


taken = buildings + tanks + roads + [yard_shape(y) for y in port['yards']] + [r.buffer(2.5) for r in rails]
tree = STRtree(taken)
free = lambda g: not len(tree.query(g, predicate='intersects'))

# the photograph, at 1.25 m a dot
pics = {}


def look(x, z):
    a, b = int(x // SIDE), int(z // SIDE)
    if [a, b] not in ground['pieces']: return None
    if (a, b) not in pics: pics[a, b] = np.asarray(Image.open(f'public/world/port-{a}_{b}.webp').convert('RGB'), float)
    p = pics[a, b]; s = p.shape[0] / SIDE
    return p[min(p.shape[0] - 1, int((z - b * SIDE) * s)), min(p.shape[1] - 1, int((x - a * SIDE) * s))]


# traced on crops of the photograph 1600 m wide and 1400 dots wide: west, north
CROP = dict(a=(-1600, 4800), b=(-800, 2400))
at = lambda c, px, py: np.array((CROP[c][0] + px * 1600 / 1400, CROP[c][1] + py * 1600 / 1400))
# (crop, four corners, the two dots a row runs between)
CARS = [('a', [(420, 915), (555, 972), (470, 1150), (335, 1105)], (335, 1105), (470, 1150)),
        ('a', [(335, 1112), (468, 1165), (385, 1320), (250, 1278)], (335, 1112), (468, 1165)),
        ('a', [(240, 840), (350, 885), (280, 1055), (168, 1015)], (168, 1015), (280, 1055)),
        ('a', [(125, 770), (192, 795), (130, 945), (62, 918)], (62, 918), (130, 945)),
        ('a', [(105, 522), (280, 600), (262, 642), (80, 570)], (105, 522), (280, 600)),
        ('a', [(70, 580), (255, 660), (225, 728), (45, 655)], (70, 580), (255, 660)),
        ('a', [(170, 1040), (330, 1105), (260, 1270), (110, 1220)], (170, 1040), (330, 1105)),
        ('a', [(478, 1228), (760, 1318), (722, 1398), (430, 1398)], (478, 1228), (760, 1318)),
        ('a', [(185, 45), (262, 62), (195, 335), (125, 300)], (125, 300), (195, 335)),
        ('a', [(95, 440), (232, 478), (200, 525), (75, 490)], (95, 440), (232, 478)),
        ('a', [(300, 480), (388, 500), (330, 605), (262, 570)], (262, 570), (330, 605)),
        ('b', [(815, 820), (915, 850), (885, 925), (790, 885)], (790, 885), (885, 925))]
TRAILERS = [('b', [(985, 505), (1095, 545), (990, 735), (895, 690)], (895, 690), (990, 735)),
            ('b', [(820, 1000), (895, 1000), (862, 1082), (812, 1068)], (812, 1068), (862, 1082)),
            ('b', [(1075, 1095), (1150, 1125), (1135, 1155), (1060, 1122)], (1060, 1122), (1135, 1155))]
PAINT = np.array([(232, 233, 232), (160, 163, 168), (45, 47, 52), (150, 42, 38), (38, 70, 120), (200, 196, 186), (92, 96, 100), (222, 223, 224)], float)


def park(spec, along, across, reach):
    """Lots as grids: [angle, pitch along the row, pitch across, x, z of the first place, rows, columns, one digit a place: 0 free, else its paint]."""
    out = []
    for crop, corners, p, q in spec:
        ring = [at(crop, *c) for c in corners]; d = at(crop, *q) - at(crop, *p); ang = math.atan2(d[1], d[0])
        u = np.array([math.cos(ang), math.sin(ang)]); n = np.array([-u[1], u[0]])
        local = np.array([[p @ u, p @ n] for p in ring]); lo, hi = local.min(0), local.max(0)
        nu, nv = int((hi[0] - lo[0]) // along), int((hi[1] - lo[1]) // across)
        first = u * (lo[0] + along / 2) + n * (lo[1] + across / 2); shape = Polygon(ring).buffer(1)
        cells, lifts = [], []
        for j in range(nv):
            for i in range(nu):
                c = first + u * i * along + n * j * across
                lifts.append(min(9, round(roof(*c))))
                body = LineString([c - n * reach, c + n * reach]).buffer(.9)
                got = [look(*(c + n * reach * k / 2 + u * m)) for k in (-2, -1, 0, 1, 2) for m in (-.6, .6)]
                if not shape.contains(shapely.points(*c)) or any(g is None for g in got) or not free(body): cells.append(0); continue
                got = np.array(got); lum = got.mean(1)
                if lum.std() < 13 and lum.mean() > 120: cells.append(0); continue  # bare ground
                c0 = np.median(got, 0)
                cells.append(1 + int(np.argmin(((PAINT - c0 * 1.05) ** 2).sum(1))))
        out.append([round(ang, 4), along, across, round(float(first[0]), 1), round(float(first[1]), 1), nv, nu, ''.join(map(str, cells)), ''.join(map(str, lifts))])
    return out


cars = park(CARS, 2.5, 5.6, 2.1)
trailers = park(TRAILERS, 3.6, 15.5, 6.2)

# floodlight masts over the open ground
masts = []
inland = land.buffer(-9) & PORT
shapely.prepare(inland)
x0, z0, x1, z1 = PORT.bounds
rng = np.random.default_rng(3)
for i, x in enumerate(np.arange(x0, x1, 105)):
    for z in np.arange(z0 + (i % 2) * 52, z1, 105):
        for _ in range(6):
            p = shapely.points(x + rng.uniform(-28, 28), z + rng.uniform(-28, 28))
            if inland.contains(p) and free(p.buffer(3)): masts.append([round(p.x, 1), round(p.y, 1)]); break

# rails, pipes and the walls round the tanks
shore = land.buffer(-1.5) & PORT.buffer(150)
rail = [flat(l.simplify(.4).coords) for r in rails for l in lines(r & shore)]
open_ground = shore - shapely.union_all(buildings).buffer(.5)
pipes = []
for r in rows(SRC, 'infrastructure'):
    if r.get('class') == 'pipeline' and r['geometry']['type'] in ('LineString', 'MultiLineString'):
        pipes += [flat(l.simplify(.5).coords) for l in lines(geom(r) & open_ground) if l.length > 8]
farm = shapely.union_all([t.buffer(8, 4) for t in tanks]).buffer(5).buffer(-5) & PORT
edge = farm.boundary & (open_ground.buffer(-1) - shapely.union_all(roads + [r.buffer(3) for r in rails] + [t.buffer(2.5) for t in tanks]))
bunds = [flat(l.simplify(1).coords) for l in lines(shapely.line_merge(edge)) if l.length > 14]

# ships that are not in port.json: [x, z, yaw, length, beam, kind] with kind 2 ferry, 3 cruise ship, 4 tug, 5 freighter at anchor
def ship(a, b, kind, beam=None):
    a, b = np.array(a, float), np.array(b, float); L = float(np.linalg.norm(b - a)); c = (a + b) / 2; d = (a - b) / L
    return [round(float(c[0]), 1), round(float(c[1]), 1), round(math.atan2(d[0], d[1]), 3), round(L), round(beam or min(40, max(8, L * .13))), kind]


north = lambda px, py: (px / .55 - 200, py / .55 + 800)
ships = [ship(north(1040, 690), north(984, 802), 3), ship(north(955, 862), north(878, 1018), 3),
         ship(north(915, 198), north(990, 248), 2), ship(north(590, 915), north(655, 946), 2), ship(north(680, 958), north(766, 1000), 2),
         ship(at('a', 255, 258), at('a', 222, 318), 4), ship(at('a', 352, 788), at('a', 402, 804), 4), ship(at('a', 434, 222), at('a', 488, 222), 4),
         ship(north(570, 932), north(540, 975), 4)]
# off the breakwater, waiting to come in
for x, z, a, L in ((2900, 2600, .4, 190), (3500, 4100, .7, 240), (2500, 5300, .2, 150), (3900, 6200, .5, 300), (3100, 7600, .3, 180)):
    ships.append(ship((x, z), (x + math.sin(a) * L, z + math.cos(a) * L), 5))

json.dump(dict(quays=[flat(q) for q in quays], masts=masts, cars=cars, trailers=trailers, rails=rail, pipes=pipes, bunds=bunds, ships=ships),
          open(OUT, 'w'), separators=(',', ':'))
print('quays', len(quays), round(sum(LineString(q).length for q in quays)), 'm, masts', len(masts),
      'cars', sum(len(c[-2]) - c[-2].count('0') for c in cars), 'trailers', sum(len(c[-2]) - c[-2].count('0') for c in trailers),
      'rails', len(rail), 'pipes', len(pipes), 'bunds', len(bunds), 'ships', len(ships), 'bytes', os.path.getsize(OUT))

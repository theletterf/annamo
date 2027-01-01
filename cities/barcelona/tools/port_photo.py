"""Finer pictures of the ground of the port and of the airport, for src/street/portGround.js: the city's aerial photograph (Ajuntament / ICGC, CC BY 4.0) at
1.25 m a dot, one piece for every square of 1600 m in which either lies. Their tiles wear it instead of pavement. The planes that stand in the
photograph of the airfield are painted out, as airport.js stands planes of its own there (run airport.py first).
usage: python cities/barcelona/tools/port_photo.py          writes public/world/port-I_J.webp and lists the pieces and tiles in public/world/portground.json"""
import json, urllib.request, urllib.parse, sys, os
import numpy as np, cv2, shapely
import frame as G
# the port's land, traced on the aerial photograph
PORT = [(886, 2295), (1273, 2091), (2000, 1909), (2000, 2409), (1364, 3000), (955, 4045), (682, 4045), (46, 4409), (682, 4409),
        (773, 6727), (46, 6727), (-318, 8000), (-1455, 8000), (-1000, 7364), (-1000, 6682), (-1364, 6000), (-1455, 5318), (-1273, 5045),
        (-1227, 4409), (-1000, 3909), (-864, 3773), (-591, 3455), (-318, 3318), (-91, 3000), (182, 2682), (500, 2409)]
A = json.load(open('public/world/airport.json'))
field = shapely.Polygon(A['field']).buffer(0)
P, TILE, SIDE, DOTS = shapely.union(shapely.Polygon(PORT), field), 400, 1600, 1280
city = json.load(open('public/world/city.json'))
tiles = [(i, j) for i, j in city['tiles'] if P.intersection(shapely.box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)).area > .3 * TILE * TILE]
pieces = sorted({(i * TILE // SIDE, j * TILE // SIDE) for i, j in tiles})
for a, b in pieces:
    x0, z0 = a * SIDE, b * SIDE
    c = np.array([G.utm(x, z) for x in (x0, x0 + SIDE) for z in (z0, z0 + SIDE)])
    e0, n0 = c.min(0) - 20; e1, n1 = c.max(0) + 20; m = SIDE / DOTS
    w, h = int((e1 - e0) / m), int((n1 - n0) / m)
    q = dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', LAYERS='ORTO', STYLES='', SRS='EPSG:25831',
             BBOX=f'{e0},{n1 - h * m},{e0 + w * m},{n1}', WIDTH=w, HEIGHT=h, FORMAT='image/jpeg')
    raw = urllib.request.urlopen('https://geo.bcn.cat/mapproxy/service?' + urllib.parse.urlencode(q), timeout=90).read()
    photo = cv2.imdecode(np.frombuffer(raw, np.uint8), 1)
    # from a dot of the piece to a dot of the photograph
    at = lambda u, v: (np.array(G.utm(x0 + u * m, z0 + v * m)) - (e0, n1)) / (m, -m)
    o = at(0, 0); M = np.column_stack([at(1, 0) - o, at(0, 1) - o, o])
    out = cv2.warpAffine(photo, M, (DOTS, DOTS), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # fuselage and wings of every plane that stands on this piece
    mask = np.zeros(out.shape[:2], np.uint8)
    for x, z, yaw, length, _ in A['planes']:
        f, r = np.array((np.sin(yaw), np.cos(yaw))), np.array((np.cos(yaw), -np.sin(yaw)))
        dots = lambda *v: np.round([((np.array((x, z)) + f * p * length + r * q * length) - (x0, z0)) / m for p, q in v]).astype(np.int32)
        cv2.fillPoly(mask, [dots((.6, .09), (.6, -.09), (-.62, -.2), (-.62, .2)), dots((.18, 0), (-.14, .54), (-.24, .54), (-.1, 0), (-.24, -.54), (-.14, -.54))], 255)
    if mask.any():
        out = cv2.inpaint(out, mask, 5, cv2.INPAINT_TELEA)
    cv2.imwrite(f'public/world/port-{a}_{b}.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 80])
    print(a, b, os.path.getsize(f'public/world/port-{a}_{b}.webp'))
# On the airfield the dark asphalt of the runways would pass for water in the photograph: its tiles are all dry.
dry = [t for t in tiles if field.contains(shapely.box(t[0] * TILE, t[1] * TILE, (t[0] + 1) * TILE, (t[1] + 1) * TILE).centroid)]
json.dump(dict(side=SIDE, pieces=[list(p) for p in pieces], tiles=[list(t) for t in tiles], dry=[list(t) for t in dry]), open('public/world/portground.json', 'w'), separators=(',', ':'))
print(len(tiles), 'tiles', len(pieces), 'pieces')
# on the airfield the photograph shows the ground as it is, dry between the runways: no lawn is laid over it there
from tiles import origin, poly
gone = 0
import glob, re
for f in glob.glob('public/world/*_*.json'):
    if not re.match(r'-?\d+_-?\d+\.json$', os.path.basename(f)):
        continue
    d, was = json.load(open(f)), gone
    for k, t in d.items():
        if tuple(map(int, k.split('_'))) not in tiles:
            continue
        o = origin(k)
        keep = [g for g in t.get('green', []) if poly(g[1], o).is_empty or not field.contains(poly(g[1], o).representative_point())]
        gone += len(t.get('green', [])) - len(keep)
        if 'green' in t:
            t['green'] = keep
    if gone != was:
        open(f, 'w').write(json.dumps(d, separators=(',', ':'), ensure_ascii=False))
print(gone, 'lawns of the airfield left to the photograph')

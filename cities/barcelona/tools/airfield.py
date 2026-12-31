"""Readies Overture's map of El Prat for tools/world/town.sh: on the airfield the ground between the runways is grass and not pavement, and the
service roads that cross aprons and taxiways are no streets, so that no kerb is drawn over them.
usage: python cities/barcelona/tools/airfield.py overture_dir      changes land_use.json and segment.json there, once; keep the download"""
import sys, json, shapely
from shapely.geometry import shape, mapping

D = sys.argv[1]
load = lambda n: json.load(open(f'{D}/{n}.json'))
I, LU, S = load('infrastructure'), load('land_use'), load('segment')
geom = lambda r: shapely.make_valid(shape(r['geometry']))
of = lambda *c: [geom(r) for r in I['rows'] if r.get('class') in c]
# a degree of latitude, near enough for margins
m = lambda v: v / 100000
fields = shapely.union_all([g for g in of('international_airport') if 'Polygon' in g.geom_type])
assert not fields.is_empty, 'no airport in infrastructure.json'
paved = shapely.union_all([g.buffer(m(35)) for g in of('runway', 'stopway')] + [g.buffer(m(16)) for g in of('taxiway', 'taxilane')]
                          + of('apron'))
assert not any(r.get('subtype') == 'airfield' for r in LU['rows']), 'already done'
built = shapely.union_all([geom(r) for r in LU['rows'] if r.get('class') in ('parking', 'garages') and 'olygon' in r['geometry']['type']])
green = fields.difference(paved).difference(built)
x0, y0, x1, y1 = green.bounds
LU['rows'].append(dict(subtype='airfield', **{'class': 'grass'}, geometry=mapping(green), bbox=dict(xmin=x0, ymin=y0, xmax=x1, ymax=y1)))
airside = paved.buffer(m(25)).intersection(fields)
before = len(S['rows'])
S['rows'] = [r for r in S['rows'] if not (r.get('class') == 'service' and geom(r).intersection(airside).length > .5 * geom(r).length)]
json.dump(LU, open(f'{D}/land_use.json', 'w'))
json.dump(S, open(f'{D}/segment.json', 'w'))
print('grass', round(green.area * 9280, 2), 'km2 about; service roads taken out', before - len(S['rows']))

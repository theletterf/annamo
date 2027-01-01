"""Barcelona: bus paths, timetables and metro access points from operator GTFS (tools/transit.py runs it).
Run from the root with a cache directory as the first argument. With --add, after the map has grown: only add what the game lacks.
"""
import csv
import datetime as dt
import io
import json
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from shapely.geometry import LineString, Point
from shapely.ops import substring
import frame
from freeze_timetable import freeze
from metro_access import fit

FEEDS = {
    'tmb': 'https://files.mobilitydatabase.org/mdb-2359/latest.zip',
    'amb': 'https://www.ambmobilitat.cat/OpenData/google_transit.zip',
    'fgc': 'https://files.mobilitydatabase.org/mdb-1856/latest.zip'
}
world = Path('public/world')
tiles = {tuple(t) for t in json.loads((world/'city.json').read_text())['tiles']}
def inside(x,z):
    return (int(x//400),int(z//400)) in tiles

# A station is spelled as the metro lines spell it, whatever capitals a feed uses.
SPELLED = {s[0].casefold(): s[0] for l in json.loads((world/'subway.json').read_text()) for w in l['ways'] for s in w['stops']}

# Where a feed and the metro lines call one station by different names.
ALIAS = {'Cornellà Riera':'Cornellà-Riera','Bellvitge':'Bellvitge Rambla Marina','Av. Carrilet':'Avinguda Carrilet',"L'Hospitalet Av. Carrilet":'Avinguda Carrilet','Can Tries | Gornal':'Can Tries - Gornal'}

def add(old_metro,old,metro,data):
    """What is new beyond what the game has: the stations it lacked and the buses of paths it lacked. The rest stays as it is, and so do stop names and recordings."""
    have = {(r[2],r[0],r[1]) for r in old_metro}
    metro = old_metro+[r for r in metro if (r[2],r[0],r[1]) not in have]
    paths = {tuple(p):n for n,p in enumerate(old['paths'])}
    times = {tuple(t):n for n,t in enumerate(old['times'])}
    patterns = {}
    known = set(paths)
    for days,start,pattern,timing in data['trips']:
        op,number,path,*rest = data['patterns'][pattern]
        key = tuple(data['paths'][path])
        if key in known or rest[0][-1]<=rest[0][0]: continue   # a shape that ends before its stops begin puts them all on one spot
        if pattern not in patterns:
            if key not in paths:
                paths[key] = len(old['paths'])
                old['paths'].append(data['paths'][path])
            patterns[pattern] = len(old['patterns'])
            old['patterns'].append([op,number,paths[key],*rest])
        t = tuple(data['times'][timing])
        if t not in times:
            times[t] = len(old['times'])
            old['times'].append(data['times'][timing])
        old['trips'].append([days,start,patterns[pattern],times[t]])
    old['trips'].sort(key=lambda t:t[1:])
    return metro,old

def seconds(hms):
    if not hms: return None
    h,m,s = map(int,hms.split(':'))
    return 3600*h+60*m+s

def coords(rows,prefix):
    return frame.many([float(r[prefix+'_lon']) for r in rows],
                      [float(r[prefix+'_lat']) for r in rows])

def pack(a):
    flat = np.rint(np.asarray(a)*10).astype(int)
    flat[1:] -= flat[:-1].copy()
    return flat.flatten().tolist()

def generate(cache,keep=False):
    cache.mkdir(parents=True,exist_ok=True)
    metro = []
    data = dict(paths=[],patterns=[],times=[],services=[],trips=[],dates={})
    timing, patterns = {}, {}
    for op,url in FEEDS.items():
        path = cache/(op+'.zip')
        if not path.exists():
            urllib.request.urlretrieve(url,path)
        z = ZipFile(path)
        def read(name):
            with z.open(name+'.txt') as f:
                yield from csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig'))
        routes = {r['route_id']:r for r in read('routes')}
        stops = {r['stop_id']:r for r in read('stops')}
        pos = dict(zip(stops,coords(list(stops.values()),'stop')))
        rail, bus = {}, {}
        for r in read('trips'):
            route = routes[r['route_id']]
            if route['route_type']=='1':
                rail[r['trip_id']] = route['route_short_name']
            elif op!='fgc' and route['route_type']=='3':
                bus[r['trip_id']] = (route['route_short_name'],r['service_id'],r['shape_id'])
        shapes = defaultdict(list)
        if bus:
            points = list(read('shapes'))
            for r,p in zip(points,coords(points,'shape_pt')):
                shapes[r['shape_id']].append((int(r['shape_pt_sequence']),p))
        lines = {}
        for key,points in shapes.items():
            track = [p for _,p in sorted(points,key=lambda x:x[0])]
            if not any(inside(*p) for p in track): continue
            line = LineString(track).simplify(.55)
            lines[key] = (len(data['paths']),line)
            data['paths'].append(pack(line.coords))
        rail_lines, runs = defaultdict(set),defaultdict(list)
        for r in read('stop_times'):
            trip,s = r['trip_id'],r['stop_id']
            if trip in rail:
                rail_lines[stops[s]['parent_station'] or s].add(rail[trip])
            elif trip in bus and bus[trip][2] in lines:
                runs[trip].append((int(r['stop_sequence']),s,seconds(r['arrival_time'])))
        for s,r in stops.items():
            mode = r.get('location_type')
            if mode != ('1' if op=='fgc' else '2'): continue
            station = r['parent_station'] or s
            x,z0 = pos[s]
            if not rail_lines[station] or not inside(x,z0): continue
            name = stops[station]['stop_name'].removeprefix('Barcelona - ')
            name = SPELLED.get(name.casefold(),name)
            name = ALIAS.get(name,name)
            kind = 'station' if op=='fgc' else 'lift' if 'ascensor' in r['stop_name'].lower() else 'stairs'
            metro.append([round(x,1),round(z0,1),name,sorted(rail_lines[station]),kind])
        if not bus: continue
        info = next(read('feed_info'))
        data['dates'][op] = [info['feed_start_date'],info['feed_end_date']]
        dates = defaultdict(set)
        for r in read('calendar'):
            day = dt.datetime.strptime(r['start_date'],'%Y%m%d').date()
            end = min(r['end_date'],info['feed_end_date'])
            while day.strftime('%Y%m%d')<=end:
                if r[day.strftime('%A').lower()]=='1': dates[r['service_id']].add(day.strftime('%Y%m%d'))
                day+=dt.timedelta(days=1)
        for r in read('calendar_dates'):
            s=dates[r['service_id']]
            (s.add if r['exception_type']=='1' else s.discard)(r['date'])
        service = {}
        for trip,st in runs.items():
            number,svc,shape = bus[trip]
            if svc not in service:
                service[svc] = len(data['services'])
                data['services'].append(sorted(dates[svc]))
            st.sort()
            if len(st)<2 or st[0][2] is None or st[-1][2] is None or st[-1][2]<=st[0][2]: continue
            key = (op,shape,number,tuple((seq,s) for seq,s,_ in st))
            if key not in patterns:
                index,line = lines[shape]
                dist = []
                for _,s,_ in st:
                    p = Point(pos[s])
                    d = line.project(p)
                    # The first stop of a round trip lies at both ends: it belongs to the way out.
                    if not dist and d>line.length/2:
                        half = substring(line,0,line.length/2)
                        if half.distance(p)<line.distance(p)+30: d = half.project(p)
                    # A stop near both ends of a loop belongs to its later pass.
                    if dist and d<dist[-1]+1:
                        start = min(line.length,dist[-1]+1)
                        rest = substring(line,start,line.length)
                        d = start+(rest.project(p) if rest.geom_type=='LineString' else 0)
                    dist.append(d)
                patterns[key] = len(data['patterns'])
                data['patterns'].append([op,number,index,[round(d,1) for d in dist],
                                         [[seq,s] for seq,s,_ in st] if op=='amb' else []])
            t = st[0][2]
            offsets = [a-t if a is not None else None for _,_,a in st]
            distances = data['patterns'][patterns[key]][3]
            # TMB publishes times only at timing points. Fill the intervening
            # stops proportionally to distance along the shape.
            prev = 0
            for i,v in enumerate(offsets):
                if v is None or not i: continue
                span = max(.1,distances[i]-distances[prev])
                for j in range(prev+1,i):
                    f = (distances[j]-distances[prev])/span
                    offsets[j] = round(offsets[prev]+f*(v-offsets[prev]))
                prev = i
            offsets = tuple(offsets)
            if offsets not in timing:
                timing[offsets] = len(data['times'])
                data['times'].append(offsets)
            data['trips'].append([service[svc],t,patterns[key],timing[offsets],trip if op=='amb' else ''])
        print(op,len(lines),'paths,',len(runs),'trips')
    fit(world,metro)
    data = freeze(data)
    if keep:
        metro,data = add(*(json.loads((world/f'{n}.json').read_text()) for n in ('metro','buses')),metro,data)
    for key,obj in [('metro',metro),('buses',data)]:
        (world/(key+'.json')).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
    print(len(metro),'metro locations',len(data['trips']),'trips')

if __name__=='__main__':
    generate(Path(sys.argv[1]),'--add' in sys.argv)

"""Metro, trams and buses from two open sources: tracks, stations and platforms in Overture (OpenStreetMap), and the city's GTFS timetable.
Runs on the finished squares and may run again.

CITY=<city> python tools/world/build_transit.py metro OVERTURE_DIR             subway.json, metro.json
CITY=<city> python tools/world/build_transit.py lines OVERTURE_DIR GTFS.zip    tram.json, platforms.json, buses.json
then   CITY=<city> node tools/transit/snap_stops.mjs --write && CITY=<city> node tools/transit/bus_names.mjs OVERTURE_DIR/stops.json --write    buses halt at their shelters; bus_names.json
OVERTURE_DIR comes from tools/fetch/fetch_overture.py with the layers `segment` and `infrastructure`, over a box as far as the lines run.

What a city knows is in cities/<city>/transit.json: `lines` {name: [colour, stations in order]}, `street` {station: what its entrances call it},
`spots` {station: [lines, [[x, z]]]} where people go down (they are not in Overture), `not_metro` words in the names of tracks that are no metro's,
`operators` {a word of an agency's name: the code in the game} with `operator` for the rest, and `abbreviations`, `saints` and `lower` to write
stop names as people do. Without `lines` there is no metro and the first part is skipped; trams and buses need only the timetable.
A city whose data come another way overrides all of it in cities/<city>/tools/transit.py, with a function build(ARGS).

Metro     tracks, stations and platforms of OpenStreetMap (ODbL); tools/transit/metro_access.py finds each entrance the nearest room on a pavement.
Trams     whole lines, laid on the rails of OpenStreetMap. Platforms where OpenStreetMap has one and neither houses nor lanes are in the way.
Buses     only the stretch of each trip that crosses the map, from the stop before it to the stop after."""
import bisect,collections as C,csv,datetime as dt,io,json,math,os,re,sys,zipfile
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,shape
from shapely.ops import substring,unary_union
import frame as G, metro_lines as M
from freeze_timetable import freeze
from metro_access import fit
from pathlib import Path
from finished import each
from overture import name as label,rows,tags as label_tags
from repo import ROOT,own,world
from tiles import area,origin,run
from rails import follower,refit
W=world(); KNOWN=os.path.join(ROOT,'cities',G.CITY,'transit.json')
CITY=json.load(open(KNOWN)) if os.path.exists(KNOWN) else {}
def dump(n,d): p=f'{W}/{n}.json'; json.dump(d,open(p,'w'),ensure_ascii=False,separators=(',',':')); print(n,os.path.getsize(p)//1000,'kB')

LINES=CITY.get('lines',{}); STREET=CITY.get('street',{}); SPOTS=CITY.get('spots',{})
def other(line,name):
    """Tracks that belong to somebody else: another line, or a railway that runs beside this one."""
    return bool(name) and (name.startswith('Metro ') and name!='Metro '+line[0] and name!='Metro '+line or any(w in name for w in CITY.get('not_metro',[])))
def metro(OV):
    if not LINES: return print(G.CITY,'has no metro lines in transit.json')
    wkb=lambda r:{**r,'geometry':shapely.to_wkb(shape(r['geometry']))}
    rails=[wkb(r) for r in rows(OV,'segment') if r.get('subtype')=='rail' and r.get('class') in('subway','unknown')]; spots=[wkb(r) for r in rows(OV,'infrastructure') if r.get('class') in('platform','subway_station')]
    M.build(rails,spots,LINES,W+'/subway.json',STREET,other)
    found=[[x,z,n,re.findall('[A-Z]1?',l),'stairs'] for n,(l,at) in SPOTS.items() for x,z in at]; fit(Path(W),found,30); dump('metro',found)
    for r in found: print(r[2],r[:2],'->',(r[8],round(math.hypot(r[5]+400*math.floor(r[0]/400)-r[0],r[6]+400*math.floor(r[1]/400)-r[1]),1)) if len(r)>8 else 'map only')

# ---- timetable
SHORT=CITY.get('abbreviations',{}); SAINTE=set(CITY.get('saints',[])); LOW=set(CITY.get('lower',[]))
def readable(name):
    """A stop as people write it: with `abbreviations` spelled out, "P.ZA CAVOUR (H)" is Piazza Cavour. Two streets stay apart by a slash."""
    def word(m):
        w=m[0]
        if w in SHORT: return 'Santa' if w=='S.' and re.match(r'\s*(\w+)',name[m.end():]) and re.match(r'\s*(\w+)',name[m.end():])[1] in SAINTE else SHORT[w]
        if re.fullmatch(r'X{0,3}(IX|IV|V?I{0,3})',w): return w
        low=re.sub(r"([aeiou])'$",lambda v:'àèìòù'['aeiou'.index(v[1])],w.lower()) if len(w)>3 else w.lower()
        return low if low in LOW and m.start() and name[m.start()-1]!='/' else re.sub(r"(^|[.'])(\w)",lambda v:v[1]+v[2].upper(),low)
    name=re.sub(r'\s*\((M[ABC]|H|FS|FL)[^)]*\)?|\s*-\s*TEMPORANEAMENTE SOPPRESSA','',name); name=re.sub(r'\s+',' ',name).strip()
    return name if name!=name.upper() else re.sub(r"[^\s/]+",word,name).replace('/',' / ').replace('San O',"Sant'O").replace('San Apostoli','Santi Apostoli').replace("D'I","d'I")
TILES={tuple(t) for t in json.load(open(W+'/city.json'))['tiles']}; X0,Z0=(v*G.TILE for v in map(min,zip(*TILES))); X1,Z1=((v+1)*G.TILE for v in map(max,zip(*TILES))); MAP=unary_union([shapely.box(i*G.TILE,j*G.TILE,(i+1)*G.TILE,(j+1)*G.TILE) for i,j in TILES]); NEAR=MAP.buffer(150); shapely.prepare(NEAR)
def seconds(t):
    if not t.strip(): return None
    h,m,s=map(int,t.split(':')); return h*3600+m*60+s
def pack(a): a=np.rint(np.asarray(a)*10).astype(int); a[1:]-=a[:-1].copy(); return a.ravel().tolist()
def intern(table,index,item):
    k=json.dumps(item)
    if k not in index: index[k]=len(table); table.append(item)
    return index[k]
def along(line,points):
    """How far along a line each stop lies, every one after the last: a stop near both ends of a loop belongs to its later pass."""
    o=[]
    for p in points:
        a=min(line.length,o[-1]+1) if o else 0; near=substring(line,a,line.length if not o else min(line.length,a+max(1500,3*Point(p).distance(line.interpolate(o[-1])))))
        o.append(a+(near.project(Point(p)) if near.geom_type=='LineString' else 0))
    return o
def gaps(times,dist):
    """Times at the stops between two that have one, by the way between them."""
    t=list(times); known=[i for i,v in enumerate(t) if v is not None]
    for a,b in zip(known,known[1:]):
        for i in range(a+1,b): t[i]=round(t[a]+(t[b]-t[a])*(dist[i]-dist[a])/max(.1,dist[b]-dist[a]))
    return t
def feed(path):
    z=zipfile.ZipFile(path); where={os.path.basename(n):n for n in z.namelist()}
    def read(name):
        if name+'.txt' not in where: return
        with z.open(where[name+'.txt']) as f: yield from csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig'))
    ops={a.get('agency_id',''):next((code for w,code in CITY.get('operators',{}).items() if w in a['agency_name'].lower()),CITY.get('operator',a.get('agency_id') or 'city')) for a in read('agency')}; print('operators',{a['agency_name']:a.get('agency_id') for a in read('agency')})
    routes={r['route_id']:(ops.get(r.get('agency_id',''),next(iter(ops.values()),'city')),r['route_short_name'] or r['route_long_name'],int(r['route_type'])) for r in read('routes')}; print('routes by kind',C.Counter(r[2] for r in routes.values()))
    ids=list(read('stops')); pos=dict(zip((s['stop_id'] for s in ids),G.many(np.array([float(s['stop_lon']) for s in ids]),np.array([float(s['stop_lat']) for s in ids])))); names={s['stop_id']:readable(s['stop_name']) for s in ids}
    dates=C.defaultdict(set)
    for r in read('calendar'):
        day,end=(dt.datetime.strptime(r[k],'%Y%m%d').date() for k in('start_date','end_date'))
        while day<=end:
            if r[day.strftime('%A').lower()]=='1': dates[r['service_id']].add(day.strftime('%Y%m%d'))
            day+=dt.timedelta(1)
    for r in read('calendar_dates'): (dates[r['service_id']].add if r['exception_type']=='1' else dates[r['service_id']].discard)(r['date'])
    pts=C.defaultdict(list)
    for r in read('shapes'): pts[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lon']),float(r['shape_pt_lat'])))
    shapes={}
    for k,p in pts.items():
        q=np.array(sorted(p)); q=G.many(q[:,1],q[:,2])
        if len(q)>1 and MAP.intersects(l:=LineString(q)) and l.length: shapes[k]=l.simplify(.4)
    trips={}
    for r in read('trips'):
        op,line,kind=routes[r['route_id']]; kind='tram' if kind==0 or 900<=kind<1000 else 'bus' if kind in(3,11) or 700<=kind<900 else None
        if kind and r.get('shape_id') in shapes and dates.get(r['service_id']): trips[r['trip_id']]=(kind,op,line,r['service_id'],r['shape_id'])
    calls=C.defaultdict(list)
    for r in read('stop_times'):
        if r['trip_id'] in trips: calls[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],seconds(r['arrival_time'] or r['departure_time'])))
    every=sorted(set().union(*dates.values())); print('from',every[0],'to',every[-1],len(shapes),'shapes on the map',C.Counter(t[0] for t in trips.values()),'trips')
    return trips,calls,shapes,pos,names,dates,[every[0],every[-1]]
def table(kind,F,on_rails=None):
    trips,calls,shapes,pos,names,dates,span=F; data=dict(paths=[],patterns=[],times=[],services=[],trips=[],dates={}); I=C.defaultdict(dict); known={}; bad=C.Counter()
    for t,(k,op,line,svc,sh) in trips.items():
        if k!=kind: continue
        st=sorted(calls[t]); stops=tuple(s for _,s,_ in st); key=(op,line,sh,stops)
        if len(st)<2 or st[0][2] is None or st[-1][2] is None or st[-1][2]<=st[0][2]: bad['no times']+=1; continue
        if key not in known:
            l=shapes[sh]; d=along(l,[pos[s] for s in stops]); off=max(Point(pos[s]).distance(l.interpolate(v)) for s,v in zip(stops,d)); bad['stops over 60 m off their line']+=off>60; a,b=0,len(d)-1
            if kind=='bus':
                q=np.array(l.segmentize(5).coords); far=np.r_[0,np.hypot(*np.diff(q,axis=0).T).cumsum()]; c=far[shapely.contains_xy(NEAR,q)]; known[key]=None   # measured along the line: one that comes back the same way passes a point twice
                if not len(c): continue
                a=max(0,bisect.bisect_right(d,min(c))-1); b=min(len(d)-1,bisect.bisect_left(d,max(c)))
                if b<=a: continue
                l=substring(l,d[a],d[b])
                if l.length<30: continue
            path=np.array(l.coords); dist=[v-d[a] if kind=='bus' else v for v in d[a:b+1]]; more=[]
            if on_rails: q,o,n,on=on_rails(path); print(line,names[stops[0]],'-',names[stops[-1]],'on rails',round(float(on),2),'moved',round(float(np.median(np.hypot(*(o-q).T))),1)); dist=refit(dist,path,n); path=n; more=[[names[s] for s in stops]]
            p=intern(data['patterns'],I['p'],[op,line,intern(data['paths'],I['l'],pack(path)),[round(v,1) for v in dist],*more]); known[key]=(p,a,b,d)
        if not known[key]: continue
        p,a,b,d=known[key]; T=gaps([v for *_,v in st],d)[a:b+1]
        if T[-1]<=T[0]: bad['no times']+=1; continue
        data['trips'].append([intern(data['services'],I['s'],sorted(dates[svc])),T[0],p,intern(data['times'],I['t'],[v-T[0] for v in T])]); data['dates'][op]=span
    print(kind,'left out or odd',dict(bad)); return freeze(data)
def raster(line): return [(a,b,False) for a,b in zip(*(lambda q:(q,q[1:]))(np.array(line.coords))) if np.hypot(*(b-a))>.05]
def lines(OV,GTFS):
    F=feed(GTFS); json.dump([[round(x,1),round(z,1),F[4][s]] for s,(x,z) in F[3].items() if MAP.contains(Point(x,z))],open(OV+'/stops.json','w'),ensure_ascii=False); T=[G.geom(r) for r in rows(OV,'segment') if r.get('class')=='tram']; tram=table('tram',F,follower([s for g in T for s in raster(g)])); dump('tram',tram); dump('buses',table('bus',F)); dump('platforms',platforms(OV,tram))
def platforms(OV,tram):
    track=unary_union([LineString(run(p,0)) for p in tram['paths']]).intersection(MAP.buffer(100)) if tram['paths'] else None; out=[]; why=C.Counter()
    if track is None: return out
    room=track.buffer(1.3); shapely.prepare(track); solid=[]; raised=[]
    for k,t in each(W):
        o=origin(k)
        if track.distance(shapely.box(*o,*(o+400)))>10: continue
        solid+=[area(u[6][:1],o) for u in t.get('units',[]) if len(u[6][0])>5]; raised+=[Polygon(run(p[0],o),[run(h,o) for h in p[1:] if len(h)>5]).buffer(0) for p in t.get('raised',[]) if len(p[0])>5]
        for e in t.get('edges',[]):
            l=LineString(run(e[5],o)) if len(e[5])>3 else None
            if l and l.length>.5: own=[v/10 for v in e[6]]; solid+=[(l.offset_curve(v) if v else l).buffer(1.05,cap_style='flat') for v in own+([] if e[2] else [-v for v in own])]
    solid=shapely.STRtree(solid); kerb=shapely.STRtree(raised)
    for r in rows(OV,'infrastructure'):
        tags=label_tags(r)
        if r['class']!='platform' or tags.get('tram')!='yes' and tags.get('railway')!='platform' or tags.get('subway')=='yes' or tags.get('train')=='yes' or r['geometry']['type']!='LineString': continue
        if not MAP.contains(Point(G.ll(*r['geometry']['coordinates'][0]))): continue
        g=G.geom(r); m=g.interpolate(.5,normalized=True)
        if not MAP.contains(m) or g.distance(track)>4: why['by no line that runs']+=1; continue
        p,q=np.array(g.coords[0]),np.array(g.coords[-1]); u=q-p; L=np.hypot(*u); u/=L or 1
        if L<12: why['short']+=1; continue
        n=track.interpolate(track.project(m)); z=np.array([-u[1],u[0]]); z=-z if z@np.array([n.x-m.x,n.y-m.y])<0 else z; c=(p+q)/2; h=min(L/2,16); edge=np.array([n.x,n.y])-z*1.4; c=c+z*((edge-c)@z)   # its edge lies by the doors
        R=Polygon([c+u*a+z*b for a,b in((-h,-2.2),(h,-2.2),(h,0),(-h,0))])
        if R.intersection(room).area>.8: why['in the way of the trams']+=1; continue
        if sum(raised[i].intersection(R).area for i in kerb.query(R))>.5*R.area: why['pavement already']+=1; continue
        if len(solid.query(R,predicate='intersects')): why['houses or lanes there']+=1; continue
        ring=np.round(np.array(R.exterior.coords)[:-1]*10).astype(int); out.append([label(r),np.diff(ring,axis=0,prepend=0).ravel().tolist(),[]]); why['built']+=1
    print('platforms',dict(why)); return out
def main(*args):
    found=own(G.CITY,'transit')
    if found: return found.build(list(args))
    if len(args)<2 or args[0] not in('metro','lines'): sys.exit(__doc__)
    {'metro':metro,'lines':lines}[args[0]](*args[1:])
if __name__=='__main__': main(*sys.argv[1:])

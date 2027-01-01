"""The city of other times: for each period one world/history-<id>.json with the ground plans that archaeologists date to it, and world/history.json, which lists the periods.

    CITY=roma uv run --project tools python tools/fetch/fetch_history.py [FOLDER]

The plans lie flat in metres and take their height from the ground in the game, so this need not run again after a rebuild of the squares.

cities/<city>/history.json says where the plans are (two layers of a WFS), which periods there are, what the kinds of remains are called and which have a name and a story.
Only what the survey dates is used, and only with an outline: marks that stand for a find without showing its shape stay out, and so does what ran below ground.
Where several reconstructions of one building lie over each other within a period, the latest is kept. FOLDER keeps the answers of the service for the next run.

history.json:       {source, periods: [{id, name, from, to, about, marble?}]}
history-<id>.json:  {origin, kinds, places: [{name, about, from?, to?, x, z, sure, guess, hull?}], plans: [[place or -1, kind, from, to, drawn, [ring, ...]], ...], marble: [ring, ...]}
                    from and to are missing where the survey gives no closer date than all of Roman times; hull is the ground a place covers
                    drawn: 0 surveyed, 1 supposed, 2 a road; rings in decimetres, each point counted from the one before it, the first from `origin` (metres)"""
import json,sys,urllib.parse,urllib.request
from collections import defaultdict
from pathlib import Path
import frame as G, finished
import shapely
from repo import ROOT
SURVEYED,SUPPOSED,ROAD=0,1,2
SHAPED=('strutture','rivestimenti pavimentali')   # remains that have a plan: structures and floors
FINE=.12                                           # m: what the outlines may be off after thinning them out
LEAST=.25                                          # m2: smaller pieces are left out
CHRISTIAN=200                                      # no church is older
EDGE=10                                            # years that a date has to reach into a period to count for it
CELL=200                                           # m: larger plans are cut along a grid this wide, so that the game can draw them by parts
BROAD,LINE=3,.5                                    # m: wider than this is no line, and how wide its edge is drawn
SAME=.5                                            # share of a reconstruction covered by a later one that replaces it

def fetch(source,layer,box,keep):
    """All records of a layer in `box`."""
    kept=keep and Path(keep)/(layer.split(':')[1]+'.json')
    if kept and kept.exists(): return json.loads(kept.read_text())['features']
    west,south,east,north=box
    query=urllib.parse.urlencode({'service':'WFS','version':'2.0.0','request':'GetFeature','typeNames':layer,'outputFormat':'application/json','srsName':'EPSG:4326','bbox':f'{south},{west},{north},{east},urn:ogc:def:crs:EPSG::4326'})
    with urllib.request.urlopen(f"{source['wfs']}?{query}",timeout=180) as answer: text=answer.read()
    found=json.loads(text)
    if found.get('numberMatched',0)>len(found['features']): sys.exit(f'{layer}: the service sent only a part')
    if kept: kept.parent.mkdir(parents=True,exist_ok=True); kept.write_bytes(text)
    return found['features']

def polygons(shape,least=LEAST):
    """The outlines of a shape, thinned out, without crumbs."""
    thin=shapely.make_valid(shapely.make_valid(shape).simplify(FINE))
    parts=[p for g in getattr(thin,'geoms',[thin]) for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>=least]
    return shapely.MultiPolygon(parts)

def pieces(shape):
    """A shape as it is, or cut along the grid if it is large."""
    a,b,c,d=shape.bounds
    if max(c-a,d-b)<CELL: return [shape]
    cells=[shapely.box(i*CELL,j*CELL,(i+1)*CELL,(j+1)*CELL) for i in range(int(a//CELL),int(c//CELL)+1) for j in range(int(b//CELL),int(d//CELL)+1)]
    cut=[polygons(shape.intersection(cell)) for cell in cells if shape.intersects(cell)]
    return [s for s in cut if not s.is_empty]

def lines(shape):
    """What is cut into the marble. Some records are whole rooms or courts instead of lines: of those only the edge is drawn."""
    return polygons(shapely.union_all([p if p.buffer(-BROAD/2).is_empty else p.difference(p.buffer(-LINE,join_style='mitre')) for p in polygons(shape,0).geoms]),0)

def within(a,b,period):
    """Whether the years a to b fall into a period, or reach well into it."""
    lo,hi=max(a,period['from']),min(b,period['to'])
    return hi-lo>=EDGE or (period['from']<=a and b<period['to'])

class Finds:
    """What the survey has, with the names of the city's list."""
    def __init__(self,told,features):
        self.told=told; self.all=[]; known={}
        for i,p in enumerate(told['places']):
            for key in (*p.get('found',()),*p.get('records',())): known[key]=i
        seen=set(); frame=shapely.MultiPoint([G.ll(x,y) for x in told['box'][::2] for y in told['box'][1::2]]).envelope
        for f in features:
            p=f['properties']; kind=(p['definizione_specifica1'] or '').strip()
            place=known.get(p['pa_sys_id'],known.get((p['def_interpretativa'] or '').strip()))
            if p['anno_da'] is None or p['anno_a'] is None or p['def_oggettiva'] not in SHAPED or p['rappresentazione']=='simbolico' or kind in told['below'] or 'CONTEMPORANEA' in p['categoria']: continue
            if kind in told['christian'] and p['anno_da']<CHRISTIAN: continue   # a wide guess at the date, not a church of the kings
            shape=polygons(G.geom(f).intersection(frame) if G.geom(f).is_valid else shapely.make_valid(G.geom(f)).intersection(frame))
            if shape.is_empty: continue
            if place is not None: seen.add(place)
            guess='ricostruttiva' in p['tipo_pa'] or p['georef']=='ricostruito' or p['rappresentazione']=='schematico'
            self.all.append({'place':-1 if place is None else place,'kind':told['kinds'].get(kind,told['unknown']),'from':p['anno_da'],'to':max(p['anno_da'],p['anno_a']),'shape':shape,
                'guess':'ricostruttiva' in p['tipo_pa'],'drawn':ROAD if kind in told['roads'] else SUPPOSED if guess else SURVEYED})
        for i,p in enumerate(told['places']):
            if i not in seen: sys.exit(f"the survey has nothing that can be drawn for {p['name']}")

    def of(self,period):
        """The finds of a period, without the reconstructions that a later one replaces."""
        def fits(f):
            only=self.told['places'][f['place']].get('periods') if f['place']>=0 else None
            return within(f['from'],f['to'],period) and (not only or period['id'] in only)
        now=[f for f in self.all if fits(f)]; guesses=[f for f in now if f['guess'] and f['drawn']!=ROAD]; old=set()
        for f in guesses:
            hull=f['shape'].convex_hull
            if any(g is not f and (g['from'],g['to'])>(f['from'],f['to']) and g['shape'].convex_hull.intersection(hull).area>SAME*hull.area for g in guesses): old.add(id(f))
        return [f for f in now if id(f) not in old]

def ring(line,origin):
    """A ring in decimetres, each point counted from the one before."""
    x,z=(round(v*10) for v in origin); out=[]
    for a,b in list(line.coords)[:-1]: p,q=round(a*10),round(b*10); out+=[p-x,q-z]; x,z=p,q
    return out
def rings(shape,origin): return [[ring(r,origin) for r in (p.exterior,*p.interiors)] for p in shape.geoms]

def sheet(told,finds,period,marble,origin):
    """The file of one period."""
    kinds=sorted({f['kind'] for f in finds}); groups=defaultdict(list); order={}
    for f in finds:
        if f['place']>=0: groups[f['place']].append(f)
    places=[]
    for i,group in sorted(groups.items()):
        order[i]=len(places); p=told['places'][i]; whole=shapely.union_all([f['shape'] for f in group]).convex_hull; at=whole.centroid; row={'name':p['name'],'about':p['about']}
        long=any(f['drawn']==ROAD or f['kind']=='City wall' for f in group)
        # a road or a long wall is named where something of it stands
        if long: at=max((q for f in group for q in f['shape'].geoms),key=lambda q:q.area).representative_point()
        dated=[f for f in group if (f['from'],f['to'])!=tuple(told['undated'])]
        if dated: row|={'from':min(f['from'] for f in dated),'to':max(f['to'] for f in dated)}
        row|={'x':round(at.x),'z':round(at.y),'sure':any(f['drawn']==SURVEYED for f in group),'guess':any(f['drawn']==SUPPOSED for f in group)}
        if not long: row['hull']=[round(v) for q in whole.buffer(4).simplify(2).exterior.coords[:-1] for v in q]
        places.append(row)
    plans=[[order.get(f['place'],-1),kinds.index(f['kind']),f['from'],f['to'],f['drawn'],rings(part,origin)] for f in finds for part in pieces(f['shape'])]
    out={'origin':origin,'kinds':kinds,'places':places,'plans':plans}
    if period.get('marble'): out['marble']=[r for s in marble for r in rings(s,origin)]
    return out

def main():
    home=Path(ROOT)/'cities'/G.CITY; world=home/'public'/'world'; told=json.loads((home/'history.json').read_text()); source=told['source']; keep=sys.argv[1] if len(sys.argv)>1 else None
    finds=Finds(told,fetch(source,source['remains'],told['box'],keep))
    # the lines cut into the marble, not the edges of its broken pieces
    marble=[lines(G.geom(f)) for f in fetch(source,source['marble'],told['box'],keep) if f['properties']['layer'].endswith('interna')]
    origin=[round(v) for v in G.ll((told['box'][0]+told['box'][2])/2,(told['box'][1]+told['box'][3])/2)]
    for period in told['periods']:
        out=sheet(told,finds.of(period),period,marble,origin); path=world/f"history-{period['id']}.json"; path.write_text(finished.dumps(out)+'\n')
        print(period['id'],len(out['plans']),'plans',len(out['places']),'named',len(out.get('marble',())),'pieces of marble plan',path.stat().st_size//1024,'KB')
    (world/'history.json').write_text(finished.dumps({'source':{k:source[k] for k in ('name','link','license','terms')},'periods':[{k:p[k] for k in ('id','name','from','to','about','marble') if k in p} for p in told['periods']]})+'\n')

if __name__=='__main__': main()

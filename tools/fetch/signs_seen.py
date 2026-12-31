"""The traffic signs Mapillary has recognised in its street photographs, with the way they face. Usage: python tools/fetch/signs_seen.py WORK
Writes WORK/feat.json as [kind, lon, lat, compass, year] for tools/passes/signs.py. Needs access to graph.mapillary.com. Data: Mapillary, CC BY-SA 4.0."""
from finished import each
from repo import ROOT
import json,os,sys,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import frame as G
D=.003; out={}; bad=[]; a=G.many(np.array([2.16,2.17]),np.array([41.38,41.39])); d=a[1]-a[0]; cells=set()
for k,_ in each(os.path.join(ROOT,'public','world')):
    i,j=map(int,k.split('_'))
    for u in range(0,401,100):
        for v in range(0,401,100): cells.add((int((2.16+(i*400+u-a[0][0])/d[0]*.01)//D),int((41.38+(j*400+v-a[0][1])/d[1]*.01)//D)))
def split(b,n): x,y=(b[0]+b[2])/2,(b[1]+b[3])/2; return [f for c in((b[0],b[1],x,y),(x,b[1],b[2],y),(b[0],y,x,b[3]),(x,y,b[2],b[3])) for f in get(c,n+1)]
def get(b,n=0):
    for k in range(5):
        try: r=json.load(urllib.request.urlopen('https://graph.mapillary.com/map_features?fields=id,object_value,geometry,aligned_direction,last_seen_at&limit=2000&bbox='+','.join('%.5f'%v for v in b),timeout=50))['data']; break
        except Exception: r=None; time.sleep(1.5*(k+1))
    if r is None and n>2: bad.append(b); return []
    return split(b,n) if r is None or len(r)>=1990 and n<4 else r
def one(c):
    for f in get((c[0]*D,c[1]*D,(c[0]+1)*D,(c[1]+1)*D)):
        if f['object_value'].startswith(('regulatory','warning','information','complementary','object--traffic-sign')) and f.get('aligned_direction') is not None: out[f['id']]=(f['object_value'],*f['geometry']['coordinates'],round(f['aligned_direction'],1),f['last_seen_at'][:4])
with ThreadPoolExecutor(16) as ex: list(ex.map(one,sorted(cells)))
json.dump(list(out.values()),open(os.path.join(sys.argv[1],'feat.json'),'w')); print(len(out),'signs;',len(bad),'places failed')

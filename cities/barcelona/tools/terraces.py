"""Barcelona publishes every permit for a terrace (Open Data BCN, terrasses-comercos-vigents, CC BY 4.0): this reads them for
tools/passes/terraces.py, which sets the tables. WORK keeps the download."""
import collections as C,json,os
import numpy as np
import ckan,frame
def permits(work):
    """[(x, z, tables)], one for each door"""
    f=os.path.join(work,'terraces.json')
    if not os.path.exists(f):
        os.makedirs(work,exist_ok=True); newest=ckan.resources('terrasses-comercos-vigents')[0]['id']; json.dump(ckan.records(newest),open(f,'w'))
    P=C.defaultdict(int)
    for r in json.load(open(f)):
        n=int(float(r['TAULES'] or 0)) or round(int(float(r['CADIRES'] or 0))/4)
        if n: P[(float(r['LONGITUD']),float(r['LATITUD']))]+=n
    q=frame.many(np.array([p[0] for p in P]),np.array([p[1] for p in P])); return [(float(x),float(z),n) for (x,z),n in zip(q,P.values())]

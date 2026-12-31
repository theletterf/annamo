"""Barcelona's bollards, lane separators and dog areas are in its inventories (Open Data BCN, CC BY 4.0): it overrides
what tools/passes/street_posts.py takes from the map, which runs this."""
import re
from ckan import table
import numpy as np,shapely
import frame as G
# the city's model codes, one for each shape the game has, in its order
BOLLARD=['BCN92|HA$|B\\?', 'INOX|P592|P609M|RBC|H55', 'PG|OR|VO|BVI', 'VJ|BS|FT|HO', 'BH|BF', '', 'BCN$|VA$']
SEPARATOR=['BCN2|BCN4|BCN6|BCN3|BCN5|SC', 'Bcn7|Zipper', 'BCN1', 'BCN-8']
def shape(codes,code,plain):
    for i,r in reversed(list(enumerate(codes))):
        if r and re.match(r,code): return i
    return plain
def spots(work,name,stat):
    r=[q for q in table(work,name) if (q.get('data_baixa') or '9999')[:4]=='9999' and q['x_etrs89']]; xy=G.loc([(float(q['x_etrs89']),float(q['y_etrs89'])) for q in r])
    _,one=np.unique(np.round(xy/.3),axis=0,return_index=True); stat[name+', twice at one spot']+=len(r)-len(one); one=np.sort(one)
    return [r[i]['codi'] or '' for i in one],xy[one]

def records(work,stat):
    """((bollards' places, their shapes), (separators' places, their shapes), dog areas)"""
    code,xy=spots(work,'infraestructures-inventari-pilones',stat); bollards=xy,[shape(BOLLARD,c,5) for c in code]
    code,xy=spots(work,'infraestructures-inventari-separa-carrils-bici',stat); separators=xy,[shape(SEPARATOR,c,0) for c in code]
    big=lambda g:max(getattr(g,'geoms',[g]),key=lambda p:p.area)
    dogs=[shapely.transform(big(shapely.from_wkt(r['geom'])),G.loc) for r in table(work,'arees-esbarjo-gossos-bcn')]
    return bollards,separators,dogs

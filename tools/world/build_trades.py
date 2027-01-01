"""Shops and bars for the windows of the houses: trades.json beside the city's squares.

CITY=<city> python tools/world/build_trades.py [DATA]

A record is [x, z, kind] and, where one is known, the name: decimetres of the city's frame, and a row of KINDS in src/buildings/trades.js.
Every city takes them from Overture's places: DATA holds place.json of tools/fetch/fetch_overture.py, and each shop goes to the nearest street
front of the finished squares. A city with a better source overrides that in cities/<city>/tools/trades.py, with a function records(DATA)
that returns such records (DATA is None if none was given).
"""
import collections as C,json,os,re,sys
from overture import name,rows
from repo import own,world
import frame as G
from fronts import survey,fronts
# rows of KINDS in src/buildings/trades.js, by the categories of Overture Maps' places; the first that fits decides
SHOP=[(27,'post_office'),(1,'baker|patisserie|pastry'),(23,'fast_food|pizza_by|takeaway|food_delivery'),(0,'restaurant|bar$|cafe|casual_eatery|coffee|smoothie|lounge|pub|gelat|ice_cream|dessert|beverage_venue|winery'),(5,'pharmac'),(2,'book|office_supply'),(7,'shoe|footwear'),(3,'fashion|apparel|clothing|second_hand|department_store'),(9,'grocery|supermarket|convenience'),(17,'butcher|meat|fish'),(20,'tobacco'),(4,'food_and_beverage_store|fruit'),(18,'flower'),(8,'beauty_service|hair|barber|nail'),(14,'jewel|optic|eyewear|beauty_store|art_gallery|cosmetic'),(10,'bank'),(11,'real_estate|travel_service|travel_agen'),(12,'clinic|dental|health|medicine|surgery|hospital|vision|animal_or_pet_service|diagnostic'),(16,'laundry|tailor'),(19,'automotive|vehicle|gas_station|repair'),(21,'school|gym|fitness|education|studio|college'),(22,'furniture|hardware|home_and_garden|home_goods'),(24,'electronic|printing|telecom|computer'),(15,'toy|gift|sporting|hobby|specialty_store|souvenir|pet_store|shopping|music'),]
SKIP=re.compile('lodging|hotel|bed_and|attorney|legal|professional|corporate|media|social|design|building|construction|plaza|monument|historic|bridge|fountain|church|worship|library|event|b2b|government|embassy|museum|park|political|financial|home_service|apartment|condominium')
def from_places(data,OUT):   # the records, how many each house got, and the post offices: (name, front, point)
    walls=survey(OUT)[1]; front,FT,box=fronts(walls,OUT)
    # a name goes to the nearest street front, and only where it is likely still there
    out=[]; seen=set(); busy=C.Counter(); post=[]
    for r in rows(data,'place'):
        n=' '.join(name(r).split()); c=r.get('basic_category') or (r.get('taxonomy') or {}).get('primary') or ''; h=' '.join((r.get('taxonomy') or {}).get('hierarchy') or []); p=G.geom(r)
        if not n or not box(p) or (r.get('confidence') or 0)<.6 or r.get('operating_status') in('permanently_closed','temporarily_closed') or SKIP.search(c): continue
        full=c+' '+((r.get('taxonomy') or {}).get('primary') or ''); k=next((k for k,e in SHOP if any(re.search(e,q) for q in full.split())),None)
        if k is None: continue
        i=FT.query_nearest(p,max_distance=14)
        if not len(i): continue
        l=FT.geometries[i[0]]; q=l.interpolate(l.project(p)); key=(n.lower(),round(q.x/12),round(q.y/12))
        if key in seen or k==27 and any(q.distance(o)<40 for _,_,o in post): continue   # a post office is often on the map twice
        if k==27: post.append((n,i[0],q))
        seen.add(key); busy[front[i[0]][0]]+=1; out.append([round(q.x*10),round(q.y*10),k]+([n] if 2<=len(n)<=40 else []))
    return out,busy,post
def write(OUT,records):
    records=sorted(records,key=lambda r:r[:3])
    with open(os.path.join(OUT,'trades.json'),'w') as f: f.write(json.dumps(records,ensure_ascii=False,separators=(',',':'))+'\n')
    print('shops',len(records),C.Counter(r[2] for r in records).most_common(8))
def main(data=None,city=None):
    city=city or G.CITY; OUT=world(city); found=own(city,'trades')
    if found: write(OUT,found.records(data))
    elif data: write(OUT,from_places(data,OUT)[0])
    else: sys.exit(__doc__)
if __name__=='__main__': main(*sys.argv[1:2])

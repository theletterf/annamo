"""Shops and bars of a town beyond the Barcelona census, from Overture's places: added to public/world/trades.json, nothing that is there is changed.
    python cities/barcelona/tools/trades_overture.py OVERTURE "Sant Adrià de Besòs" BASE
Several towns are named "A;B". OVERTURE holds division_area.json and place.json (theme places) as fetch_overture.py writes them; BASE is public/world from before.
Only doors that a passer-by would see: no offices, no trades run from a home, no telephone numbers. Categories as in Overture; the kinds are the rows of KINDS in src/buildings/trades.js."""
import collections,json,re,sys
import numpy as np,shapely
import frame as G
from overture import name,rows
from registry_survey import area
D,TOWN,BASE=sys.argv[1:4]
KINDS={0:'restaurant bar casual_eatery coffee_shop cafe smoothie_juice_bar pub brewery ice_cream_shop',1:'bakery',2:'books_music_and_video_store library',3:'fashion_and_apparel_store',5:'pharmacy_and_drug_store',8:'personal_or_beauty_service personal_care_and_beauty_store hair_salon beauty_salon',9:'convenience_store grocery_store supermarket',
 10:'bank_or_credit_union',11:'real_estate_service travel_service',12:'dental_clinic outpatient_care_facility physical_medicine_and_rehabilitation animal_or_pet_service eye_care',14:'jewelry_store',15:'hardware_home_and_garden_store sporting_goods_store toys_and_games_store arts_crafts_and_hobby_store',16:'laundry_service',
 18:'flowers_and_gifts_store',19:'automotive_service vehicle_service vehicle_parts_store auto_dealer',21:'gym fitness_studio specialty_school place_of_learning',23:'fast_food_restaurant',24:'electronics_store printing_service'}
KIND={c:k for k,v in KINDS.items() for c in v.split()}
# what the name says goes before what the category says
SAYS=[(5,r'farm[aà]cia'),(20,r'estanc|tabac'),(1,r'forn\b|fleca|panader|pastisser|pasteler|horno'),(4,r'frut|fruit|verdur'),(17,r'carn[ií]s|carnicer|peixat|pescader|pollast|poller|xarcut|charcut'),(9,r'lidl|condis|mercadona|caprabo|consum\b|bonpreu|esclat|aldi\b|\bdia\b|carrefour|supermerc|supermarket|alimentaci'),(23,r'kebab|pizz|burger|frankfurt'),
 (8,r'perruqu|peluqu|barber'),(14,r'[oò]ptica|joier|joyer|herbol'),(7,r'calçat|calzado|zapat|sabat'),(18,r'florist|flors\b|flores\b'),(16,r'tintorer|bugader|lavander'),(22,r'mobles|muebles'),(15,r'basar|bazar|ferreter'),(12,r'dental|veterin|podol|fisio'),(19,r'taller|garatge|autom[oò]|motor|pneum|neum'),(21,r'escola|escuela|acad[eè]mia|gimn')]
ST=lambda n:next((k for k,p in SAYS if re.search(p,n.lower())),None)
divisions=rows(D,'division_area'); land=shapely.union_all([area(divisions,t) for t in TOWN.split(';')])
base=json.load(open(BASE+'/trades.json')); near=shapely.STRtree([shapely.Point(a[0]/10,a[1]/10) for a in base]); out=[]; seen={}
for r in sorted(rows(D,'place'),key=lambda r:-r['confidence']):
    n=re.sub(r',?\s+(s\.?l\.?u?|s\.?a|s\.?c\.?p)\.?$','',' '.join(name(r).split()),flags=re.I); c=r.get('basic_category')
    if r['confidence']<.6 or r.get('operating_status')=='permanently_closed' or not 2<=len(n)<=34 or re.search(r'\d{4,}|@|www\.|https?:',n): continue
    if r['confidence']<.8 and ST(n) is None: continue   # neither sure to be there nor named after what it sells: often just a person's name
    if c not in KIND and c not in('food_and_beverage_store','specialty_store','shopping','second_hand_store'): continue
    p=G.geom(r)
    if not land.contains(p) or len(near.query(p,predicate='dwithin',distance=12)): continue
    k=ST(n); k=KIND.get(c,{'food_and_beverage_store':9}.get(c,15)) if k is None else k
    key=re.sub(r'\W|sant adri[aà]|bes[oò]s','',n.lower())
    if any(np.hypot(p.x-a,p.y-b)<60 for a,b in seen.get(key,[])): continue
    seen.setdefault(key,[]).append((p.x,p.y)); out.append([round(p.x*10),round(p.y*10),k,n])
assert len(out)>50; have={tuple(a[:3]) for a in base}
json.dump(sorted(base+[a for a in out if tuple(a[:3]) not in have],key=lambda a:a[:3]),open('public/world/trades.json','w'),ensure_ascii=False,separators=(',',':')); open('public/world/trades.json','a').write('\n')
print('shops',len(out),dict(collections.Counter(a[2] for a in out).most_common()))

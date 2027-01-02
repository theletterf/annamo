"""One map out of the region's for each town: Rome's of 2020 with the edge of its neighbors, and the Vatican from the older map, since it lies in no town of the region.
usage: CITY=roma python cities/roma/tools/region.py OLD_SHEET overture_dir OUT TOWN_DIR...
OLD_SHEET is sheet RM374 of the DBGT of 2014, every TOWN_DIR an unpacked zip of the one of 2020 (both CC BY 4.0). OUT gets the shapefiles the tools read, with the fields all of them have."""
import json,os,re,sys,numpy as np,shapely,pyogrio
import frame as G

LAYERS=('AC_VEI','AC_PED','AR_VRD_AR_VRD_SUP','UN_VOL','EDIFC_CR_EDF_IS','ALBERO','PT_QUO','ASTA_F_ASTA_F_ASU','CL_AGR_CL_AGR_SUP','PS_INC','MN_MAU_MN_MAU_SUP','EL_STR','BOSCO','INVASO','PONTE')
RIVER='ASTA_F_ASTA_F_ASU'
RUINS='MN_MAU_MN_MAU_SUP'   # the map of 2020 left out some arches of Nero's aqueduct that stand as ever

def centers(g):
    c=shapely.centroid(g); return np.c_[shapely.get_x(c),shapely.get_y(c)]

def first(g,level):
    """Which of these to keep so that each is there once: towns share what lies on their border."""
    c=centers(g); key=np.c_[np.round(c,1),np.round(shapely.area(g)+shapely.length(g)),level]; return np.sort(np.unique(key,axis=0,return_index=True)[1])

def rivers(g,names):
    """Each river whole again: the map cuts them at the edge of its sheets, and its name for a river ends in the same number on all of them."""
    number=[re.search(r'\{(F\d+)\}$',str(n)) for n in names]; number=[m[1] if m else k for k,m in enumerate(number)]; out={}
    for n,q in zip(number,g): out.setdefault(n,[]).append(shapely.make_valid(shapely.force_2d(q)))
    return [p for l in out.values() for p in shapely.get_parts(shapely.union_all([q.buffer(.05,join_style=2) for q in l]).buffer(-.05,join_style=2) if len(l)>1 else l[0]) if p.geom_type=='Polygon']

def vatican(overture):
    for r in json.load(open(f'{overture}/division_area.json'))['rows']:
        if r.get('subtype')=='country' and r.get('class')=='land' and r.get('country')=='VA': return G.geom(r).buffer(0)
    sys.exit('No Vatican in '+overture)

def main(old,overture,out,*towns):
    towns=dict.fromkeys(t.rstrip("/") for t in towns)   # named twice, still there once
    os.makedirs(out,exist_ok=True); inside=vatican(overture)
    for n in LAYERS:
        read=[]
        for d in (*towns,old):
            if not os.path.exists(f'{d}/{n}.shp'): continue
            m,_,g,f=pyogrio.raw.read(f'{d}/{n}.shp'); g=shapely.from_wkb(g); f=dict(zip(m['fields'],f))
            if d==old and n!=RUINS: k=shapely.contains_xy(inside,*G.loc(centers(g)).T); g=g[k]; f={a:v[k] for a,v in f.items()}
            read.append((m,g,f))
        if not read: sys.exit('Nobody has '+n)
        m=read[0][0]; g=np.concatenate([r[1] for r in read]); names=[a for a in read[0][2] if all(a in r[2] for r in read) and not a.startswith('Shape_')]; f={a:np.concatenate([r[2][a] for r in read]) for a in names}
        if n==RIVER: g=np.array(rivers(g,f['CLASSREF'])); f={'CLASSREF':np.array([str(k) for k in range(len(g))],object)}
        else: k=first(g,f['LIVELLO'].astype(float) if 'LIVELLO' in f else np.zeros(len(g))); g=g[k]; f={a:v[k] for a,v in f.items()}
        kind=m['geometry_type'].replace(' Z',''); pyogrio.raw.write(f'{out}/{n}.shp',shapely.to_wkb(g,flavor='iso'),list(f.values()),list(f),geometry_type=kind if n==RIVER else kind+' Z',crs=m['crs'],driver='ESRI Shapefile',encoding='UTF-8')
        print(n,[len(r[1]) for r in read],'->',len(g),flush=True)

if __name__=='__main__': main(*sys.argv[1:])

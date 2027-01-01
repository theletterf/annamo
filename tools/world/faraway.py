"""The plan of a town with a world of its own, too far off to be part of the city's map (public/towns/<id>/): where its houses stand close
together, and the 400 m tiles that takes. Unlike `registry_survey.py plan` it takes nothing from the city.
usage: python tools/world/faraway.py plan overture_dir OUT "Vic"     then look at OUT/plan.json
       python tools/world/faraway.py ready OUT                    after build_far.py: the files the passes and the game expect in public/world
       python tools/world/faraway.py finish OUT                   last: the year each house was built (tools/world/faraway.sh runs it all)"""
import sys,os,json,shapely
from shapely.geometry import box
from shapely.ops import unary_union
from finished import each
import frame as G, registry_survey as RS
T=G.TILE
def plan(ov,out,town):
    os.makedirs(out,exist_ok=True); R=RS.rows(ov,'division_area'); land=RS.area(R,town); B=[G.geom(r) for r in RS.rows(ov,'building')]
    # houses within 90 m of one another make the town; farms and single sheds in the fields do not
    near=unary_union([g.centroid.buffer(60,8) for g in B if land.contains(g.centroid)]); built=max(RS.polys(near),key=lambda p:p.area).buffer(80).buffer(-60).intersection(land.buffer(60))
    built=max(RS.polys(built),key=lambda p:p.area); built=shapely.Polygon(built.exterior).simplify(4); shapely.prepare(built); x0,y0,x1,y1=built.bounds
    tiles=sorted((i,j) for i in range(int(x0//T),int(x1//T)+1) for j in range(int(y0//T),int(y1//T)+1) if built.intersection(box(i*T,j*T,i*T+T,j*T+T)).area>4000)
    hoods=[]
    for r in R:
        if r.get('subtype') not in('microhood','neighborhood'): continue
        g=G.geom(r).simplify(4)
        if g.geom_type in('Polygon','MultiPolygon') and g.intersects(built): p=max(RS.polys(g),key=lambda q:q.area); hoods.append([RS.name(r),'neighborhood',[[round(v,1) for v in c] for c in p.exterior.coords]])
    json.dump(dict(land=[[round(v,1) for v in p] for p in built.exterior.coords],tiles=tiles,all=tiles,mtm=[],hoods=hoods),open(out+'/plan.json','w'),ensure_ascii=False)
    u=[G.utm(x,z) for x in(x0-500,x1+500) for z in(y0-500,y1+500)]
    print('km2',round(built.area/1e6,1),'tiles',len(tiles),'box UTM',int(min(p[0] for p in u)),int(min(p[1] for p in u)),int(max(p[0] for p in u)),int(max(p[1] for p in u)))
WORLD=os.path.join(RS.E.ROOT,'public','world'); STEPS='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'   # as in build_uses.py: three years a letter
def put(n,d): json.dump(d,open(f'{WORLD}/{n}.json','w'),separators=(',',':'),ensure_ascii=False)
def ready(work):
    # no metro, trams or buses of its own, no trees known one by one, no house read from a photograph
    for n,d in(('buses',{'paths':[]}),('metro',[]),('botany',{}),('facades',{}),('trades',[]),('places',{}),('uses',{}),('ages',{})): put(n,d)
def finish(work):
    years=json.load(open(work+'/years.json')); ages={}
    for key,t in each(WORLD):
        line=''.join(STEPS[min(63,max(1,(y-1838)//3))] if (y:=years.get(str(b))) else '0' for b in dict.fromkeys(u[2] for u in t.get('units',[])))
        if line.strip('0'): ages[key]=line
    put('ages',ages)
if __name__=='__main__': dict(plan=plan,ready=ready,finish=finish)[sys.argv[1]](*sys.argv[2:])

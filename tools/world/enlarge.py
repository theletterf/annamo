"""After `extend.py merge`: tells the game as a whole of the squares that are new or grown, and leaves the rest as it was.
The far houses, the paper map, the list of tiles, the names of streets and quarters, the stations, and the heights. build_far.py does the same for a
whole city from nothing. The new ground has to lie within city.json's `rect`, which is what the aerial photograph shows.
A file years.json beside the plan (a house's number and the year it was built, from registry_survey.py) goes into ages.json.
usage: python tools/world/enlarge.py base plan.json heights.npz [world]      base: the world from before the merge. May be run again:
do so after restand.py, twins.py and clear_lanes.py --write, then build_lamps.py, beaches.py, water.py and seafront.py, and last of all
       python tools/world/enlarge.py keep base plan.json [world]      which puts back what those changed outside the plan"""
import sys,os,json,math,collections as C,numpy as np
from shapely.geometry import Polygon
from finished import each,square_files
import pieces, build_far as B
from paper_buildings import paint_spills
T,PX=B.T,B.PX; STEPS='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'   # as in build_uses.py: three years a letter
load=lambda f:json.load(open(f))
def dump(d,f): json.dump(d,open(f,'w'),separators=(',',':'),ensure_ascii=False)
squares=lambda W:dict(each(W))
def keep(base,planned,world='public/world'):
    """restand.py, twins.py, clear_lanes.py, beaches.py and water.py go over the whole city: what they changed outside the plan is put back."""
    mine={f'{i}_{j}' for i,j in load(planned)['tiles']}
    for f in square_files(base):
        n=os.path.basename(f)
        a,b=load(f),load(f'{world}/{n}'); o={k:t if k in mine or k not in a else a[k] for k,t in b.items()}
        if o!=b: open(f'{world}/{n}','w').write(open(f).read()) if o==a else dump(o,f'{world}/{n}')
    a,b=load(base+'/water.json'),load(world+'/water.json'); own=mine|{'shore'}; o={k:v for k,v in b.items() if k in own}|{k:v for k,v in a.items() if k not in own}   # shore.png is made anew for the grown map
    if o!=b: open(world+'/water.json','w').write(json.dumps(dict(sorted(o.items())),separators=(',',':'))+'\n')
    a,b=load(base+'/ages.json'),load(world+'/ages.json'); o=b|{k:v for k,v in a.items() if k not in mine and k!='seen'}   # twins.py takes the years of a house with it
    if o!=b: open(world+'/ages.json','w').write(json.dumps(o,separators=(',',':'))+'\n')
    return mine
def regrid(base,world,L,x0,z0,nx):
    """The files that name points of the height grid by their number (src/shared/land.js) are numbered anew: the grid may have grown to the west or north."""
    at=lambda l:[[(n//L['nx']+L['z0']-z0)*nx+n%L['nx']+L['x0']-x0,v] for n,v in l]
    for name in('river','harbor','seafront'):
        if not os.path.exists(f'{base}/{name}.json'): continue
        d=load(f'{base}/{name}.json')
        for q in(d.values() if name=='harbor' else [d]): q['up'],q['low']=at(q['up']),at(q['low'])
        dump(d,f'{world}/{name}.json')
def main(base,planned,hts,world='public/world'):
    mine=keep(base,planned,world)
    city=load(base+'/city.json'); plan=load(planned); R=B.RECT=city['rect']; old,now=squares(base),squares(world); new=sorted(k for k in now if now[k]!=old.get(k)); M=B.BASE=pieces.read_map(base)
    ij=lambda k:tuple(map(int,k.split('_'))); assert all(R[0]<=i*T and i*T+T<=R[2] and R[1]<=j*T and j*T+T<=R[3] for i,j in map(ij,new)),'past the edge of the photograph'
    FAR=C.defaultdict(dict); names=C.defaultdict(list); docks=[]; spills=[]; M=M.copy()
    for n,x,z,w,l in city['streets']: names[n].append([x,z,w,l])
    was={n:len(l) for n,l in names.items()}
    for k in new:
        key,far,nm,dk,im,over=B.tile((k,now[k])); i,j=ij(k); FAR[i>>2,j>>2][k]=far; docks+=dk; spills+=over
        x,y=round((i*T-R[0])/PX),round((j*T-R[1])/PX); M[y:y+im.shape[0],x:x+im.shape[1]]=im
        for n in nm: names[n[0]].append(n[1:])
    paint_spills(M,R,spills)
    for (a,b),d in FAR.items(): f=f'far-{a}_{b}.json'; dump({**(load(f'{base}/{f}') if os.path.exists(f'{base}/{f}') else {}),**d},f'{world}/{f}')
    st=[]
    for n,l in names.items():   # what the map says already stays; new ones by length, none within 330 m of another
        k0=was.get(n,0); kept=l[:k0]
        for s in sorted(l[k0:],key=lambda s:-s[3]):
            if all(math.hypot(s[0]-k[0],s[1]-k[1])>330 for k in kept): kept.append(s)
        st+=[[n,*s] for s in kept]
    st.sort(key=lambda s:-s[4]); land=Polygon(plan['land']).buffer(0); had={h[0] for h in city['hoods']}; hoods=[]
    for nm,kind,p in plan['hoods']:
        q=Polygon(p).buffer(0).intersection(land); c=q.representative_point() if not q.is_empty else None
        if kind!='macrohood' and q.area>9e4 and 'istricte' not in nm and nm not in had and f'{int(c.x//T)}_{int(c.y//T)}' in now: hoods.append([nm,round(c.x),round(c.y)])
    cells={(d[0]//4,d[1]//4) for d in city['docks']}; u={(d[0]//4,d[1]//4):d for d in docks if (d[0]//4,d[1]//4) not in cells}
    city.update(tiles=sorted([list(ij(k)) for k in now]),streets=st,count=len(names),hoods=city['hoods']+hoods,docks=city['docks']+list(u.values())); dump(city,world+'/city.json')
    # years and uses: outside the plan as they were, inside it those of the register
    for n in('ages','uses'):
        a,b=load(f'{base}/{n}.json'),load(f'{world}/{n}.json'); b={**{k:v for k,v in b.items() if k in mine},**{k:v for k,v in a.items() if k not in mine}}
        y=planned.replace(os.path.basename(planned),'years.json')
        if n=='ages' and os.path.exists(y):
            Y=load(y); order=lambda t:list(dict.fromkeys(u[2] for u in t.get('units',[]))); step=lambda y:STEPS[min(63,max(1,1+(y-1840)//3))] if y else '0'
            for k in mine&set(now):
                was_=dict(zip(order(old[k]),a.get(k,''))) if k in old else {}; l=''.join(was_.get(h) or step(Y.get(str(h),0)) for h in order(now[k])); b.pop(k,None)
                if l.strip('0'): b[k]=l
        if n=='uses' and os.path.exists(y:=planned.replace(os.path.basename(planned),'uses.json')):
            U=load(y)
            for k in mine&set(now):
                here=dict.fromkeys(u[2] for u in now[k].get('units',[])); l=[q for q in b.pop(k,[]) if q[0] in here]; known={h for h,_ in l}; l+=[[h,U[str(h)]] for h in here if str(h) in U and h not in known]
                if l: b[k]=l
        dump(dict(sorted(b.items())),f'{world}/{n}.json')
    g=np.load(hts); h=np.round(g['h']*10).astype(int); d=np.diff(h,axis=1,prepend=np.r_[0,h[:-1,0]][:,None]); L=load(base+'/heights.json')
    dump({**L,'nx':h.shape[1],'nz':h.shape[0],'x0':int(g['x0']),'z0':int(g['z0']),'d':[int(v) for v in d.ravel()]},world+'/heights.json')
    regrid(base,world,L,int(g['x0']),int(g['z0']),h.shape[1])
    print('tiles new',len(set(now)-set(old)),'changed',len(new),'streets',len(names)-len(was),'labels',len(st)-sum(was.values()),'quarters',[q[0] for q in hoods],'docks',len(u),'map pieces',pieces.save_map(world,M))
if __name__=='__main__': keep(*sys.argv[2:]) if sys.argv[1]=='keep' else main(*sys.argv[1:])

"""What was read off the street photographs (data/seen-AREA.txt) -> facades.json for the whole city, one entry a building.
usage: python cities/barcelona/tools/facades.py squares_dir out.json   (data/index-AREA.json says which wall each number means; the house is the one whose front stands there now)"""
import json,sys,re,colorsys,zlib,collections
PAL=dict(C='e6d6b4',Y='dec48c',O='d0a674',S='cbb693',G='c4beb1',W='ece8dd',P='dcb9a4',R='93695a',B='7b6156',T='b98f77',E='b8bc9a',K='85827c',L='a7b1b8',H='b59c76')
# houses with something of their own: a stone foot under brick (B) with white shutters (s), zigzag bands (Z), a two-storey gallery
OWN={1350:dict(w='B'),1284:dict(o='w',w='Z',k='T'),1851:dict(t=2),**{j:dict(o='s',w='B') for j in [*range(2885,2891),*range(2893,2904),2907,2908] if j!=2901},15:dict(o='D'),16:dict(o='D'),142:dict(o='D'),867:dict(o='G'),1663:dict(o='G'),185:dict(o='A'),106:dict(o='A'),2893:dict(o='s'),2901:dict(o='s')}
from tiles import walls
import frame as G,glob,math,numpy as np
SQ,OUT=sys.argv[1:3]; ORIGIN=dict(sepulveda=(41.38204,2.16096),sagrada=(41.4036,2.1744)); OWNED=OWN; out={}; grid=collections.defaultdict(list); at={}
def to(area,x,z): la,lo=ORIGIN[area]; return G.ll(lo+x/(111320*math.cos(math.radians(la))),la-z/111130)
want=set()
for A in ORIGIN:
    for f in json.load(open(f'data/index-{A}.json')).values() if isinstance(json.load(open(f'data/index-{A}.json')),dict) else json.load(open(f'data/index-{A}.json')):
        if f: x,z=to(A,*f['a']); want.add((int(x//800),int(z//800)))
for i,j in {(i+a,j+b) for i,j in want for a in(-1,0,1) for b in(-1,0,1)}:
    p=f'{SQ}/{i}_{j}.json'
    if not glob.glob(p): continue
    for key,t in json.load(open(p)).items():
        ox,oz=[int(v)*G.TILE for v in key.split('_')]
        for h,n,b,pub,base,hd,rings,ch in t.get('units',[]):
            r=np.cumsum(np.array(rings[0],float).reshape(-1,2),0)/10; c=r.mean(0)+(ox,oz); q=at.setdefault(b,[0,0,0,0]); q[0]+=c[0]; q[1]+=c[1]; q[2]+=1; q[3]=max(q[3],n)
            for x,z,dx,dz,lo,kd in walls(ch):
                if kd or lo>=20: continue
                w=(x/10+ox,z/10+oz,(x+dx)/10+ox,(z+dz)/10+oz,b)
                for a in range(int(min(w[0],w[2])//10),int(max(w[0],w[2])//10)+1):
                    for e in range(int(min(w[1],w[3])//10),int(max(w[1],w[3])//10)+1): grid[a,e].append(w)
def house(A,f):   # the front that covers most of the wall that was photographed
    (ax,az),(bx,bz)=to(A,*f['a']),to(A,*f['z']); got=collections.Counter()
    for t in(.12,.3,.5,.7,.88):
        x,z=ax+(bx-ax)*t,az+(bz-az)*t; best=(3.5,None)
        for i in(-1,0,1):
            for j in(-1,0,1):
                for a,b,c,d,h in grid.get((int(x//10)+i,int(z//10)+j),()):
                    dx,dz=c-a,d-b; l=dx*dx+dz*dz or 1; e=(bx-ax)*dx+(bz-az)*dz; s=max(0,min(1,((x-a)*dx+(z-b)*dz)/l)); r=((x-a-dx*s)**2+(z-b-dz*s)**2)**.5
                    if r<best[0] and abs(e)>.8*(l*((bx-ax)**2+(bz-az)**2))**.5: best=(r,h)
        if best[1]: got[best[1]]+=1
    return got.most_common(1)[0][0] if got else None
for A in ORIGIN:
    F=json.load(open(f'data/index-{A}.json')); OWN=OWNED if A=='sagrada' else {}; bad=[]; lost=0
    for l in open(f'data/seen-{A}.txt'):
        m=re.match(r'(\d+) ([daowWg])([pbst])([icsSrnm]) (\d+) (\d+) ([fbgm]) ([01]) ([A-Z])\s*$',l)
        if not m: bad.append(l); continue
        j,o,w,b,n,fl,c,t,k=m.groups(); f=F[int(j)]; bid=house(A,f);
        if bid is None: lost+=1; continue
        own=OWN.get(int(j),{}); o=own.get('o',o); w=own.get('w',w); t=own.get('t',t); k=own.get('k',k)
        r=[int(PAL[k][i:i+2],16)/255 for i in(0,2,4)]; h,s,v=colorsys.rgb_to_hsv(*r); z=zlib.crc32(str(bid).encode()); v=min(1,v*(1+((z%100)/100-.5)*.09)); s*=1+((z//100%100)/100-.5)*.14
        out[bid]=[o+w+b,round(max(2.3,min(5.6,f['L']/int(n))),2),int(fl),c,int(t),'#%02x%02x%02x'%tuple(round(q*255) for q in colorsys.hsv_to_rgb(h,s,v)),round(at[bid][0]/at[bid][2]),round(at[bid][1]/at[bid][2]),at[bid][3]]
    print(A,len(out),'houses; walls with no front there now',lost,'unread lines',len(bad))
json.dump(out,open(OUT,'w'),separators=(',',':'))

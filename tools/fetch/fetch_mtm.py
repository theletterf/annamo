"""Saves the City of Barcelona's 1:1000 municipal map (Mapa Topogràfic Municipal, CC BY 4.0) as vectors, tile by tile.
usage: python fetch_mtm.py outdir lonW latS lonE latN   or   outdir plan.json     coordinates are kept in ETRS89 / UTM 31N, metres"""
from projection import utm
import frame
import sys,os,re,json,time,urllib.request,urllib.parse,concurrent.futures as F
S=400; PX=4   # tile side in metres, drawing units per metre (small things only show from 4 up); the service clips 100 units beyond the tile
LAY=dict(curb=('WMSVIALITAT','Linies_comunicacions'),mass=('WMSCONSTRUCCIONS','Poligons_construccions'),front=('WMSCONSTRUCCIONS','Línies_construccions_façanes'),floors=('WMSCONSTRUCCIONS','Textos_construccions'),
  plot=('WMSURBANISME','Polígon_de_parcel·la'),tree=('WMSVEGETACIO','Arbre23'),green=('WMSVEGETACIO','Zona_verda24'),lamp=('WMSENERGIATELECO','Punts_energia5'),level=('WMSOROGRAFIA','Text_cota'))
NUM=re.compile(r'[MmLlHhVvZz]|-?\d*\.?\d+')
def path(d):
    out=[];cur=[];x=y=0;cmd='M';t=NUM.findall(d);i=0
    while i<len(t):
        if t[i].isalpha():
            cmd=t[i];i+=1
            if cmd in'Zz':
                if cur: cur.append(cur[0]); x,y=cur[0]
                continue
            if cmd in'Mm' and cur: out.append(cur);cur=[]
            continue
        if cmd in'HhVv': raise ValueError('H/V')
        a,b=float(t[i]),float(t[i+1]);i+=2
        if cmd.islower(): x+=a;y+=b
        else: x,y=a,b
        cur.append((x,y))
    if cur: out.append(cur)
    return out
def sheets(tiles):
    """The map tiles that the game's 400 m tiles [(i, j)] need, with 170 m round each."""
    out=set()
    for i,j in tiles:
        e,n=zip(*(frame.utm(x,z) for x in(i*400-170,i*400+570) for z in(j*400-170,j*400+570)))
        out|={(a,k) for a in range(int(min(e)//S),int(max(e)//S)+1) for k in range(int(min(n)//S),int(max(n)//S)+1)}
    return out
def ask(srv,lay,x0,y0):
    q=dict(service='WMS',version='1.3.0',request='GetMap',crs='EPSG:25831',layers=lay,styles='',format='image/svg+xml',transparent='FALSE',width=S*PX,height=S*PX,bbox=f'{x0},{y0},{x0+S},{y0+S}')
    for i in range(6):
        try:
            d=urllib.request.urlopen(f'https://w133.bcn.cat/{srv}/service.svc/get?'+urllib.parse.urlencode(q),timeout=90).read().decode('utf8','replace')
            if '</svg>' not in d: raise ValueError(d[:150])
            return d
        except Exception as e: err=e; time.sleep(3+5*i)
    raise err
def tile(a):
    out,i,j=a; to=f'{out}/{i}_{j}.json'
    if os.path.exists(to): return 0
    x0,y0=i*S,j*S; g=lambda x,y:(round(x0+x/PX,2),round(y0+S-y/PX,2)); T={}
    for k,(srv,lay) in LAY.items():
        s=ask(srv,lay,x0,y0)
        if k in('tree','lamp'): T[k]=[g(float(a),float(b)) for a,b in re.findall(r'<use [^>]*transform="translate\(([-\d.]+),([-\d.]+)\)',s)]
        elif k in('floors','level'): T[k]=[[*g(float(a),float(b)),t.strip()] for a,b,t in re.findall(r'<text x="([-\d.]+)" y="([-\d.]+)"[^>]*>([^<]*)',s)]
        else: T[k]=[[[g(*p) for p in r] for r in path(d)] for d in re.findall(r'<path id="[^"]*" d="([^"]*)"',s)]
    json.dump(T,open(to+'.part','w'),separators=(',',':')); os.replace(to+'.part',to); return 1
if __name__=='__main__':
    out=sys.argv[1];os.makedirs(out,exist_ok=True); 
    if sys.argv[2].endswith('.json'): todo=[(out,i,j) for i,j in json.load(open(sys.argv[2]))['mtm']]
    else:
        W,So,E,N=map(float,sys.argv[2:6]); c=[utm(a,b) for a in(So,N) for b in(W,E)]
        I=range(int(min(p[0] for p in c)//S),int(max(p[0] for p in c)//S)+1);J=range(int(min(p[1] for p in c)//S),int(max(p[1] for p in c)//S)+1); todo=[(out,i,j) for i in I for j in J]
    todo=[t for t in todo if not os.path.exists(f'{t[0]}/{t[1]}_{t[2]}.json')];  t0=time.time(); n=0; bad=[]
    with F.ThreadPoolExecutor(3) as ex:
        fs={ex.submit(tile,a):a for a in todo}
        for f in F.as_completed(fs):
            try: f.result()
            except Exception as e: bad.append(fs[f][1:]); print('failed',fs[f][1:],str(e)[:100],flush=True)
            n+=1; print(n,'/',len(todo),round(time.time()-t0),'s',flush=True)
    print('done',len(bad),'failed')

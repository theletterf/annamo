"""Fetches the Lazio region's 1:5000 map of 2020 (DBGT, CC BY 4.0), a zip for each town, and unpacks only what region.py reads.
usage: python cities/roma/tools/towns.py OUT_DIR TOWN...        one folder for each town in OUT_DIR; those that are there stay
A name with a slash in it is a file elsewhere on that site, such as a sheet of the map of 2014.
They come from the file browser of https://geoportale.regione.lazio.it/cartografia, which lets everybody in. All of Rome is 1.2 GB, and long
downloads break off, so a file comes in pieces, each tried again by itself."""
import os,sys,time,urllib.parse,urllib.request,zipfile
from concurrent.futures import ThreadPoolExecutor
from region import LAYERS
SITE='https://geoportale.regione.lazio.it/cartografia/api/'; PIECE=16<<20; KINDS=('.shp','.shx','.dbf','.prj','.cpg')

def ask(url,**headers):
    """What `url` answers, and how long the whole file is, if it says so."""
    for n in range(8):
        try:
            key=urllib.request.urlopen(urllib.request.Request(SITE+'login',method='POST'),timeout=60).read().decode()
            with urllib.request.urlopen(urllib.request.Request(url,headers={'X-Auth':key,**headers}),timeout=180) as r: return r.read(),int((r.headers.get('Content-Range') or '/0').rpartition('/')[2])
        except (OSError,ValueError) as e: wrong=e; time.sleep(2*n+1)
    sys.exit(f'{url}: {wrong}')

def fetch(town,path):
    url=SITE+'raw/'+urllib.parse.quote(town if '/' in town else '2020_DBGT_5K_SHP/'+town)+'.zip'; size=ask(url,Range='bytes=0-0')[1]
    with open(path,'wb') as f: f.truncate(size)
    def piece(a):
        b=min(size,a+PIECE); data,_=ask(url,Range=f'bytes={a}-{b-1}')
        if len(data)!=b-a: sys.exit(f'{town}: a piece came short')
        with open(path,'r+b') as f: f.seek(a); f.write(data)
    with ThreadPoolExecutor(6) as ex: list(ex.map(piece,range(0,size,PIECE)))
    return size

def unpack(path,folder):
    os.makedirs(folder,exist_ok=True)
    with zipfile.ZipFile(path) as z:
        for n in z.namelist():
            base=os.path.basename(n); name,kind=os.path.splitext(base)
            if name in LAYERS and kind in KINDS:
                with z.open(n) as a,open(f'{folder}/{base}','wb') as b:
                    while part:=a.read(1<<24): b.write(part)

def main(out,*towns):
    os.makedirs(out,exist_ok=True)
    for town in towns:
        t=town.rpartition('/')[2]
        if os.path.isdir(f'{out}/{t}'): continue
        size=fetch(town,f'{out}/.{t}.zip'); unpack(f'{out}/.{t}.zip',f'{out}/.{t}'); os.remove(f'{out}/.{t}.zip'); os.rename(f'{out}/.{t}',f'{out}/{t}'); print(t,size>>20,'MB',flush=True)

if __name__=='__main__': main(*sys.argv[1:])

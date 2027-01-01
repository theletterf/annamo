"""Makes the pictures again at half the size, for phones: some a phone shrinks anyway, the rest are for a slow line or a phone short of memory
(LEAN in src/shared/detail.js). They go to src/tex/small, a city's own to its tex/small, and the walkers to public/models/people_small.webp.
Run this after a change to one of them; tools/assets/small.json says which picture each was made from, and a test compares.
usage: python tools/assets/small.py"""
from repo import ROOT
import os,json,hashlib
from PIL import Image
LIST=f'{ROOT}/tools/assets/small.json'
NAMES='parts plaster plaster_n road_a road_b fronds weeping needles foliage palm plane ginkgo mulberry sky_day'.split()
OWN='sky_day plaster plaster_n'.split()   # where a city has its own
def pictures():
    for n in NAMES: yield f'src/tex/{n}.webp',f'src/tex/small/{n}.webp'
    for d in sorted(os.listdir(f'{ROOT}/cities')):
        for n in OWN:
            if os.path.exists(f'{ROOT}/cities/{d}/tex/{n}.webp'): yield f'cities/{d}/tex/{n}.webp',f'cities/{d}/tex/small/{n}.webp'
    yield 'public/models/people.webp','public/models/people_small.webp'
def mark(path): return hashlib.sha256(open(path,'rb').read()).hexdigest()[:16]
def half(im):
    # Each channel by itself: the color under what is see-through must stay, or leaves get a dark edge.
    return Image.merge(im.mode,[c.resize((im.width//2,im.height//2),Image.LANCZOS) for c in im.split()])
if __name__=='__main__':
    was=json.load(open(LIST)) if os.path.exists(LIST) else {}; now={}
    for a,b in pictures():
        os.makedirs(os.path.dirname(f'{ROOT}/{b}'),exist_ok=True)
        now[a]=mark(f'{ROOT}/{a}')
        if was.get(a)==now[a] and os.path.exists(f'{ROOT}/{b}'): continue
        half(Image.open(f'{ROOT}/{a}')).save(f'{ROOT}/{b}',quality=82,method=6,exact=True)
        print(b,os.path.getsize(f'{ROOT}/{a}'),'->',os.path.getsize(f'{ROOT}/{b}'))
    json.dump(now,open(LIST,'w'),indent=1,sort_keys=True)

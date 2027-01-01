"""The pictures of a museum one can visit: fetched from Wikimedia Commons, cut to the painting, and made into the sizes the game loads.

    CITY=roma PYTHONPATH=tools/lib python tools/fetch/fetch_museum.py galleria-borghese [work or photo ...]

museums/<id>/museum.json in the city's public folder says which paintings there are, and for each the file on Commons, how wide to fetch it (one of the
widths Commons keeps ready), its licence and, where the photograph shows more than the painting, `crop`: left, top, right, bottom as parts of the whole,
or, for one photographed from the side, its four `corners` and the `size` to make of it.
Look at the page of a file before adding it: the licence is what that page says. Downloads stay in data/raw/museums/, so that a second run asks for nothing twice.

Each painting gets a folder with small.webp, for the far end of a room, room.webp, for standing in front of it, and <column>_<row>.webp, the squares of the
full picture that the viewer loads where somebody looks. `pixels`, the size of that full picture, is written back into museum.json.

`photos` are walls and ceilings of the real rooms: each is straightened by its four `corners` and goes to rooms/<id>.webp."""
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,os,shutil,sys,time,urllib.error,urllib.parse,urllib.request
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
from repo import ROOT
SMALL,ROOM,TILE=512,1400,1024   # pixels: longest side, longest side, side of a square. TILE also in src/museum/lens.js
CITY=os.environ.get('CITY') or 'barcelona'
AGENT={'User-Agent':'annamo-museum/1.0'}

def address(picture):
    name=picture['file'].replace(' ','_'); h=hashlib.md5(name.encode()).hexdigest(); q=urllib.parse.quote(name)
    return f"https://thumb.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{picture['width']}px-{q}"

def fetched(picture,path):
    """The picture as Commons has it. Commons asks for patience with a 429."""
    for _ in range(6):
        if path.exists(): break
        try:
            with urllib.request.urlopen(urllib.request.Request(address(picture),headers=AGENT),timeout=90) as answer: path.write_bytes(answer.read())
            time.sleep(3)
        except urllib.error.HTTPError as e:
            if e.code!=429: raise
            time.sleep(min(60,int(e.headers.get('retry-after') or 10)+2))
    return Image.open(path).convert('RGB')

def fitted(image,side):
    k=side/max(image.size); return image if k>=1 else image.resize([round(v*k) for v in image.size],Image.Resampling.LANCZOS)

def cut(image,home):
    """Writes the sizes of one painting."""
    shutil.rmtree(home,ignore_errors=True); home.mkdir(parents=True)
    fitted(image,SMALL).save(home/'small.webp',quality=82,method=6); fitted(image,ROOM).save(home/'room.webp',quality=84,method=6)
    w,h=image.size; squares=[(i,j) for j in range(0,h,TILE) for i in range(0,w,TILE)]
    def square(at): i,j=at; image.crop((i,j,min(w,i+TILE),min(h,j+TILE))).save(home/f'{i//TILE}_{j//TILE}.webp',quality=72,method=5)
    with ThreadPoolExecutor() as at_once: list(at_once.map(square,squares))

def straight(image,corners,size,hide=None):
    """A wall or a ceiling as seen straight on: `corners` are top left, top right, bottom right, bottom left, as parts of the photograph. What lies
    outside it, and in the box `hide`, is taken from the other end of the room, which these rooms repeat."""
    w,h=size; W,H=image.size; rows,right=[],[]
    for (x,y),(u,v) in zip([(0,0),(w,0),(w,h),(0,h)],corners):
        u*=W; v*=H; rows+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]; right+=[u,v]
    k=np.linalg.solve(np.array(rows,float),np.array(right,float)).tolist(); turn=lambda i: i.transform(size,Image.Transform.PERSPECTIVE,k,Image.Resampling.BICUBIC)
    mask=Image.new('L',image.size,255)
    if hide: mask.paste(0,tuple(round(v*l) for v,l in zip(hide,(W,H,W,H))))
    flat,seen=turn(image),turn(mask).filter(ImageFilter.GaussianBlur(4)) if hide else turn(mask); return Image.composite(flat,flat.rotate(180),seen)

def surface(image,photo):
    """One wall or ceiling. `parts` puts several pieces of a photograph one below the other, to leave out what hangs on that wall."""
    w,h=photo['size']; whole=Image.new('RGB',(w,h))
    for part in photo.get('parts',[photo]):
        a,b=(round(v*h) for v in part.get('to',[0,1])); whole.paste(straight(image,part['corners'],(w,b-a),part.get('hide')),(0,a))
    return whole

def main():
    museum,*only=sys.argv[1:]; raw=Path(ROOT)/'data/raw/museums'/museum; raw.mkdir(parents=True,exist_ok=True)
    home=(Path(ROOT) if CITY=='barcelona' else Path(ROOT)/'cities'/CITY)/'public/museums'/museum; told=json.loads((home/'museum.json').read_text())
    for work in told['works']:
        if only and work['id'] not in only: continue
        picture=work['picture']; image=fetched(picture,raw/f"{work['id']}.jpg")
        if 'crop' in picture: w,h=image.size; a,b,c,d=picture['crop']; image=image.crop((round(a*w),round(b*h),round(c*w),round(d*h)))
        if 'corners' in picture: image=straight(image,picture['corners'],picture['size'])
        cut(image,home/work['id']); work['pixels']=list(image.size)
        print(work['id'],image.size,'painting %.3f, picture %.3f'%(work['size'][0]/work['size'][1],image.width/image.height),sum(f.stat().st_size for f in (home/work['id']).iterdir())//1024,'KB')
    for photo in told.get('photos',[]):
        if only and photo['id'] not in only: continue
        (home/'rooms').mkdir(exist_ok=True); surface(fetched(photo,raw/f"{photo['id']}.jpg"),photo).save(home/'rooms'/f"{photo['id']}.webp",quality=78,method=6)
        print(photo['id'],(home/'rooms'/f"{photo['id']}.webp").stat().st_size//1024,'KB',flush=True)
    (home/'museum.json').write_text(json.dumps(told,ensure_ascii=False,indent=1)+'\n')

if __name__=='__main__': main()

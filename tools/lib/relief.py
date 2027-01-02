"""Grids of heights as the city's files have them: whole numbers, each counted from the one before it in its row, the first from that of the row above.
In a string each of these steps is counted from the one above it once more: a slope goes on from row to row, and the file gets a fifth smaller."""
import json
from pathlib import Path
import numpy as np

SIGNS=np.array([c for c in range(35,127) if c!=92],np.uint8)   # no quotation mark and no backslash: JSON would write them as two characters

def pack(steps):
    """Steps as one string, as src/shared/steps.js reads them: a character for a number from -45 to 45, a space and two characters for a run of
    zeros, an exclamation mark and two characters for any other number. A phone reads it without making millions of numbers of it first."""
    d=np.asarray(steps,np.int64); assert d.size and np.abs(d).max()<=4140
    edge=np.flatnonzero(np.r_[True,np.diff(d!=0)!=0]); ends=np.r_[edge[1:],d.size]; out=[]; pair=lambda v:bytes(SIGNS[[v//91,v%91]])
    for a,b in zip(edge.tolist(),ends.tolist()):
        if d[a]==0 and b-a>3:
            while a<b: n=min(b-a,8280); out.append(b' '+pair(n)); a+=n
            continue
        part=d[a:b]; big=np.flatnonzero(np.abs(part)>45); last=0
        for k in big.tolist(): out+=[bytes(SIGNS[part[last:k]+45]),b'!'+pair(int(part[k])+4140)]; last=k+1
        out.append(bytes(SIGNS[part[last:]+45]))
    return b''.join(out).decode('ascii')

def unpack(text):
    """The opposite of `pack`."""
    b=np.frombuffer(text.encode('ascii'),np.uint8); v=b.astype(np.int64)-35-(b>92); marks=np.flatnonzero((b==32)|(b==33)); last=-3; keep=[]
    for k in marks.tolist():
        if k>last+2: keep.append(k); last=k   # neither sign is ever a digit, so this only guards against a broken file
    k=np.array(keep,int); n=np.ones(b.size,np.int64); v=v-45
    if k.size: value=(v[k+1]+45)*91+v[k+2]+45; run=b[k]==32; n[k+1]=n[k+2]=0; n[k]=np.where(run,value,1); v[k]=np.where(run,0,value-4140)
    return np.repeat(v,n)

def grid(steps,nx,nz):
    """The heights as nz rows of nx numbers, in the unit of the file."""
    d=np.cumsum(unpack(steps)[:nx*nz].reshape(nz,nx),0) if isinstance(steps,str) else np.array(steps)[:nx*nz].reshape(nz,nx); d[:,0]=np.cumsum(d[:,0]); return np.cumsum(d,1)

def steps(heights,like=()):
    """The opposite of `grid`: a list, or a string if the one it takes the place of, `like`, is one."""
    d=np.diff(heights,axis=1,prepend=0); d[1:,0]=np.diff(heights[:,0]); return pack(np.diff(d,axis=0,prepend=0).ravel()) if isinstance(like,str) else d.ravel().tolist()

def near(heights,x0,z0,tiles,margin=24):
    """The same heights round the squares of the map. Further off each row just goes on level, which takes no room in the file."""
    nz,nx=heights.shape; keep=np.zeros((nz,nx),bool)
    for i,j in tiles: keep[max(0,j*25-z0-margin):max(0,j*25+26-z0+margin),max(0,i*25-x0-margin):max(0,i*25+26-x0+margin)]=True
    at=np.where(keep,np.arange(nx),0); at=np.maximum.accumulate(at,1); first=np.where(keep.any(1),keep.argmax(1),0); at=np.maximum(at,first[:,None]); return np.take_along_axis(heights,at,1)

def ground(world):
    """The ground of a city every 16 m, in metres, and its heights.json, which says where the grid begins."""
    file=json.loads(Path(world,'heights.json').read_text()); return grid(file['d'],file['nx'],file['nz'])/10,file

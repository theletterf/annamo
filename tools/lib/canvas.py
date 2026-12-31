"""A picture of the ground to paint polygons on, for the files that hold a mark for every cell of 8 m."""
import numpy as np
from PIL import Image,ImageDraw
import frame

def places(coords):
    """Longitudes and latitudes as places of the city."""
    a=np.asarray(coords,float); return frame.many(a[:,0],a[:,1])

def polygons(row):
    """The polygons of a row of Overture, each a list of rings in metres."""
    g=row['geometry']; found={'Polygon':[g['coordinates']],'MultiPolygon':g['coordinates']}.get(g['type'],[])
    return [[places(r) for r in p] for p in found]

class Canvas:
    """`size` pixels of `px` metres, from the corner `origin` on, all 0."""
    def __init__(self,origin,size,px):
        self.origin,self.size,self.px=origin,size,px; self.img=Image.new('L',tuple(map(int,size)),0); self.draw=ImageDraw.Draw(self.img)
    def flat(self,points):
        """Places of the city as pixels."""
        return [tuple(v) for v in ((points-self.origin)/self.px).tolist()]
    def fill(self,rings,value):
        """A polygon with its holes; what is inside a hole keeps what it had."""
        if len(rings)==1: self.draw.polygon(self.flat(rings[0]),fill=value); return
        a=(rings[0]-self.origin)/self.px; lo=np.maximum(np.floor(a.min(0)).astype(int),0); hi=np.minimum(np.ceil(a.max(0)).astype(int)+1,self.size)
        if (hi<=lo).any(): return
        mask=Image.new('1',(int(hi[0]-lo[0]),int(hi[1]-lo[1])),0); m=ImageDraw.Draw(mask)
        for k,r in enumerate(rings): m.polygon([tuple(v) for v in ((r-self.origin)/self.px-lo).tolist()],fill=0 if k else 1)
        self.img.paste(value,(int(lo[0]),int(lo[1])),mask)

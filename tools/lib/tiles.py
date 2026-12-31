"""The rings of a finished square: whole decimetres, each point a step from the one before, from the corner of its 400 m tile."""
import math
import numpy as np,shapely
from shapely.geometry import LineString,Polygon

def origin(key):
    """The corner of the tile `3_-2`, in metres."""
    return np.array([int(v)*400. for v in key.split('_')])

def tile_of(x,z):
    """The key of the tile that a place of the city lies in."""
    return f'{math.floor(x/400)}_{math.floor(z/400)}'

def points(steps,x=0,z=0):
    """A ring of a square as a list of points in metres, from the corner (x, z)."""
    return [(a/10+x,b/10+z) for a,b in np.array(steps[:len(steps)//2*2]).reshape(-1,2).cumsum(0).tolist()]

def run(steps,origin):
    """A ring of a square as points of the city in metres."""
    return np.array(steps,float).reshape(-1,2).cumsum(0)/10+origin

def poly(rings,origin):
    """The polygon of an outline and its holes, mended if need be. Empty if it cannot be one."""
    try:
        a=Polygon(run(rings[0],origin),[run(h,origin) for h in rings[1:] if len(h)>5]); return a if a.is_valid else a.buffer(0)
    except Exception: return Polygon()

def area(rings,origin):
    """As `poly`, for outlines that cross themselves: all the ground they go round stays, where `poly` may lose a part."""
    rings=[run(r,origin) for r in rings if len(r)>5]; return shapely.make_valid(Polygon(rings[0],rings[1:])) if rings else Polygon()

def corners(shape,origin):
    """The rings of a polygon as steps, without points that fall together."""
    out=[]
    for r in(shape.exterior,*shape.interiors):
        a=np.rint((np.array(r.coords)[:-1]-origin)*10).astype(int); a=a[np.any(a!=np.roll(a,1,0),1)]
        if len(a)>2: out.append(np.diff(a,axis=0,prepend=[[0,0]]).ravel().tolist())
    return out

def walls(chain):
    """The walls of a volume, one after another: (x, z, dx, dz, foot, kind), as in the file in decimetres from the corner of the tile."""
    x,z=chain[:2] or (0,0); k=2
    while k<len(chain):
        if chain[k]==9999: x,z=chain[k+1:k+3]; k+=3; continue
        dx,dz,foot,kind=chain[k:k+4]; k+=4; yield x,z,dx,dz,foot,kind; x+=dx; z+=dz

def outlines(shapes,origin):
    """The polygons of a list of outlines, without the empty ones."""
    return [p for r in shapes if not(p:=poly(r,origin)).is_empty]

def polygons(shape):
    """The polygons a shape consists of, without points and lines."""
    return [p for q in shapely.get_parts(shape) for p in shapely.get_parts(q) if p.geom_type=='Polygon' and not p.is_empty]

def steps(points,origin):
    """Points of the city as a ring or line of a square, the opposite of `run`."""
    return np.diff(np.round((np.asarray(points)-origin)*10).astype(int),axis=0,prepend=[[0,0]]).ravel().tolist()

def ground_edges(tile):
    """The streets of a tile that lie on the ground: not the Rondas and tunnels, which run on another level."""
    return [e for e in tile.get('edges',[]) if not(len(e)>8 and e[8])]

def way(edge,origin):
    """The points of a street's middle line, none twice in a row."""
    p=run(edge[5],origin); return p[np.r_[True,np.any(np.diff(p,axis=0),axis=1)]]

def lane_lines(edge,origin):
    """The middle of every lane of a street, both ways if it is not a one-way street."""
    line=LineString(run(edge[5],origin)); own=[v/10 for v in edge[6]]
    return [line.offset_curve(v) if v else line for v in own+([] if edge[2] else [-v for v in own])]

def own_side(offsets,width):
    """Where the lanes of a two-way street are driven: a lane on the middle line keeps to its own side. As ownSide() in src/traffic/courtesy.js. In metres."""
    return [max(v,min(1.5,width/4)) for v in offsets]

def pack(polygon,origin):
    """A polygon back to the file's short whole numbers, or None if nothing of its outline is left."""
    out=[]
    for r in [polygon.exterior,*polygon.interiors]:
        a=np.round((np.array(r.coords)[:-1]-origin)*10).astype(int); a=a[np.r_[True,np.any(np.diff(a,axis=0),axis=1)]]
        if len(a)>2: out.append(np.diff(a,axis=0,prepend=[[0,0]]).flatten().tolist())
        elif not out: return None
    return out

"""The city of another age as a small world of its own: streets, houses and the ground they stand on, for the page past.html.

    CITY=roma uv run --project tools python tools/world/build_ancient.py [PICTURE]

cities/<city>/ancient.json is written by hand: the box, the monuments with their place, front and size, the squares, the streets that are known, the bridges.
Everything between them is made up here: blocks and houses are cut from what is left, the same way each time. PICTURE is where to draw the plan, to look at it.
It reads heights.json and seafront.json, the river of today. Its ground is that of today, made level under the monuments, so run it again after the heights change.

public/ancient/city.json   what the game needs of ancient.json, and {heights: {x, z, nx, nz, step, d}, river: [ring, ...], houses: [[kind, height, tint, x, z, dx, dz, ...], ...], trees: [x, z, size, ...]}
                           heights, houses and trees in decimetres; each height is counted from the one before it, and the first of a row from the one above
                           kind: 0 a block of flats, 1 a town house round a court, 2 a flat roof
public/ancient/ground.webp what lies on the ground, one dot a metre: red is basalt, green is pale stone, blue is grass, and black is earth"""
import json,math,random,sys
from pathlib import Path
import numpy as np,shapely
from PIL import Image,ImageDraw
from scipy import ndimage
from shapely import affinity
import finished,frame as G
from repo import ROOT
STEP=10               # m between two heights
LAND=16               # m between two heights of land.js
FLATS,TOWN,TERRACE=0,1,2
BLOCK=(2600,5200)     # m2: how large a block of houses may be
LOT=(260,620)         # m2: how large a house
LANE,STREET=5,7.5     # m: between blocks, and where a large piece of the city is cut
WILD=14000            # m2: larger pieces are not cut at right angles
BANK=26               # m along the river without houses
KERB=1.3              # m of pale stone along the houses
FINE=2                # dots a metre while drawing, for smooth edges
SHORE=(3,30)          # m from the water where the bank begins and where it has reached the height of today

def points(flat): return list(zip(flat[::2],flat[1::2],strict=True))
def turned(x,z,front,w,l):
    """A rectangle w wide and l deep whose front looks `front` degrees from north."""
    return affinity.translate(affinity.rotate(shapely.box(-w/2,-l/2,w/2,l/2),front,origin=(0,0)),x,z)
def footprint(m):
    """The ground a monument covers."""
    (x,z),(w,l)=m['at'],m['size'][:2]
    if m['kind'] in ('amphitheatre','tholos'): return affinity.translate(affinity.rotate(affinity.scale(shapely.Point(0,0).buffer(1),w/2,l/2),m['front'],origin=(0,0)),x,z)
    return turned(x,z,m['front'],w,l)
def parts(shape): return [p for p in getattr(shape,'geoms',[shape]) if p.geom_type=='Polygon' and p.area>1]

def sides(shape):
    """The long and the short side of a shape as vectors, and its middle."""
    q=np.array(shape.minimum_rotated_rectangle.exterior.coords)[:4]; a,b=q[1]-q[0],q[2]-q[1]
    return (a,b,q.mean(0)) if np.hypot(*a)>=np.hypot(*b) else (b,a,q.mean(0))
def halves(shape,gap,dice):
    """A shape cut across its long side, with a gap between the two."""
    a,b,mid=sides(shape); at=mid+a*dice.uniform(-.12,.12); b=b/np.hypot(*b)*2000
    if shape.area>WILD: turn=math.radians(dice.uniform(-13,13)); b=b@np.array([[math.cos(turn),math.sin(turn)],[-math.sin(turn),math.cos(turn)]])
    cut=shapely.LineString([at-b,at+b]).buffer(max(gap/2,.005),cap_style='flat')
    return parts(shape.difference(cut))
def blocks(shape,dice):
    """Cuts a piece of the city into blocks with streets between them."""
    todo,done=[shape],[]
    while todo:
        p=todo.pop()
        if p.area>dice.uniform(*BLOCK): todo+=halves(p,STREET if p.area>40000 else LANE,dice)
        else: done.append(p)
    return done
def lots(block,dice):
    """Cuts a block into houses, wall to wall."""
    todo,done=[block],[]
    while todo:
        p=todo.pop(); full=p.area/p.convex_hull.area
        if p.area>dice.uniform(*LOT) or full<.8 and p.area>90: todo+=halves(p,0,dice)
        else: done.append(p)
    return done

def house(lot,domus,dice):
    """A house as the game wants it, or None where there is no room for one."""
    _,b,_=sides(lot); narrow=np.hypot(*b)
    if lot.area<45 or narrow<5: return None
    shape=lot.simplify(.5); full=shape.area/shape.convex_hull.area
    if full>.93: shape=shape.convex_hull.simplify(.4)
    kind=TERRACE if full<=.93 else TOWN if domus and narrow>13 else FLATS
    high=dice.uniform(5.2,7.6) if domus else 3.6+3.1*dice.choice([2,2,3,3,3,4])+dice.uniform(0,.8)
    ring=[(round(x*10),round(z*10)) for x,z in shapely.geometry.polygon.orient(shape).exterior.coords[:-1]]
    flat=[*ring[0],*(v for p,q in zip(ring,ring[1:],strict=False) for v in (q[0]-p[0],q[1]-p[1]))]
    return [kind,round(high*10),dice.randrange(8),*flat]

class Plan:
    """What is where: the monuments, the streets and squares, the river, and the land that is left for houses."""
    def __init__(self,told,river):
        self.told=told; self.box=shapely.box(*told['box']); self.river=river.intersection(self.box.buffer(60))
        self.built=shapely.union_all([footprint(m) for m in told['monuments']])
        self.squares=shapely.union_all([shapely.Polygon(points(s['ring'])) for s in told['squares']]).difference(self.river)
        self.greens=shapely.union_all([shapely.Polygon(points(s['ring'])) for s in told['greens']]).difference(self.built)
        self.streets=shapely.union_all([shapely.LineString(points(s['line'])).buffer(s['wide']/2,cap_style='flat') for s in told['streets']])
        self.bridges=shapely.union_all([shapely.LineString([b['from'],b['to']]).buffer(b['wide']/2+2) for b in told['bridges']])
        round_them=shapely.union_all([footprint(m).buffer(m.get('gap',6),join_style='mitre') for m in told['monuments']])
        water=shapely.LineString(points(told['aqueduct']['line'])).buffer(7)
        taken=shapely.union_all([round_them,self.squares,self.greens.buffer(3),self.streets,self.bridges.buffer(6),self.river.buffer(BANK),water])
        self.free=self.box.difference(taken)

def street(block,dice):
    """The houses of one block, as rows for the game and as shapes."""
    domus=dice.random()<.24; made=[(house(lot,domus,dice),lot) for p in parts(block) for lot in lots(p,dice)]
    return [m for m in made if m[0]]
def build(plan,dice):
    """All houses, and the trees on what stays green."""
    houses,solid,gardens=[],[],[]
    for piece in parts(plan.free):
        for block in blocks(piece,dice):
            block=block.buffer(-.4)
            if block.is_empty: continue
            if dice.random()<.035 and block.area>900: gardens+=parts(block); continue
            for row,lot in street(block,dice): houses.append(row); solid.append(lot)
    return houses,shapely.union_all(solid),shapely.union_all(gardens)

def trees(plan,gardens,solid,dice):
    """Where trees stand: in the gardens, and here and there on the banks."""
    banks=plan.river.buffer(BANK-4).difference(plan.river.buffer(9)).difference(shapely.union_all([plan.bridges.buffer(14),plan.squares,plan.streets,plan.built.buffer(5),solid.buffer(3)])).intersection(plan.box)
    out=[]
    for shape,every in ((plan.greens.union(gardens).difference(plan.streets.buffer(3)).buffer(-3),110),(banks,420)):
        if shape.is_empty: continue
        a,b,c,d=shape.bounds
        for _ in range(int((c-a)*(d-b)/every)):
            x,z=dice.uniform(a,c),dice.uniform(b,d)
            if shape.contains(shapely.Point(x,z)): out+=[round(x*10),round(z*10),round(dice.uniform(7,15)*10)]
    return out

def drawn(shape,box,scale):
    """Where a shape is, as a grid of 0 to 1 with so many dots a metre."""
    w,h=round((box[2]-box[0])*scale),round((box[3]-box[1])*scale); im=Image.new('L',(w,h)); d=ImageDraw.Draw(im)
    def at(ring): return [((x-box[0])*scale,(z-box[1])*scale) for x,z in ring.coords]
    for p in sorted(parts(shape),key=lambda p:-p.area):
        d.polygon(at(p.exterior),fill=255)
        for r in p.interiors: d.polygon(at(r),fill=0)
    return np.asarray(im,float)/255

def level(plan,today):
    """The heights of the ground: today's, made level under what is large, and falling to the river."""
    a,b,c,d=plan.told['box']; nx,nz=(c-a)//STEP+1,(d-b)//STEP+1
    x,z=np.meshgrid(a+np.arange(nx)*STEP,b+np.arange(nz)*STEP); h=today(x,z)
    # today's embankments and sunken roads would leave steps
    h=ndimage.gaussian_filter(ndimage.median_filter(h,5),1)
    spots=shapely.points(x,z)
    for m in sorted(plan.told['monuments'],key=lambda m:-m['size'][0]*m['size'][1]):
        foot=footprint(m); far=shapely.distance(foot,spots); near=h[far<STEP]
        flat=float(np.median(near)) if near.size else float(today(*[np.array([v]) for v in m['at']])[0])
        k=np.clip(1-(far-STEP*.8)/26,0,1); h=h+(flat-h)*k*k*(3-2*k)
    water=plan.told['water']; away=shapely.distance(plan.river,spots); k=np.clip((away-SHORE[0])/(SHORE[1]-SHORE[0]),0,1)
    bank=(water+.6)+(np.maximum(h,water+2.5)-water-.6)*k**.7
    return np.where(away<=0,water-2.5,np.where(away<SHORE[1],bank,np.maximum(h,water+2.5))),nx,nz

def ground(told):
    """The heights of today as a function of two arrays."""
    d=json.loads((world(told)/'heights.json').read_text()); rows=np.array(d['d']).reshape(d['nz'],d['nx'])
    rows[:,0]=np.cumsum(rows[:,0]); h=np.cumsum(rows,axis=1)/10
    return lambda x,z: ndimage.map_coordinates(h,[z/LAND-d['z0'],x/LAND-d['x0']],order=1)
def world(_): return Path(ROOT)/'cities'/G.CITY/'public'/'world'

def paint(plan,solid,gardens):
    """What lies on the ground, as a picture."""
    box=plan.told['box']
    def at(shape): return drawn(shape,box,FINE)
    grass=np.maximum(at(plan.greens.union(gardens)),at(plan.river.buffer(BANK-3).difference(plan.squares)))
    courts=shapely.union_all([footprint(m) for m in plan.told['monuments'] if m['kind'] in ('precinct','court','palace','ludus') and not m.get('green')])
    earth=np.maximum(at(solid),at(shapely.union_all([footprint(m) for m in plan.told['monuments'] if m['kind'] in ('circus','ludus','theatre','amphitheatre')])))
    stone=np.maximum.reduce([at(plan.squares),at(solid.buffer(KERB)),at(courts),at(plan.built.buffer(2.5))])
    streets=at(plan.streets.difference(plan.squares).union(plan.bridges)); grass=grass*(1-streets); stone=np.where(at(plan.squares)+at(courts)>0,stone,stone*(1-grass))
    stone=stone*(1-np.where(at(courts)>0,0,earth)); basalt=(1-stone)*(1-grass)*(1-earth)
    for m in plan.told['monuments']:
        if m.get('green'): grass=np.maximum(grass,at(footprint(m).buffer(-8))); stone=stone*(1-grass)
    dots=np.stack([basalt,stone,grass],2); h,w,_=dots.shape
    small=dots.reshape(h//FINE,FINE,w//FINE,FINE,3).mean((1,3))
    return Image.fromarray((small*255).round().astype('uint8'))

def steps(h):
    """Heights in decimetres, each counted from the one before it, the first of a row from the one above."""
    whole=np.round(h*10).astype(int); first=np.diff(whole[:,0],prepend=0)
    return np.concatenate([first[:,None],np.diff(whole,axis=1)],1).ravel().tolist()

def main():
    home=Path(ROOT)/'cities'/G.CITY; told=json.loads((home/'ancient.json').read_text()); dice=random.Random(320)
    shore=shapely.Polygon(points(json.loads((home/'public'/'world'/'seafront.json').read_text())['ring'])).buffer(0)
    # the bridges of today leave gaps in it
    river=shapely.union_all([p for p in parts(shore.buffer(14).buffer(-14).intersection(shapely.box(*told['box']).buffer(60)))]).simplify(1)
    plan=Plan(told,river); houses,solid,gardens=build(plan,dice); h,nx,nz=level(plan,ground(told))
    a,b=told['box'][:2]; out=home/'public'/'ancient'; out.mkdir(exist_ok=True)
    rings=[[round(v,1) for q in p.exterior.coords[:-1] for v in q] for p in parts(plan.river)]+[]
    holes=[[round(v,1) for q in r.coords[:-1] for v in q] for p in parts(plan.river) for r in p.interiors]
    data={**told,'heights':{'x':a,'z':b,'nx':nx,'nz':nz,'step':STEP,'d':steps(h)},'river':rings,'islands':holes,'houses':houses,'trees':trees(plan,gardens,solid,dice)}
    (out/'city.json').write_text(finished.dumps(data)+'\n'); picture=paint(plan,solid,gardens); picture.save(out/'ground.webp',lossless=True,method=6)
    print(len(houses),'houses',len(data['trees'])//3,'trees',*(f'{f.name} {f.stat().st_size//1024} KB' for f in sorted(out.iterdir())))
    if len(sys.argv)>1: look(plan,picture,houses,sys.argv[1])

def look(plan,picture,houses,path):
    """The plan as a picture, to check it."""
    im=picture.copy(); d=ImageDraw.Draw(im); a,b=plan.told['box'][:2]
    for p in parts(plan.river): d.polygon([(x-a,z-b) for x,z in p.exterior.coords],fill='#48a')
    for kind,_,_,x,z,*more in houses:
        ring=[(x/10-a,z/10-b)]
        for dx,dz in points(more): x+=dx; z+=dz; ring.append((x/10-a,z/10-b))
        d.polygon(ring,fill=['#b65','#d96','#a98'][kind],outline='#522')
    for m in plan.told['monuments']:
        ring=[(x-a,z-b) for x,z in footprint(m).exterior.coords]; d.polygon(ring,fill='#fff',outline='#000'); x,z=m['at']; u=math.radians(m['front'])
        d.line([(x-a,z-b),(x-a+math.sin(u)*m['size'][1]/2,z-b-math.cos(u)*m['size'][1]/2)],fill='#f00',width=3); d.text((x-a,z-b),m['name'],fill='#00f')
    im.save(path)

if __name__=='__main__': main()

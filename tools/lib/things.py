"""What stands in the street, seen from above: how much ground each thing takes, for the passes that find or clear a place for it."""
import math
from shapely.geometry import Point,Polygon
SIZE=dict(bench=(1.8,.6),rack=(3.4,1.8),bus=(3.9,1.3),flag=(.12,.12),fount=(.6,.6),basket=(.4,.4),table=(1.4,1.4),kiosk=(3.5,2.1),signal=(.24,.24)); LONG=dict(hatch=(4.2,1.8),suv=(4.5,1.85),van=(5,1.95),moto=(1.9,.7)); ROUND=dict(tree=.2,lamp=.12,sign=.06)
CAR=1.05      # half of what a car takes up, with a little air

def rect(x,z,a,l0,l1,w0,w1): c,s=math.cos(a),math.sin(a); return Polygon([(x+c*l-s*w,z+s*l+c*w) for l,w in((l0,w0),(l1,w0),(l1,w1),(l0,w1))])

def shape(kind,r,x,z):
    """The ground under a thing of that kind at (x, z). `r` is its row in the square."""
    if kind=='dock': return rect(x,z,r[2],-r[4]*.36-.75,r[4]*.36-.55,-.2,1.65)       # the pillar at one end, the bikes to one side: furnish() in src/nature/nature.js
    if kind=='bins': return rect(x,z,-r[2],-.67,.67,-.55,.55)
    if kind in LONG: l,w=LONG[kind]; return rect(x,z,math.atan2(-math.cos(r[2]),-math.sin(r[2])),-l/2,l/2,-w/2,w/2)
    if kind in ROUND: return Point(x,z).buffer(ROUND[kind],quad_segs=2)
    if kind=='stairs': w,h={'stairs':(2.35,1.3),'lift':(1.02,1.02),'post':(.1,.1)}[r[8]]; return rect(x,z,-r[7],-w,w,-h,h)
    l,w=SIZE[kind]; return rect(x,z,r[2],-l/2,l/2,-w/2,w/2)

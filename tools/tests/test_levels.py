"""Which bridges and tunnels get a road of their own (tools/world/rondas/ways_map.py)."""
import sys
from pathlib import Path
import numpy as np,pytest
from shapely.geometry import LineString,Polygon
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'world'/'rondas'))
import ways_map as M

def way(a,b,side,n,**more):
    return dict(n=n,g=LineString([a,b]),side=side,layer=side,kind='secondary',link=False,name='Via Prova',one=True,speed=0)|more

def line(a,b,h,level): return level,np.array([[*a,h],[*b,h]],float)

GROUND=np.array([[x,z,20.] for x in range(-100,101,10) for z in range(-100,101,10)])
NONE=np.zeros((0,3))

def test_a_bridge_high_above_the_ground_is_kept_with_its_heights():
    w=way((-50,0),(50,0),1,['a','b']); M.standing([w],M.Known([line((-50,1),(50,1),27,1)],NONE),GROUND)
    assert w['side']==1 and {h for *_,h in w['high']}=={27}

def test_a_bridge_as_low_as_the_ground_stays_a_street():
    w=way((-50,0),(50,0),1,['a','b']); M.standing([w],M.Known([line((-50,1),(50,1),21,1)],NONE),GROUND)
    assert w['side']==0 and 'high' not in w

def test_a_tunnel_takes_the_heights_below_and_not_those_of_the_street_above():
    w=way((-50,0),(50,0),-1,['a','b']); M.standing([w],M.Known([line((-50,1),(50,1),12,-1),line((-50,0),(50,0),20,0)],NONE),GROUND)
    assert w['side']==-1 and {h for *_,h in w['high']}=={12}

def test_a_line_that_only_crosses_says_nothing():
    assert M.Known([line((0,-50),(0,50),27,1)],NONE).lined(LineString([(-50,0),(50,0)]),1,6)==[]

def test_a_bridge_newer_than_the_map_leaves_room_over_what_it_crosses():
    w=way((-50,0),(50,0),1,['a','b']); below=way((0,-50),(0,50),0,['c','d']); M.standing([w,below],M.Known([],NONE),NONE)
    assert w['over']==[[0,0,M.CLEAR]]

@pytest.mark.parametrize('half,expected',[(3.6,2),(5.2,3),(9,3)])
def test_lanes_follow_from_the_room_on_the_bridge_and_go_on_in_the_street_before_it(half,expected):
    w=way((-50,0),(50,0),1,['a','b']); before=way((-90,0),(-50,0),0,['z','a']); M.lanes([w,before],{1:np.array([Polygon([(-50,-half),(50,-half),(50,half),(-50,half)])]),-1:np.array([])})
    assert w['lanes']==before['lanes']==expected

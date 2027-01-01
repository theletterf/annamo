"""Houses over streets, and the ground of the quays: tools/passes/under_houses.py and mend_quays.py."""
import numpy as np
from shapely.geometry import LineString,box
from mend_quays import mend
from under_houses import down,pieces,single

def wall(a,b,lo=0.,kind=0): return (np.array(a,float),np.array(b,float),lo,kind)

def test_a_house_over_a_street_begins_above_it():
    own=[wall((0,0),(10,0)),wall((10,0),(10,8))]
    assert {round(lo,1) for _,_,lo,_ in pieces(box(0,0,10,8),own,4.6)}=={4.6}

def test_what_is_left_of_a_house_gets_a_wall_where_it_was_cut():
    own=[wall((0,0),(20,0)),wall((20,0),(20,8)),wall((20,8),(0,8)),wall((0,8),(0,0))]
    cut=[(a,b) for a,b,lo,_ in pieces(box(0,0,8,8),own,None) if a[0]==b[0]==8]
    assert len(cut)==1 and abs(cut[0][0][1]-cut[0][1][1])==8

def test_the_neighbour_comes_down_to_the_street():
    out=down([wall((10,0),(10,8),6.)],LineString([(10,0),(10,8)]),box(0,0,10,8))
    assert all(lo==0 for _,_,lo,_ in out) and out

def test_only_the_quay_gets_its_ground_back():
    new=mend(box(0,0,10,10),box(0,0,4,10),box(0,0,6,10))
    assert sum(p.area for p in new)==20

def test_no_wall_stands_twice():
    a,b=([0]*7+[[0,0,50,0,0,0,0,40,0,1]] for _ in range(2)); b[7]=[0,0,50,0,46,0]
    c=[0]*7+[[0,0,50,0,46,0,0,40,46,1]]; single([b,c]); assert c[7]==[50,0,0,40,46,1]

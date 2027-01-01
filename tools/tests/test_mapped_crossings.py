import numpy as np
from shapely.geometry import box

from mapped_crossings import across, stripes

def test_a_crossing_runs_from_kerb_to_kerb_and_not_over_a_corner():
    pave=box(-50,-6,50,-3).union(box(-50,3,50,6))
    a,b=across(np.array([0.,.5]),np.array([1.,0.]),pave)
    assert sorted([a[1],b[1]])==[-3,3] and a[0]==b[0]==0
    assert len(stripes(a,b,box(-50,-3,50,3)))==6
    assert across(np.array([0.,.5]),np.array([1.,0.]),pave.difference(box(-1,2,40,9))) is None

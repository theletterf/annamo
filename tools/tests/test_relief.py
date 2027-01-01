"""Grids of heights: as a list, and as the string the game reads (tests/land.test.mjs has the other side)."""
import json,unittest
import numpy as np
import relief

class Relief(unittest.TestCase):
    def setUp(self):
        r=np.random.default_rng(3); self.h=(r.integers(-4,5,(70,90)).cumsum(1)+r.choice([0,0,0,300],(70,90))); self.h[20:40]=17
    def test_both_ways_give_the_same_grid(self):
        for like in((),''):
            d=relief.steps(self.h,like); self.assertIsInstance(d,str if like=='' else list); self.assertTrue((relief.grid(json.loads(json.dumps(d)),90,70)==self.h).all())
    def test_a_string_needs_no_escapes(self):
        d=relief.pack(np.arange(-4140,4141)); self.assertEqual(len(json.dumps(d)),len(d)+2); self.assertTrue((relief.unpack(d)==np.arange(-4140,4141)).all())
    def test_long_runs_of_zeros(self):
        d=np.zeros(30000,int); d[9]=d[-1]=5; self.assertLess(len(relief.pack(d)),40); self.assertTrue((relief.unpack(relief.pack(d))==d).all())
    def test_far_from_the_squares_the_ground_is_level(self):
        h=relief.near(self.h,0,0,[(0,0)],4); self.assertTrue((h[:30,:30]==self.h[:30,:30]).all()); self.assertTrue((h[:30,30:]==h[:30,29:30]).all()); self.assertEqual(np.ptp(h[40]),0)

if __name__=='__main__': unittest.main()

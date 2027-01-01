import numpy as np

from land_cover import legend, shapes

def test_cells_become_one_outline_on_their_spot():
    c=np.zeros((200,200),bool); c[10:20,30:60]=True
    assert np.allclose(shapes(c,np.array([400.,-800.])).bounds,(460,-780,520,-760),atol=.1)

def test_the_legend_is_read_from_top_to_bottom():
    img=np.full((30,20,3),255); img[2:8]=(1,2,3); img[8:15]=(4,5,6)
    assert legend(img)==[(1,2,3),(4,5,6)]

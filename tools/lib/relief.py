"""Grids of heights as the city's files have them: whole numbers, each counted from the one before it in its row, the first from that of the row above."""
import json
from pathlib import Path
import numpy as np

def grid(steps,nx,nz):
    """The heights as nz rows of nx numbers, in the unit of the file."""
    d=np.array(steps[:nx*nz]).reshape(nz,nx); d[:,0]=np.cumsum(d[:,0]); return np.cumsum(d,1)

def steps(heights):
    """The opposite of `grid`."""
    d=np.diff(heights,axis=1,prepend=0); d[1:,0]=np.diff(heights[:,0]); return d.ravel().tolist()

def ground(world):
    """The ground of a city every 16 m, in metres, and its heights.json, which says where the grid begins."""
    file=json.loads(Path(world,'heights.json').read_text()); return grid(file['d'],file['nx'],file['nz'])/10,file

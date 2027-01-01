"""Aerial photographs laid over the drawn picture of Rome from above (cities/roma/tools/photo.py)."""
import json,os,subprocess,sys
from repo import ROOT

CHECK='''
import sys,json,cv2,numpy as np
sys.path.insert(0,sys.argv[1]); import photo
store=sys.argv[2]; s=np.zeros((400,400,4),np.uint8); s[...,:3]=(20,60,200); s[...,3]=255; s[:,200:,:3]=(20,200,60); s[350:]=0
cv2.imwrite(store+"/a.png",s); json.dump([300.,0.],open(store+"/a.json","w"))   # 300 to 900 m east, 0 to 525 south of it is photographed
im=photo.lay(store,np.full((300,400,3),100,np.uint8),[0,-150,1200,750])   # 3 m a pixel
print(json.dumps([im[y,x].tolist() for y,x in((125,60),(125,140),(125,260),(20,200),(240,200),(125,101))]))
'''
def test_lies_where_it_was_taken_and_fades_into_the_drawing(tmp_path):
    env={**os.environ,'CITY':'roma','PYTHONPATH':os.pathsep.join([f'{ROOT}/tools/lib',f'{ROOT}/tools/world'])}
    out=subprocess.run([sys.executable,'-c',CHECK,f'{ROOT}/cities/roma/tools',str(tmp_path)],env=env,capture_output=True,text=True,check=True).stdout.splitlines()[-1]
    west,left,right,north,south,rim=json.loads(out)
    assert west==north==south==[100,100,100]   # no photograph there: the drawing
    assert left==[20,60,200] and right==[20,200,60]
    assert 90<rim[0]<100 and 100<rim[2]<115    # a few metres in: nearly the drawing still

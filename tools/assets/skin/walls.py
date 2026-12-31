# fronts of houses in the game's frame, and which panoramas face them
import sys,json,math,glob,collections as C,numpy as np; sys.dont_write_bytecode=True
import os; from repo import ROOT as R
import frame as G
from tiles import walls
def fronts(sq):
    out=[]
    for f in sq:
        for key,t in json.load(open(f'{R}/public/world/{f}.json')).items():
            ox,oz=[int(v)*400 for v in key.split('_')]
            for ui,(h,n,b,pub,base,hd,rings,ch) in enumerate(t.get('units',[])):
                for x,z,dx,dz,lo,kd in walls(ch): out.append((x/10+ox,z/10+oz,(x+dx)/10+ox,(z+dz)/10+oz,lo,kd,h/10,n,b,base/10,key,ui))
    return out
if __name__=='__main__':
    P=json.load(open('panos.json')); L=np.array([p['computed_geometry']['coordinates'] for p in P]); xy=G.many(L[:,0],L[:,1])
    print('range',xy.min(0),xy.max(0)); W=fronts(['0_-3','1_-3','0_-2','1_-2','2_-3','2_-2','1_-4','0_-4']); print(len(W),'walls'); print(C.Counter(w[5] for w in W).most_common(8),C.Counter(w[4] for w in W).most_common(8))
    import cv2
    s=1; X0,Z0=xy.min(0)-40; im=np.full((int((xy[:,1].max()+40-Z0)*1),int((xy[:,0].max()+40-X0)*1),3),255,np.uint8)
    for w in W: cv2.line(im,(int(w[0]-X0),int(w[1]-Z0)),(int(w[2]-X0),int(w[3]-Z0)),(160,160,160) if w[5] else (0,0,0),1)
    col={'frank984':(0,0,230),'quicksand':(230,120,0),'ccossio':(0,170,0)}
    for u in('ccossio','quicksand','frank984'):
        for p,q in zip(P,xy):
            if p['creator']['username']==u: cv2.circle(im,(int(q[0]-X0)+(2 if u=='quicksand' else -2 if u=='ccossio' else 0),int(q[1]-Z0)),1,col[u],-1)
    cv2.imwrite('sk/map.png',im); print(im.shape)

#!/usr/bin/env python3
"""Makes Rome's own sky, roof tiles and plaster from Poly Haven's scans (CC0): sky_day, roofTiles, roofTiles_h, plaster and plaster_n in cities/roma/tex.
Those with the name of a shared picture take its place, so the game reads no more pictures than before.
usage: python3 cities/roma/tools/surfaces.py DIR [sky] [roof] [plaster]     then python3 tools/assets/small.py
DIR holds the files named below, from the lists at https://api.polyhaven.com/files/<name> (4k hdr for the sky, 2k for the rest). Needs numpy, opencv and Pillow."""
import sys,pathlib,numpy as np,cv2
from PIL import Image
OUT=pathlib.Path(__file__).resolve().parents[1]/'tex'; SHARED=OUT.parents[2]/'src'/'tex'
def save(n,a,q=82):
    im=Image.fromarray(np.clip(a,0,255).round().astype(np.uint8)); im.save(OUT/f'{n}.webp',quality=q,method=6); print(n,im.size,(OUT/f'{n}.webp').stat().st_size//1000,'kB')
def read(n,flag=cv2.IMREAD_COLOR):
    a=cv2.imread(f'{DIR}/{n}',flag); assert a is not None,f'{n} is missing'; return a[...,::-1].astype(np.float32) if a.ndim==3 else a.astype(np.float32)
bright=lambda a:a@np.float32([.2126,.7152,.0722]); ramp=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))

# ---- the sky
# Two panoramas from the same spot in the Circus Maximus: a clear one, whose blue is measured, and a cloudy one, which gives the clouds.
W,H=4096,1024; CLEAR,CLOUDY='circus_maximus_2_4k.hdr','circus_maximus_1_4k.hdr'; SUN2,SUN1=(.6003,30.8),(.605,29.75)   # where the sun is: share of the round, degrees up
SUN_UP=59.46   # where the game expects it in a day's sky, see buildSky() in src/sky/sky.js
# How far up the pines and houses reach in the cloudy one, as shares of the round and of the way to the zenith. The clear one is turned by TURN.
PINES=np.array([(0,.12),(110,.12),(150,.1),(200,.13),(390,.17),(500,.14),(600,.17),(625,.08),(740,.09),(840,.19),(900,.24),(980,.26),(1020,.29),(1140,.31),(1270,.28),(1360,.23),(1440,.16),(1600,.12)])/(1600,1); TURN=.05
pines=lambda u:np.interp(np.mod(u,1),*PINES.T)+.02
def apart(u,v,sun):   # degrees between a dot of the sky and the sun
    e,s,d=v*np.pi/2,np.radians(sun[1]),(u-sun[0])*2*np.pi; return np.degrees(np.arccos(np.clip(np.sin(e)*np.sin(s)+np.cos(e)*np.cos(s)*np.cos(d),-1,1)))
def blue():
    """The clear sky as a product of two measured curves, by height and by distance from the sun, so that it can be drawn again for a higher sun."""
    a=read(CLEAR,cv2.IMREAD_UNCHANGED); a=cv2.resize(a[:a.shape[0]//2],(1024,256),interpolation=cv2.INTER_AREA); u,v=np.meshgrid((np.arange(1024)+.5)/1024,1-(np.arange(256)+.5)/256)
    far=apart(u,v,SUN2); ok=(v>pines(u-TURN)+.02)&(far>6); i,j=(v[ok]*45).astype(int),np.minimum(far[ok]/4,44).astype(int); l=np.log(a[ok]+1e-5); f,g=np.zeros((45,3)),np.zeros((45,3))
    curve=lambda k,x:np.stack([np.bincount(k,x[:,c],45)/np.maximum(1,np.bincount(k,minlength=45)) for c in range(3)],1)
    for _ in range(60): f=curve(i,l-g[j]); g=curve(j,l-f[i])
    for c,k in((f,i),(g,j)):
        seen=np.flatnonzero(np.bincount(k,minlength=45)>3)
        for q in range(3): c[:,q]=cv2.GaussianBlur(np.interp(np.arange(45),seen,c[seen,q])[None],(0,0),1.2)[0]
    return lambda v,far:np.stack([np.exp(np.interp(v*45-.5,np.arange(45),f[:,c])+np.interp(far/4-.5,np.arange(45),g[:,c])) for c in range(3)],-1)
def sky():
    u,v=np.meshgrid((np.arange(W)+.5)/W,1-(np.arange(H)+.5)/H); base=blue(); far=apart(u,v,(.5,SUN_UP)); clear=base(v,np.maximum(far,9))
    a=read(CLOUDY,cv2.IMREAD_UNCHANGED); at=u-.5+SUN1[0]; low=cv2.GaussianBlur(np.tile(pines(at[:1]),(1,3)),(0,0),W/50)[:,W:2*W]+.01; up=v+low*(1-v)**2   # the clouds over the pines come down to the horizon
    h,w=a.shape[:2]; pad=np.concatenate([a[:,-8:],a,a[:,:8]],1); c=cv2.remap(pad,(np.mod(at,1)*w+7.5).astype(np.float32),((1-up)*h/2-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    l=bright(c); wide=cv2.GaussianBlur(np.concatenate([l]*3,1),(0,0),W/14)[:,W:2*W]; gray=c[...,0]/c[...,2]
    near=.24*np.exp(-apart(at,v,SUN1)/50)   # towards the sun the blue is pale too
    thick=ramp(THICK[0]+near,THICK[1]+near*.6,gray)*ramp(.0,.05,v); thick=thick*(1-ramp(.8,.97,v)*.6)
    white=(c/l[...,None]*.5+.5)*np.clip(l/wide,.45,2.2)[...,None]*WHITE*np.percentile(bright(clear),60)
    out=clear*(1-thick[...,None])+white*thick[...,None]
    old=(np.asarray(Image.open(SHARED/'sky_day.webp').convert('RGB'))/255.)**2.2; old=old/np.maximum(1-old,.02); round_=np.cos(v*np.pi/2); mean=lambda x:(bright(x)*round_).sum()/round_.sum()
    out=bright(out)[...,None]*(1-RICH)+out*RICH; out=np.maximum(out,0)*mean(old)/mean(out); print('mean light',[round(float((out[...,c]*round_).sum()/round_.sum()),3) for c in range(3)],'shared',[round(float((old[...,c]*round_).sum()/round_.sum()),3) for c in range(3)],'clouds',round(float(thick.mean()),2))
    save('sky_day',(out/(1+out))**(1/2.2)*255+np.random.default_rng(1).uniform(-.5,.5,out.shape[:2]+(1,)),84)   # the game undoes this curve
THICK,WHITE,RICH=(.66,.92),3.3,.8   # how little blue makes a cloud, how bright clouds are beside the blue, how much of the color stays

# ---- the roofs
ROOF='clay_roof_tiles_02'; TONE=(168,126,98)   # what the far view's roofs have on average, see picture() in town.py; to be measured again once there is an aerial photograph
def roof():
    a=cv2.resize(read(f'{ROOF}_diff_2k.jpg'),(512,512),interpolation=cv2.INTER_AREA); lin=(a/255)**2.2; g=bright(lin)[...,None]; lin=g+(lin-g)*.55; lin*=(np.float32(TONE)/255)**2.2/lin.mean((0,1)); save('roofTiles',np.clip(lin,0,1)**(1/2.2)*255,80)
    d=cv2.resize(read(f'{ROOF}_disp_2k.png',cv2.IMREAD_UNCHANGED),(512,512),interpolation=cv2.INTER_AREA); d=d.reshape(512,512,-1)[...,0]; lo,hi=np.percentile(d,(1,99)); save('roofTiles_h',np.clip((d-lo)/(hi-lo),0,1)*200+30,70)

# ---- the plaster: a gray grain over each house's own color, as strong on average as the shared one
PLASTER='red_plaster_weathered'
def plaster():
    a=bright((cv2.resize(read(f'{PLASTER}_diff_2k.jpg'),(1024,1024),interpolation=cv2.INTER_AREA)/255)**2.2); old=(np.asarray(Image.open(SHARED/'plaster.webp').convert('RGB'))[...,1]/255.)**2.2
    a=a/a.mean(); print('spread',a.std(),'shared',old.std()/old.mean()); a=np.clip(a*old.mean(),0,1)**(1/2.2)*255; save('plaster',np.repeat(a[...,None],3,2),80)
    n=cv2.resize(read(f'{PLASTER}_nor_gl_2k.jpg'),(1024,1024),interpolation=cv2.INTER_AREA); o=np.asarray(Image.open(SHARED/'plaster_n.webp').convert('RGB')).astype(float); k=o[...,:2].std()/n[...,:2].std(); print('relief times',k); n[...,:2]=127.5+(n[...,:2]-n[...,:2].mean((0,1)))*min(k,RELIEF); save('plaster_n',n,82)
RELIEF=2
if __name__=='__main__':
    DIR,*want=sys.argv[1:]; todo=dict(sky=sky,roof=roof,plaster=plaster)
    for n in want or todo: todo[n]()

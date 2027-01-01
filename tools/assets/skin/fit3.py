from fit import *
def chain(done,K):
    """for each stretch the neighbours in time on the same walk that are already placed: (own shot, where it should be, slack)"""
    ends={}
    for k in K:
        ids,R,O,X,_=C_[k]; by={}
        for n,i in enumerate(ids): by.setdefault('all',[]).append((i[1],n))
        ends[k]={q:(min(v),max(v)) for q,v in by.items()}
    out={}
    for k in K:
        A=[]
        for q,(a,b) in ends[k].items():
            L=sorted((ends[j][q][0][0],ends[j][q][1][0],j) for j in K if q in ends[j]); i=[l[2] for l in L].index(k)
            for sg,(t,n) in((-1,a),(1,b)):
                if 0<=i+sg<len(L) and L[i+sg][2] in done:
                    j=L[i+sg][2]; t2,n2=ends[j][q][1 if sg<0 else 0]; dt=abs(t-t2)/1000
                    if dt<25: A.append((n,place(done[j],C_[j][2][n2:n2+1])[0].tolist(),1.5+1.4*dt))
        if A: out[k]=A
    return out
C_={}
if __name__=='__main__':
    K=clusters(); t0=time.time()
    for k in K: C_[k]=cluster(k)
    K=[k for k in K if len(C_[k][0])>4]; out=json.load(open(D+'fit.json')); BAD=set(sys.argv[1].split(',')) if len(sys.argv)>1 else set()
    good={k:r for k,r in out.items() if r['score']>.3 and k[:4] not in BAD}
    with Pool(4) as p:
        for it in range(8):
            ch={k:a for k,a in chain(good,K).items() if k not in good and k in out}; two={k:a for k,a in ch.items() if len(a)>1}; ch=two or ch
            if not ch: break
            for k,r in p.imap_unordered(fit,list(ch.items())):
                if r: r['anch']=len(ch[k]); out[k]=r; 
                if r and r['score']>(.08 if len(ch[k])>1 else .18): good[k]=r   # held at both ends, a weak match is enough
    json.dump(good,open(D+'fit3.json','w')); ch=chain(good,K)
    for k,A in ch.items():
        if k not in good: continue
        for n,q,sl in A: e=np.hypot(*(place(good[k],C_[k][2][n:n+1])[0]-q)); print('join',k[:4],round(float(e),1),'allowed',round(sl,1)) if e>sl+1 else 0
    print('not placed',[(k[:4],out.get(k,{}).get('score')) for k in K if k not in good],round(time.time()-t0),'s')
    A=np.concatenate([place(r,C_[k][2]) for k,r in good.items()]); lo,hi=A.min(0)-30,A.max(0)+30; s=2.2; im=np.full((int((hi[1]-lo[1])*s),int((hi[0]-lo[0])*s),3),255,np.uint8); hue=0
    for a,b in SEG: cv2.line(im,tuple(int(v) for v in (a-lo)*s),tuple(int(v) for v in (b-lo)*s),(0,0,255),1)
    for k,r in good.items():
        ids,R,O,X,_=C_[k]; q=pts(X,O)[0]; hue+=1; col=tuple(int(v) for v in cv2.cvtColor(np.uint8([[[hue*47%180,255,150]]]),cv2.COLOR_HSV2BGR)[0,0])
        for x,z in ((place(r,q)-lo)*s).astype(int): im[np.clip(z,0,im.shape[0]-1),np.clip(x,0,im.shape[1]-1)]=(60,60,60)
        for x,z in ((place(r,O)-lo)*s).astype(int): cv2.circle(im,(int(x),int(z)),2,col,-1)
        o=((place(r,O)[len(O)//2]-lo)*s).astype(int); cv2.putText(im,f"{k[:4]} {r['score']:.2f}",tuple(int(v) for v in o+[6,0]),0,.5,col,1)
    cv2.imwrite(D+'all.png',im); print(im.shape)

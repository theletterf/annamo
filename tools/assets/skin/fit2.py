from fit import *
if __name__=='__main__':
    K=clusters(); K.sort(key=lambda k:-os.path.getsize(f'{D}sfm/{k}.json')); t0=time.time(); out={}
    with Pool(4) as p:
        for k,r in p.imap_unordered(fit,K):
            if r: out[k]=r
            if len(out)%20==0 and r: print(len(out),round(time.time()-t0),'s',flush=True)
    json.dump(out,open(D+'fit.json','w'))
    print(len(K),'clouds, placed well',sum(r['score']>.3 for r in out.values()),round(time.time()-t0),'s')

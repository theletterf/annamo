"""The marathon: a course picked by hand in cities/<city>/marathon.json, joined along the streets, which are closed to traffic on the day.

CITY=<city> python tools/world/build_marathon.py OVERTURE_DIR     writes marathon.json beside the city's squares (streets: Overture Maps, ODbL)
OVERTURE_DIR holds segment.json of tools/fetch/fetch_overture.py. marathon.json of the city holds `km`, `course`, `stages` and `water`. `course` lists the places it passes, [name, longitude, latitude]; a fourth value, "turn", says that the runners turn round there.
Elsewhere a way that comes back to where it was is cut short, since a place may lie on the other side of a wide street. `stages` names the parts,
all of one length. `water` is how many metres lie between two tables. The last place has to lie a little further than `km`: the finish is where
the distance is full. A city without that file has no marathon. Run tools/checks/marathon_check.mjs after it.
"""
import json,math,os,sys
from pathlib import Path
from repo import ROOT,world
import frame
from ways import COST,Streets,length,along,thin
SOURCE=Path(ROOT)/'cities'/frame.CITY/'marathon.json'
STEP=5; NEAR=25; LOOP=600   # metres: between points, how near counts as back where one was, and the longest detour that is cut
CLOSED={**COST,'service':1.4,'pedestrian':1.05,'living_street':1.05,'footway':4}   # footpaths only to get across

def even(P,step=STEP):
    """Points at even distances."""
    o=[P[0]]; s=0
    for p,q in zip(P,P[1:]):
        l=math.dist(p,q)
        while s+l>=step*len(o):
            t=(step*len(o)-s)/l; o.append((p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))
        s+=l
    return o+[P[-1]] if math.dist(o[-1],P[-1])>.5 else o
def shorten(P,turns):
    """Leaves out where the way comes back to where it was, but for the turns, which are places on it."""
    o=[]; i=0
    while i<len(P):
        o.append(P[i]); back=[k for k in range(i+6,min(len(P),i+LOOP//STEP)) if math.dist(P[i],P[k])<min(NEAR,(k-i)*STEP/2)]   # half, so that a street corner is not cut
        back=[k for k in back if max(math.dist(P[i],p) for p in P[i:k])>NEAR*.8 and not any(math.dist(t,p)<STEP*2 for t in turns for p in P[i:k+1])]
        i=back[-1] if back else i+1
    return o
def main(overture):
    if not SOURCE.exists(): return print(f'{frame.CITY} has no marathon')
    plan=json.loads(SOURCE.read_text()); streets=Streets(overture,world(),plan.get('shut',[]),closed=True,cost=CLOSED)
    at=[streets.snap(*frame.ll(lon,lat)) for _,lon,lat,*_ in plan['course']]; P=[]
    for (name,*_),A in zip(plan['course'],at):
        if A[0]>45: print(f'{name}: {A[0]:.0f} m from the course')
    for A,B in zip(at,at[1:]): P+=[p for p in streets.route(A,B)[0] if not P or math.dist(p,P[-1])>.3]
    turns=[A[3] for q,A in zip(plan['course'],at) if q[3:]==['turn']]
    P=even(shorten(even(P),turns)); whole=length(P); full=plan['km']*1000
    k=0
    for (name,*_),A in zip(plan['course'],at):   # where it passes each place, to compare with the kilometres one knows
        near=next((j for j in range(k,len(P)) if math.dist(P[j],A[3])<40),k); k=near; print(f'  {near*STEP/1000:5.2f} km  {name}')
    if whole<full: sys.exit(f'The course has only {whole:.0f} m of {full:.0f}')
    line=thin(along(P,0,full),.6); print(f'{whole-full:.0f} m past the finish; {len(line)} points')
    out=dict(km=plan['km'],water=plan['water'],stages=plan['stages'],line=[round(float(v),1) for p in line for v in p])
    Path(world(),'marathon.json').write_text(json.dumps(out,separators=(',',':'),ensure_ascii=False)+'\n')
if __name__=='__main__':
    if len(sys.argv)<2: sys.exit(__doc__)
    main(sys.argv[1])

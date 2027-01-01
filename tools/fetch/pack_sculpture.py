"""Makes a scanned sculpture light enough for a museum of the game.

    python tools/fetch/pack_sculpture.py <scan.stl|glb> <out.json> '{"triangles":30000,"up":"z","turn":0,"cut":38.4,"tall":1.7}'

`up` is the axis of the scan that points up, `turn` the degrees that bring its front to +z, `cut` the height in the units of the scan below which
everything is left out (the floor or the broken couch it was scanned with), `tall` or `long` its real size in metres. Each corner keeps the
direction the stone has there in the full scan, so that few triangles still show the folds. The file has the shape of src/landmarks/models.js.
Needs trimesh, fast_simplification, scipy."""
import base64,json,sys
from pathlib import Path
import fast_simplification,numpy as np,trimesh
from scipy.spatial import cKDTree

def upright(points,up,turn):
    if up=='z': points=points[:,[0,2,1]]*[1,1,-1]
    a=np.radians(turn); c,s=np.cos(a),np.sin(a); x,y,z=points.T
    return np.stack([x*c+z*s,y,z*c-x*s],1)

def largest(m):
    """Without the crumbs a scan leaves in the air."""
    label=trimesh.graph.connected_component_labels(m.face_adjacency,len(m.faces)); return m.submesh([np.flatnonzero(label==np.bincount(label).argmax())],append=True,repair=False)

def folded(n):
    """Directions as two numbers, the lower half of the ball folded over the upper."""
    n=n/np.abs(n).sum(1,keepdims=True); a,b=n[:,0],n[:,2]; low=n[:,1]<0
    u=np.where(low,(1-np.abs(b))*np.where(a<0,-1,1),a); v=np.where(low,(1-np.abs(a))*np.where(b<0,-1,1),b)
    return np.round(np.stack([u,v],1)*127).astype(np.int8)

def pack(source,triangles,up='y',turn=0,cut=None,tall=None,long=None,color='#e9e3d6',step=.0005):
    m=trimesh.load(source,force='mesh'); m=trimesh.Trimesh(m.vertices,m.faces,process=False); m.merge_vertices()
    m=trimesh.Trimesh(upright(np.asarray(m.vertices),up,turn),m.faces,process=False)
    if cut is not None: m.update_faces((m.triangles[:,:,1]>cut).all(1)); m.remove_unreferenced_vertices()
    m=largest(m); lo,hi=m.bounds
    size=tall/(hi[1]-lo[1]) if tall else long/max(hi[0]-lo[0],hi[2]-lo[2])
    at=(np.asarray(m.vertices)-[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2])*size
    fine=np.asarray(m.vertex_normals); p,f=fast_simplification.simplify(at.astype(np.float32),np.asarray(m.faces,np.int32),target_count=triangles)
    _,near=cKDTree(at).query(p,k=6); n=fine[near].sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    text=lambda a:base64.b64encode(a.tobytes()).decode()
    wide=len(p)>65535
    print(len(f),'triangles',np.round(p.max(0)-p.min(0),2).tolist(),'metres')
    return dict(plain=True,step=step,colors=[color],p=text(np.round(p/step).astype('<i2')),n=text(folded(n)),c=text(np.zeros(len(p),np.uint8)),i=text(f.astype('<u4' if wide else '<u2')),wide=wide)

if __name__=='__main__':
    source,out,how=sys.argv[1:4]; Path(out).parent.mkdir(parents=True,exist_ok=True)
    Path(out).write_text(json.dumps(pack(source,**json.loads(how)),separators=(',',':')))

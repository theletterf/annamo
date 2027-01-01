import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CRUISE_VORTEX, MAX_VORTEX } from '../shared/aircraft.js';

// Coordinates in metres, nose towards -Z. Batch rigid parts by finish.
const SIDES=[-1,1];
const paint = (color, metalness=.22, roughness=.32) =>
  new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
function finishes() {
  const glass=paint(0x45240c,.4,.11);
  Object.assign(glass,{transparent:true,opacity:.63,depthWrite:false,side:T.FrontSide});
  return {pearl:paint(0xe4e9ec),flame:paint(0xff5105,.15),carbon:paint(0x121924),
    steel:paint(0x536273,.68),alloy:paint(0xadb9c4,.75),leather:paint(0x251d1b,0,.7),
    cyan:new T.MeshBasicMaterial({color:0x58faff,side:T.DoubleSide}),glass};
}
/** Collects the parts of the aircraft, and makes one mesh of all that share a finish and a parent. */
class Workshop {
  batches=new Map();
  constructor(root) { this.root=root; }
  part(g,m,parent=this.root) {
    const {batches}=this;
    if (!batches.has(parent)) batches.set(parent,new Map());
    const set=batches.get(parent);
    if (!set.has(m)) set.set(m,[]);
    const mesh=g.index ? g.toNonIndexed() : g;
    mesh.deleteAttribute('uv');
    set.get(m).push(mesh);
  }
  panel(points,m,parent) {
    const verts=[];
    for(let i=2;i<points.length;i++) verts.push(...points[0],...points[i-1],...points[i]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.computeVertexNormals();
    this.part(g,m,parent);
  }
  tube(a,b,r,m,parent) {
    const v=new T.Vector3(...a), d=new T.Vector3(...b).sub(v);
    const g=new T.CylinderGeometry(r,r,d.length(),10);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
    this.part(g.translate(...v.addScaledVector(d,g.parameters.height/2).toArray()),m,parent);
  }
  ring(profile,m,parent) {
    this.part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),56),m,parent);
  }
  cushion(x,y,z,w,h,d,m) {
    this.part(new RoundedBoxGeometry(w,h,d,2,.055).rotateX(.18).translate(x,y,z),m);
  }
  finish() {
    for(const [parent,set] of this.batches) for(const [m,parts] of set) parent.add(new T.Mesh(mergeGeometries(parts),m));
  }
}
const stations=[[-4.25,.012,-.08,.015],[-2.65,.49,.19,.4],[-1.42,.82,.32,.69],
  [-.3,1.04,.41,.88],[.94,1.01,.46,.91],[1.68,.92,.44,.8],[1.95,.87,.42,.76],
  [2.05,.86,.41,.74],[2.12,.85,.4,.73],[2.87,.69,.27,.54],[3.22,.55,.18,.39]];
const SECTION=[[0,0],[.195,0],[.72,.085],[1,.42],[.98,.54],[.73,.91],[0,1]];
/** Faceted chines, orange dorsal stripe and dark lower keel. */
function hull(kit,M,s) {
  const {pearl,flame,carbon,steel,cyan}=M;
  const rows=stations.map(([z,w,y,h])=>SECTION.map(([u,v])=>[w*s*u,y-v*h,z]));
  rows.slice(1).forEach((row,i)=>{
    const prev=rows[i], stripe=i===5||i===7;
    const colors=[i<2||stripe?flame:pearl,stripe?flame:pearl,stripe?flame:pearl,carbon,steel,carbon];
    colors.forEach((m,k)=>kit.panel([prev[k],prev[k+1],row[k+1],row[k]],m));
    if([0,2,4,8].includes(i)) for(let k=0;k<4;k++) kit.tube(row[k],row[k+1],.005,steel);
    if(i===1||i===3) kit.tube(prev[3],row[3],.019,cyan);
  });
}
/** Stencil on the two sloping nose panels. */
function stencil(kit,M,s) {
  const {carbon}=M;
  const mark=(u,v)=>{
    const t=.09+.32*(s>0?1-u:u), w=.49+.33*t, h=.4+.29*t;
    return [s*(w*(.69-.43*v)),.19+.13*t-h*(.08-.051*v)+.008,-2.65+1.23*t];
  };
  for(const stroke of [
    [[0,0],[.17,0],[.64,1],[.47,1]], [[0,1],[.17,1],[.64,0],[.47,0]],
    [[.8,0],[.98,0],[.98,1],[.8,1]], [[.67,.67],[.67,.86],[.8,1],[.8,.78]]
  ]) kit.panel(stroke.map(([u,v])=>mark(u,v)),carbon);
}
/** A panel given for the right side, drawn on the side s. */
const sideFace=(kit,s,m,...pts)=>kit.panel(pts.map(([x,y,z])=>[s*x,y,z]),m);
/** Swept wing skins, recessed leading-edge intake and hinged elevon. */
function wing(kit,M,s) {
  const {pearl,flame,carbon,steel,alloy,cyan}=M;
  const face=(m,...pts)=>sideFace(kit,s,m,...pts);
  const a=[.55,.29,-1.62], b=[1.57,.14,.12], c=[1.58,.12,.87], d=[.69,.32,1.78];
  const e=[.84,.36,-.28], f=[1.42,.19,.28], h=[.85,.33,1.04];
  face(pearl,a,b,f,e); face(pearl,e,f,c,h); face(pearl,h,c,d);
  face(flame,a,[1.22,.21,-.475],[1.09,.275,-.24],e);
  face(carbon,a,b,[1.57,-.09,.12],[.55,-.16,-1.62]);
  face(steel,b,c,[1.58,-.09,.87],[1.57,-.09,.12]);
  face(carbon,d,c,[1.58,-.09,.87],[.69,-.13,1.78]);
  face(carbon,[.55,-.16,-1.62],[1.57,-.09,.12],[1.58,-.09,.87],[.69,-.13,1.78]);
  face(carbon,[.62,.19,-1.82],[1.21,.16,-.68],[1.13,-.09,-.63],[.66,-.05,-1.75]);
  face(steel,[.62,.19,-1.82],[1.21,.16,-.68],[1.03,.22,-.62],[.49,.21,-1.75]);
  face(pearl,[.66,-.05,-1.75],[1.13,-.09,-.63],[.96,-.24,-.67],[.59,-.13,-1.72]);
  kit.tube([s*.754,.014,-1.59],[s*.955,.01,-1.19],.023,cyan);
  kit.tube([s*.85,.336,1.04],[s*1.58,.126,.87],.012,steel);
  kit.tube([s*1.32,0,.5],[s*1.78,0,.5],.178,carbon);
  for(const x of [1.46,1.55,1.65]) kit.tube([s*x,0,.5],[s*(x+.045),0,.5],.202,alloy);
}
/** Canted vertical stabilisers with inset rudders. */
function stabiliser(kit,M,s) {
  const {pearl,flame,carbon,steel}=M;
  const face=(m,...pts)=>sideFace(kit,s,m,...pts);
  const fin=(x,y,z)=>[.48+.38*y+x,y,z];
  for(const x of [-.055,.055]) {
    face(pearl,fin(x,.23,1.3),fin(x,1.49,3.18),fin(x,1.54,3.76),fin(x,.26,3.08));
    const u=x*1.03;
    face(flame,fin(u,.34,1.49),fin(u,1.49,3.18),fin(u,1.54,3.76),fin(u,1.22,3.58));
    face(carbon,fin(u,.32,2.77),fin(u,1.15,3.37),fin(u,1.18,3.54),fin(u,.31,3.08));
  }
  for(const [y,z,Y,Z] of [[.23,1.3,1.49,3.18],[1.49,3.18,1.54,3.76],[1.54,3.76,.26,3.08]])
    face(steel,fin(-.055,y,z),fin(.055,y,z),fin(.055,Y,Z),fin(-.055,Y,Z));
}
/** The nozzle at the tail. */
function nozzle(kit,M,s) {
  const {carbon,steel,alloy,cyan}=M;
  const exhaust=new T.Group();
  kit.root.add(exhaust);
  exhaust.position.set(.45*s,-.035,2.91);
  exhaust.rotation.x=Math.PI/2;
  kit.ring([[.29,-.92],[.39,-.35],[.36,.14],[.3,.44],[.21,.44],[.18,.15]],carbon,exhaust);
  kit.ring([[.37,.1],[.375,.15],[.31,.41]],steel,exhaust);
  kit.ring([[.31,.41],[.31,.435],[.26,.435]],alloy,exhaust);
  kit.ring([[.245,.42],[.214,.42]],cyan,exhaust);
  for(let i=0;i<14;i++) {
    const t=i*Math.PI/7;
    kit.tube([.377*Math.cos(t),.1,.377*Math.sin(t)],[.31*Math.cos(t),.41,.31*Math.sin(t)],.012,carbon,exhaust);
  }
}
const cabin=[[-2.46,.06,.24,.25],[-1.75,.39,.27,.64],[-.96,.545,.33,.92],
  [-.28,.59,.37,1.045],[.52,.55,.42,1.05],[1.03,.47,.44,.91],[1.58,.2,.44,.48]];
/** Continuous tinted canopy over tandem bucket seats. */
function canopyGlass(kit,M) {
  const {carbon,glass}=M;
  const arches=cabin.map(([z,w,y,top])=>Array.from({length:21},(_,i)=>{
    const a=i*Math.PI/20;
    return [w*Math.cos(a),y+(top-y)*Math.sin(a),z];
  }));
  const canopy=new T.BufferGeometry(),indices=[];
  canopy.setAttribute('position',new T.Float32BufferAttribute(arches.flat(2),3));
  arches.forEach((row,j)=>{
    if([2,4,5].includes(j)) for(let i=1;i<row.length;i++) kit.tube(row[i-1],row[i],.021,carbon);
    if(!j) return;
    for(const k of [0,20]) kit.tube(arches[j-1][k],row[k],.038,carbon);
    for(let i=0;i<20;i++) {
      const a=21*(j-1)+i;
      indices.push(a,a+1,a+21,a+1,a+22,a+21);
    }
  });
  canopy.setIndex(indices);
  canopy.computeVertexNormals();
  kit.part(canopy,glass);
}
/** Follow the sill with a dark tub, raised instrument hood and side rails. */
function tub(kit,M) {
  const {carbon,steel}=M;
  for(let i=1;i<cabin.length;i++) {
    const [z,w,y]=cabin[i-1], [Z,W,Y]=cabin[i];
    kit.panel([[-w,y+.05,z],[w,y+.05,z],[W,Y+.05,Z],[-W,Y+.05,Z]],carbon);
    for(const s of [-1,1]) {
      kit.panel([[s*w,y+.05,z],[s*W,Y+.05,Z],[s*W,Y-.09,Z],[s*w,y-.09,z]],carbon);
      kit.tube([s*w,y+.047,z],[s*W,Y+.047,Z],.026,steel);
    }
  }
}
function seats(kit,M) {
  const {flame,carbon,steel,alloy,leather,cyan}=M;
  kit.cushion(0,.42,-1.47,.65,.16,.28,carbon);
  kit.cushion(0,.49,-1.38,.42,.045,.095,steel);
  kit.cushion(0,.505,-1.34,.27,.022,.035,cyan);
  for(const [z,y] of [[-.64,.54],[.71,.62]]) {
    kit.cushion(0,y-.136,z-.17,.48,.21,.45,carbon);
    kit.cushion(0,y,z,.51,.44,.16,carbon);
    kit.cushion(0,y+.275,z+.045,.29,.19,.17,leather);
    kit.cushion(0,y-.07,z-.22,.48,.12,.45,leather);
    for(const s of [-1,1]) {
      kit.cushion(s*.215,y,z-.084,.103,.38,.16,leather);
      kit.cushion(s*.117,y,z-.102,.05,.38,.035,flame);
      kit.cushion(s*.117,y+.06,z-.125,.065,.057,.024,alloy);
    }
  }
}
/** Orange marks on the rim of a rotor, in four short pieces. */
function rimMarks(kit,{flame},at,pod) {
  for(let k=0;k<4;k++) {
    const a=k*.1;
    kit.panel([at(.89,.27,a),at(.89,.27,a+.1),at(.981,.223,a+.1),at(.981,.223,a)],flame,pod);
    kit.panel([at(.981,.223,a),at(.981,.223,a+.1),at(1.033,.101,a+.1),at(1.033,.101,a)],flame,pod);
  }
}
/** One blade of a fan, and the ribs of the duct beside it. */
function blade(kit,M,pod,fan,s,i) {
  const {carbon,steel}=M;
  const t=i*Math.PI/6;
  const at=(r,y,a=0)=>[r*Math.cos(t+s*a),y,r*Math.sin(t+s*a)];
  kit.panel([at(.16,.09),at(.42,.115,-.04),at(.744,.095,.075),at(.744,.014,.31),
    at(.43,.014,.26),at(.17,.032,.42)],carbon,fan);
  kit.panel([at(.42,.119,-.04),at(.744,.099,.075),at(.744,.087,.11)],steel,fan);
  kit.tube(at(.9,.262),at(.981,.22),.006,steel,pod);
  kit.tube(at(.981,.22),at(1.026,.105),.006,steel,pod);
  kit.tube(at(1.026,.105),at(1.031,-.066),.006,steel,pod);
  kit.tube(at(.96,.232,.06),at(.96,.237,.06),.014,carbon,pod);
  if(i%3===0) kit.tube(at(.1,-.13),at(.78,-.13,.3),.038,steel,pod);
  if(i%6===0) rimMarks(kit,M,at,pod);
}
const glowing = () => new T.MeshBasicMaterial({transparent:true,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
/** The blue jet under a rotor. */
function makePlume(pod) {
  const plume=new T.Group();
  pod.add(plume);
  plume.position.y=-.23;
  const glow=glowing();
  for(const radius of [.37,.66]) {
    const g=new T.CylinderGeometry(radius,radius*.46,1,32,1,true).translate(0,-.5,0);
    const colors=[];
    for(let i=0;i<g.attributes.position.count;i++) colors.push(.06,.8,1,(1+g.attributes.position.getY(i))*.44);
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
    plume.add(new T.Mesh(g,glow));
  }
  return plume;
}
/** A tilting rotor in its duct. */
function rotor(kit,M,s) {
  const {pearl,flame,carbon,steel,alloy,cyan}=M;
  const pod=new T.Group(), fan=new T.Group();
  kit.root.add(pod);
  pod.position.set(s*2.56,0,.5);
  pod.add(fan);
  kit.ring([[.83,.24],[.89,.267],[.98,.22],[1.025,.105],[1.03,-.065]],pearl,pod);
  kit.ring([[1.03,-.065],[1.01,-.16],[.955,-.21]],flame,pod);
  kit.ring([[.955,-.21],[.91,-.28],[.77,-.28],[.74,-.18],[.75,.125],[.79,.215],[.83,.24]],carbon,pod);
  kit.ring([[.794,.216],[.816,.24],[.841,.244]],alloy,pod);
  kit.ring([[.941,-.23],[.921,-.265]],cyan,pod);
  kit.ring([[.19,-.145],[.218,.08],[.17,.18],[0,.2]],steel,fan);
  kit.ring([[.18,.167],[.169,.184],[.146,.187]],cyan,fan);
  for(let i=0;i<12;i++) blade(kit,M,pod,fan,s,i);
  return {pod,fan,plume:makePlume(pod),s};
}
function wheels(kit,M,gear) {
  const {carbon,steel,alloy}=M;
  for(const [x,z] of [[0,-1.8],[-.67,1],[.67,1]]) {
    kit.tube([x,-.15,z],[x,-1,z],.05,alloy,gear);
    kit.tube([x,-.31,z+.4],[x,-.81,z],.04,steel,gear);
    kit.tube([x-.08,-1,z],[x+.08,-1,z],.2,carbon,gear);
    kit.tube([x-.085,-1,z],[x+.085,-1,z],.105,steel,gear);
  }
}
export function makeVortex() {
  const root=new T.Group(), gear=new T.Group(), kit=new Workshop(root), M=finishes();
  root.add(gear);
  for(const s of SIDES) { hull(kit,M,s); stencil(kit,M,s); wing(kit,M,s); stabiliser(kit,M,s); nozzle(kit,M,s); }
  canopyGlass(kit,M); tub(kit,M); seats(kit,M);
  const engines=SIDES.map(s=>rotor(kit,M,s));
  wheels(kit,M,gear);
  kit.finish();
  root.pose = (me,dt) => {
    root.position.set(me.x,me.y,me.z);
    const lift = T.MathUtils.clamp(((me.clearance ?? me.h)-1.2)/2,0,1);
    gear.scale.y = 1-lift;
    gear.visible = lift < 1;
    root.rotation.set(-me.pitch*.25*lift,-me.yaw,-me.lean*lift,'YXZ');
    for (const {pod,fan,plume,s} of engines) {
      pod.rotation.x = -Math.min(1,Math.max(0,me.v)/CRUISE_VORTEX)*1.53;
      fan.rotation.y += s*dt*19;
      plume.scale.y = .65 + Math.max(0,me.v-CRUISE_VORTEX)*4/(MAX_VORTEX-CRUISE_VORTEX);
    }
  };
  return root;
}

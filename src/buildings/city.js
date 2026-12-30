import { matchRoof } from './roof.js';
import {siteDetails,cloth} from './patina.js';
import { streetKit, stripedAwning, washing } from './livedDetails.js';
import { ROOF_THINGS, rooftopKit } from './rooftops.js';
import {wallGLSL,wallSheet} from './grime.js';
import {cityHour,hoursGLSL,restDay} from './business.js';
import {shopGLSL} from './shopRooms.js';
import { hasHomes, roomPhotos, showHomes, showRooms } from './displays.js';
import { homeGLSL } from './homeRooms.js';
import {mountLanterns} from '../street/lampMount.js';
import { openRoof } from './canopy.js';
import { smallBlock, putSmallBlocks } from './smallBlocks.js';
import { hangSigns } from './shops.js';
import { KINDS } from './trades.js';
import { reflects, through } from '../render/glass.js';
import { interiorGLSL } from './interiors.js';
import { SHROUD, shroud } from '../render/shroud.js';
import { mark, paint } from '../render/shaderTrouble.js';
import { homeLightGLSL } from './homeLight.js';
import { THREE, SPARE, hash, pick, box, ball, merge, tint, rod } from '../shared/util.js';
import * as FACTS from '#city/facts';
import { SPOTS, WALLS, small } from '#city/scenery';
import { TILE } from '../shared/land.js';
import { periodOf, styleOf } from './quarters.js';
import { works as factoriesOf } from './factories.js';
import { build, survey } from './house.js';
import { inside } from '../shared/ring.js';
import { civic, placesAt } from './places.js';
import { claim } from '../landmarks/index.js';
import { Skins } from './skin.js';
import { facadeSheets, LAY } from './facadeSheets.js';
import { tex, photo, plasterBoth, meanOf, railing } from './textures.js';
import { night } from '../render/night.js';
import { RETRO } from '../render/retro.js';
import { plainFront } from '../render/retroShapes.js';
export { bringDisplays } from './displays.js';
/** Triangles with walls' coordinates: where on the sheet, which sheet, how many of it to choose from. */
class Shell {
  p = []; n = []; f = []; l = []; c = []; i = []; b = []; by = 0;
  quad(a, b, c, d, nor, u0, v0, u1, v1, lay, vars, seed, col, stuff = 0) {
    const k = this.p.length / 3, y = this.by; for (const q of [a, b, c, d]) { this.p.push(q[0], q[1] + y, q[2]); this.n.push(nor[0] * 127, nor[1] * 127, nor[2] * 127, 0); this.l.push(lay, vars, seed, stuff); this.c.push(Math.min(1, col.r) * 65535, Math.min(1, col.g) * 65535, Math.min(1, col.b) * 65535, this.grit * 65535); this.b.push(y); }
    this.f.push(u0, v0, u1, v0, u1, v1, u0, v1); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  poly(rings, y, scale, lay, col, plane) {
    const V = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; }, o = V(rings[0]), h = rings.slice(1).map(V), t = THREE.ShapeUtils.triangulateShape(o, h), all = [o, ...h].flat(), k = this.p.length / 3;
    const [nx, ny, nz] = plane?.normal ?? [0, 1, 0];
    for (const q of all) { this.p.push(q.x, y + this.by + (plane ? plane.height([q.x, q.y]) : 0), q.y); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.f.push(q.x * scale, q.y * scale); this.l.push(lay, 1, 0, 0); this.c.push(col.r * 65535, col.g * 65535, col.b * 65535, this.grit * 65535); this.b.push(this.by); }
    for (const [a, b, d] of t) { const A = all[a], B = all[b], E = all[d], up = (B.x - A.x) * (E.y - A.y) - (B.y - A.y) * (E.x - A.x) < 0; this.i.push(k + a, k + (up ? b : d), k + (up ? d : b)); }
  }
  geo() { const g = new THREE.BufferGeometry(), A = (n, a, s, q) => g.setAttribute(n, new THREE.BufferAttribute(a, s, q)); A('position', new Float32Array(this.p), 3); A('normal', new Int8Array(this.n), 4, true); A('fuv', new Float32Array(this.f), 2); A('fl', new Int16Array(this.l), 4); A('color', new Uint16Array(this.c), 4, true); A('by', new Float32Array(this.b), 1); g.setIndex(this.i); return g; }
}
/** Stands in for the pictures behind the windows where a graphics card refuses the full shader: rooms are dark by day and lit after dark. */
const plainRooms = `${homeLightGLSL}
vec3 displayInterior(vec2 st,vec3 ray,vec3 n,vec2 size,float tile,float seed,float night,float opening){ return mix(vec3(.035,.029,.024),vec3(.27,.18,.105)*opening,night); }
vec3 homeInterior(vec2 metres,vec2 win,vec3 ray,vec3 n,bool office,float seed,float house,float night,float nimble){ return mix(vec3(.035,.029,.024),homeLight(seed)*.29,night); }
vec3 interior(vec2 pos,vec3 ray,vec3 n,float kind,float seed,float night){ return mix(vec3(.035,.029,.024),homeLight(seed)*.29,night); }
`;
/** Graffiti and the people in the rooms do without their pictures, which makes room for two others. */
const bareWalls = q => {
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvec4 nothing(vec2 at){ return vec4(0.); }\nvec4 nothing(vec2 at,float lod){ return vec4(0.); }').replace(/texture(2D|Lod)\(u(Marks|People),/g, 'nothing(');
};
/** What some houses add round their openings, see dress() in fronts.js: 1 a painted band, 2 a pattern in the plaster, 3 both.
    \`d\` is how far the dot is from the opening, in metres. */
const dressGLSL = `if(dr>.5 && rc.z>rc.x && abs(vN.y)<.5){
        vec2 q=max(rc.xy-cell,cell-rc.zw)/max(fCm,vec2(.05)); float d=max(q.x,q.y), soft=fwidth(d)+.004, plain=smoothstep(.8,.95,fM.a);
        float framed=step(.5,mod(dr,2.));
        if(dr>1.5){
          vec2 g=vec2(fW.x,fW.y)*2.6/.46, f=fract(g)-.5; float r=length(f), a=atan(f.y,f.x), motif=h2(vec2(vL.z,6.1));
          float m=motif<.34 ? 1.-smoothstep(.02,.07,abs(r-.27-.09*cos(a*6.)))  // rosettes
                : motif<.67 ? 1.-smoothstep(.04,.09,abs(abs(f.x)+abs(f.y)-.4))  // lozenges
                : max(1.-smoothstep(.02,.07,abs(r-.42)),1.-smoothstep(.08,.13,r)); // rings and dots
          m=mix(m,.25,smoothstep(.12,.4,max(fwidth(g.x),fwidth(g.y))));
          float field=smoothstep(framed>.5?.36:.2,(framed>.5?.36:.2)+soft,d)*plain;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.82,field*(1.-m));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.09+.01,field*m);
        }
        if(framed>.5){
          float band=smoothstep(.12-soft,.12+soft,d)*(1.-smoothstep(.34-soft,.34+soft,d))*plain;
          vec3 paint=stuff>.5 ? vec3(.6,.55,.45) : mix(diffuseColor.rgb*1.3+.05,vec3(.72,.68,.58),.45);
          diffuseColor.rgb=mix(diffuseColor.rgb,paint,band);
        }
      }`;
/** Only the color of the wall. The street lamps still ask how high a dot lies. */
function wallColorAlone(q) {
  q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float by; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=vec3(position.x,position.y-by,position.z);');
  q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${mark(paint.level)}varying vec3 vP;`);
}
function facadeMaterial() {
  const s = facadeSheets(), rect = `vec4(${s.rec[LAY.store].toArray().map(v => v.toFixed(4))})`, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 1.35 });
  m.fronts={s,layout:LAY,night,kinds:KINDS.map(k=>k.room),roomPhotos};
  m.customProgramCacheKey = () => 'house front ' + paint.level + (RETRO ? ' plain' : '');
  m.onBeforeCompile = q => {
    if (RETRO) { wallColorAlone(q); return plainFront(q, LAY, night, s.col); }
    if (paint.level === 3) return wallColorAlone(q);
    showRooms(q); showHomes(q);
    q.uniforms.uRoom = { value: new Float32Array(KINDS.map(k => k.room)) };
    q.uniforms.uCol = { value: s.col }; q.uniforms.uMat = { value: s.mat }; q.uniforms.uNight = night; q.uniforms.uRec = { value: s.rec.slice(0, LAY.store) }; q.uniforms.uDep = { value: s.dep.slice(0, LAY.store) }; q.uniforms.uPn = { value: plasterBoth() }; q.uniforms.uBr = { value: photo('brick') }; q.uniforms.uBm = { value: meanOf('brick') }; q.uniforms.uMarks = { value: wallSheet() };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float by; flat varying float vS; attribute vec2 fuv; attribute vec4 fl; varying vec3 vV; varying vec2 vF; flat varying vec3 vL; varying vec3 vP; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=fl.w; vF=fuv; vL=fl.xyz; vP=vec3(position.x,position.y-by,position.z); vN=normal; vV=(vec4((modelViewMatrix*vec4(position,1.)).xyz,0.)*viewMatrix).xyz;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      ${mark(paint.level)}
      ${paint.level > 1 ? plainRooms : (hasHomes() ? homeGLSL : interiorGLSL) + shopGLSL}
      ${through}
      uniform float uRoom[${KINDS.length}];
      uniform sampler2DArray uCol,uMat; uniform vec4 uRec[${LAY.store}]; uniform float uDep[${LAY.store}]; float fSun; vec2 fCm; uniform float uNight; varying vec2 vF; flat varying vec3 vL; varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform sampler2D uPn,uBr,uMarks; uniform vec3 uBm; vec4 mark; flat varying float vS; vec4 fM; float fH; vec2 fW;
      float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `fH=h2(floor(vF)+vL.z*vec2(7.13,3.71)); vec3 at=vec3(vF,vL.x+floor(fH*max(1.,vL.y)*.999)); vec2 gx=dFdx(vF),gy=dFdy(vF);
      { float mt=dot(vP,vec3(vN.z,0.,-vN.x)); fCm=vec2(length(vec2(gx.x,gy.x))/max(1e-6,length(vec2(dFdx(mt),dFdy(mt)))),length(vec2(gx.y,gy.y))/max(1e-6,length(vec2(dFdx(vP.y),dFdy(vP.y))))); } // of the sheet in one metre
      fSun=1.; int li=int(at.z+.5); bool shopfront=li>=${LAY.store} && li<${LAY.plain}; /* all of these are cut alike, and phones have little room for tables */ vec4 rc=shopfront?${rect}:uRec[min(li,${LAY.store-1})]; float set=shopfront?(li==${LAY.store+19}?.3:.13):li<${LAY.store}?uDep[li]:0.; vec2 cell=fract(vF); float rv=0.;
      // openings are set back: the eye looks past the edge of the wall to what lies behind, and the lintel shades it
      if(set>0.&&all(greaterThan(cell,rc.xy))&&all(lessThan(cell,rc.zw))&&abs(vN.y)<.5){ vec3 T=vec3(vN.z,0.,-vN.x); float mt=dot(vP,T); vec2 sc=vec2(length(vec2(gx.x,gy.x))/max(1e-6,length(vec2(dFdx(mt),dFdy(mt)))),length(vec2(gx.y,gy.y))/max(1e-6,length(vec2(dFdx(vP.y),dFdy(vP.y)))));
        vec3 V=vV; float vn=max(.12,-dot(V,vN)); vec2 o=vec2(dot(V,T),V.y)/vn*set*sc, c2=cell+o; vec2 k=vec2(o.x>0.?(rc.z-cell.x)/o.x:o.x<0.?(rc.x-cell.x)/o.x:9.,o.y>0.?(rc.w-cell.y)/o.y:o.y<0.?(rc.y-cell.y)/o.y:9.);
        if(min(k.x,k.y)<1.) rv=k.y<k.x?(o.y>0.?.42:.95):.66; else at.xy=vF+o;
        vec3 L=(vec4(directionalLights[0].direction,0.)*viewMatrix).xyz; float ln=dot(L,vN); if(ln>.03&&rv<.01){ vec2 q=c2+vec2(dot(L,T),L.y)/ln*set*sc; vec2 e=smoothstep(rc.xy-.012,rc.xy+.012,q)*(1.-smoothstep(rc.zw-.012,rc.zw+.012,q)); fSun=e.x*e.y; } }
      vec4 fT=textureGrad(uCol,at,gx,gy); fM=textureGrad(uMat,at,gx,gy); if(rv>0.){ fT.rgb=vec3(.8)*rv; fM=vec4(.5,.5,.9,1.); } diffuseColor.rgb=fT.rgb; if(vL.x<8.5&&fT.g>fT.r*1.12&&fT.g>fT.b*1.12){ float k=h2(vec2(vL.z,4.7)); if(k<.42) diffuseColor.rgb=vec3(1.25,.72,.45)*fT.g; else if(k<.55) diffuseColor.rgb=vec3(2.6,2.5,2.2)*fT.g; } fW=(abs(vN.y)>.5?vP.xz:vec2(dot(vP.xz,vec2(vN.z,-vN.x)),vP.y))/2.6;`)
      .replace('#include <color_fragment>', `
      if(vL.x>${LAY.store-.5} && vL.x<${LAY.plain-.5} && fM.b>.17) { // the same trade, another carpenter
        float own=h2(vec2(vL.z,8.3)), tone=h2(vec2(vL.z,2.9)), wood=smoothstep(.05,.09,fM.a)*(1.-smoothstep(.12,.2,fM.a));
        vec3 coat=own<.3?vec3(1.):own<.45?vec3(1.9,1.75,1.5):own<.6?vec3(.75,1.05,1.):own<.75?vec3(1.35,.9,.72):own<.88?vec3(.55):vec3(3.4,3.4,3.3);
        diffuseColor.rgb*=mix(vec3(1.),coat*(.8+.45*tone),wood);
      }
      float dr=floor((vS+.5)/8.), stuff=vS-8.*dr; vec3 wall=vColor.rgb; float vk=stuff; if(stuff>3.5&&stuff<4.5){ float st=step(vP.y,11.2); wall=mix(wall,vec3(.56,.51,.42),st); wall=mix(wall,vec3(.72,.68,.6),step(abs(vP.y-11.25),.22)); vk=vP.y<11.5?2.:1.; } else if(stuff>4.5){ float zx=fW.x*2.6/3.3, z=abs(fract(zx)-.5)*2., zy=fract((vP.y-4.1-z*1.25)/3.2); wall=mix(wall,vec3(.78,.76,.7),step(zy,.13)); vk=zy<.13?0.:1.; } diffuseColor.rgb*=mix(vec3(1.),wall,fM.a); ${dressGLSL} { vec2 w=fW*2.6; float a=min(1.,fM.a*1.3);
        if(vk>.5&&vk<1.5) diffuseColor.rgb*=mix(vec3(1.),clamp(texture2D(uBr,w/1.05).rgb/uBm,.25,2.2),a);
        else { diffuseColor.rgb*=mix(1.,texture2D(uPn,fW).b*1.62,a); vec2 c=vk>2.5?vec2(1.35,.9):vec2(1.1,.42), g=w/c; float row=floor(g.y); g.x+=vk>2.5?0.:mod(row,2.)*.5; vec2 f=fract(g), fw=fwidth(w/c)+.0001, e=min(f,1.-f)*c; float j=1.-smoothstep(.008,.02+max(fw.x*c.x,fw.y*c.y),min(e.x,e.y)); if(vk>1.5){ diffuseColor.rgb*=1.-a*j*(vk>2.5?.3:.42)/(1.+18.*max(fw.x,fw.y)); diffuseColor.rgb*=1.+a*(h2(floor(g)+row)-.5)*(vk>2.5?.05:.13); } } } { float w=n2(vec2((vP.x+vP.z)*.9,vP.y*.13))*n2(vP.xz*.21+vP.y*.17); diffuseColor.rgb*=1.03-.32*w; diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,1.6,vP.y)); }` + wallGLSL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.06,fM.b);')
      .replace('#include <normal_fragment_maps>', `{ vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 T=abs(dot(up,normal))>.9?normalize((viewMatrix*vec4(1.,0.,0.,0.)).xyz):normalize(cross(up,normal)); vec3 B=cross(normal,T); vec2 q=(fM.rg*2.-1.)*.9+(vec2(h2(floor(vF)+vL.z),h2(floor(vF)-vL.z))-.5)*.05*step(fM.b,.17)+(texture2D(uPn,fW).xy*2.-1.)*.32*min(1.,fM.a*1.3); normal=normalize(normal*sqrt(max(.05,1.-dot(q,q)))+T*q.x+B*q.y); }`)
      // Approximate the warm pavement bounce in the lower storeys.
      // Tint only the indirect component and leave room emission alone.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // Runoff collects below ledges and in vertical channels in the plaster.
        if(fM.a>.35 && abs(vN.y)<.2 && length(vV)<65.){
          float grime=n2(fW*vec2(36.,.78))*.55+n2(fW*vec2(81.,2.8))*.45;
          float water=smoothstep(.57,.84,grime)*(1.-smoothstep(38.,65.,length(vV)));
          reflectedLight.indirectDiffuse*=1.-water*.32;
          reflectedLight.directDiffuse*=1.-water*.21;
        }
        float streetBounce=(1.-abs(vN.y))*(1.-smoothstep(1.,13.,vP.y))*(1.-uNight);
        reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.23,1.12,1.01),streetBounce);
        reflectedLight.indirectDiffuse*=mix(.67,1.,smoothstep(.1,.75,vP.y));`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=mix(.12,1.,fSun); reflectedLight.directSpecular*=fSun;').replace('#include <emissivemap_fragment>', `
        if(li>=${LAY.shop} && li<${LAY.shop+6}){
          vec2 lightAt=(cell-vec2(.5,.52))*vec2(2.7,3.6);
          totalEmissiveRadiance+=uNight*diffuseColor.rgb*vec3(.48,.27,.12)*max(0.,1.-length(lightAt));
          if(abs(cell.x-.135)<.045 && abs(cell.y-.576)<.034)
            totalEmissiveRadiance+=uNight*diffuseColor.rgb;
        }
        float opening=shopfront?openFor(vL.y):1.;
        float pane=0.; float shine=vL.x>${LAY.store}.-.5?shopShine(uNight):.22;
        if(fM.b<.17 && vL.x<${LAY.plain}.) {
          bool store=vL.x>=${LAY.store}.;
          bool business=vL.x>=${LAY.shop}.;
          float kind=store ? uRoom[int(vL.x+.5)-${LAY.store}] : business ? 6. : 8.+step(.5,fH);
          vec2 pos=fract(at.xy);
          if(business) pos.y=clamp(pos.y/.66,.01,.99);
          float seed=store ? fract(vL.z*.137) : fH;
          pane=1.-smoothstep(.10,.17,fM.b);
          // Lettering, posters and frosted film are lighter than bare glass.
          float film=store ? smoothstep(.045,.13,max(fT.r,max(fT.g,fT.b))) : 0.;
          float detail=1.-smoothstep(55.,120.,length(vV));
          float lit=store?opening:step(seed,business?.81:.43);
          vec3 inside=vec3(.035,.029,.024)*(1.-uNight)+vec3(.27,.18,.105)*lit*uNight;
          if(!business) inside=mix(vec3(.035,.029,.024),homeLight(seed)*.29,uNight);
          if(detail>0. && film<.99){
            vec3 seen;
            if(store && vL.z<0.) seen=displayInterior((fract(at.xy)-vec2(.07,.045))/vec2(.86,.595),vV,normalize(vN),floor(vF)*.05*vec2(.86,.595),mod(-vL.z-1.,64.),seed,uNight,opening);
            else ${hasHomes() ? `{
              vec2 c=fract(at.xy); vec4 pr=li<${LAY.store} && uDep[li]>0. ? uRec[li] : business ? vec4(.1,.02,.9,.66) : vec4(.2,.12,.8,.86);
              bool office=business || (vL.x>${LAY.open('g')-.5} && vL.x<${LAY.open('g')+2.5});
              seen=homeInterior((c-.5*(pr.xy+pr.zw))/max(fCm,vec2(.05)),clamp((c-pr.xy)/(pr.zw-pr.xy),0.,1.),vV,normalize(vN),office,seed,fract(vL.z*.3819),uNight,${SPARE ? '.7' : '1.'});
            }` : 'seen=interior(pos,vV,normalize(vN),kind,seed,uNight);'}
            inside=mix(inside,seen,detail);
          }
          float weight=pane*(1.-film)*(store?.95:business?.38:.78);
          diffuseColor.rgb*=1.-weight;
          // After dark the light in the shop shines through what covers the glass.
          totalEmissiveRadiance+=letThrough(normal,normalize(vViewPosition))
            *(inside*weight*(business?shopShows(uNight):1.)+fT.rgb*film*pane*lit*uNight*.42);
        }
        // Ribbed aluminium blind, in front of glazing and behind the sign.
        if(shopfront && opening<1. && vL.y!=-1. && abs(cell.x-.5)<.44 && cell.y>.03 && cell.y<.645){
          float drop=.615*(1.-opening);
          float t=cell.y-.645+drop;
          if(t>0.){
            float slat=fract(t*floor(vF.y)*.05*14.);
            float edge=1.-smoothstep(.0,.11,slat);
            float shade=.68+.27*slat-.39*edge;
            vec3 metal=mix(vec3(.16,.18,.17),vec3(.39,.35,.30),h2(vL.zz));
            metal*=t<.014?.28:mix(shade,.76,smoothstep(12.,38.,length(vV)));
            if(vL.y< -2. && h2(vec2(vL.z,8.))<.24 && length(vV)<38.){
              vec2 atSlat=vec2(cell.x,.03+t*1.18);
              vec3 painted=textureLod(uCol,vec3(atSlat,${LAY.store-2}.),1.).rgb;
              metal=mix(metal,painted,.72*(1.-smoothstep(27.,38.,length(vV))));
            }
            // a closed shutter in a rough street seldom stays clean; the paint rides on the slats
            vec2 u=(vec2(cell.x,t)-vec2(.12,.05))/vec2(.76,.34); vec2 own=vec2(vL.z,floor(vF.x)+5.);
            if(h2(own)<.95*vColor.a*vColor.a && u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float k=floor(h2(own+3.)*8.);
              vec4 tag=textureLod(uMarks,(vec2(mod(k,4.),2.-floor(k/4.))+u)*vec2(.25,1./3.),1.);
              metal=mix(metal,tag.rgb,tag.a*.92*(1.-smoothstep(55.,90.,length(vV)))); }
            diffuseColor.rgb=metal;
            totalEmissiveRadiance=vec3(0.);
            pane=0.; roughnessFactor=.65;
          }
        }`).replace('#include <lights_physical_fragment>',reflects('pane','shine'));
    if (paint.level === 1) bareWalls(q);
  };
  return m;
}
/* How each house looks, read from street photographs: see tools/world/facades.md.
   Where no photograph shows a house, it takes after one of its photographed neighbours of about its height. */
const STUFF = 'pbstBZ';
function dresser(t) {
  const at = {}; for (const u of t.W.units) { const o = u.rings[0], a = at[u.b] ??= [0, 0, 0, 0, u.hood]; for (let i = 0; i < o.length; i += 2) { a[0] += o[i]; a[1] += o[i + 1]; a[2]++; } a[3] = Math.max(a[3], u.n); }
  const done = {}; return (b, n, pub, part) => done[part === undefined ? b : b + ':' + part] ??= (() => {
    const a = at[b], [was, known] = styleOf(b, a[0] / a[2] + t.ox, a[1] / a[2] + t.oz, a[3], a[4], t.places.year.get(b)), use = known ? undefined : part ?? t.places.kind.get(b), C = use >= 0 ? civic(use, hash(b, 51), hash(b, 52), t.places.year.get(b)) : null, s = C ? [C.look, C.bay, a[3], C.crown, 0, C.color] : was, [k, bay, , crown, trib, hex] = s, col = new THREE.Color(hex); if (!known) col.offsetHSL(0, 0, (hash(b, 7) - .5) * .06);
    const kin = (FACTS.FRONTS?.kin ?? { d: 'dDGDG', a: 'aAA', w: 'wRPR', W: 'WUU' })[k[0]] ?? k[0]; return { open: pick([...kin], hash(b, 31)), old: 'daoDGA'.includes(k[0]), stuff: Math.max(0, STUFF.indexOf(known ? k[1] : k[1].replace('Z', 'b'))), balc: pub && !known ? 'n' : k[2], bay, crown, trib, col, seed: b % 997, known, period: periodOf(t.places.year.get(b)) };
  })();
}
/** Heights in these lists are counted from the floor of the house in hand. */
class Up extends Array { static by = 0; push(r) { r[1] += Up.by; return super.push(r); } }
/** What hangs on the houses, in the order it is drawn. */
const THINGS = ['works', 'flag', 'blinds', 'persiana', 'heads', 'trim', 'quoins', 'quoinsR', 'sill', 'laundry', 'ac', 'louver', 'pots', 'shutters', 'crosses', 'slab', 'corb', 'glassy', 'urns', 'gables', 'dorm', 'balc', 'tops', 'tanks', 'aer', 'awn', 'stripe', 'balconyObjects', 'crates', 'menu', ...ROOF_THINGS];
let kit = null;
/** Tells the wheel about the walls of the well-known houses, which are drawn in landmarks/. */
function known(site) {
  const { t, ox, oz } = site, set = new Set(), free = new Map(); // free: `open` of a drawing. One walks right through, or through the walls whose middle it names
  for (const c of t.claims.values()) for (const u of c.set) { set.add(u); if (c.drawing?.open) free.set(u, c.drawing.open); }
  for (const w of WALLS) if (Math.floor((w[0] + w[2]) / 2 / TILE) === t.i && Math.floor((w[1] + w[3]) / 2 / TILE) === t.j) t.solid.push(w);
  return u => {
    if (!set.has(u)) return false;
    u.drawn = true; const way = free.get(u);
    if (way !== true) for (const w of u.walls) if (w[4] < 2 && !way?.((w[0] + w[2]) / 2 + ox, (w[1] + w[3]) / 2 + oz)) site.stop(w);
    return true;
  };
}
/** What the houses of a tile share while they go up: see house.js */
function prepare(t, detail) {
  const { ox, oz, W } = t, own = {}, cells = new Map(); for (const s of SPOTS) for (const u of W.units) if (inside(u.rings[0], s.x - ox, s.z - oz)) own[u.b] = s;
  t.places = placesAt(t.i, t.j, W.units); t.claims = claim(W, ox, oz, t.places);
  const site = { t, ox, oz, own, cells, detail: RETRO ? 0 : detail, rims: new Shell(), used: new Set(), labels: new Set(), things: Object.fromEntries([...THINGS, 'rail', 'signs'].map(k => [k, new Up()])),
    /** The mesh for a quarter of the tile. */
    at(x, z) { const k = (x > 200 ? 1 : 0) + (z > 200 ? 2 : 0); return cells.get(k) ?? cells.set(k, new Shell()).get(k); },
    /** Lets a wall stop the wheel. */
    stop(w) { t.solid.push([w[0] + ox, w[1] + oz, w[2] + ox, w[3] + oz]); } };
  site.known = known(site); site.pics = t.pics = RETRO ? { ready: true, put() {}, drop() {} } : new Skins(t.i, t.j); // no photographs in the old look
  site.look = dresser(t);
  t.rims = []; t.bays = []; t.lofts = []; // for who walks on the roofs, see blocks.js
  t.roofFolk = []; // who is up there, see people/streetLife.js
  t.lanterns = mountLanterns(t); site.plants = factoriesOf(t);
  t.walls = []; // house fronts from the ground to the roof, for behind.js
  return site;
}
/** Houses that are not built like the others. */
function special({ t, own, pics, known, plants }, ui, u) {
  if (small(t, u) || openRoof(t, u)) return u.open = true; // a roof on posts, see blocks.js
  if (smallBlock(t, u)) return true; // a tank or a shed
  return known(u) || !own[u.b] && !pics.of?.get(u.b) && plants.take(u, t.places.part.get(ui) ?? t.places.kind.get(u.b)); // factories and warehouses, see factories.js
}
/** The houses of one tile. */
export function* raise(t, detail) {
  kit ??= stock(); const site = prepare(t, detail); let busy = 0;
  const roofs = t.W.roofs;
  for (const [ui, u] of t.W.units.entries()) {
    if (roofs?.[ui]) u.roof = matchRoof(u, roofs[ui]);
    if (special(site, ui, u)) continue;
    const house = survey(site, ui, u); if (++busy % 40 === 0) yield;
    Up.by = u.base; build(site, house);
  }
  yield* bring(site);
}
/** Everything drawn so far goes into the tile. */
function* bring({ t, things, rims, cells, plants, pics }) {
  const { slab, balc, tanks, dorm, gables, rail } = things, runs = {};
  t.ledges = [...slab, ...balc]; t.tops = { tanks: [...tanks], dorm: [...dorm], gables: [...gables] };
  if (rims.i.length) { const m = new THREE.Mesh(rims.geo(), t.lit(kit.wall, true)); m.receiveShadow = true; t.own(m); t.parapets = m; }
  yield* plants.put(); pics.put(t); putSmallBlocks(t);
  for (const s of cells.values()) { yield; const m = new THREE.Mesh(s.geo(), t.lit(kit.wall, true)); m.castShadow = m.receiveShadow = true; t.own(m); if (SHROUD) t.own(shroud(m)); }
  // The old look keeps houses to their walls, floors and roofs.
  for (const k of RETRO ? ['slab', 'gables', 'tops'] : THINGS) if (things[k].length) { t.many(kit[k], things[k]); yield; }
  if (RETRO) return;
  rail.forEach(r => (runs[Math.min(12, r[5])] ??= []).push(r.slice(0, 5)));
  for (const [k, l] of Object.entries(runs)) { t.many(kit.rail(+k), l); yield; }
  yield* hangSigns(t, things.signs, night);
}
/** What hangs on the houses: each thing once, to be copied to where it goes. */
function stock() {
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o }), m = std(), K = { wall: facadeMaterial() };
  const strip = (a, b, w, o = 0) => { const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < 4; i++) { const r = p.getX(i) > 0 ? b : a; p.setXYZ(i, r[0], p.getY(i) > 0 ? 1.08 : .08, r[1]); g.attributes.uv.setX(i, g.attributes.uv.getX(i) * w); } g.computeVertexNormals(); return g; };
  const rm = new THREE.MeshStandardMaterial({ map: tex(railing()), alphaTest: 0, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .5 }); rm.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '{ float a=texture2D(map,vMapUv).a; diffuseColor=vec4(.035,.034,.032,min(1.,a*2.1)); }'); };
  const pot = tint(new THREE.CylinderGeometry(.165,.113,.31,7).translate(0,.155,0),'#a35437');
  const leaves = Array.from({length:6},(_,i) => {
    const a=i*2.4;
    return ball(.16,0,0,0,i%2?'#697f38':'#41592a',.67,1.65,.73,5)
      .rotateZ(.27+i*.16).translate(-.105,.59-i*.027,0).rotateY(a);
  });
  K.pots = [merge([pot,...leaves]),m,{far:105,cell:90,shadow:false}];
  const close={far:78,cell:75,shadow:false};
  K.laundry=[merge([box(1.72,.025,.025,0,1.14,.84,'#554f46'),
    ...['#b4c6cf','#f4e8d8','#9e7561'].map((col,i)=>box(.46,.52+i*.08,.03,(i-1)*.52,.88-i*.04,.84,col))]),m,close];
  K.ac=[merge([box(.81,.55,.36,0,0,.18,'#dad8cd'),
    ...Array.from({length:8},(_,i)=>box(.47,.025,.017,-.09,.18-i*.052,.37,'#696a65'))]),m,close];
  K.sill=[merge([box(1,.09,.19,0,-.045,.08,'#e5dbca'),
    box(.94,.055,.12,0,-.116,.05,'#b3a68f')]),m,{cell:70,far:65}];
  K.louver=[merge([-1,1].flatMap(side=>[box(.14,1,.08,.57*side,.5,.04,'#555d4e'),
    ...Array.from({length:10},(_,i)=>box(.14,.02,.026,.57*side,.05+i*.1,.09,'#888879'))])),m,close];
  // Mouldings: seen from the street below, gone before they are thinner than a pixel.
  const mould = { far: SPARE ? 60 : 125, cell: 130, shadow: false };
  K.trim = [box(1, 1, 1, 0, 0, .5, '#fff'), m, { ...mould, far: SPARE ? 110 : 220 }];
  K.heads = [merge([box(1, .08, .22, 0, .1, .11, '#fff'), box(.94, .1, .13, 0, .02, .065, '#f1f1f1'), ...[-1, 1].map(k => box(.07, .2, .11, k * .43, -.12, .055, '#eee'))]), m, mould];
  const stones = side => [merge(Array.from({ length: 6 }, (_, i) => box(i % 2 ? .34 : .52, 1 / 6 - .012, .045, side * (i % 2 ? .17 : .26), (i + .5) / 6, .022, '#fff'))), m, mould]; K.quoins = stones(1); K.quoinsR = stones(-1);
  K.slab = [merge([box(1, .13, 1, 0, .04, .5, '#e6dfd0'), box(.94, .1, .7, 0, -.07, .35, '#cfc6b4')]), m, { far: 260, cell: 100 }];
  K.corb = [merge([box(.17, .2, .42, 0, -.1, .21, '#fff'), box(.17, .22, .24, 0, -.3, .12, '#fff')]), m, { far: 120, shadow: false }];
  K.glassy = [merge([box(1, .92, .02, 0, .55, .96, '#c9d3d3'), box(.01, .92, .95, -.495, .55, .5, '#c9d3d3'), box(.01, .92, .95, .495, .55, .5, '#c9d3d3'), box(1, .05, .06, 0, 1.04, .96, '#8d9294')]), std({ roughness: .25, metalness: .2 }), { far: 260 }];
  { const post = [-.45, -.15, .15, .45].map(x => tint(new THREE.CylinderGeometry(.05, .075, .6, 6).translate(x, .42, 0), '#fff')); K.urns = [merge([...post, box(1.2, .12, .24, 0, .78, 0, '#fff'), box(1.2, .12, .24, 0, .08, 0, '#fff')]), m, { far: 280, cell: 100 }]; }
  { const sh = new THREE.Shape(); sh.moveTo(-.5, 0); sh.lineTo(-.5, .9); sh.quadraticCurveTo(-.3, 1, -.24, 1.6); sh.quadraticCurveTo(0, 2.9, .24, 1.6); sh.quadraticCurveTo(.3, 1, .5, .9); sh.lineTo(.5, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.2); K.gables = [tint(g, '#fff'), m, { far: 420 }]; }
  K.dorm = [merge([box(1.5, 2.1, 1.5, 0, 1.05, -.4, '#fff'), box(1, 1.45, .04, 0, 1.05, .36, '#20272c'), box(.06, 1.45, .06, 0, 1.05, .37, '#eee'), tint(new THREE.CylinderGeometry(.85, .85, 1.7, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, .45, 1).translate(0, 2.1, -.4), '#5d6068')]), m, { far: 300 }];
  K.balc = [merge([box(1, .16, 1, 0, .02, .5, '#ddd'), box(1, .85, .08, 0, .5, .96, '#fff'), ...[-.48, .48].flatMap(x => [box(.03, .85, .95, x, .5, .5, '#eee'), box(.05, .04, .95, x, 1.05, .5, '#777')]), box(1, .04, .1, 0, 1.05, .96, '#777')]), m, { far: 330 }];
  K.tops = [box(1, 1, 1), m, { far: 500 }];
  K.tanks = [tint(new THREE.CylinderGeometry(.75, .75, 1.4, 12), '#b9b4a6'), m, { far: 260 }];
  K.aer = [merge([rod([0, -2.4, 0], [0, 1.6, 0], .03, '#777', .03, 4), ...[-.6, -.3, 0, .3, .6].map(x => box(.02, .02, .7 - Math.abs(x) * .4, x, 1.4, 0, '#888')), box(1.4, .03, .03, 0, 1.4, 0, '#888')]), m, { far: 200, shadow: false }];
  K.shutters = [merge([
    box(1,.042,.19,0,.98,.08,'#505350'),
    box(1,.018,.23,0,.958,.10,'#b3b0a7'),
    box(1,.052,.23,0,.03,.095,'#887f73'),
    ...[-1,1].flatMap(s => [
      box(.024,1,.115,s*.485,.5,.05,'#393c3a'),
      box(.006,1,.04,s*.476,.5,.12,'#afa99c')
    ])
  ]), std({roughness:.48,metalness:.25}), { far: 68, cell: 80 }];
  // Projecting pharmacy signs are visible along the street in either direction.
  K.crosses = [merge([
    box(.08,.09,.55,0,0,.265,'#252f2c'),
    box(.145,.75,.27,0,0,.8,'#143625'), box(.145,.27,.75,0,0,.8,'#143625'),
    ...[-1,1].flatMap(s => [
      box(.012,.67,.19,.076*s,0,.8,'#31fa81'),
      box(.012,.19,.67,.076*s,0,.8,'#31fa81')
    ])
  ]), std({ emissive: '#000000' }), { far: 145 }];
  K.crosses[1].onBeforeCompile = shader => {
    shader.uniforms.uCityHour=cityHour; shader.uniforms.uRestDay=restDay;
    shader.vertexShader=hoursGLSL+'varying float vDuty;\n'+shader.vertexShader.replace(
      '#include <color_vertex>', 'vColor.rgb=color.rgb; vDuty=openFor(-floor(instanceColor.r*16384.+.5));');
    shader.fragmentShader='varying float vDuty;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'diffuseColor.rgb*=mix(.23,1.,vDuty); totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.5,.8,diffuseColor.g)*1.15*vDuty;');
  };
  const fabric = std({ side: THREE.DoubleSide });
  fabric.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float vStripe;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvStripe=position.x*11.;');
    shader.fragmentShader = 'varying float vStripe;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float ww = min(.22, fwidth(vStripe));
      float stripe=1.-smoothstep(.15-ww,.15+ww,abs(fract(vStripe)-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.69,.54),mix(stripe,.3,smoothstep(.15,.55,fwidth(vStripe)))*.84);`);
  };
  K.awn = [merge([
    tint(new THREE.PlaneGeometry(1,1.25).rotateX(-1.05).translate(0,-.3,.55),'#fff'),
    box(1,.2,.02,0,-.7,1.08,'#ede7d3'),
    box(1,.04,.055,0,-.615,1.075,'#666')
  ]), fabric, { far: 175 }];
  // Awnings over the balconies of flats: plain canvas, let down as far as the railing lets the eye in.
  K.blinds = [merge([tint(new THREE.PlaneGeometry(1, 1.62).rotateX(-.66).translate(0, -.64, .52), '#fff'), box(1, .14, .02, 0, -1.33, 1.02, '#e4e4e4'), box(1, .05, .06, 0, 0, .03, '#ccc')]), std({ side: THREE.DoubleSide }), { far: 200, shadow: false }];
  // Rolled blinds of wooden slats, from the top of the door out over the railing and a little way down outside it.
  { const slats = (from, to, n) => { const dy = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dy, dz) / n, tilt = Math.atan2(dz, dy);
      return Array.from({ length: n }, (_, i) => { const t = (i + .5) / n; return box(1, len * .9, .022, 0, 0, 0, i % 2 ? '#fff' : '#d8d8d8').rotateX(tilt).translate(0, from[0] + dy * t, from[1] + dz * t); }); };
    K.persiana = [merge([...slats([2.35, .08], [1.12, 1], 13), ...slats([1.12, 1], [.62, 1.03], 5)]), std({ side: THREE.DoubleSide }), { far: SPARE ? 70 : 140, cell: 90, shadow: false }]; }
  const rails = {}; K.rail = k => rails[k] ??= [merge([strip([-.5, .97], [.5, .97], 1.3 * k), strip([-.5, 0], [-.5, .97], .5), strip([.5, .97], [.5, 0], .5)]), rm, { far: 190, shadow: false }];
  if (FACTS.STREET_DETAIL) {
    streetKit(K,std);
    K.laundry[0]=washing();
    K.stripe=[stripedAwning(),std({side:THREE.DoubleSide}),{far:125,cell:120,shadow:false}];
    if (!SPARE) cloth(K.stripe[1]);
  }
  siteDetails(K,std);
  rooftopKit(K, std);
  K.laundry[1]=cloth(std(FACTS.STREET_DETAIL ? {side:THREE.DoubleSide} : {}), !!FACTS.STREET_DETAIL);
  cloth(K.awn[1]); cloth(K.blinds[1]);
  return K;
}

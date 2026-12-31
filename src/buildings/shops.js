import { GLASS } from '#city/facts';
import {cityHour,hoursGLSL,restDay} from './business.js';
import {lettering} from './signStyle.js';
import { THREE, canvas, hash, SPARE, box, merge } from '../shared/util.js';
import { KINDS } from './trades.js';
import { planSignPages } from './signPages.js';

export const storeCount = KINDS.length;

// Vertex intensities keep lit and unlit shops in the same two page draws.
function signLight(shader, night) {
  shader.uniforms.uSignNight=night; shader.uniforms.uCityHour=cityHour; shader.uniforms.uRestDay=restDay;
  shader.vertexShader=hoursGLSL+'attribute float hours, glow; varying float vGlow;\n'+shader.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow=glow*openFor(hours);');
  shader.fragmentShader='uniform float uSignNight; varying float vGlow;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*vGlow*uSignNight;`);
}

// Transparent lettering pages (<= 1 MB each) so warm() stages uploads without
// a multi-megabyte hitch. Each page shares one opaque mesh for raised fascias.
export function* hangSigns(tile,rows,night) {
  const pages = planSignPages(rows, SPARE);
  if (!pages.length) return;
  const cleanup = [];
  for (const page of pages) {
    const { rows: chunk, cols, lines, side, height, width: W, pixelHeight: H } = page;
    // Draw one line of signs at a time. Reading a whole page back at once costs a visible hitch.
    const coverage=new Uint8Array(W*H);
    const c=canvas(W,height), g=c.getContext('2d',{willReadFrequently:true});
    g.scale(side/320,side/320);
    const store = line => {
      const rgba=g.getImageData(0,0,W,height).data, at=line*height*W;
      for(let i=0;i<W*height;i++) coverage[at+i]=rgba[4*i+3];
      g.clearRect(0,0,cols*320,64);
    };
    const panels=[],points=[],uv=[],indices=[],normals=[],colors=[],lights=[],hours=[];
    for (const [i,[x,y,z,angle,w,name,type,seed,awning,code=0]] of chunk.entries()) {
      const col=i%cols, row=Math.floor(i/cols);
      g.save();
      g.translate(col*320,0);
      const style=lettering(g,name,type,seed);
      const ink=new THREE.Color(style.ink);
      g.restore();
      const nx=Math.sin(angle), nz=Math.cos(angle);
      const width=Math.min(w*.82,3.55);
      const depth=style.depth, height=width*(style.cabinet ? .17 : .153);
      // Light the pale part only. A lightbox has dark ink, channel lettering
      // has a dark backing. Keep the edges and mounting hardware unlit.
      const face=new THREE.Color(style.face);
      const litInk=ink.getHSL({}).l>face.getHSL({}).l;
      const backlight=style.lit && !litInk ? .62 : 0;
      const panel=(wide,high,deep,along,up,out,color,glow=0)=>{
        const part=box(wide,high,deep,along,up,out,color);
        const n=part.attributes.normal;
        const light=new Float32Array(n.count);
        if(glow) for(let j=0;j<n.count;j++) {
          if((wide>deep ? n.getZ(j) : Math.abs(n.getX(j)))>.9) light[j]=glow;
        }
        part.setAttribute('hours',new THREE.BufferAttribute(new Float32Array(n.count).fill(code),1));
        part.setAttribute('glow',new THREE.BufferAttribute(light,1));
        panels.push(part.rotateY(angle).translate(x,y,z));
      };
      // The two sides of a projecting blade reuse this shop's atlas cell.
      const print=(along,out,yaw,wide,high)=>{
        const a=points.length/3, dx=Math.sin(yaw), dz=Math.cos(yaw);
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
          const d=(u-.5)*wide;
          points.push(x+along*nz+out*nx+d*dz,y+(v-.5)*high,z-along*nx+out*nz-d*dx);
          normals.push(dx,0,dz);
          colors.push(ink.r,ink.g,ink.b);
          hours.push(code);
          lights.push(style.lit && litInk ? 1.15 : 0);
          uv.push((col+u)/cols,1-(row+1-v)/lines);
        }
        indices.push(a,a+1,a+2,a,a+2,a+3);
      };
      const front=depth-.022;
      panel(width,height,depth,0,0,depth/2-.022,face,backlight);
      print(0,front+.009,angle,width,width*.20);
      if(style.rails || style.framed || style.cabinet) {
        const trim=style.framed ? '#b29361' : '#353436';
        for(const s of [-1,1]) {
          panel(width,.024,.036,0,s*(height-.024)/2,front,trim);
          if(style.framed) panel(.024,height-.048,.036,s*(width-.024)/2,0,front,trim);
        }
      }
      if(style.blade && !awning && y>=2.55) {
        const side=width*.477;
        for(const s of [-1,1]) panel(.042,.035,.23,side,s*.108,front+.107,'#292929');
        panel(.108,.34,.92,side,0,front+.66,face,backlight);
        for(const s of [-1,1]) print(side+s*.059,front+.66,angle+s*Math.PI/2,.9,.43);
      }
      if(col===cols-1 || i===chunk.length-1) { store(row); yield; }
    }
    const fascia=new THREE.Mesh(merge(panels),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65}));
    fascia.material.signLight={night,cityHour,restDay,letters:false};
    fascia.material.onBeforeCompile=shader=>signLight(shader,night);
    fascia.name='Raised shop fascias';
    fascia.receiveShadow=true;
    tile.own(fascia);
    cleanup.push(fascia.material);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.setAttribute('hours',new THREE.Float32BufferAttribute(hours,1));
    geo.setAttribute('glow',new THREE.Float32BufferAttribute(lights,1));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    // Ink color is a vertex attribute. Only glyph coverage needs texture memory.
    const map=new THREE.DataTexture(coverage,W,H,THREE.RedFormat);
    map.unpackAlignment=1;
    map.flipY=true;
    map.generateMipmaps=true;
    map.magFilter=THREE.LinearFilter;
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.needsUpdate=true;
    map.anisotropy=4;
    const mat=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.84,transparent:true,depthWrite:false});
    mat.signLight={night,cityHour,restDay,letters:true};
    mat.customProgramCacheKey = () => 'shop-lettering';
    mat.onBeforeCompile = shader => {
      signLight(shader,night);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
         `vec2 px=1./vec2(textureSize(map,0));
         float glyph=texture2D(map,vMapUv).r;
         float edge=texture2D(map,vMapUv+px*vec2(-.8,1.)).r;
         float shadow=texture2D(map,vMapUv+px*vec2(-1.5,2.)).r;
         diffuseColor.rgb=mix(vec3(.012),diffuseColor.rgb+max(0.,glyph-edge)*.13,glyph);
         diffuseColor.a*=max(glyph,max(edge*.66,shadow*.32))*(1.-smoothstep(24.,55.,length(vViewPosition)));`);
    };
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='Shop lettering';
    mesh.receiveShadow=true;
    tile.own(mesh);
    cleanup.push(map,mat);
  }
  tile.group.addEventListener('removed',()=>{ for(const r of cleanup) r.dispose(); });
}

// What is stuck to the inside of the glass, or painted on it. It is as smooth
// as the pane in front of it, so the street still shines on it; the shader
// tells it from bare glass by its colour (see city.js).
const film = (t,x,y,w,h,col) => t.r(x,y,w,h,col,{h:40,g:16});
const blob = (t,x,y,w,h,col) => t.p(c=>c.ellipse(x,y,w,h,0,0,7),col,{h:40,g:16});
function say(t,text,x,y,size,col,font='bold') {
  t.c.fillStyle=col; t.c.textAlign='center'; t.c.textBaseline='middle';
  t.c.font=`${font} ${size}px system-ui,sans-serif`; t.c.fillText(text,x,y);
}
function poster(t,x,y,w,h,paper,seed) {
  film(t,x,y,w,h,paper);
  film(t,x+w*.1,y+h*.09,w*.8,h*.5,['#b8683e','#4f7f86','#c99b3f','#7d4b61','#5d7a4d'][seed%5]);
  blob(t,x+w*.5,y+h*.34,w*.2,h*.17,['#ead3a8','#e8dfcb'][seed%2]);
  for(let i=0;i<3;i++) film(t,x+w*.14,y+h*(.68+i*.09),w*(i===2?.4:.72),h*.035,'#6e675b');
}
// Only small things go on the glass: the room behind it is what one should see.
const DRESS = {
  0(t) {
    film(t,9,59,12,22,'#97774c');
    film(t,9.5,59.5,11,21,'#26322c');
    const [head,...dishes]=GLASS.menu; say(t,head,15,62,2.5,'#f3edc6');
    for(const [i,line] of dishes.entries())
      say(t,line,15,65+i*3,1.65,'#e4e0cc','400');
    say(t,'14,50 €',15,78,2.1,'#edc890');
  },
  1(t) { say(t,GLASS.bread,36,88,3,'#efe4cc'); },
  3(t) { say(t,GLASS.season,37,54,4.2,'#efe9dc','300'); },
  5(t) { film(t,48,67,2,10,'#4c9a72'); film(t,44,71,10,2,'#4c9a72'); },
  8(t) { film(t,76,57,9,12,'#e3dbca'); say(t,GLASS.hours,80.5,59.6,1.6,'#303030'); },
  // A bank: a line along the glass at eye height, and a cash machine beside the door.
  10(t) {
    film(t,34.5,71,58,.7,'#dfe7ea'); say(t,GLASS.bank,72,68.6,2.6,'#dfe7ea');
    t.r(39,58,13,27,'#8d979c',{h:110,g:90}); t.r(41,61,9,8.5,'#3f6f96',{h:90,g:40}); t.r(41.5,72,5,4.6,'#30363a',{h:90,g:90}); t.r(47.6,72,2.6,2,'#23282b',{h:80,g:90}); t.r(41,79,9,1.4,'#23282b',{h:80,g:90});
  },
  12(t) { film(t,34.5,72,58,.8,'#dfeae8'); film(t,34.5,74.4,58,.8,'#dfeae8'); film(t,34.5,76.8,58,.8,'#dfeae8'); },
  13(t) { film(t,36,72,55,.6,'#d9d7cf'); },
  14(t) { film(t,36,83,55,.6,'#cdb27a'); film(t,36,47,55,.5,'#cdb27a'); },
  16(t) { say(t,GLASS.wash,36,86,3,'#eaf3f7'); },
  17(t) { say(t,GLASS.meat,36,86,3.2,'#f1e6da'); },
  19(t) { for(let i=0;i<3;i++) t.r(7,36+i*2.5,86,2.25,'#797c7d',{h:92,g:82}); },
  20(t) { poster(t,76,58,11,17,'#eadfc2',1); },
  24(t) { say(t,GLASS.phones,35,86,3.4,'#f2f7fa'); },
  26(t) { film(t,38,56,20,13,'#f0c62f'); say(t,GLASS.toLet,48,61,3.4,'#26221c'); film(t,41.5,65,13,1.4,'#26221c'); },
};
// The door stands left, right or in the middle; None have a full-width front.
const DOORS = {5:35,10:9,12:9,18:64,19:null,22:64,25:9};

// Set the fascia into the frame. The glass mask is drawn first, so that
// mullions, kick plates and door handles occlude the room behind them.
// Woodwork takes a tenth of the wall's share (t 26): the shader varies it.
const doorLeft=type=>type in DOORS ? DOORS[type] : [64,9][+(type===2||type===6||type===14)];
export function doorCentre(type){
  const left=doorLeft(type);
  return left===null?null:(left+12.5)/100-.5;
}
export function storefront(t, type) {
  const {trim,face}=KINDS[type], left=doorLeft(type);
  const wood={t:26}, sill=[1,14,22,23].includes(type) ? 94 : type===17 ? 88 : 90;
  t.r(0,0,100,100,'#e3ddd2',{t:210});
  t.r(4,21,92,79,'#433f39',{h:92});
  t.r(5,22,90,77,trim,{h:104,g:134,...wood});
  t.r(6,23,88,11,face,{h:115,g:148});
  t.r(5,21,90,1,'#968978',{h:170});
  t.r(5,34,90,.8,'#251f19',{h:155});
  t.glass(7,36,86,61);
  t.deep = [7,36,86,61,type===19?.3:.13];
  DRESS[type]?.(t);
  if(left!==null && type%3===0 && type!==26){
    film(t,left+3,54,4,2.6,'#efe7dc');
    film(t,left+3.3,54.4,1.5,1.8,'#305471');
    film(t,left+4.9,54.4,1.7,1.8,'#b14533');
  }
  if (left!==null) {
    for (const x of [left,left+25]) {
      t.r(x,36,1.45,62,trim,{h:94,g:90,...wood});
      t.r(x,36,.26,62,'#988e7c',{h:98,g:115});
    }
    if (![14,22,25].includes(type)) t.r(7,44,86,1.25,trim,{h:100,g:104,...wood});
    t.r(7,sill,86,98-sill,trim,{h:106,g:150,...wood});
    t.r(left+1.5,Math.max(91,sill),23.5,97-Math.max(91,sill),'#303335',{h:96,g:66});
    t.r(left+(left>50?3:22),66,.64,15,'#b3a68e',{h:145,g:52});
  }
  t.r(4,98,92,2,'#aea497',{h:143});
  t.shade(5,22,90,6,'#17110c66','#17110c00');
  return t;
}

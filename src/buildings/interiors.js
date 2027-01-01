import {homeLightGLSL} from './homeLight.js';
import { THREE, SPARE, canvas, hash } from '../shared/util.js';

// Twenty-four rooms: the back walls first, then what stands nearer the window.
// 8 and 9 are homes, the rest belong to shops (see `room` in trades.js).
// The transparent layer is projected independently from the back wall.
let rooms;
export function roomSheet() {
  if (rooms) return rooms;
  const size = SPARE ? 224 : 320, c = canvas(8*size,6*size), g = c.getContext('2d');
  const box = (x,y,w,h,color) => { g.fillStyle=color; g.fillRect(x,y,w,h); };
  function oval(x,y,w,h,color) {
    g.beginPath(); g.ellipse(x,y,w,h,0,0,Math.PI*2); g.fillStyle=color; g.fill();
  }
  function shade(x,y,w,h,a,b) {
    const grad=g.createLinearGradient(x,y,x,y+h);
    grad.addColorStop(0,a); grad.addColorStop(1,b); box(x,y,w,h,grad);
  }
  const wood = '#79523c', ink = '#292621', linen = '#e2cfa9';
  for (let k=0;k<48;k++) {
    g.save();
    g.translate(k%8*size,Math.floor(k/8)*size);
    g.scale(size/384,size/384);
    g.beginPath(); g.rect(0,0,384,384); g.clip();
    const type=k%24, front=k>=24, home=type===8 || type===9;
    const random = (a,b) => hash(k+37,a,b);
    function plant(x,y,s) {
      for (let i=0;i<15;i++) {
        const d=(random(i,2)-.5)*s;
        oval(x+d*.64,y-s*(.4+random(i,3)*.65),s*.13,s*.26,i%2?'#4c6235':'#768052');
      }
      box(x-s*.26,y-s*.45,s*.52,s*.45,'#a95937');
      box(x-s*.3,y-s*.46,s*.6,s*.09,'#cf8357');
    }
    function lamp(x,y) {
      box(x-1,0,2,y,ink); oval(x,y,22,12,ink);
      oval(x,y+5,21,5,'#fffada');
      const glow=g.createRadialGradient(x,y+6,3,x,y+6,49);
      glow.addColorStop(0,'#ffecaa88'); glow.addColorStop(1,'#ffca7000');
      box(x-50,y-44,100,100,glow);
    }
    function shoe(x,y,s,color) {
      g.save(); g.translate(x,y); g.scale(s,s);
      g.beginPath(); g.moveTo(0,-18); g.lineTo(12,-15); g.lineTo(20,-19);
      g.quadraticCurveTo(32,-9,45,-8); g.quadraticCurveTo(54,-7,51,-1);
      g.lineTo(0,-1); g.closePath(); g.fillStyle=color; g.fill();
      box(0,-3,52,3,'#ccc3ad'); box(17,-13,10,2,'#d7c8b7');
      g.restore();
    }
    function shelf(x,y,w,h,rows) {
      box(x,y,w,h,ink);
      for (let j=0;j<rows;j++) {
        const yy=y+(j+1)*h/rows;
        for (let i=4;i<w-10;) {
          const r=random(i,j), width=6+Math.floor(random(j,i)*9), hh=h/rows*(.4+.46*r);
          const col=type===5 ? ['#d4dfcb','#97bdb6','#e8e4df','#8ab69b'] :
            ['#bc8b47','#a76047','#e5cdaa','#54717a','#864644','#6f855c'];
          const paint=col[Math.floor(random(i+21,j)*col.length)];
          if (type===0) {
            const h=14+r*19;
            box(x+i,yy-h,11,h,['#4a3724','#57432e','#395044'][i%3]);
            box(x+i+3,yy-h-9,5,10,ink);
            box(x+i,yy-h*.8,11,10,paint); box(x+i+1,yy-h+1,1,h-6,'#ffe9c855');
            i+=15;
          } else if (type===1) {
            oval(x+i+7,yy-12,9,7,'#c38b4c'); oval(x+i+5,yy-15,4,2,linen); i+=18;
          } else {
            box(x+i,yy-hh,width-1,hh,paint);
            box(x+i,yy-hh+4,width-1,2,'#ede7d088');
            i+=width;
          }
        }
        box(x,yy-4,w,6,type===5?'#b8c2bf':wood);
        shade(x,yy+2,w,9,'#17151099','#16131000');
      }
    }
    const steel='#b9c0c2', white='#e9ebe7';
    const goods=['#c4473a','#3f7fa5','#e0b23c','#5e9a5a','#d9d4c6','#8b5a91','#d77f35'];
    const any=(list,a,b) => list[Math.floor(random(a,b)*list.length)];
    function rack(x,y,w,h,rows,cell,draw) { // open shelves with whatever `draw` puts on them
      box(x,y,w,h,'#4a4b49');
      for(let j=0;j<rows;j++) {
        const yy=y+(j+1)*h/rows;
        for(let i=0;(i+1)*cell<=w;i++) draw(x+i*cell,yy-4,i,j,h/rows-8);
        box(x,yy-4,w,4,steel);
      }
    }
    function chair(x,y,col) { box(x+18,y+38,6,60,steel); box(x+4,y+94,34,5,steel); box(x,y+20,42,20,col); box(x+2,y-26,38,48,col); box(x+8,y-40,26,14,col); }
    function washer(x,y,s) { box(x,y,s,s*1.15,white); box(x,y,s,s*.17,'#8fa3ad'); oval(x+s/2,y+s*.66,s*.36,s*.36,steel); oval(x+s/2,y+s*.66,s*.28,s*.28,'#38515e'); oval(x+s*.42,y+s*.72,s*.15,s*.1,any(goods,x|0,y|0)); }
    const BACK={
      10() { box(0,60,384,226,'#cfc6ba'); for(let i=0;i<4;i++) { const x=18+i*92; box(x,92,70,126,'#8f7a5c'); box(x+4,96,62,118,'#a9bcc4'); shade(x+4,96,62,118,'#ffffff66','#ffffff00'); box(x-2,224,74,9,wood); for(let b=0;b<5;b++) box(x+6+b*12,206,7,18,any(goods,i,b)); } },
      11() { box(0,60,384,226,'#c9ccc8'); box(20,86,150,96,'#eef0ed'); for(let i=0;i<5;i++) box(32,100+i*15,60+random(i,1)*66,5,'#9ea8ab'); box(236,96,118,190,'#8a7f70'); for(let j=0;j<4;j++) for(let i=0;i<9;i++) box(242+i*12,104+j*46,10,36,any(['#39566b','#a24a3b','#dcd7c9','#55615a'],i,j)); },
      12() { rack(0,74,384,214,5,12,(x,y,i,j,h)=>box(x,y-h*(.6+.35*random(i>>2,j)),11,h*(.6+.35*random(i>>2,j)),any(goods,i>>1,j))); box(128,34,128,34,'#2f6b3c'); box(140,45,104,10,white); },
      13() { box(0,60,384,226,'#39353a'); for(let i=0;i<3;i++) { box(20+i*122,92,100,166,'#efe3c8'); shade(20+i*122,92,100,166,'#fff7e0aa','#c8ab7a55'); for(let j=0;j<4;j++) { box(20+i*122,126+j*34,100,3,'#a98a57'); for(let a=0;a<4;a++) { oval(33+i*122+a*24,120+j*34,5,4,ink); oval(42+i*122+a*24,120+j*34,5,4,ink); } } } },
      14() { rack(0,58,384,230,6,17,(x,y,i,j,h)=>{ const s=.5+.48*random(i,j); box(x+1,y-h*s,15,h*s,any(goods,i,j+3)); box(x+4,y-h*s*.7,9,h*.18,'#f2eee2'); }); },
      15() { box(0,60,384,226,'#d5e2e4'); for(let i=0;i<4;i++) { washer(12+i*93,176,80); washer(12+i*93,78,80); } },
      16() { box(0,56,384,232,white); g.strokeStyle='#c3c9c6'; for(let i=0;i<20;i++) { g.strokeRect(i*20,56,20,232); g.strokeRect(0,56+i*12,384,12); } box(20,104,344,5,steel); for(let i=0;i<9;i++) { const x=30+i*37; box(x+9,108,2,12,steel); oval(x+10,146+random(i,1)*18,12+random(i,2)*5,32,['#a14a3c','#b9655a','#d9b79c','#8c3b32'][i%4]); oval(x+7,136,4,16,'#e6cbb6'); } },
      17() { box(0,60,384,226,'#7d8b72'); for(let j=0;j<3;j++) { box(0,136+j*62,384,5,wood); for(let i=0;i<7;i++) plant(28+i*55,136+j*62,44+random(i,j)*14); } },
      18() { box(0,40,384,246,'#8b8d88'); box(30,96,150,110,'#5f6a6e'); for(let i=0;i<26;i++) box(38+(i%9)*15,104+Math.floor(i/9)*32,4,22+random(i,2)*6,steel); box(214,84,150,202,'#3f4548'); for(let j=0;j<4;j++) for(let i=0;i<3;i++) { oval(240+i*48,112+j*48,21,21,'#17191a'); oval(240+i*48,112+j*48,9,9,'#6d7477'); } },
      19() { box(0,60,384,226,'#ddd5c6'); box(38,92,118,80,'#5c6a62'); box(44,98,106,68,'#c9a26c'); oval(98,132,30,22,'#7d4a37'); box(228,72,9,214,wood); box(340,72,9,214,wood); for(let j=0;j<4;j++) { box(228,110+j*50,121,6,wood); for(let i=0;i<4;i++) box(242+i*24,82+j*50+random(i,j)*8,13,28-random(i,j)*8,any(goods,i,j)); } },
      20() { box(0,54,384,234,'#5a2f22'); for(let i=0;i<4;i++) { box(8+i*94,66,86,66,'#ffd98a'); oval(51+i*94,92,26,15,any(['#a4492a','#c9822f','#7d8f3a'],i,1)); box(18+i*94,114,48,5,'#7a2e1a'); } box(30,150,140,120,steel); box(42,166,116,52,'#2b2623'); oval(258,210,19,54,'#a8643a'); oval(258,178,13,24,'#c58a55'); box(254,140,6,140,steel); },
      21() { box(0,60,384,226,'#dfe6ea'); rack(16,84,352,196,4,26,(x,y,i,j,h)=>{ box(x+4,y-h*.8,16,h*.78,'#23282c'); box(x+6,y-h*.75,12,h*.62,any(['#6aa0c4','#d98a4a','#8f79b8','#6fae8b','#c9566a'],i,j)); }); },
      22() { box(0,60,384,226,'#e3ebe9'); box(0,196,384,8,'#8fb6b4'); box(244,96,96,190,'#c6d3d0'); box(256,186,6,16,steel); box(56,94,104,74,'#f7f8f5'); oval(108,130,18,24,'#7ab0ad'); },
      23() { box(0,60,384,226,'#d9d2c4'); for(let i=0;i<5;i++) { box(10+i*75,84,64,132,'#a9bcc4'); shade(10+i*75,84,64,132,'#ffffff77','#ffffff00'); } box(0,196,384,7,wood); for(let i=0;i<6;i++) oval(36+i*62,262,20,20,any(goods,i,4)); },
    };
    const FRONT={
      10() { chair(48,250,ink); chair(166,250,'#7b2f35'); chair(288,250,ink); },
      11() { for(const x of [14,204]) { box(x,284,166,10,'#cdbb9b'); box(x+8,294,8,90,steel); box(x+150,294,8,90,steel); box(x+48,228,70,46,'#22272a'); box(x+52,232,62,37,'#7fa6bd'); box(x+79,272,8,12,ink); } plant(196,300,46); },
      12() { for(const x of [8,204]) { box(x,214,172,170,'#e4e6e0'); for(let j=0;j<3;j++) for(let i=0;i<11;i++) box(x+5+i*15,222+j*54,13,40,any(goods,i+x,j)); for(let j=0;j<3;j++) box(x,262+j*54,172,8,'#d9b130'); } },
      13() { for(let i=0;i<4;i++) { const x=10+i*95; box(x+10,288,60,96,'#e7dfd0'); box(x+4,280,72,9,'#cbb27e'); if(i%2) { oval(x+27,270,13,9,ink); oval(x+53,270,13,9,ink); oval(x+27,270,9,6,'#9fc0c9'); oval(x+53,270,9,6,'#9fc0c9'); } else { oval(x+40,258,16,20,'#2f2a33'); g.beginPath(); g.arc(x+40,256,10,.3,2.85); g.strokeStyle='#e5c878'; g.lineWidth=3; g.stroke(); } } },
      14() { for(let i=0;i<26;i++) { const x=random(i,1)*350,y=250+random(i,2)*90,w=22+random(i,3)*30; box(x,y,w,384-y,any(goods,i,8)); box(x+4,y+8,w-8,8,'#f2eee2'); } for(let i=0;i<7;i++) { box(30+i*52,0,1,60+random(i,6)*50,ink); oval(30+i*52,74+random(i,6)*50,14,18,any(goods,i,9)); } },
      15() { box(40,296,300,9,wood); box(60,305,9,79,steel); box(312,305,9,79,steel); oval(130,284,34,16,'#e6e0d2'); box(220,262,56,34,'#5b8fae'); },
      16() { box(0,250,384,134,white); box(0,244,384,8,steel); box(10,262,364,58,'#cddfe2'); for(let i=0;i<13;i++) oval(28+i*28,306-random(i,1)*8,14,11,['#b4473a','#d79a83','#8f352d','#e3c3a6'][i%4]); for(let i=0;i<12;i++) box(16+i*31,330,20,8,i%2?'#a8322e':'#d9dcd7'); },
      17() { for(let i=0;i<9;i++) { const x=24+i*42,y=350-(i%3)*42; box(x-13,y-6,26,40,['#8d9a9c','#6d6f6b','#a95937'][i%3]); for(let a=0;a<14;a++) oval(x+(random(a,i)-.5)*38,y-12-random(i,a)*44,6,6,a%3?any(['#d8536a','#f0d35a','#efe6ea','#9a5fae','#e08a3c'],i,1):'#4c6a35'); } },
      18() { box(40,262,220,58,'#8c2f2a'); shade(40,262,220,58,'#ffffff44','#00000044'); box(78,222,120,44,'#8c2f2a'); box(88,228,48,34,'#5d747f'); box(142,228,46,34,'#5d747f'); for(const x of [88,214]) { oval(x,322,24,24,'#15171a'); oval(x,322,12,12,steel); } box(296,300,70,84,'#b3352b'); for(let i=0;i<4;i++) box(300,308+i*18,62,12,'#8c2822'); },
      19() { box(26,276,212,62,'#6a7f86'); box(20,246,224,42,'#7d939a'); box(12,262,26,70,'#5d7178'); box(226,262,26,70,'#5d7178'); box(48,262,52,28,'#d9a94e'); box(296,214,6,150,ink); g.beginPath(); g.moveTo(268,214); g.lineTo(284,170); g.lineTo(316,170); g.lineTo(332,214); g.closePath(); g.fillStyle='#ffe9b0'; g.fill(); box(278,362,44,8,ink); },
      20() { box(0,262,384,122,'#a8432a'); box(0,254,384,10,steel); for(let i=0;i<5;i++) { oval(44+i*74,250,26,9,'#e8d3a2'); oval(44+i*74,246,22,8,any(['#b3362b','#c9822f','#7d8f3a'],i,2)); } },
      21() { for(let i=0;i<3;i++) { const x=14+i*124; box(x,286,108,10,white); box(x+8,296,92,88,'#c3ced4'); for(let a=0;a<3;a++) { box(x+12+a*32,256,20,30,'#1d2226'); box(x+14+a*32,259,16,23,any(['#6aa0c4','#d98a4a','#8f79b8'],i,a)); } } },
      22() { for(let i=0;i<4;i++) { const x=16+i*62; box(x,300,50,10,'#4f8f92'); box(x,256,50,36,'#5fa0a2'); box(x+4,310,5,74,steel); box(x+40,310,5,74,steel); } plant(330,360,78); },
      23() { for(let i=0;i<4;i++) { const x=20+i*94; box(x,316,70,8,'#b98f5a'); box(x+6,324,5,60,steel); box(x+58,324,5,60,steel); box(x+18,290,30,26,any(goods,i,7)); } },
    };
    if (!front) {
      shade(0,0,384,384,'#736453',type===5?'#e1e9e5':'#d9b990');
      box(0,285,384,99,'#594438');
      if (type===9) {
        // Dining nook, tiled splashback, timber cupboards and pendant pair.
        for(let i=0;i<6;i++) {
          const x=12+i*60;
          box(x,28,58,98,i%2?'#516866':'#60726c');
          box(x+45,103,4,14,'#dbc5a0');
          box(x,207,58,90,'#745340');
        }
        for(let j=0;j<4;j++) for(let i=0;i<18;i++)
          box(12+i*20,129+j*18,19,17,(i+j)%3?'#ece3cd':'#adbdb5');
        box(8,199,368,10,linen); plant(300,198,45); lamp(106,91); lamp(236,91);
      } else if (home) {
        box(56,85,113,119,ink); box(61,90,103,109,linen);
        box(72,101,81,87,type===8?'#95664d':'#628584');
        oval(114,134,25,26,'#d7ad78');
        shelf(242,71,109,254,5); plant(34,315,65); lamp(194,64);
      } else if (type===6) {
        box(43,75,298,214,'#8e8170');
        for(let i=0;i<13;i++) box(45+i*23,78,20,210,i%3?'#b9ab96':'#aa9c88');
        box(224,226,73,55,ink); box(254,278,10,16,ink);
        plant(65,305,88);
      } else if (type===7) {
        for(let i=0;i<4;i++) {
          const y=120+i*56;
          box(30,y,324,6,wood);
          shade(30,y+6,324,13,'#301e1699','#301e1600');
          for(let j=0;j<4;j++) shoe(43+j*81,y,1.08,[ink,linen,'#874935','#705742'][(j+i)%4]);
        }
      } else if (type===3) {
        box(15,107,354,5,ink);
        for (let i=0;i<12;i++) {
          const x=17+i*29;
          box(x+10,107,2,21,ink);
          box(x,126,25,97+random(i,12)*60,['#5e7279','#996146',linen,'#424648'][i%4]);
        }
      } else if (BACK[type]) {
        BACK[type]();
      } else {
        shelf(22,81,149,225,4); shelf(202,81,155,225,4);
        box(0,290,384,94,type===5?'#95b8b6':wood);
        box(0,286,384,9,ink);
      }
      shade(0,0,384,105,'#100e0cd9','#160d0600');
      shade(0,315,384,69,'#17131200','#110c08aa');
    } else if (type===9) {
      box(45,268,298,15,wood);
      for(const x of [57,312]) box(x,283,11,101,ink);
      oval(184,258,35,12,'#b67349'); plant(276,269,51);
      for(const x of [83,213]) {
        box(x,300,65,16,ink);
        for(const dx of [0,57]) box(x+dx,313,8,71,ink);
      }
    } else if (home) {
      box(43,261,218,101,type===8?'#966b49':'#556e65');
      box(54,307,196,29,'#c09d77'); box(69,271,47,38,linen);
      box(281,221,5,150,ink); box(253,201,60,48,'#ffe9b0'); plant(340,383,80);
    } else {
      if (type!==11 && type!==18 && type!==22) { lamp(85,62); lamp(283,62); }
      if (type===0) {
        for (const x of [68,243]) {
          box(x,240,97,9,wood); box(x+44,249,8,135,ink);
          box(x-25,215,7,169,ink); box(x-25,286,65,6,ink); box(x+34,286,6,98,ink);
          box(x+33,227,17,13,linen);
        }
        plant(340,382,78);
      } else if (type===6) {
        box(76,282,308,102,'#796354'); box(69,277,315,8,'#ccbda5');
        plant(330,275,68);
      } else if (type===7) {
        for(let j=0;j<3;j++) {
          const x=27+j*117, y=j===1?242:301;
          box(x,y,98,384-y,'#b3a68e');
          shade(x,y,98,92,'#79695711','#4b3b32aa');
          shoe(x+11,y,1.48,[ink,'#864b39',linen][j]);
        }
      } else if (type===3) {
        for (const x of [100,251]) {
          box(x-3,175,6,209,ink); oval(x,144,14,24,linen);
          box(x-31,168,62,107,x===100?'#ad7957':'#627f88');
          box(x-40,171,80,40,x===100?'#ad7957':'#627f88');
        }
      } else if (FRONT[type]) {
        FRONT[type]();
      } else if (type===4) {
        for(let j=0;j<3;j++) for(let i=0;i<5;i++) {
          const x=i*74+5,y=209+j*57;
          box(x,y,70,55,wood);
          for(let a=0;a<26;a++) oval(x+7+random(a,i)*54,y+random(j,a)*38,7,7,
            ['#799742','#d28532','#ab4323','#caba54'][(i+j)%4]);
          box(x,y+43,70,8,'#b17f53');
        }
      } else {
        shelf(7,205,209,173,3); box(216,246,165,138,type===5?'#a4b8af':wood);
        box(213,240,174,9,ink); box(246,212,51,28,'#302f2e'); plant(347,241,52);
      }
    }
    g.restore();
  }
  rooms = new THREE.CanvasTexture(c);
  rooms.colorSpace = THREE.SRGBColorSpace;
  return rooms;
}

// Coordinates run left-to-right, up and into the wall. The first intersection
// with either side, the ceiling, the floor or the rear selects the visible face.
export const interiorGLSL = `
uniform sampler2D uRooms;
vec4 roomArt(float index, vec2 st, float lod) {
  vec2 tile = vec2(mod(index,8.), 5.-floor(index*.125));
  return textureLod(uRooms,(tile+clamp(st,.015,.985))/vec2(8.,6.),lod);
}
${homeLightGLSL}
vec3 interior(vec2 st, vec3 ray, vec3 normalW, float type, float seed, float night) {
  float dist=length(ray);
  float face=max(.01,-dot(ray,normalW));
  vec3 T=vec3(normalW.z,0.,-normalW.x);
  bool shop=type<7.5 || type>9.5;
  vec4 home=household(seed);
  if(!shop) type=8.+step(.5,home.w);
  vec2 dir=vec2(dot(ray,T),ray.y)/face;
  dir*=shop ? vec2(1.1,1.58) : vec2(.93,1.04);
  if(!shop && home.z<.5){ st.x=1.-st.x; dir.x=-dir.x; }
  vec2 gap=mix(st,1.-st,step(vec2(0.),dir));
  vec2 hit=gap/max(abs(dir),vec2(.0001));
  float depth=min(1.,min(hit.x,hit.y));
  vec2 p=st+dir*depth;
  float lod=clamp(log2(max(1.,dist*.19)),0.,4.);
  vec3 room;
  if(depth>=1.) {
    room=roomArt(type,p,lod).rgb;
  } else if(hit.x<hit.y) {
    vec2 side=vec2(depth,p.y);
    room=roomArt(type,side,lod).rgb*.56;
    if(!shop) room=mix(room,vec3(.39,.30,.21),.55);
    room*=.67+.33*sin(depth*3.14159);
  } else if(dir.y>0.) {
    room=vec3(.41,.36,.29)*(.62+.38*depth);
    vec2 light=fract(vec2(p.x*3.,depth*2.))-.5;
    room+=vec3(1.45,1.13,.77)*(1.-smoothstep(.046,.077,length(light)));
  } else {
    vec2 tile=abs(fract(vec2(p.x*8.,depth*10.))-.5);
    room=vec3(.19,.132,.093)*(.5+.5*depth)*(.77+.23*smoothstep(.0,.04,.5-max(tile.x,tile.y)));
  }
  float layer=mix(.19,.34,seed);
  if(depth>layer && dist<33.) {
    vec4 front=roomArt(type+24.,st+dir*layer,lod);
    room=mix(room,front.rgb,front.a*(1.-smoothstep(20.,33.,dist)));
  }
  if(!shop) {
    float edge=min(st.x,1.-st.x);
    float width=.025+.32*home.y;
    float fabric=1.-smoothstep(width,width+.02,edge);
    if(home.z>.73) fabric=step(.24+.74*home.w,st.y);
    room=mix(room,vec3(.41,.35,.27)*(.72+.24*sin(st.x*154.)),fabric*.77);
  }
  float lit=step(seed,shop?.81:.43);
  vec3 warm=mix(vec3(1.,.62,.34),vec3(.88,.96,1.),step(.33,seed)*.66);
  vec3 level=mix(vec3(shop?.36:.24),warm*lit*(shop?1.5:1.04)+.018,night);
  if(!shop){
    vec2 lamp=vec2(.17+.66*home.z,home.y>.87?.4:.76);
    vec2 delta=st-lamp;
    float spill=.42+1.52/(1.+12.*dot(delta,delta));
    level=mix(vec3(.24),homeLight(seed)*spill,night);
  }
  float facing=clamp(face/max(.01,dist),0.,1.);
  return room*level*(1.-pow(1.-facing,4.))*(.8+.35*seed);
}
`;

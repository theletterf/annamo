// Layouts follow the two photo atlases. Positions are metres from the
// entrance, in [right, up, inward] order, before a pane's seed mirrors it.
const flat = rgb => [rgb, 0];
const wood = rgb => [rgb, 1];
const tile = rgb => [rgb, 2];
const lamp = rgb => [rgb, 3];
const metal = rgb => [rgb, 4];
const brick = rgb => [rgb, 5];
const print = rgb => [rgb, 6];
const door = rgb => [rgb, 7];
const stock = rgb => [rgb, 8];
const oak = wood(0xa67249), walnut = wood(0x56372b), pine = wood(0xc39666);
const cream = flat(0xefe3cb), white = flat(0xe9e8e2), black = metal(0x222326);
const chrome = metal(0x8c9398), brass = metal(0xa27b37), red = flat(0x9d3932);
const green = flat(0x50684a), leaf = flat(0x4c7739), blue = flat(0x446579);
const goods = [red, flat(0xddab48), green, blue, flat(0xaa774e), cream, flat(0x9c5e74)];
const produce = [flat(0xe58230), flat(0xc6422f), leaf, flat(0xdacb49), flat(0x694056)];
const flowers = [flat(0xd79bb5), flat(0xd55c86), flat(0xeed6aa), flat(0x989bc1)];

function room(width, height, depth, wall, floor, furnish) {
  const x = width / 2, z = depth, objects = [], lights = [];
  const box = (cx,y,cz,w,h,d,paint) =>
    objects.push([[cx-w/2,y,cz-d/2],[cx+w/2,y+h,cz+d/2],paint,false]);
  const oval = (cx,y,cz,w,h,d,paint) =>
    objects.push([[cx-w/2,y-h/2,cz-d/2],[cx+w/2,y+h/2,cz+d/2],paint,true]);
  const plant = (cx,cz,base=0) => {
    oval(cx,base+.14,cz,.30,.28,.30,pine);
    box(cx,base+.24,cz,.042,.32,.045,oak);
    for (const [dx,dy,dz] of [[-.11,.47,0],[.12,.53,.04],[0,.65,0],[.02,.52,-.14]])
      oval(cx+dx,base+dy,cz+dz,.26,.23,.26,leaf);
  };
  const pendant = (cx,cz,bulb=lamp(0xffdb9c)) => {
    box(cx,height-.6,cz,.022,.6,.022,black);
    oval(cx,height-.67,cz,.33,.23,.33,bulb);
    lights.push([cx,height-.69,cz,bulb[0]===0xdbeaff || bulb[0]===0xe5eaff?2:1]);
  };
  const picture = (cx,y,cz,w,h,paint,side=0) => {
    box(cx,y,cz,side?.06:w,h,side?w:.06,walnut);
    box(cx+(side ? -.039*side : 0),y+.042,cz-(side ? 0 : .038),side?.027:w-.082,h-.084,side?w-.082:.027,paint[1]===0?print(paint[0]):paint);
  };
  const sideArt = (side, colors=goods) => {
    for (const [i,cz] of [1.35,2.38,3.38].entries()) picture(side*(x-.03),1.38,cz,.62,.56,colors[i],side);
  };
  const rear = (cx=0,paint=oak,glazed=false) => {
    box(cx,0,z-.045,.98,2.2,.085,paint);
    box(cx,.10,z-.093,.75,1.98,.024,glazed?door(0x9eb7bc):door(0x59463a));
    box(cx,0,z-.108,.055,2.18,.025,paint);
    box(cx,1.04,z-.108,.93,.055,.025,paint);
    oval(cx+.31,1.04,z-.14,.063,.071,.06,brass);
  };
  const table = (cx,cz,w,d,top=oak,y=.73) => {
    box(cx,y,cz,w,.074,d,top);
    for (const xx of [-1,1]) for (const zz of [-1,1])
      box(cx+xx*(w/2-.078),0,cz+zz*(d/2-.078),.050,y,.05,walnut);
  };
  const chair = (cx,cz,color=walnut,look=1) => {
    box(cx,.43,cz,.41,.075,.41,color);
    for (const xx of [-.155,.155]) for (const zz of [-.155,.155])
      box(cx+xx,0,cz+zz,.039,look*zz>0?.83:.44,.039,walnut);
    box(cx,.65,cz+look*.173,.40,.19,.075,color);
  };
  const stool = (cx,cz,color=oak,y=.68) => {
    oval(cx,y,cz,.35,.09,.35,color);
    for (const xx of [-.103,.103]) for (const zz of [-.103,.103])
      box(cx+xx,0,cz+zz,.031,y,.031,black);
    box(cx,.23,cz-.105,.24,.028,.03,chrome);
  };
  const counter = (cx,cz,w,d,base=oak,top=pine,y=.93) => {
    box(cx,0,cz,w,y,d,base);
    box(cx,y,cz,w+.095,.052,d+.11,top);
    box(cx,.05,cz-d/2-.012,w*.90,.075,.04,walnut);
  };
  const shelving = (side,cz=2.65,d=3.55,palette=goods,kind='boxes',paint=oak) => {
    const cx=side*(x-.24), rows=kind==='books'?5:4;
    box(side*(x-.04),.12,cz,.08,2.28,d,paint);
    for (const zz of [cz-d/2,cz+d/2]) box(cx,.10,zz,.42,2.24,.05,paint);
    for (let row=0; row<rows; row++) {
      const y=.32+row*.43;
      box(cx,y,cz,.43,.045,d,paint);
      for (let slot=0; slot<Math.floor(d/.41); slot++) {
        const zz=cz-d/2+.24+slot*.41;
        const color=palette[(row*3+slot)%palette.length];
        if (kind==='bread') {
          oval(cx,y+.14,zz,.29,.19,.34,color);
        } else if (kind==='bottles') {
          box(cx,y+.047,zz,.105,.23,.12,stock(color[0]));
          box(cx,y+.118,zz-side*.061,.107,.079,.014,cream);
          box(cx,y+.27,zz,.043,.07,.043,color);
        } else if (kind==='shoes') {
          oval(cx,y+.112,zz,.28,.094,.18,color);
          box(cx+side*.047,y+.12,zz,.11,.08,.137,color);
        } else if (kind==='books') {
          for (let book=0; book<3; book++) box(cx,y+.045,zz+.081*book,.19,.23+.03*((book+row)%3),.065,stock(palette[(row+slot+book)%palette.length][0]));
        } else {
          box(cx,y+.045,zz,.255,.17+.039*((slot+row)%4),.27,stock(color[0]));
          box(cx-side*.131,y+.093,zz,.017,.065,.19,cream);
        }
      }
    }
  };
  const sofa = (cx,cz,w,d,paint=cream) => {
    box(cx,.13,cz,w,.26,d,paint);
    box(cx,.37,cz+d*.38,w,.48,.18,paint);
    for (const dx of [-1,1]) {
      box(cx+dx*(w*.5-.096),.34,cz,.19,.24,d,paint);
      box(cx+dx*w*.23,.39,cz-.065,w*.44,.114,d*.73,paint);
      oval(cx+dx*w*.30,.63,cz+.21,.29,.29,.16,dx<0?cream:goods[2]);
    }
  };
  const screen = (cx,y,cz,w=.60) => {
    box(cx,y,cz,.044,.13,.06,black);
    box(cx,y+.11,cz,w,w*.60,.066,black);
    box(cx,y+.137,cz-.038,w-.061,w*.60-.052,.012,flat(0x303d43));
  };
  const desk = (cx,cz,w=1.04,paint=white) => {
    table(cx,cz,w,.64,paint);
    screen(cx+.09,.81,cz+.10);
    box(cx,.81,cz-.14,.34,.024,.10,black);
    chair(cx,cz-.66,blue,-1);
  };
  const rug = (cx,cz,w,d,paint=red) => {
    box(cx,.006,cz,w,.017,d,paint);
    box(cx,.023,cz,w-.14,.009,d-.14,cream);
    box(cx,.032,cz,w-.24,.007,d-.24,paint);
  };
  const bed = (cx,cz,w,paint=blue,y=.30) => {
    box(cx,y-.14,cz,w,.16,1.98,pine);
    box(cx,y+.02,cz,w,.202,1.98,cream);
    box(cx,y+.222,cz-.23,w+.035,.07,1.52,paint);
    for (const dx of [-.23,.23]) oval(cx+dx*w,y+.28,cz+.61,w*.42,.16,.42,white);
    box(cx,y-.14,cz+1.02,w+.07,.66,.08,oak);
  };
  furnish({x,z,box,oval,plant,pendant,picture,sideArt,rear,table,chair,stool,counter,shelving,sofa,screen,desk,rug,bed});
  // Deep, continuous trim catches light where the walls and floor meet.
  for (const side of [-1,1]) {
    box(side*(x-.033),.0,z*.5,.067,.095,z,wall[1]===5?walnut:wood(wall[0]));
    box(side*(x-.035),height-.084,z*.5,.071,.084,z,cream);
    box(side*(x-.048),height-.121,z*.5,.049,.048,z,cream);
  }
  box(0,.0,z-.032,width,.095,.064,wall[1]===5?walnut:wood(wall[0]));
  box(0,height-.09,z-.031,width,.09,.062,cream);
  return { size:[x,height,depth], wall,floor,objects,lights };
}

function dining(r, { gingham=false, oven=false, modern=false } = {}) {
  const {x,z,box,oval,table,chair,pendant,sideArt,rear,plant}=r;
  if (oven) {
    box(0,0,z-.52,1.65,1.06,1.01,brick(0x997252));
    oval(0,1.07,z-.53,1.57,1.09,.98,brick(0xa37e60));
    oval(0,1.12,z-1.024,.77,.41,.075,walnut);
    oval(0,.99,z-1.066,.40,.10,.045,lamp(0xe46b29));
  } else rear(0,walnut,true);
  for (const side of [-1,1]) for (const cz of [1.20,2.9,4.59]) {
    const cx=side*(x-.61);
    table(cx,cz,.81,.82,gingham?tile(0xe8a194):modern?pine:cream);
    chair(cx,cz-.63,gingham?red:walnut,-1);
    chair(cx,cz+.63,gingham?red:walnut,1);
    oval(cx-.16,.816,cz,.22,.027,.22,white);
    oval(cx+.14,.816,cz,.22,.027,.22,white);
    oval(cx,.88,cz+.10,.12,.17,.12,green);
  }
  sideArt(-1); sideArt(1);
  if (modern) plant(-x+.27,z-.7);
  for (const cz of [1.15,2.95,4.74]) pendant(0,cz);
}
function cafe({x,z,box,oval,table,stool,counter,rear,pendant,plant}, industrial=false) {
  const cx=industrial?-x+.56:x-.56;
  counter(cx,2.35,.93,2.72,industrial?chrome:oak,cream);
  box(cx,.99,2.34,.73,.40,.63,black);
  box(cx,1.05,2,.56,.14,.08,chrome);
  for (const dx of [-.16,.16]) oval(cx+dx,1.01,1.82,.106,.12,.106,white);
  for (const cz of [1.24,2.40,3.56]) {
    table(-cx,cz,.55,.55,pine);
    stool(-cx*.62,cz,oak,.53);
    pendant(cx,cz);
  }
  if (industrial) {
    oval(cx,1.46,3.27,.34,.27,.34,chrome);
    box(cx,1.00,3.27,.32,.40,.31,black);
  }
  rear(0,oak,true); plant(-cx,z-.58);
}
function bakery({x,z,box,oval,counter,shelving,rear,pendant}, cakes=false, alternate=false, deli=false, butcher=false) {
  const side=alternate?-1:1, cx=side*(x-.56);
  counter(cx,2.57,.96,3.40,cakes?flat(alternate?0xc38686:0xd9c8b3):oak,cream,.86);
  for (const cz of [1.00,2.04,3.08,4.12])
    box(cx-side*.43,.89,cz,.035,.32,.035,chrome);
  box(cx,.99,2.56,.91,.032,3.38,chrome);
  box(cx-side*.42,1.22,2.56,.039,.028,3.43,chrome);
  for (let i=0;i<11;i++) {
    const cz=1.10+i*.29, color=butcher?[red,flat(0xc8838b)][i%2]:deli?produce[i%5]:cakes?flowers[i%4]:pine;
    oval(cx-side*.22,1.06,cz,.24,cakes?.14:.12,.22,color);
    oval(cx+side*.17,1.06,cz+.05,.22,.11,.21,cakes?cream:color);
  }
  if (butcher) for (const cz of [1.42,2.24,3.06,3.88]) oval(side*(x-.16),1.73,cz,.15,.41,.18,red);
  else shelving(-side,2.73,3.47,cakes?[cream,pine,white]:[pine,oak,cream],cakes?'boxes':'bread',pine);
  for (const cz of [1.3,2.72,4.14]) pendant(cx,cz);
  rear(alternate?.24:0,oak,true);
}
function market({x,box,oval,rear,pendant,plant}, floral=false, swapped=false) {
  for (const side of [-1,1]) for (let i=0;i<4;i++) {
    const cx=side*(x-(swapped?.43:.50)), cz=.91+i*.95;
    box(cx,.12,cz,.78,.62,.86,oak);
    box(cx,.706,cz,.79,.07,.87,pine);
    for (let j=0;j<5;j++) {
      const dx=(j%2-.5)*.37, zz=cz-.25+.24*Math.floor(j/2);
      const color=(floral?flowers:produce)[(i+j+(side>0?2:0))%(floral?4:5)];
      if (floral) {
        box(cx+dx,.765,zz,.033,.32,.033,leaf);
        oval(cx+dx,1.083+(j%3)*.10,zz,.28,.27,.27,color);
      } else oval(cx+dx,.84+(i%2)*.08,zz,.27,.28,.275,color);
    }
  }
  if (floral) {plant(-x+.27,4.85);plant(x-.27,4.66);}
  for (const cz of [1.35,2.79,4.24]) pendant(0,cz);
  rear(swapped?.32:0,oak,true);
}
function aisle({x,z,box,oval,shelving,rear,table,pendant}, kind, alternate=false) {
  const cases = {
    wine: ['bottles',[green,walnut,red,black],walnut],
    books: ['books',goods,oak],
    grocery: ['boxes',produce,alternate?white:chrome],
    shoes: ['shoes',[walnut,black,cream,red],pine],
    pharmacy: ['boxes',[white,cream,flat(0x779fae),flat(0x91aa87)],white],
    gifts: ['boxes',[blue,pine,cream,red,green],oak],
    hardware: ['boxes',[blue,red,chrome,flat(0xd19a31)],chrome],
    records: ['books',[cream,red,blue,black],oak],
  };
  const [shape,palette,woodwork]=cases[kind];
  shelving(-1,alternate?2.45:2.65,3.55,palette,shape,woodwork);
  shelving(1,alternate?2.82:2.65,3.48,palette,shape,woodwork);
  if (kind==='wine') {
    oval(0,.40,2.1,.60,.82,.59,oak);
    oval(0,.44,2.1,.62,.056,.61,black);
    box(0,.80,2.1,.11,.32,.11,green);
  } else if (['books','shoes','gifts','records'].includes(kind)) {
    table(alternate?-.22:.14,2.04,.82,1.08,alternate?walnut:pine,.57);
    for (let i=0;i<5;i++) box(.20*(i%2)-.08,.646+(i%3)*.067,1.69+.17*i,.35,.065,.26,palette[i%palette.length]);
  } else if (kind==='pharmacy') {
    box(0,0,z-1.10,1.43,1.02,.52,white);
    box(0,1.88,z-.09,.57,.17,.08,green);
    box(0,1.68,z-.09,.17,.57,.08,green);
  }
  for (const cz of [1.32,2.79,4.27]) pendant(0,cz, kind==='pharmacy'?lamp(0xdbeaff):undefined);
  rear(kind==='pharmacy'?x-.63:0,woodwork,kind!=='pharmacy');
}
function fashion({x,box,oval,table,rear,rug,plant,pendant}, alternate=false) {
  for (const side of [-1,1]) {
    const cx=side*(x-.35), d=3.68;
    box(cx,1.78,2.63,.045,.045,d,brass);
    for (const cz of [.80,4.46]) box(cx,0,cz,.047,1.80,.047,brass);
    for (let i=0;i<12;i++) {
      const cz=1.02+i*.285, color=goods[(i+side+7)%7];
      box(cx,1.67,cz,.43,.045,.047,oak);
      box(cx,1.10-(i%3)*.154,cz,.39,.61+(i%3)*.154,.09,color);
    }
  }
  rug(0,2.04,1.30,1.54,alternate?cream:pine);
  table(0,2.02,.68,.85,alternate?oak:cream);
  oval(0,.90,2.07,.23,.22,.20,black);
  plant(0,3.76); rear(0,oak,true);
  for (const cz of [1.30,2.72,4.14]) pendant(0,cz);
}
function salon({x,z,box,oval,chair,pendant,picture,rear,plant}, alternate=false) {
  const side=alternate?-1:1, cx=side*(x-.38);
  for (const cz of [1.13,2.45,3.77]) {
    picture(side*(x-.04),1.16,cz,.78,1.10,metal(0x89a0a5),side);
    box(cx,.93,cz,.62,.075,.78,walnut);
    oval(cx-side*.56,.07,cz,.42,.13,.43,chrome);
    box(cx-side*.56,.13,cz,.058,.32,.065,chrome);
    chair(cx-side*.59,cz,alternate?red:oak);
    pendant(cx,cz);
  }
  rear(0,walnut,true); plant(-cx,z-.69);
}
function service({x,z,box,desk,chair,picture,sideArt,plant,counter,rear,pendant}, kind, alternate=false) {
  const cx=alternate?-x+.72:x-.72;
  if (kind==='clinic') {
    counter(cx,1.65,1.30,.65,alternate?pine:white,cream,1.05);
    for (const cz of [2.4,3.1,3.8]) chair(-cx,cz,alternate?blue:cream);
    picture(cx,1.32,z-.06,.82,.75,cream);
    rear(0,white,true); plant(-cx,1.38);
  } else {
    desk(cx,2.16,1.16,white);
    desk(-cx,3.56,1.14,kind==='travel'?pine:white);
    if (kind==='travel') {
      sideArt(-1,[blue,cream,green]); sideArt(1,[green,blue,pine]);
      picture(0,1.18,z-.065,1.80,1.02,blue);
    } else rear(0,white,true);
    plant(-cx,1.21);
  }
  for (const cz of [1.60,3.12,4.64]) pendant(0,cz,lamp(0xe5eaff));
}
function luxury({x,z,box,oval,counter,pendant,rear}, electronics=false, glasses=false) {
  for (const side of [-1,1]) {
    const cx=side*(x-.44);
    counter(cx,2.72,.76,3.66,electronics?white:walnut,electronics?cream:pine,.81);
    for (let i=0;i<8;i++) {
      const cz=1.14+i*.44;
      if (glasses) {
        for (const y of [1.18,1.52,1.86]) {
          box(side*(x-.22),y,cz,.35,.036,.40,pine);
          for (const dx of [-.055,.055]) oval(side*(x-.29),y+.064,cz+dx,.053,.064,.083,black);
        }
      } else if (electronics) {
        box(cx,1.19,cz,.12,.43,.22,chrome);
        box(cx-side*.065,1.23,cz,.021,.36,.176,black);
      } else {
        oval(cx,.93,cz,.16,.12,.14,pine);
        oval(cx,1.015,cz,.063,.029,.064,brass);
      }
    }
  }
  rear(0,walnut,true); pendant(0,1.36); pendant(0,3.84);
}
function laundry({x,z,box,oval,pendant,rear}) {
  for (const cz of [.90,1.67,2.44,3.21,3.98]) {
    box(-x+.32,0,cz,.64,1.14,.73,chrome);
    oval(-x+.67,.60,cz,.13,.55,.55,black);
    oval(-x+.74,.60,cz,.052,.39,.39,metal(0x435261));
    box(-x+.65,.96,cz,.04,.063,.45,black);
  }
  for (const cx of [-.47,.47]) for (const y of [0,1.03]) {
    box(cx,y,z-.43,.89,1,.69,cream);
    oval(cx,y+.52,z-.79,.56,.56,.09,black);
  }
  rear(x-.56,white); pendant(0,1.25,lamp(0xdbeaff)); pendant(0,3.52,lamp(0xdbeaff));
}
function workshop({x,z,box,oval,table,picture,pendant,rear}, bikes=false) {
  const steel=chrome;
  table(-x+.40,2.85,.70,2.73,oak,.88);
  picture(-x+.057,1.09,2.80,2.19,.99,blue,-1);
  for (const [i,cz] of [1.14,1.44,1.71,2.04,2.36,2.67,3.0,3.26].entries())
    box(-x+.10,1.28+(i%3)*.16,cz,.08,.28,.05,steel);
  if (bikes) {
    for (const [i,cz] of [1.40,2.82,4.24].entries()) {
      const cx=x-.42, h=i%2*.69;
      for (const zz of [cz-.40,cz+.40]) {
        oval(cx,.38+h,zz,.085,.67,.67,black);
        oval(cx-.043,.38+h,zz,.026,.53,.53,steel);
        oval(cx-.057,.38+h,zz,.036,.445,.445,black);
      }
      box(cx,.43+h,cz,.071,.061,.78,red);
      box(cx,.72+h,cz+.24,.06,.055,.27,black);
    }
  } else {
    for (const side of [-1,1]) box(side*1.08,0,3.60,.14,2.40,.17,blue);
    box(0,1.03,3.57,1.69,.55,1.92,metal(0x6a7075));
    oval(0,1.60,3.71,1.52,.68,1.34,metal(0x757b80));
    box(0,1.31,2.60,.93,.12,.058,black);
    for (const cx of [-.64,.64]) {
      box(cx,1.38,2.59,.31,.12,.073,red);
      for (const cz of [2.97,4.20]) oval(cx,1.02,cz,.36,.48,.56,black);
    }
  }
  rear(0,chrome); pendant(0,1.38); pendant(0,3.76);
}
function gym({x,box,oval,picture,pendant,rear}) {
  picture(-x+.04,.95,2.74,2.72,1.08,metal(0x789097),-1);
  for (const cz of [1.20,2.71,4.22]) {
    const cx=x-.68;
    box(cx,.08,cz,.63,.11,1.26,black);
    box(cx,.19,cz+.45,.043,.89,.054,chrome);
    box(cx,.96,cz+.46,.41,.13,.17,black);
    box(-cx,.49,cz,.43,.10,.95,black);
    box(-cx,.02,cz,.071,.48,.062,chrome);
    for (const xx of [-.40,.40]) oval(-cx+xx,.69,cz,.12,.25,.25,black);
    box(-cx,.67,cz,.79,.055,.055,chrome);
    pendant(0,cz,lamp(0xdbeaff));
  }
  rear(0,chrome);
}
function furniture({x,z,sofa,rug,chair,plant,table,pendant,rear}, club=false) {
  rug(0,2.29,1.67,2.29,club?red:cream);
  sofa(club?-.69:.65,2.82,1.90,.84,club?flat(0x8e5142):cream);
  chair(club?.94:-.98,2.05,club?green:oak);
  table(0,1.94,.83,.62,club?walnut:pine,.42);
  table(-x+.32,3.47,.46,.39,oak,.49);
  plant(x-.34,3.38); pendant(0,2.97); rear(0,oak,true);
}
function secondBar({x,box,oval,shelving,counter,table,stool,pendant,sideArt,rear}) {
  shelving(-1,2.90,4.60,[walnut,green,red,black],'bottles',walnut);
  counter(-x+.57,2.74,.94,4.42,tile(0x365746),pine);
  for (const cz of [1.02,1.94,2.86,3.78]) {
    stool(-x+1.23,cz,pine);
    oval(-x+.62,1.12,cz,.080,.30,.080,brass);
    oval(-x+.56,1.24,cz,.16,.06,.07,brass);
  }
  for (const cz of [1.14,2.66,4.18]) {table(x-.47,cz,.58,.64,walnut);pendant(-.34,cz);}
  sideArt(1,[cream,green,red]); rear(.49,walnut,true);
}
function tobacco({x,z,box,counter,shelving,rear,pendant}) {
  counter(0,1.74,2*x-.39,.66,walnut,pine,.86);
  for (let i=0;i<9;i++) box((i-4)*.26,.94,1.77,.19,.075,.24,goods[i%7]);
  box(0,1.20,1.42,2*x-.40,.032,.033,chrome);
  shelving(-1,2.98,2.75,goods,'boxes',walnut);
  shelving(1,3.18,2.75,goods,'boxes',walnut);
  pendant(.26,2.11); rear(.23,walnut);
}

const shop = (width, depth, wall, floor, recipe, height=2.90) => room(width,height,depth,wall,floor,recipe);
const plaster = flat(0xc5ac91), shopWhite = flat(0xd6d2c4);
const patterned = tile(0xb9a791), clay = tile(0x996c49), concrete = tile(0x8e8980);
const shops = [
  shop(3.9,6.1,brick(0xa78868),patterned,dining),
  shop(2.64,6.2,plaster,clay,()=>{},2.65), // The original bar uses its measured geometry and texture crops.
  shop(3.05,5.75,cream,concrete,cafe),
  shop(3.65,6.0,brick(0xa78565),clay,r=>dining(r,{gingham:true,oven:true})),
  shop(2.95,5.5,plaster,clay,bakery),
  shop(3.2,5.45,cream,patterned,r=>bakery(r,true)),
  shop(2.78,5.5,brick(0x9e8a70),clay,r=>aisle(r,'wine')),
  shop(2.86,5.62,shopWhite,concrete,r=>bakery(r,false,false,true)),
  shop(2.78,5.68,green,clay,market),
  shop(3.04,5.8,plaster,patterned,r=>market(r,true)),
  shop(2.93,5.58,wood(0x946142),clay,r=>aisle(r,'books')),
  shop(2.57,5.43,shopWhite,tile(0xc6beb0),r=>aisle(r,'grocery')),
  shop(3.28,5.55,cream,patterned,fashion),
  shop(2.86,5.50,cream,patterned,r=>aisle(r,'shoes')),
  shop(2.80,5.61,wood(0x77543b),patterned,salon),
  shop(3.28,5.75,plaster,wood(0xb39772),furniture),
  shop(2.98,5.57,flat(0x91a57c),tile(0xb9c0ad),r=>aisle(r,'pharmacy')),
  shop(3.26,5.27,shopWhite,patterned,r=>service(r,'office')),
  shop(3.28,5.40,shopWhite,pine,r=>service(r,'travel')),
  shop(3.03,5.35,shopWhite,concrete,r=>service(r,'clinic')),
  shop(2.94,5.28,wood(0x665342),patterned,luxury),
  shop(2.85,5.47,plaster,clay,r=>aisle(r,'gifts')),
  shop(2.89,5.13,flat(0x819199),concrete,laundry),
  shop(2.77,5.34,flat(0xb39791),patterned,r=>bakery(r,false,false,false,true)),
  shop(3.72,5.70,shopWhite,concrete,workshop,3.2),
  shop(3.07,5.02,wood(0x916241),patterned,tobacco),
  shop(3.60,5.56,flat(0x4a4b49),concrete,gym),
  shop(3.23,5.60,shopWhite,concrete,r=>luxury(r,true)),
  shop(3.35,5.49,flat(0x82919b),concrete,r=>workshop(r,true)),
  shop(2.77,5.40,plaster,pine,r=>aisle(r,'records')),
  shop(2.80,5.68,shopWhite,concrete,r=>aisle(r,'hardware')),
  shop(3.24,5.56,cream,patterned,r=>luxury(r,false,true)),
  shop(3.72,6.12,flat(0xb97f6a),clay,r=>dining(r,{modern:true}),3.05),
  shop(3.19,5.97,tile(0x47715a),patterned,secondBar,3.08),
  shop(3.14,5.48,flat(0x9baeb0),concrete,r=>cafe(r,true)),
  shop(3.88,6.24,brick(0x9e826c),patterned,r=>dining(r,{gingham:true,oven:true,modern:true}),3.15),
  shop(3.02,5.77,cream,patterned,r=>bakery(r,false,true)),
  shop(3.14,5.64,flat(0xd4a39e),patterned,r=>bakery(r,true,true)),
  shop(2.91,5.68,flat(0x939272),patterned,r=>market(r,false,true)),
  shop(3.30,5.82,cream,clay,r=>market(r,true,true)),
  shop(3.24,5.68,wood(0xa27961),patterned,r=>aisle(r,'books',true)),
  shop(2.81,5.61,shopWhite,tile(0xc5bab1),r=>aisle(r,'grocery',true)),
  shop(3.55,5.68,shopWhite,patterned,r=>fashion(r,true)),
  shop(3.15,5.72,cream,patterned,r=>salon(r,true)),
  shop(3.02,5.61,flat(0xacc49c),tile(0xc5c9b9),r=>aisle(r,'pharmacy',true)),
  shop(3.40,5.75,shopWhite,pine,r=>service(r,'travel',true)),
  shop(3.33,5.84,brick(0xb5977b),patterned,r=>furniture(r,true)),
  shop(3.23,5.52,cream,concrete,r=>service(r,'clinic',true)),
];
function living({x,z,box,oval,sofa,rug,table,screen,chair,plant,picture,pendant,rear,shelving}, palette, arrangement) {
  const [seat,wallArt,textile]=palette, side=arrangement%2?-1:1;
  rear(-side*(x-.63),oak,arrangement>=8);
  rug(0,2.25,1.77,2.49,textile);
  sofa(.55*side,arrangement===2?3.14:2.79,1.85,.78,seat);
  table(.02,1.91,.89,.54,arrangement%3===0?walnut:pine,.39);
  oval(.12,.49,1.84,.22,.07,.17,cream);
  if ([2,5,11,14].includes(arrangement)) {
    box(side*.48,.30,z-.46,1.39,.33,.41,pine);
    screen(side*.50,.64,z-.47,1.19);
  } else picture(side*.54,1.34,z-.071,1.13,.66,wallArt);
  if ([3,4,7,12,13,15,22].includes(arrangement)) {
    shelving(side,3.55,1.85,[cream,blue,pine,red,green],'books',arrangement===3?white:walnut);
  } else picture(-side*(x-.035),1.31,2.84,.83,.65,textile,-side);
  chair(-side*(x-.36),2.28,seat);
  table(-side*(x-.32),3.12,.42,.42,oak,.53);
  box(-side*(x-.29),.60,3.11,.047,.45,.057,brass);
  oval(-side*(x-.29),1.08,3.11,.31,.20,.31,lamp(0xffddb5));
  if (arrangement>=12) plant(side*(x-.38),1.22);
  pendant(.04,3.02,lamp(0xffe6bc));
}
function diningHome({x,z,chair,table,box,oval,pendant,picture,rear,plant,shelving}, style) {
  const color=style===18?walnut:pine, cz=style===1?2.16:2.63;
  rear(0,oak,true);
  table(.03,cz,1.01,1.96,color,.74);
  for (const czOffset of [-.67,.67]) for (const side of [-1,1])
    chair(side*.77,cz+czOffset,style===18?walnut:side<0?blue:flat(0xc0ad57),1);
  chair(.04,cz+1.23,color,1);
  oval(.04,.89,cz,.22,.22,.22,green);
  oval(.02,1.02,cz,.25,.16,.22,cream);
  pendant(0,cz-.40); pendant(0,cz+.46);
  if (style===18) shelving(-1,3.2,2.45,[walnut,pine,cream,red],'boxes',walnut);
  else picture(-x+.04,1.21,2.55,1.15,.85,blue,-1);
  plant(x-.34,3.74);
}
function hall({x,z,box,plant,pendant,picture,rug,rear}, style) {
  rear(style===10?-.44:.28,walnut,false);
  box(-x+.35,0,2.29,.49,2.14,.91,style===10?white:oak);
  box(-x+.59,1.19,2.21,.06,.056,.073,brass);
  picture(x-.039,1.25,2.58,.81,.76,cream,1);
  rug(.03,2.34,.81,2.59,style===10?red:blue);
  plant(x-.31,3.34); pendant(0,2.17);
}
function kitchen({x,z,box,oval,counter,table,chair,plant,pendant,rear}, style) {
  const finish=style===16?blue:style===17?green:pine;
  rear(0,style===27?oak:white,true);
  counter(-x+.41,2.38,.73,3.71,finish,cream);
  box(-x+.29,1.62,2.65,.53,.78,2.84,finish);
  box(-x+.77,1.81,2.66,.038,.058,1.69,brass);
  box(-x+.41,.99,1.91,.45,.024,.33,chrome);
  box(-x+.47,1.00,2.06,.048,.29,.047,chrome);
  box(-x+.42,1.26,1.98,.14,.056,.053,chrome);
  if (style===16) {
    counter(x-.40,2.44,.67,3.55,finish,cream);
    box(x-.39,1.00,2.63,.40,.027,.58,black);
    box(x-.34,1.76,2.61,.62,.15,.68,chrome);
  } else if (style===17) {
    box(x-.40,0,z-1.10,.77,1.95,.69,white);
    table(.08,2.41,.84,.99,pine); chair(.08,1.69,green,-1);
  } else {
    counter(.32,1.99,1.11,1.65,cream,cream,.86);
    chair(1.09,2.64,pine);
  }
  for (const cz of [1.50,2.84,4.0]) pendant(style===27?.27:0,cz);
  oval(-x+.43,1.06,3.53,.32,.17,.26,goods[1]); plant(x-.26,4.04);
}
function bedroom({x,z,box,oval,bed,desk,plant,pendant,table,rear,rug,shelving,picture}, style) {
  rear(.33,oak,true);
  rug(.18,1.89,1.33,2.20,style===21?cream:red);
  const cx=-x+(style===20?1.02:.67);
  bed(cx,2.15,style===20?1.65:1.04,style===19?tile(0x9c7d8f):blue);
  if (style===21) {
    bed(cx,2.15,1.04,goods[1],1.38);
    for (const dx of [-.49,.49]) {
      box(cx+dx,.01,1.11,.063,2.01,.07,goods[1]);
      box(cx+dx,.01,3.19,.063,2.01,.07,goods[1]);
    }
    for (const y of [.34,.65,.96,1.27]) box(cx+.42,y,1.11,.41,.05,.06,goods[1]);
  }
  if (style===19) desk(x-.60,2.89,1.03,pine);
  else {
    table(x-.46,2.34,.56,.45,pine,.54);
    oval(x-.46,.80,2.35,.27,.25,.27,lamp(0xffe1ad));
  }
  if (style===21) shelving(1,3.33,2.20,goods,'boxes',pine);
  else picture(x-.045,1.27,3.32,.93,.62,cream,1);
  pendant(0,2.84); plant(x-.29,z-.90);
}
function studio({x,z,box,oval,table,stool,shelving,plant,pendant,rear,picture,rug,desk}, style) {
  rear(0,oak,true);
  rug(0,2.37,1.34,2.57,style===24?red:blue);
  if (style===24) {
    table(-x+.62,2.15,1.17,.54,black,.79);
    box(-x+.62,.865,2.26,1.20,.32,.34,black);
    for (let i=0;i<20;i++) box(-x+.13+i*.050,.87,1.985,.044,.031,.18,white);
    stool(-x+.62,1.49,black,.48);
    oval(.84,1.10,3.12,.33,.57,.17,oak);
    box(.84,1.30,3.12,.069,.57,.056,walnut);
    shelving(1,3.55,2.47,goods,'books',walnut);
  } else if (style===25) {
    for (const cz of [1.86,3.28]) {
      box(-.63,0,cz,.07,1.94,.09,oak);
      box(-.95,0,cz,.067,1.35,.094,oak);
      picture(-.76,.86,cz-.07,.82,.79,blue);
      for (let i=0;i<5;i++) box(-1.06+i*.133,.95+(i%3)*.153,cz-.128,.12,.17,.022,goods[i]);
      table(.82,cz,.84,.52,pine,.79);
    }
    shelving(1,3.76,2.11,[cream,pine,blue],'boxes',oak);
  } else {
    desk(.65,2.45,1.38,oak); desk(.55,3.72,1.20,pine);
    box(-x+.36,0,2.83,.64,1.28,1.10,green);
    for (const y of [.30,.64,.98]) box(-x+.69,y,2.81,.043,.045,.58,chrome);
    shelving(1,3.85,1.73,goods,'books',pine);
  }
  plant(x-.32,z-.68); pendant(.05,3.05);
}
function office({x,z,box,desk,chair,table,screen,rear,picture,pendant,plant}, style) {
  rear(style===29?0:x-.62,white,style===29);
  if (style<=30) {
    for (const cz of [1.37,2.70,4.03]) {
      desk(-x+.66,cz,1.15,white);
      if (style===28 || style===30 && cz>2.) desk(x-.65,cz+.25,1.12,white);
    }
  } else if (style===31 || style===32 || style===35) {
    table(0,2.64,1.42,2.31,style===32?oak:white,.73);
    for (const side of [-1,1]) for (const cz of [1.79,2.55,3.31]) chair(side*1.03,cz,style===32?blue:white);
    if (style===32) screen(0,1.22,z-.28,1.46);
    else picture(0,1.16,z-.07,1.64,.92,style===35?red:white);
    if (style===31) for (let i=0;i<6;i++)
      box((i-2.5)*.24,1.48+(i%3)*.12,z-.13,.15,.14,.025,goods[i]);
  } else {
    for (const cz of [1.32,2.43,3.56]) {
      for (const cx of [-1.12,-.49,.49,1.12]) chair(cx,cz,style===34?blue:flat(0x777e81),-1);
      if (style===33) table(0,cz+.39,2.74,.33,white,.71);
    }
    picture(-.36,1.25,z-.065,1.74,1.06,white);
  }
  if (style===34) for (const cz of [1.09,2.37,3.65,4.93]) box(0,2.55,cz,2*x,.20,.16,walnut);
  else for (const cz of [1.30,2.78,4.26]) pendant(0,cz,lamp(0xe5eaff));
  if (style===29 || style===32) plant(-x+.29,z-.55);
  if (style===35) pendant(0,4.03);
}
function conservatory({x,z,box,oval,rug,plant,chair,table,rear,pendant}) {
  rear(0,pine,true); rug(0,2.45,1.59,1.82,pine);
  chair(-.86,2.38,cream); chair(.84,2.65,cream); table(0,2.12,.70,.60,pine,.43);
  for (const side of [-1,1]) for (const cz of [1.21,2.1,3.67]) plant(side*(x-.29),cz);
  for (const cx of [-.65,.66]) {
    box(cx,2.17,2.74,.026,.55,.026,oak);
    oval(cx,2.11,2.74,.29,.28,.30,leaf);
  }
  pendant(0,z-1.28);
}

const upper = [];
const home = (w,d,wall,floor,recipe,h=2.79) => upper.push(room(w,h,d,wall,floor,recipe));
const light = flat(0xdcd9d0), dark = flat(0x68706d), timber = wood(0xa28668);
const linen = flat(0xb6b0a1), mustard = flat(0xaba049), rose = flat(0xa67778);
home(3.21,4.84,light,timber,r=>living(r,[linen,blue,mustard],0));
home(3.01,5.04,light,timber,r=>diningHome(r,1));
home(3.02,4.63,light,timber,r=>living(r,[cream,blue,cream],2));
home(3.18,4.86,light,timber,r=>living(r,[linen,blue,green],3));
home(3.43,5.14,dark,timber,r=>living(r,[white,cream,blue],4));
home(3.51,5.16,dark,timber,r=>living(r,[white,cream,red],5));
home(3.04,4.77,light,timber,r=>living(r,[linen,blue,cream],6));
home(3.43,5.05,dark,timber,r=>living(r,[white,cream,green],7));
home(3.35,4.68,light,timber,r=>living(r,[linen,blue,mustard],8));
home(2.94,4.93,light,timber,r=>diningHome(r,9));
home(2.72,4.55,light,timber,r=>hall(r,10));
home(3.48,5.10,dark,timber,r=>living(r,[white,cream,blue],11));
home(3.10,5.34,cream,patterned,r=>living(r,[blue,pine,red],12),3.02);
home(3.05,5.42,flat(0xb47763),timber,r=>living(r,[rose,green,pine],13),3.08);
home(3.22,5.22,brick(0xa67f68),timber,r=>living(r,[cream,blue,cream],14),3.01);
home(3.12,5.43,cream,patterned,r=>living(r,[flat(0xc3ac99),pine,red],15),3.05);
home(2.80,5.38,light,patterned,r=>kitchen(r,16),2.92);
home(3.09,5.35,tile(0x7d9773),patterned,r=>kitchen(r,17),2.88);
home(3.28,5.54,cream,patterned,r=>diningHome(r,18),3.12);
home(3.16,5.51,light,timber,r=>bedroom(r,19),2.94);
home(3.15,5.12,flat(0x94a7ac),timber,r=>bedroom(r,20),2.91);
home(3.16,5.20,cream,timber,r=>bedroom(r,21),2.92);
home(3.14,5.32,flat(0xc39796),timber,r=>living(r,[rose,cream,mustard],22),2.92);
home(3.35,5.14,cream,patterned,conservatory,3.10);
home(3.24,5.49,cream,patterned,r=>studio(r,24),3.05);
home(3.19,5.31,flat(0xb9a797),concrete,r=>studio(r,25),3.05);
home(3.39,5.25,flat(0xbba187),timber,r=>studio(r,26),2.92);
home(3.31,5.29,cream,timber,r=>kitchen(r,27),2.93);
home(3.52,5.46,light,concrete,r=>office(r,28));
home(3.61,5.58,white,concrete,r=>office(r,29));
home(3.55,5.43,light,concrete,r=>office(r,30));
home(3.79,5.58,white,patterned,r=>office(r,31));
home(3.75,5.52,light,timber,r=>office(r,32));
home(4.09,5.72,white,concrete,r=>office(r,33),2.95);
home(4.20,5.92,cream,timber,r=>office(r,34),3.07);
home(3.87,5.54,white,concrete,r=>office(r,35),2.93);

shops[1].objects.length = 0;
export const ROOM_INTERIORS = { shops, upper };

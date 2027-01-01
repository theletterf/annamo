import { RETRO } from '../render/retro.js';
import { THREE, rod, box, tint, merge, canvas } from '../shared/util.js';
import { fetchInflated } from '../shared/packed.js';
import { bikeMat } from './bike.js';
import { finishes, lampBody, lampGlass, makeChain, makeSpokes, rack, split, wrapGrain } from './bikeParts.js';

const V = (...a) => new THREE.Vector3(...a);
const black = '#202327';
const sides = [-1,1];
// Where the hands, the cranks and the pedals are on the model; tools/assets/models/mountain_bike.py prints them.
const grip = s => RETRO ? V(s*.3,1.08,.16) : V(s*.3,1.012,.112); // the plain bicycle of the 1990s look has its bar higher
const pivot = V(0,0,-.466);
const hub = V(0,.309,.118);
const PEDAL = { x: .155, r: .174 };
const WHEEL = .335;

// tools/assets/models/mountain_bike.py writes five parts (frame, wheel, what steers, cranks, pedal),
// each as three triangle lists (paint, metal, rubber) with 12 bytes per vertex.
export function decodeBike(buffer) {
  const view = new DataView(buffer);
  let offset = 0;
  return Array.from({length:5}, () => {
    const g = new THREE.BufferGeometry(), rgb = new THREE.Color();
    const position = [], normal = [], color = [];
    for (let kind=0; kind<3; kind++) {
      const n = view.getUint32(offset,true);
      offset += 4;
      if(n) g.addGroup(position.length/3,n,kind);
      for(let i=0;i<n;i++,offset+=12){
        for(let j=0;j<3;j++){
          position.push(view.getInt16(offset+2*j,true)/10000);
          normal.push(view.getInt8(offset+6+j)/127);
        }
        color.push(...rgb.setHex(view.getUint32(offset+8)&0xffffff).toArray());
      }
    }
    for (const [k,v] of Object.entries({position,normal,color})) g.setAttribute(k,new THREE.Float32BufferAttribute(v,3));
    return g;
  });
}

// What the model lacks: a bell and the housing of the speedometer.
function extras() {
  const bell = merge([
    tint(new THREE.SphereGeometry(.028,20,10,0,Math.PI*2,0,Math.PI/2).translate(-.17,1.025,.113),'#b88d4c'),
    rod([-.17,1.0,.113],[-.17,1.025,.113],.012,black)
  ]);
  const housing = box(.066,.022,.09,0,1.048,.112,black);
  return merge([bell,housing]);
}

/** The head tube: a place on it, from `pivot`, and the way it points. The bar turns about this. */
const HEAD = V(0,.84,.16), STEERER = V(0,.94,.342).normalize();
const AXLES = { front: -.539, rear: .526 }, SPAN = AXLES.rear-AXLES.front;
const CHROME = 0xc4c8cc; // of the spokes and the fork's tubes
/** A stray link of the model's own chain, which hangs in the air. */
const stray = at => at.x>.045 && at.x<.07 && at.y>.37 && at.y<.39 && at.z>.325 && at.z<.37;

/** The little screen on the bar. Returns what writes the speed on it, or hides it. */
function speedometer(fork) {
  const lcd = canvas(144,184), ctx = lcd.getContext('2d');
  const texture = new THREE.CanvasTexture(lcd);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.052,.068),new THREE.MeshBasicMaterial({map:texture}));
  screen.rotation.x = -Math.PI/2;
  screen.position.set(0,1.061,.112);
  fork.add(screen);
  let speed = -1;
  return (me,shown) => {
    const kmh = Math.round(Math.abs(me.v)*3.6);
    screen.visible = shown;
    if(!shown || kmh === speed) return;
    speed = kmh;
    ctx.fillStyle = '#bac8b5';
    ctx.fillRect(0,0,lcd.width,lcd.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#132221';
    ctx.font = 'bold 98px monospace';
    ctx.fillText(String(kmh),72,109);
    ctx.font = 'bold 31px sans-serif';
    ctx.fillText('km/h',72,155);
    texture.needsUpdate = true;
  };
}

/** Where the frame is: on its wheels, up on one of them, its nose where the fork lets it. */
function place(bike,me,rotation,lean) {
  const up = me.pitch, nose = me.fork, s = Math.sin(me.yaw+me.slip), c = Math.cos(me.yaw+me.slip);
  bike.rotation.copy(rotation);
  bike.rotation.x += nose/SPAN;
  bike.rotation.z -= lean;
  bike.position.set(me.x,me.y+nose/2,me.z);
  if(!up) return;
  const axle = up>0 ? AXLES.rear : AXLES.front, C = Math.cos(up), S = Math.sin(up);
  const high = WHEEL-(WHEEL*C-axle*S), back = axle-(WHEEL*S+axle*C);
  bike.position.add(V(-s*back,high,c*back));
}

/** A rider who does nothing in particular. */
const STILL = {stride:0,effort:0,risen:0,down:0,steer:0,pitch:0,slip:0,fork:0,seat:0,yawRate:0,lean:0,roll:0,rear:0};
export function mountBike(root, man, fallback) {
  const bike = new THREE.Group(), fork = new THREE.Group(), crank = new THREE.Group(), lowers = new THREE.Group();
  root.add(bike);
  fork.position.copy(pivot);
  crank.position.copy(hub);
  bike.add(fork,crank);
  fork.add(lowers);
  const add = (group,g,material=bikeMat) => {
    const mesh = new THREE.Mesh(g,material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const bars = add(fork,extras()); bars.visible = false;
  const readout = speedometer(fork);
  let chain = null, spokes = null, tail = null;
  const pedals = [];
  let wheels = [];
  // In the 1990s look the plain shared bicycle stays; it only needs pedals under the feet.
  if(RETRO) for(const s of sides){
    const m = add(crank,box(.11,.035,.09,0,0,0,black));
    m.position.set(s*(PEDAL.x+.03),s*PEDAL.r,0);
    pedals.push(m);
  }
  else fetchInflated('./models/city-bike.mesh').then(data => {
    const [frame,wheel,steering,arms,pedal] = decodeBike(data).map(wrapGrain);
    add(bike,split(frame,stray)[1],finishes());
    add(bike,rack());
    // The fork's legs and the brake go up and down with the wheel; its tubes, the crown and the bar do not.
    const [legs,bar] = split(steering,(at,color) => at.y<.69 && !(color===CHROME && at.y>.55));
    add(fork,bar,finishes());
    add(lowers,legs,finishes());
    const [wires,rolling] = split(wheel,(at,color) => color===CHROME && Math.hypot(at.y,at.z)>.045);
    spokes = makeSpokes(wires);
    wheels = [add(bike,rolling,finishes()),add(lowers,rolling,finishes())];
    wheels[0].position.set(0,WHEEL,AXLES.rear);
    wheels[1].position.set(0,WHEEL,AXLES.front-pivot.z);
    for(const w of wheels) spokes.add(w);
    chain = makeChain();
    bike.add(chain.mesh);
    const [white,red] = lampGlass();
    add(fork,lampBody());
    add(fork,white,new THREE.MeshStandardMaterial({color:'#fff7e6',emissive:'#fff1d6',emissiveIntensity:.8,roughness:.2}));
    tail = new THREE.MeshStandardMaterial({color:'#8d1111',emissive:'#ff2012',emissiveIntensity:.5,roughness:.25});
    add(bike,red,tail);
    add(crank,arms,finishes());
    for(const s of sides){
      const m = add(crank,pedal,finishes());
      m.position.set(s*PEDAL.x,s*PEDAL.r,0);
      pedals.push(m);
    }
    fallback.visible = false; bars.visible = true;
  }).catch(err => console.warn('Using shared bicycle',err));

  function turnParts(me,steer) {
    fork.quaternion.setFromAxisAngle(STEERER,-steer);
    fork.position.copy(HEAD).applyQuaternion(fork.quaternion).negate().add(HEAD).add(pivot);
    lowers.position.copy(STEERER).multiplyScalar(-me.fork);
    crank.rotation.x = -me.stride*2*Math.PI;
    if(!wheels.length) return;
    wheels[0].rotation.x = -me.rear/WHEEL;
    wheels[1].rotation.x = -me.roll/WHEEL;
    spokes.spin(me.v);
    chain.run(me.stride);
    tail.emissiveIntensity = me.braking ? 3 : .7;
  }
  /** Where the soles are. The heel drops as a foot pushes down and rises as it comes up again. */
  function step(ankles) {
    pedals.forEach((m,i) => { m.rotation.x = -crank.rotation.x-ankles[i]; });
    return sides.map((s,i) => {
      const a = ankles[i], on = V(s*PEDAL.x,s*PEDAL.r,0).applyQuaternion(crank.quaternion).add(hub).add(V(0,.017,0));
      return on.add(V(0,.065*Math.sin(a)+.09*(1-Math.cos(a)),.065*Math.cos(a)-.09*Math.sin(a)));
    });
  }
  let look = 0;
  function ride(who,rotation,first,dt=0) {
    const me = {...STILL,...who}, {effort,risen,down} = me, turn = me.stride*2*Math.PI, steer = who.bars ?? me.steer;
    // Out of the saddle the bicycle rocks under the rider; at a halt it leans on the foot that is down.
    const rock = .07*risen*effort*Math.sin(turn)-.075*down;
    place(bike,me,rotation,rock);
    readout(me,first && bars.visible);
    if (man.holder.parent !== bike) bike.add(man.holder);
    turnParts(me,steer);
    const ankles = sides.map(s => .12+.2*effort*Math.sin(turn+(s<0 ? Math.PI : 0))), feet = step(ankles);
    feet[0].lerp(V(-.31,.01+.31*Math.sin(rotation.z-rock),.05),down);
    ankles[0] *= 1-down;
    look += (clampTurn(me.yawRate*.28+steer*.35)-look)*(1-Math.exp(-dt*5));
    const sway = .03*effort*(1+risen)*Math.sin(turn), crouch = Math.min(1,Math.abs(me.v)/12);
    man.pose({hip:V(sway*.6-.05*down-rock*.5,1.02+.105*risen+.006*effort*Math.cos(2*turn)-.02*down+me.seat*.7,.27-.15*risen-.04*down),
      lean:.42+.12*crouch+.12*risen-.06*down,look:-look,roll:sway+.05*down,level:-me.lean*.55,ankles,
      bar:fork.quaternion,feet,bare:first,
      hands:sides.map(s=>grip(s).applyQuaternion(fork.quaternion).add(fork.position))});
    return bike;
  }
  return Object.assign(ride,{fork}); // the headlamp goes with the fork
}
const clampTurn = a => Math.max(-.6,Math.min(.6,a));

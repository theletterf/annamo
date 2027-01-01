import { makeVortex } from './vortex.js';
import {LIZARD,SWINGER} from '#city/scenery';
import {THREE} from '../shared/util.js';
import {Fleet} from '../traffic/fleet.js';
import {rollingGeometry,radiusOf} from '../traffic/rolling.js';
import {ridingBike,bikeMat} from '../traffic/bike.js';
import {WalkingPlayer} from './walkingPlayer.js';
import {Ragdoll} from './ragdoll.js';
import {Swinger} from './swinger.js';
import {LizardBody} from './lizardBody.js';
import {CROWD} from '../people/crowd.js';
import {mountBike} from '../traffic/cityBike.js';
import {carCabin,EYE} from '../traffic/carCabin.js';
import {makeWing} from './wing.js';
import {makeLoad} from './parcel.js';
import {makeDroneModel} from './droneModel.js';

const RED=[.72,.055,.025];
const seatTurn=new THREE.Euler(0,0,0,'YXZ');
const driverPitch=me=>(me.carGrade?.pitch ?? me.tilt ?? 0)+(me.dive ?? 0);
const carRoll=me=>(me.carGrade?.roll ?? 0)-me.lean;
const carHeight=me=>me.carGrade?.y ?? me.y;
/** Where the driver of the car has their eyes. */
export function driverEye(me,out){
  out.set(...EYE).applyEuler(seatTurn.set(driverPitch(me),-me.yaw,carRoll(me))).add(me);
  out.y+=carHeight(me)-me.y;
  return out;
}

export function playerModels(scene,traffic,rider,hi,probe,aranya,lizard,drone,eye){
  const root=new THREE.Group(),pose=new THREE.Matrix4(),rotation=new THREE.Euler(0,0,0,'YXZ');
  scene.add(root);
  root.add(rider.root);
  let jet,quad,walker,plain,racer,wing,swinger,giant,bike,wheels,car,kind,cabin,cycle,fallback;
  function makeBike(){
    const [frame,wheel]=ridingBike();
    fallback=new THREE.Group();
    const chassis=new THREE.Mesh(frame,bikeMat);
    chassis.castShadow=chassis.receiveShadow=true;
    fallback.add(chassis);
    wheels=[.5,-.56].map(z=>{
      const m=new THREE.Mesh(wheel,bikeMat);
      m.position.set(0,.34,z);m.castShadow=true;fallback.add(m);
      return m;
    });
    cycle=mountBike(root,rider.man,fallback);
  }
  function makeCar(){
    const fiat=traffic.kinds.fiat5;
    car=new Fleet(root,[Infinity]);
    // The player needs a separate spin buffer from the traffic batch.
    kind={mat:fiat.go,roll:true,geos:[rollingGeometry(fiat.geos[0],'fiat5',0,fiat.l)]};
  }
  /** On foot, in what one wears just now: `me.kit` is the outfit of a race. */
  function onFoot(kit){
    if(walker && (walker.kit ?? null)!==(kit ?? null)) walker.g.visible=false;
    if(!kit) return walker=plain??=new WalkingPlayer(root);
    if(racer?.kit!==kit) racer=new WalkingPlayer(root,kit);
    return walker=racer;
  }
  const load=makeLoad(root);
  const thrown=new THREE.Group(); root.add(thrown);
  /** The rider's own body, off the vehicle: as it was, then wherever the fall takes it. */
  function tumble(me,dt,first){
    const s=me.spill, id=me.travel, swings=id==='aranya';
    if(!s.doll){
      let bones,holder,joints;
      if(swings){
        bones=swinger.bones; holder=swinger.body; joints=swinger.gait.joints;
      } else {
        const as={...me,...s.from,v:0,pitch:0,slip:0,steer:0};
        if(id==='scooter') rider.pose({...as,roll:me.roll,foot:false},0,false);
        else { if(!bike) makeBike(); bike=cycle({...as,effort:0,risen:0,down:0,pitch:0,fork:0,seat:0},rotation.set(0,-as.yaw,-as.lean),false,0); }
        bones=rider.man.b; holder=rider.man.holder; joints=rider.man.J;
      }
      holder.updateWorldMatrix(true,false);
      const turn=holder.getWorldQuaternion(new THREE.Quaternion());
      s.doll=new Ragdoll(joints,bones.map(b=>b.position.clone().applyMatrix4(holder.matrixWorld)),bones.map(b=>b.quaternion.clone().premultiply(turn)),s.v);
    }
    s.doll.step(dt,{floor:s.floor,walls:s.walls,yaw:s.from.yaw});
    const {places,turns}=s.doll;
    let bones;
    if(swings){
      bones=swinger.bones;
      swinger.root.visible=true; swinger.g.visible=true; swinger.g.position.copy(s.from); swinger.g.quaternion.identity();
      swinger.body.matrix.identity(); swinger.body.matrixWorldNeedsUpdate=true;
      for(const band of [...swinger.bands,...swinger.loose]) band.mesh.visible=false;
    } else {
      bones=rider.man.b;
      thrown.position.copy(s.from);
      if(rider.man.holder.parent!==thrown) thrown.add(rider.man.holder);
      // The vehicle stays where it went down, on its side.
      const {x,y,z,yaw}=s.from, down=1.38*Math.min(1,s.age*5);
      rider.root.visible=id==='scooter';
      if(id==='scooter'){ rider.root.position.set(x,y+.1*Math.min(1,s.age*5),z); rider.root.rotation.set(0,-yaw,0); rider.tilt.position.set(0,0,0); rider.tilt.rotation.set(0,0,down); }
      if(bike){ bike.visible=id==='bike'; bike.position.set(x,y+.1,z); bike.rotation.set(0,-yaw,down,'YXZ'); }
      if(cabin) cabin.root.visible=false;
    }
    // Bones stay near their own origin: weights that do not quite add up to one would pull the skin towards a far one.
    bones.forEach((b,i)=>{ b.position.copy(places[i]).sub(s.from); b.quaternion.copy(turns[i]); b.scale.setScalar(1); });
    if(walker) walker.g.visible=false;
  }
  return {
    loaded:false, // whether the rider has a parcel
    hide(on){root.visible=!on;},
    update(me,dt,first){
      this.place(me,dt,first);
      rider.headlamp(bike?.visible && !me.spill ? cycle.fork : undefined); // after the scooter is shown or put away
    },
    /** Shows what the rider travels by, and puts it where they are. */
    place(me,dt,first){
      load.update(me,this.loaded && !me.spill,first);
      if(me.spill && (me.travel==='aranya' ? swinger : me.travel==='scooter' || me.travel==='bike')) return tumble(me,dt,first);
      const id=me.travel,cycling=id==='bike',walking=id==='foot'||(id==='glider' && !me.flight),driving=id==='car';
      rider.root.visible=id==='scooter';
      if(bike) bike.visible=cycling;
      if(car) car.g.visible=driving;
      if(cabin) cabin.root.visible=driving && first;
      const unfolded = !first && id === 'glider' && !!(me.roof || me.runUp || me.flight);
      if (wing) wing.visible = unfolded;
      if (unfolded) {
        if (!wing) root.add(wing = makeWing());
        wing.pose(me, dt);
      }
      if(quad) quad.root.visible=id==='drone' && !first;
      if(walker && id!=='drone'){ walker.g.visible=walking && !first; if(!walker.g.visible) walker.rest(); }
      if(swinger){ swinger.root.visible=id==='aranya'; if(id!=='aranya') swinger.rest(); }
      if(id==='aranya'){ swinger??=new Swinger(root,CROWD,SWINGER); swinger.update(me,dt,aranya.swing,eye,first); return; }
      if(giant) giant.g.visible=id==='lizard';
      if(id==='lizard'){ giant??=new LizardBody(root,LIZARD); giant.update(me,lizard.walk,first); return; }
      if (jet) jet.visible = id === 'vortex' && !first;
      if (id === 'vortex') {
        if (!jet) root.add(jet = makeVortex());
        jet.visible = !first;
        jet.pose(me, dt);
        return;
      }
      if(id==='drone'){
        // The pilot waits where the drone left, seen also through its lens.
        onFoot(me.kit).g.visible=true;
        walker.update(drone.home,dt);
        if(!quad) root.add((quad=makeDroneModel()).root);
        quad.root.visible=!first;
        quad.pose(me,dt);
        return;
      }
      if(id==='scooter'){
        if(rider.man.holder.parent!==rider.tilt) rider.tilt.add(rider.man.holder);
        rider.pose({...me,yaw:me.yaw+me.slip},dt,first);
        return;
      }
      if(walking){
        if(first) return;
        onFoot(me.kit).g.visible=true;
        walker.update(me,dt);
        return;
      }
      pose.makeRotationFromEuler(rotation.set(driving ? driverPitch(me) : me.tilt ?? 0,-me.yaw,driving ? carRoll(me) : -me.lean));
      pose.setPosition(me.x,driving ? carHeight(me) : me.y,me.z);
      if(driving){
        if(!car) makeCar();
        car.g.visible=!first;
        if(first){
          if(!cabin) root.add((cabin=carCabin(traffic.kinds.fiat5.geos[0],RED,probe,hi)).root);
          cabin.root.visible=true;
          cabin.root.position.set(me.x,carHeight(me),me.z);cabin.root.rotation.copy(rotation);
          cabin.update(me,dt);
          return;
        }
        car.begin(me.x,me.z);
        car.put('fiat5',kind,0,pose.elements,RED,me.braking?1:0,-me.roll/radiusOf('fiat5'),undefined,me.steer);
        car.end();
        return;
      }
      if(cycling){
        if(!bike) makeBike();
        rotation.set((me.tilt ?? 0)+me.pitch,-me.yaw-me.slip,-me.lean);
        bike=cycle(me,rotation,first,dt);
        if(!fallback.parent) bike.add(fallback);
        for(const wheel of wheels) wheel.rotation.x=-me.roll/.34;
        wheels[1].rotation.y=-me.steer;
        return;
      }
    }
  };
}

import {THREE} from '../shared/util.js';
import { wrap } from '../shared/numbers.js';
import {CROWD} from '../people/crowd.js';
import {Gait,leaning} from './gait.js';
import {Umbrellas,grip} from '../people/umbrella.js';
import {wet} from '../sky/weather.js';

/** The player on foot: the first body of the crowd on bones of its own, so that every movement flows into the next. */
export class WalkingPlayer {
  /** `kit`: other clothes, a body with a picture of its own (people/runners.js). */
  constructor(parent, kit=null) {
    const person=kit ?? CROWD.list[0];
    this.kit=kit;
    this.gait=new Gait(CROWD.clips,person.joints);
    this.g=new THREE.Group(); this.body=new THREE.Group(); this.g.add(this.body); parent.add(this.g);
    this.body.matrixAutoUpdate=false;
    this.bones=this.gait.joints.map(()=>new THREE.Bone());
    for(const b of this.bones) this.body.add(b);
    const mesh=new THREE.SkinnedMesh(person.lods[0],new THREE.MeshStandardMaterial({map:kit?.map ?? CROWD.map,alphaTest:.4,side:THREE.DoubleSide,roughness:.8}));
    mesh.castShadow=mesh.receiveShadow=true; mesh.frustumCulled=false;
    this.body.add(mesh);
    mesh.bind(new THREE.Skeleton(this.bones,this.gait.joints.map(j=>new THREE.Matrix4().makeTranslation(-j.x,-j.y,-j.z))),new THREE.Matrix4());
    this.umbrella=new Umbrellas(this.g,[person],1); this.grip=grip(person.joints);
    this.last=null; this.turn=new THREE.Matrix4(); this.whole=new THREE.Matrix4();
  }
  /** Forget the way here, after riding something else or leaving the walker's own eyes. */
  rest() { this.last=null; }
  update(me,dt) {
    if(!this.last) { this.gait.reset(); this.last={x:me.x,z:me.z,yaw:me.yaw}; }
    const {last,gait}=this;
    if(dt>0) {
      // Measured on the ground: whoever pushes against a wall does not walk.
      const covered=Math.hypot(me.x-last.x,me.z-last.z)/dt, turned=wrap(me.yaw-last.yaw);
      const speed=Math.min(covered,Math.abs(me.v)), rain=wet.uRain.value>.46 && !(me.travel==='glider' && (me.roof || me.runUp));
      gait.step(dt,{v:speed*Math.sign(me.v),rate:turned/dt,air:me.h>.03 && !me.roof,vy:me.vy,umbrella:rain && speed<2.6 && !this.kit});
      last.x=me.x; last.z=me.z; last.yaw=me.yaw;
    }
    gait.pose(this.grip);
    this.bones.forEach((b,i)=>{ b.position.copy(gait.places[i]); b.quaternion.copy(gait.turns[i]); });
    this.g.position.set(me.x,me.y,me.z); this.g.rotation.set(0,-me.yaw,0);
    leaning(gait,this.body.matrix); this.body.matrixWorldNeedsUpdate=true;
    this.umbrella.begin();
    if(gait.raised>.5) this.umbrella.put(0,this.body.matrix.elements,0,0,.05);
    this.umbrella.end();
  }
}

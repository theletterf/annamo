import { noSnow } from '../shared/snowCover.js';
import { RETRO } from '../render/retro.js';
import {scooterWheel,radius as R,frontZ as AX,rearZ as BX} from './scooterWheel.js';
import { cockpit, mirrors } from './cockpit.js';
import { THREE, rod, merge, tint, lerp } from '../shared/util.js';
import { MODELS, carPaint } from '../traffic/fleet.js';
import { MOBILE } from '../shared/detail.js';
import { Rider, SEAT } from '../people/crowd.js';
/* The rider's scooter: a real model of the classic steel body, in five parts so the wheels turn and the bar steers. Ahead is -z. */
export {R,AX,BX}; // wheel radius, front and rear axle
const BODY = '#a9c8bd', ALU = '#c3c7c9', COLUMN = new THREE.Vector3(0, .905, .425).normalize(); // what the bar turns about
export function makeRider(scene, probe) {
  const front=scooterWheel(0),rear=front;
  const [,,bar,,body0]=MODELS.vespa.lods[0], root = new THREE.Group(), tilt = new THREE.Group(); bar.translate(0, -R - .008, -AX); body0.translate(0, -.008, 0); root.add(tilt); scene.add(root); const mesh = (q, m, p = tilt) => { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, paint = carPaint({ color: BODY });
  const body = mesh(body0, paint), fork = new THREE.Group(), turn = new THREE.Group(); fork.position.set(0, R, AX); tilt.add(fork); fork.add(turn); const bars = mesh(bar, paint, turn); const wr = mesh(rear, paint), wf = mesh(front, paint, turn); wr.position.set(0, R, BX);
  if (MOBILE) { // a tenth of the triangles is enough for the shadow; what throws it is not seen itself
    const [,,bar1,,body1] = MODELS.vespa.lods[1], unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    for (const [o, g] of [[body, body1.clone().translate(0, -.008, 0)], [bars, bar1.clone().translate(0, -R - .008, -AX)]]) { const s = new THREE.Mesh(g, unseen); s.castShadow = true; o.castShadow = false; o.parent.add(s); }
  }
  const silver = mirrors(probe), steel = noSnow(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .16 }));
  for (const s of [-1, 1]) { mesh(merge([rod([s * .235, .73, .4], [s * .262, .86, .36], .0045, ALU, .0045, RETRO ? 4 : 8), rod([s * .262, .86, .36], [s * .322, 1, .245], .0045, ALU, .0045, RETRO ? 4 : 8), tint(new THREE.SphereGeometry(.062, RETRO ? 6 : 28, RETRO ? 3 : 14, 0, 7, 0, 1.57).rotateX(-Math.PI / 2).scale(1, 1, .4).translate(s * .325, 1.05, .235), ALU), tint(new THREE.TorusGeometry(.0595, .0035, RETRO ? 3 : 8, RETRO ? 6 : 36).rotateY(s * -.12).translate(s * .325, 1.05, .237), ALU)]), steel, turn); mesh(new THREE.CircleGeometry(.058, RETRO ? 6 : 40).rotateY(s * -.12).translate(s * .325, 1.05, .238), silver, turn).castShadow = false; } // they show the street as it was last photographed
  const beam = new THREE.SpotLight('#ffeccb', 0, 45, .5, .7, 1.3), on = paint.userData.uOn.value; on.set(.35, .4); beam.position.set(0, .8, .12); beam.target.position.set(0, -.6, -12); beam.visible = false;
  // The headlamp stands in the scene itself, not on the scooter: three.js compiles each material for the number of lights in sight,
  // so a lamp that went away with the scooter would stall every change of vehicle after dark.
  const lamp = new THREE.Group(); lamp.add(beam, beam.target); scene.add(lamp);
  const draw = cockpit(turn);
  const man = new Rider(tilt), V = (x, y, z) => new THREE.Vector3(x, y, z); let hands = 0, tuck = 0, down = 1, dark = 0;
  return { root, tilt, fork, man, brake(b) { on.y = b ? 2.3 : .4 + dark * 1.2; }, lights(v) { dark = v; on.x = .35 + v * 6; beam.visible = v > .05; },
    /** Puts the headlamp where the bar is, lit only while the scooter is in the picture, or on the fork of a bicycle that is. */
    headlamp(bicycle) {
      const lit = (bicycle || root.visible) && root.parent.visible, on = bicycle ?? turn;
      beam.intensity = lit ? dark * (bicycle ? 34 : 60) : 0;
      if (!lit) return;
      on.updateWorldMatrix(true, false);
      on.matrixWorld.decompose(lamp.position, lamp.quaternion, lamp.scale);
    },
    pose(s, dt, first) {
    root.position.set(s.x, s.y, s.z); root.rotation.y = -s.yaw; tilt.rotation.set(0, 0, 0); tilt.position.set(0, 0, 0); const pitch = s.pitch || (s.dive ?? 0), piv = pitch > 0 ? BX : AX; tilt.rotation.order = 'YXZ'; tilt.rotation.z = -s.lean; if (pitch) { tilt.rotation.x = pitch; const c = Math.cos(pitch), n = Math.sin(pitch); tilt.position.set(0, R - (R * c - piv * n), piv - (R * n + piv * c)); } turn.quaternion.setFromAxisAngle(COLUMN, -s.steer); wr.rotation.x = wf.rotation.x = -s.roll; const k = r => 1 - Math.exp(-dt * r); hands = lerp(hands, s.hands ? 1 : 0, k(8)); tuck = lerp(tuck, s.stand ? 1 : 0, k(5)); down = lerp(down, s.foot ? 1 : 0, k(9)); on.y = s.braking ? 4 : .25 + dark * 1.2; draw(Math.round(Math.abs(s.v) * 3.6), !!s.stand);
    // the left foot is on the ground when standing; the hands may leave the bar
    const grip = l => V(l * .305, .712, .415).applyQuaternion(turn.quaternion).add(fork.position), free = l => V(l * .36, .98, -.02), feet = [SEAT.feet[0].clone().lerp(V(-.33, .0, .08), down), SEAT.feet[1]];
    man.pose({ hip: SEAT.hip.clone().add(V(0, 0, tuck * .05)), lean: tuck * .16 - hands * .08, look: -s.steer * .5, hands: [grip(-1).lerp(free(-1), hands), grip(1).lerp(free(1), hands)], bar: turn.quaternion, feet, bare: first });
  } };
}

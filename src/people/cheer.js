import { Matrix4, Quaternion, Vector3 } from 'three';
import { bend } from './poses.js';
/* How people cheer: arms and knees of any body of the crowd, for the table on the graphics card (see crowd.js). Only the marathon needs it. */
const V = (...a) => new Vector3(...a), X = V(1, 0, 0), Y = V(0, 1, 0);
export const CLAP = 0, WAVE = 1, PUMP = 2, SHOUT = 3, MOODS = 4;
/** Holding out a cup of water, which is no way to cheer. */
export const OFFER = 4, POSES = 5;
/** How often the hands meet in one round of the poses: each time in the middle between two of these steps. */
export const CLAPS = 5;
/** Where a hand is, seen from its shoulder. `s` is -1 on the left and 1 on the right, `p` the moment (0 to 2π), `w` the body. */
const HANDS = [
  (s, p, w, shoulder) => { const open = (.5 + .5 * Math.cos(p * CLAPS)) ** 1.5; return V(s * (.03 + .17 * open) - shoulder.x, w % 3 ? -.1 : .2, -.34); },
  (s, p) => V(s * .1 + .16 * Math.sin(p * 3), .5, -.07),
  (s, p) => s > 0 ? V(.06, .24 + .25 * Math.max(0, Math.sin(p * 4)), -.16) : V(-.1, -.3, -.2),
  (s, p, w, shoulder, mouth) => V(s * .075, .03 + .01 * Math.sin(p * 4), -.17).add(mouth).sub(shoulder),
  (s, p) => s > 0 ? V(-.06, -.02 + .03 * Math.sin(p), -.6) : V(-.04, -.38, -.16)
];
/** How far the knees give: they bounce. */
const BOUNCE = [.012, .05, .04, .015, .006];
/** Where the cup is that a body holds out, seen from its feet. */
export function cupOf({ joints }) {
  const J = j => V(...joints[j]), arm = J(15).distanceTo(J(16)) + J(16).distanceTo(J(17)) - .001;
  return HANDS[OFFER](1, 0, 0).clampLength(0, arm).add(J(15)).add(V(-.02, .05, -.07));
}
/** Three rows of four numbers for each of the 22 bones, for `frames` moments of each pose of each body. */
export function cheerPoses(people, frames) {
  const data = new Float32Array(POSES * people.length * frames * 22 * 12), m = new Matrix4();
  for (let mood = 0; mood < POSES; mood++) people.forEach(({ joints }, w) => {
    const J = joints.map(j => V(...j));
    for (let i = 0; i < frames; i++) {
      const p = i * Math.PI * 2 / frames, start = ((mood * people.length + w) * frames + i) * 22 * 12;
      const put = (j, at, q = new Quaternion()) => {
        m.makeRotationFromQuaternion(q).setPosition(at.clone().sub(J[j].clone().applyQuaternion(q)));
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[start + j * 12 + r * 4 + c] = m.elements[c * 4 + r];
      };
      const segment = (j, a, b) => {
        const q = new Quaternion().setFromUnitVectors(J[j + 1].clone().sub(J[j]).normalize(), b.clone().sub(a).normalize());
        put(j, a, q);
        return q;
      };
      const hip = J[0].clone(), lean = new Quaternion().setFromAxisAngle(X, -.05 - .03 * Math.sin(p));
      hip.y -= BOUNCE[mood] * (1 + Math.cos(p * (mood === PUMP ? 4 : 3)));
      const torso = j => J[j].clone().sub(J[0]).applyQuaternion(lean).add(hip);
      for (let j = 0; j <= 4; j++) put(j, torso(j), lean);
      put(5, torso(5), new Quaternion().setFromAxisAngle(Y, .22 * Math.sin(p + w)).multiply(new Quaternion().setFromAxisAngle(X, mood === SHOUT ? .1 : .03 * Math.sin(p * 2))));
      for (const s of [-1, 1]) {
        const arm = s < 0 ? 7 : 15, leg = arm + 3, shoulder = torso(arm), mouth = torso(5);
        put(arm - 1, torso(arm - 1), lean);
        const hand = shoulder.clone().add(HANDS[mood](s, p, w, shoulder, mouth)), up = hand.y > shoulder.y + .15;
        for (const [j, a, b, pole] of [[arm, shoulder, hand, up ? V(s, -.25, -.1) : V(s * .8, -1, .25)], [leg, torso(0).add(J[leg]).sub(J[0]), J[leg + 2].clone(), V(s * .08, .16, -1)]]) {
          const l = J[j].distanceTo(J[j + 1]), r = J[j + 1].distanceTo(J[j + 2]);
          const end = b.clone().sub(a).clampLength(Math.abs(l - r) + .001, l + r - .001).add(a), mid = bend(a, end, pole, l, r);
          segment(j, a, mid);
          const q = segment(j + 1, mid, end);
          put(j + 2, end, j === arm ? q : undefined);
          if (j === leg) put(j + 3, J[j + 3].clone().sub(J[j + 2]).add(end));
        }
      }
    }
  });
  return data;
}

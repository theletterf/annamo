import * as THREE from 'three';
import { clamp, lerp, wrap } from '../shared/numbers.js';

/* The eye: behind the biga, closer behind it, or that of the driver. */
const VIEWS = [{ back: 8.2, up: 3.5, ahead: 7 }, { back: 5.2, up: 2.65, ahead: 9 }, { back: -.02, up: 2.32, ahead: 12, own: true }];

/** How far to the sides the eye sees, in degrees from top to bottom: more at a gallop and on an upright phone. */
const angle = (v, aspect) => 62 + clamp(Math.abs(v) / 14) * 9 + (aspect < 1 ? 10 : 0);
/** From `a` towards `b`, at once or with time. */
const ease = (a, b, rate, dt, now) => now ? b : lerp(a, b, 1 - Math.exp(-dt * rate));

export function makeCamera(cam, { ground, solid }) {
  const at = new THREE.Vector3();
  let view = 0, yaw = null, y = 0, back = 6, shake = 0;
  /** How far back there is room, so that no house comes between. */
  function room(x, z, sx, sz, most) {
    for (let d = 1.6; d < most; d += .6) if (!solid.free(x + sx * d, z + sz * d, .45)) return Math.max(1.4, d - .6);
    return most;
  }
  return {
    get own() { return !!VIEWS[view].own; },
    next() { view = (view + 1) % VIEWS.length; yaw = null; },
    snap() { yaw = null; },
    bump(hard) { shake = Math.min(.5, shake + hard * .05); },
    step(me, look, dt) {
      const v = VIEWS[view], first = yaw === null, aim = me.yaw + look.x;
      yaw = first || v.own ? aim : yaw + wrap(aim - yaw) * (1 - Math.exp(-dt * 4.2));
      y = ease(y, me.y, v.own ? 20 : 7, dt, first);
      const sx = -Math.sin(yaw), sz = Math.cos(yaw), want = v.own ? v.back : room(me.x, me.z, sx, sz, v.back + Math.abs(me.v) * .09);
      back = ease(back, want, want < back ? 12 : 2, dt, first || v.own);
      shake *= Math.exp(-dt * 6);
      const bob = v.own ? Math.sin(me.gone * 2.3) * .018 * clamp(Math.abs(me.v) / 6) : 0, x = me.x + sx * back, z = me.z + sz * back, low = ground.height(x, z) + .7;
      cam.position.set(x + (Math.random() - .5) * shake, Math.max(low, y + v.up - look.y * 3 + bob), z + (Math.random() - .5) * shake);
      cam.lookAt(at.set(me.x - sx * v.ahead, y + (v.own ? 1.35 : 1.5) + look.y * 6, me.z - sz * v.ahead));
      cam.fov = ease(cam.fov, angle(me.v, cam.aspect), 3, dt, first); cam.updateProjectionMatrix();
    }
  };
}
